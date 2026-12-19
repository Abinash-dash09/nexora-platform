import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, AutonomyLevel, CaseStatus, ExceptionSeverity, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AiClientService } from '../common/ai-client.service';
import { EventsGateway } from '../common/events.gateway';

@Injectable()
export class AutopilotService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly aiClient: AiClientService,
    private readonly events: EventsGateway,
  ) {}

  async getConfig() {
    return this.prisma.agentConfiguration.upsert({
      where: { id: 'default' },
      update: {},
      create: {
        id: 'default',
        autonomyLevel: AutonomyLevel.LEVEL_2_ASSIST,
        monitoringEnabled: true,
        autoRemindEnabled: true,
        escalationHours: 24,
      },
    });
  }

  async updateConfig(dto: any, actor: any) {
    const config = await this.prisma.agentConfiguration.update({
      where: { id: 'default' },
      data: {
        autonomyLevel: dto.autonomyLevel,
        monitoringEnabled: dto.monitoringEnabled,
        autoRemindEnabled: dto.autoRemindEnabled,
        escalationHours: dto.escalationHours,
        enabledWorkflowsJson: dto.enabledWorkflowsJson,
        updatedBy: actor.email,
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'AUTOPILOT_CONFIG_UPDATED',
      entityType: 'AgentConfiguration',
      entityId: 'default',
      newValueJson: dto,
    });
    return config;
  }

  async getOverview() {
    const [config, cases, executions] = await Promise.all([
      this.getConfig(),
      this.prisma.hRCase.findMany({
        include: {
          employee: { select: { id: true, employeeCode: true, fullName: true, department: true, shift: true } },
          assignedOwner: { select: { id: true, fullName: true, email: true } },
          investigations: { include: { evidence: true }, orderBy: { startedAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.agentExecution.findMany({
        orderBy: { executedAt: 'desc' },
        take: 40,
      }),
    ]);

    return { config, cases, executions };
  }

  async runMonitoringCycle(actor: any) {
    const config = await this.getConfig();
    if (!config.monitoringEnabled) {
      return { status: 'PAUSED', message: 'Autopilot monitoring is currently paused.' };
    }

    const openExceptions = await this.prisma.attendanceException.findMany({
      where: { status: 'OPEN', type: { in: ['MISSING_CLOCK_OUT', 'OFFLINE_CONFLICT', 'LATE_ARRIVAL'] } },
      include: { employee: { include: { department: true, shift: true } } },
      take: 10,
    });

    const createdCases = [];
    for (const ex of openExceptions) {
      const existingCase = await this.prisma.hRCase.findFirst({
        where: { employeeId: ex.employeeId, category: 'ATTENDANCE', status: { notIn: [CaseStatus.RESOLVED, CaseStatus.CLOSED] } },
      });
      if (existingCase) continue;

      const count = await this.prisma.hRCase.count();
      const caseNumber = `NX-CASE-${1001 + count}`;

      // Gather evidence deterministically
      const [recentAttendance, approvedLeaves] = await Promise.all([
        this.prisma.attendanceRecord.findMany({ where: { employeeId: ex.employeeId }, orderBy: { date: 'desc' }, take: 5 }),
        this.prisma.leaveRequest.count({ where: { employeeId: ex.employeeId, status: ApprovalStatus.APPROVED } }),
      ]);

      // Call Python AI service for Investigation & Communication draft (with deterministic fallback)
      const aiResult = await this.aiClient.post(
        '/api/v1/autopilot/investigate',
        {
          exceptionType: ex.type,
          description: ex.description,
          employeeName: ex.employee.fullName,
          shiftName: ex.employee.shift?.name || 'General Day Shift',
          recentAttendanceCount: recentAttendance.length,
          approvedLeavesCount: approvedLeaves,
        },
        {
          rootCause: `Detected ${ex.type.toLowerCase().replace(/_/g, ' ')} with ${approvedLeaves} overlapping approved leaves.`,
          confidence: 0.86,
          summary: `Investigation Agent reviewed ${ex.employee.fullName}'s shift (${ex.employee.shift?.name || 'Standard'}) and last ${recentAttendance.length} attendance logs.`,
          actionPlan: [
            'Prepare clarification message for employee',
            'Track employee response',
            'Route to Department Manager or HR Admin for authorized resolution',
          ],
          suggestedMessage: `Hi ${ex.employee.fullName}, NEXORA Autopilot detected an attendance exception (${ex.type.replace(/_/g, ' ')}). Please confirm the details so your manager can review and resolve it.`,
        },
      );

      const hrCase = await this.prisma.hRCase.create({
        data: {
          caseNumber,
          title: `${ex.type.replace(/_/g, ' ')}: ${ex.employee.fullName}`,
          category: 'ATTENDANCE',
          priority: ex.severity,
          status: CaseStatus.AWAITING_RESPONSE,
          source: 'AUTOPILOT',
          employeeId: ex.employeeId,
          departmentId: ex.employee.departmentId,
          description: ex.description,
          aiSummary: aiResult.summary,
        },
      });

      const inv = await this.prisma.investigation.create({
        data: {
          hrCaseId: hrCase.id,
          agentName: 'InvestigationAgent',
          status: 'COMPLETED',
          rootCause: aiResult.rootCause,
          confidence: aiResult.confidence,
          summary: aiResult.summary,
          actionPlanJson: aiResult.actionPlan,
          suggestedMessage: aiResult.suggestedMessage,
          completedAt: new Date(),
        },
      });

      await this.prisma.investigationEvidence.createMany({
        data: [
          {
            investigationId: inv.id,
            evidenceType: 'CONFIRMED_DATA',
            source: 'Shift & Attendance DB',
            title: 'Shift & Attendance History Checked',
            detailsJson: { shift: ex.employee.shift?.name, recentRecords: recentAttendance.length },
            isConfirmed: true,
          },
          {
            investigationId: inv.id,
            evidenceType: 'CONFIRMED_DATA',
            source: 'Leave DB',
            title: 'Leave Overlap Check',
            detailsJson: { approvedLeaves },
            isConfirmed: true,
          },
        ],
      });

      await this.prisma.agentExecution.create({
        data: {
          agentRole: 'INVESTIGATION',
          workflowName: 'AttendanceExceptionInvestigation',
          hrCaseId: hrCase.id,
          autonomyLevel: config.autonomyLevel,
          status: 'COMPLETED',
          requiresApproval: config.autonomyLevel === AutonomyLevel.LEVEL_4_HUMAN_APPROVAL,
          outputJson: { caseNumber, aiAvailable: aiResult.aiAvailable },
        },
      });

      await this.auditService.log({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: 'AUTOPILOT_CASE_CREATED',
        entityType: 'HRCase',
        entityId: hrCase.id,
        hrCaseId: hrCase.id,
        newValueJson: { caseNumber, exceptionId: ex.id },
      });

      createdCases.push(hrCase);
    }

    this.events.emitEvent('autopilot_cycle', { createdCount: createdCases.length });
    return { status: 'COMPLETED', casesCreated: createdCases.length, cases: createdCases };
  }

  async recordEmployeeResponse(caseId: string, responseText: string, actor: any) {
    const hrCase = await this.prisma.hRCase.findUnique({ where: { id: caseId }, include: { investigations: true } });
    if (!hrCase) throw new NotFoundException('HR Case not found');

    if (hrCase.investigations[0]) {
      await this.prisma.investigation.update({
        where: { id: hrCase.investigations[0].id },
        data: { employeeResponse: responseText },
      });
    }

    const updated = await this.prisma.hRCase.update({
      where: { id: caseId },
      data: { status: CaseStatus.AWAITING_APPROVAL },
    });

    // Create an approval item for Manager / HR review
    await this.prisma.approval.create({
      data: {
        requestType: 'ATTENDANCE_CORRECTION',
        entityType: 'HRCase',
        entityId: caseId,
        requesterId: actor.userId,
        relatedEmployeeId: hrCase.employeeId,
        priority: hrCase.priority,
        status: ApprovalStatus.PENDING,
        description: `Clarification submitted for ${hrCase.caseNumber}: "${responseText}"`,
        evidenceJson: { caseNumber: hrCase.caseNumber, employeeResponse: responseText },
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'AUTOPILOT_EMPLOYEE_RESPONSE_RECORDED',
      entityType: 'HRCase',
      entityId: caseId,
      hrCaseId: caseId,
      newValueJson: { employeeResponse: responseText },
    });

    return updated;
  }

  async resolveCase(caseId: string, resolutionNotes: string, actor: any) {
    if (!([Role.SUPER_ADMIN, Role.HR_ADMIN, Role.DEPARTMENT_MANAGER, Role.PAYROLL_ADMIN] as Role[]).includes(actor.role as Role)) {
      throw new ForbiddenException('Only authorized reviewers can resolve HR cases');
    }
    const hrCase = await this.prisma.hRCase.findUnique({ where: { id: caseId } });
    if (!hrCase) throw new NotFoundException('HR Case not found');

    const updated = await this.prisma.hRCase.update({
      where: { id: caseId },
      data: {
        status: CaseStatus.RESOLVED,
        resolutionNotes: resolutionNotes || `Resolved by ${actor.email}`,
        resolvedAt: new Date(),
      },
    });

    if (hrCase.employeeId && hrCase.category === 'ATTENDANCE') {
      await this.prisma.attendanceException.updateMany({
        where: { employeeId: hrCase.employeeId, status: 'OPEN' },
        data: { status: 'RESOLVED', resolvedBy: actor.email, resolvedAt: new Date() },
      });
    }

    await this.prisma.approval.updateMany({
      where: { entityType: 'HRCase', entityId: caseId, status: ApprovalStatus.PENDING },
      data: { status: ApprovalStatus.APPROVED, decidedBy: actor.email, decidedAt: new Date(), decisionNote: resolutionNotes },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'HR_CASE_RESOLVED',
      entityType: 'HRCase',
      entityId: caseId,
      hrCaseId: caseId,
      reason: resolutionNotes,
    });

    return updated;
  }
}
