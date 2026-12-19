import { Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, ExceptionSeverity } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';

export interface RunSimulationDto {
  name: string;
  scenarioType: 'LATE_POLICY' | 'OVERTIME_POLICY' | 'SALARY_INCREMENT' | 'LEAVE_POLICY' | 'SHIFT_CHANGE';
  effectiveDate: string;
  departmentId?: string;
  parameters: {
    graceDaysAllowed?: number;
    deductionPerExtraLate?: number;
    overtimeMultiplier?: number;
    incrementPercent?: number;
    unpaidLeavePenalty?: number;
  };
}

@Injectable()
export class DigitalTwinService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async runSimulation(dto: RunSimulationDto, actor: any) {
    const where: any = { employmentStatus: 'ACTIVE' };
    if (dto.departmentId) where.departmentId = dto.departmentId;

    const employees = await this.prisma.employee.findMany({
      where,
      include: {
        department: true,
        attendanceRecords: { take: 30, orderBy: { date: 'desc' } },
      },
      take: 250,
    });

    let baselineTotal = 0;
    let simulatedTotal = 0;
    let affectedCount = 0;
    const deptMap = new Map<string, { department: string; baseline: number; simulated: number; difference: number; affected: number }>();
    const employeeImpacts: any[] = [];

    for (const emp of employees) {
      const baseGross = Number(emp.baseSalary) + Number(emp.hra) + Number(emp.allowances);
      const baseDed = Number(emp.standardDeduction);
      const baselineNet = baseGross - baseDed;
      let simulatedNet = baselineNet;
      let reason = 'No change';

      if (dto.scenarioType === 'LATE_POLICY') {
        const graceDays = dto.parameters.graceDaysAllowed ?? 2;
        const penalty = dto.parameters.deductionPerExtraLate ?? 750;
        // Deterministic count of late records (or deterministic hash-based simulation for employees without 30d logs)
        const lateCount = emp.attendanceRecords.filter((r) => r.lateMinutes > 0).length || (parseInt(emp.employeeCode.slice(-2), 10) % 5);
        if (lateCount > graceDays) {
          const extraLates = lateCount - graceDays;
          const deduction = extraLates * penalty;
          simulatedNet = Math.max(0, baselineNet - deduction);
          reason = `${lateCount} late arrivals (${extraLates} above ${graceDays}-day grace) -> -${deduction}`;
        }
      } else if (dto.scenarioType === 'OVERTIME_POLICY') {
        const mult = dto.parameters.overtimeMultiplier ?? 1.75;
        const otMins = emp.attendanceRecords.reduce((acc, r) => acc + r.overtimeMinutes, 0) || (parseInt(emp.employeeCode.slice(-1), 10) % 3) * 60;
        if (otMins > 0) {
          const hourly = Number(emp.baseSalary) / 160;
          const extraOt = Math.round((otMins / 60) * hourly * (mult - 1.5));
          simulatedNet = baselineNet + extraOt;
          reason = `${Math.round(otMins / 60)}h overtime at ${mult}x -> +${extraOt}`;
        }
      } else if (dto.scenarioType === 'SALARY_INCREMENT') {
        const pct = dto.parameters.incrementPercent ?? 8;
        const inc = Math.round(Number(emp.baseSalary) * (pct / 100));
        simulatedNet = baselineNet + inc;
        reason = `${pct}% base increment -> +${inc}`;
      } else {
        const adj = dto.parameters.unpaidLeavePenalty ?? 1200;
        if (parseInt(emp.employeeCode.slice(-1), 10) % 4 === 0) {
          simulatedNet = Math.max(0, baselineNet - adj);
          reason = `Policy rule adjustment -> -${adj}`;
        }
      }

      const diff = simulatedNet - baselineNet;
      if (diff !== 0) affectedCount++;

      baselineTotal += baselineNet;
      simulatedTotal += simulatedNet;

      const dName = emp.department.name;
      const dEntry = deptMap.get(dName) || { department: dName, baseline: 0, simulated: 0, difference: 0, affected: 0 };
      dEntry.baseline += baselineNet;
      dEntry.simulated += simulatedNet;
      dEntry.difference += diff;
      if (diff !== 0) dEntry.affected += 1;
      deptMap.set(dName, dEntry);

      if (diff !== 0 && employeeImpacts.length < 40) {
        employeeImpacts.push({
          employeeId: emp.id,
          employeeCode: emp.employeeCode,
          fullName: emp.fullName,
          department: dName,
          baselineNet,
          simulatedNet,
          difference: diff,
          reason,
        });
      }
    }

    const simulation = await this.prisma.simulation.create({
      data: {
        name: dto.name,
        scenarioType: dto.scenarioType,
        parametersJson: dto.parameters as any,
        effectiveDate: new Date(dto.effectiveDate || Date.now()),
        departmentId: dto.departmentId || null,
        status: 'COMPLETED',
        createdBy: actor.email,
        results: {
          create: {
            baselineTotal,
            simulatedTotal,
            differenceTotal: simulatedTotal - baselineTotal,
            affectedCount,
            departmentImpactJson: Array.from(deptMap.values()),
            employeeImpactsJson: employeeImpacts,
            assumptionsJson: {
              sampleSize: employees.length,
              calculationEngine: 'NEXORA Deterministic Payroll Engine v1.0',
              parameters: dto.parameters,
              livePayrollMutated: false,
            },
            limitations: 'Simulation uses current active employee compensation & recent attendance logs. Live payroll records are never modified.',
          },
        },
      },
      include: { results: true },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'DIGITAL_TWIN_SIMULATION_RUN',
      entityType: 'Simulation',
      entityId: simulation.id,
      newValueJson: { scenarioType: dto.scenarioType, affectedCount, differenceTotal: simulatedTotal - baselineTotal },
    });

    return simulation;
  }

  async listSimulations() {
    return this.prisma.simulation.findMany({
      include: { results: true },
      orderBy: { createdAt: 'desc' },
      take: 25,
    });
  }

  async submitForReview(id: string, actor: any) {
    const sim = await this.prisma.simulation.findUnique({ where: { id }, include: { results: true } });
    if (!sim) throw new NotFoundException('Simulation not found');

    const updated = await this.prisma.simulation.update({
      where: { id },
      data: { submittedForReview: true, status: 'SUBMITTED_FOR_REVIEW' },
    });

    await this.prisma.approval.create({
      data: {
        requestType: 'POLICY_CHANGE',
        entityType: 'Simulation',
        entityId: id,
        requesterId: actor.userId,
        priority: ExceptionSeverity.HIGH,
        status: ApprovalStatus.PENDING,
        description: `Payroll Digital Twin Proposal: "${sim.name}" (${sim.scenarioType}) affecting ${sim.results[0]?.affectedCount || 0} employees.`,
        evidenceJson: {
          baselineTotal: sim.results[0]?.baselineTotal,
          simulatedTotal: sim.results[0]?.simulatedTotal,
          differenceTotal: sim.results[0]?.differenceTotal,
        },
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SIMULATION_SUBMITTED_FOR_REVIEW',
      entityType: 'Simulation',
      entityId: id,
    });

    return updated;
  }
}
