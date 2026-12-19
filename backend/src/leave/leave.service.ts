import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ApprovalStatus, ExceptionSeverity, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class LeaveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async getTypes() {
    return this.prisma.leaveType.findMany({ orderBy: { name: 'asc' } });
  }

  async getBalances(employeeId: string) {
    if (!employeeId) return [];
    return this.prisma.leaveBalance.findMany({
      where: { employeeId, year: 2026 },
      include: { leaveType: true },
    });
  }

  async listRequests(viewer: { role: string; employeeId?: string }, status?: string) {
    const where: any = {};
    if (status) where.status = status;
    if (viewer.role === Role.EMPLOYEE && viewer.employeeId) {
      where.employeeId = viewer.employeeId;
    }
    return this.prisma.leaveRequest.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
        leaveType: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async applyLeave(dto: { leaveTypeId: string; startDate: string; endDate: string; reason: string }, actor: any) {
    const employeeId = actor.employeeId;
    if (!employeeId) throw new BadRequestException('No employee profile linked to user');

    const start = new Date(dto.startDate);
    const end = new Date(dto.endDate);
    if (end < start) throw new BadRequestException('End date cannot be before start date');

    const daysCount = Math.max(1, Math.round((end.getTime() - start.getTime()) / (86400 * 1000)) + 1);

    const request = await this.prisma.leaveRequest.create({
      data: {
        employeeId,
        leaveTypeId: dto.leaveTypeId,
        startDate: start,
        endDate: end,
        daysCount,
        reason: dto.reason,
        status: ApprovalStatus.PENDING,
      },
      include: { leaveType: true, employee: true },
    });

    await this.prisma.approval.create({
      data: {
        requestType: 'LEAVE',
        entityType: 'LeaveRequest',
        entityId: request.id,
        requesterId: actor.userId,
        relatedEmployeeId: employeeId,
        priority: ExceptionSeverity.MEDIUM,
        status: ApprovalStatus.PENDING,
        description: `${request.employee.fullName} requested ${daysCount} day(s) of ${request.leaveType.name}.`,
        evidenceJson: { startDate: dto.startDate, endDate: dto.endDate, daysCount },
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'LEAVE_APPLIED',
      entityType: 'LeaveRequest',
      entityId: request.id,
      newValueJson: { daysCount, leaveType: request.leaveType.name },
    });

    return request;
  }

  async decide(id: string, decision: 'APPROVED' | 'REJECTED', reason: string | undefined, actor: any) {
    const lr = await this.prisma.leaveRequest.findUnique({ where: { id } });
    if (!lr) throw new NotFoundException('Leave request not found');

    const updated = await this.prisma.leaveRequest.update({
      where: { id },
      data: {
        status: decision === 'APPROVED' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED,
        managerApprovedBy: actor.role === Role.DEPARTMENT_MANAGER ? actor.email : lr.managerApprovedBy,
        managerApprovedAt: actor.role === Role.DEPARTMENT_MANAGER ? new Date() : lr.managerApprovedAt,
        hrApprovedBy: actor.role !== Role.DEPARTMENT_MANAGER ? actor.email : lr.hrApprovedBy,
        hrApprovedAt: actor.role !== Role.DEPARTMENT_MANAGER ? new Date() : lr.hrApprovedAt,
        rejectionReason: decision === 'REJECTED' ? reason || 'Rejected by approver' : null,
      },
    });

    if (decision === 'APPROVED') {
      const bal = await this.prisma.leaveBalance.findUnique({
        where: { employeeId_leaveTypeId_year: { employeeId: lr.employeeId, leaveTypeId: lr.leaveTypeId, year: 2026 } },
      });
      if (bal) {
        const used = Number(bal.used) + Number(lr.daysCount);
        const available = Math.max(0, Number(bal.allocated) - used);
        await this.prisma.leaveBalance.update({
          where: { id: bal.id },
          data: { used, available },
        });
      }
    }

    await this.prisma.approval.updateMany({
      where: { entityType: 'LeaveRequest', entityId: id, status: ApprovalStatus.PENDING },
      data: { status: decision === 'APPROVED' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED, decidedBy: actor.email, decidedAt: new Date(), decisionNote: reason },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: `LEAVE_${decision}`,
      entityType: 'LeaveRequest',
      entityId: id,
      reason,
    });

    return updated;
  }
}
