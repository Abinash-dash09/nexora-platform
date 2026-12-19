import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class PayrollService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listRecords(viewer: { role: string; employeeId?: string }, periodLabel = '2026-12') {
    const where: any = { periodLabel };
    if (viewer.role === Role.EMPLOYEE) {
      if (!viewer.employeeId) return [];
      where.employeeId = viewer.employeeId;
    } else if (viewer.role === Role.DEPARTMENT_MANAGER) {
      throw new ForbiddenException('Department managers cannot access organization payroll records');
    }

    return this.prisma.payrollRecord.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true, designation: true } },
        exceptions: true,
      },
      orderBy: { status: 'asc' },
      take: 100,
    });
  }

  async listExceptions(viewer: { role: string }) {
    if (!([Role.SUPER_ADMIN, Role.PAYROLL_ADMIN, Role.HR_ADMIN] as Role[]).includes(viewer.role as Role)) {
      throw new ForbiddenException('Unauthorized access to payroll exceptions');
    }
    return this.prisma.payrollException.findMany({
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
        payrollRecord: { select: { periodLabel: true, grossSalary: true, netSalary: true, status: true } },
      },
      orderBy: [{ status: 'asc' }, { severity: 'desc' }],
    });
  }

  async getSummary(periodLabel = '2026-12') {
    const [totalRecords, flaggedRecords, approvedRecords, openExceptions, criticalExceptions] = await Promise.all([
      this.prisma.payrollRecord.count({ where: { periodLabel } }),
      this.prisma.payrollRecord.count({ where: { periodLabel, status: 'FLAGGED' } }),
      this.prisma.payrollRecord.count({ where: { periodLabel, status: 'APPROVED' } }),
      this.prisma.payrollException.count({ where: { status: 'OPEN' } }),
      this.prisma.payrollException.count({ where: { status: 'OPEN', severity: 'CRITICAL' } }),
    ]);

    return {
      periodLabel,
      totalRecords,
      validatedCount: totalRecords - flaggedRecords,
      flaggedRecords,
      approvedRecords,
      openExceptions,
      criticalExceptions,
      validationStatus: criticalExceptions > 0 ? 'ACTION_REQUIRED' : flaggedRecords > 0 ? 'WARNINGS' : 'READY',
    };
  }

  async approveRecord(id: string, actor: any) {
    const record = await this.prisma.payrollRecord.findUnique({ where: { id }, include: { exceptions: true } });
    if (!record) throw new NotFoundException('Payroll record not found');

    const updated = await this.prisma.payrollRecord.update({
      where: { id },
      data: { status: 'APPROVED', approvedBy: actor.email, approvedAt: new Date() },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'PAYROLL_RECORD_APPROVED',
      entityType: 'PayrollRecord',
      entityId: id,
      previousValueJson: { status: record.status },
      newValueJson: { status: 'APPROVED' },
    });
    return updated;
  }

  async resolveException(id: string, note: string, actor: any) {
    const ex = await this.prisma.payrollException.findUnique({ where: { id } });
    if (!ex) throw new NotFoundException('Payroll exception not found');

    const updated = await this.prisma.payrollException.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedBy: actor.email, resolvedAt: new Date() },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'PAYROLL_EXCEPTION_RESOLVED',
      entityType: 'PayrollException',
      entityId: id,
      reason: note || 'Resolved by Payroll Admin',
    });
    return updated;
  }
}
