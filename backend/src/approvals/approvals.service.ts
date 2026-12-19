import { Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(status?: string, viewer?: { role: string; userId: string }) {
    const where: any = {};
    if (status) where.status = status;
    if (viewer?.role === Role.EMPLOYEE) {
      where.requesterId = viewer.userId;
    }

    return this.prisma.approval.findMany({
      where,
      include: {
        relatedEmployee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
        requester: { select: { id: true, fullName: true, email: true } },
        assignedApprover: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  async decide(id: string, status: ApprovalStatus, note: string | undefined, actor: any) {
    const item = await this.prisma.approval.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Approval item not found');

    const updated = await this.prisma.approval.update({
      where: { id },
      data: {
        status,
        decisionNote: note,
        decidedBy: actor.email,
        decidedAt: new Date(),
      },
    });

    // Propagate decision to LeaveRequest if applicable
    if (item.entityType === 'LeaveRequest' && (status === ApprovalStatus.APPROVED || status === ApprovalStatus.REJECTED)) {
      await this.prisma.leaveRequest.updateMany({
        where: { id: item.entityId },
        data: { status, rejectionReason: status === ApprovalStatus.REJECTED ? note : null },
      });
    }

    // Propagate decision to HRCase / AgentExecution if AI_ACTION
    if (item.entityType === 'HRCase' && status === ApprovalStatus.APPROVED) {
      await this.prisma.hRCase.updateMany({
        where: { id: item.entityId },
        data: { status: 'RESOLVED', resolvedAt: new Date(), resolutionNotes: note || `Approved by ${actor.email}` },
      });
    }

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `APPROVAL_${status}`,
      entityType: 'Approval',
      entityId: id,
      previousValueJson: { status: item.status },
      newValueJson: { status, decisionNote: note },
      reason: note,
    });

    return updated;
  }
}
