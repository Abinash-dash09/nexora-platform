import { BadRequestException, Injectable } from '@nestjs/common';
import { AttendanceStatus, ExceptionSeverity, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EventsGateway } from '../common/events.gateway';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly events: EventsGateway,
  ) {}

  private normalizeDate(d: Date): Date {
    const dt = new Date(d);
    dt.setUTCHours(0, 0, 0, 0);
    return dt;
  }

  async clockIn(employeeId: string, payload: { offlineEventId?: string; deviceTimestamp?: string; source?: string; deviceId?: string }, actor: any) {
    if (!employeeId) throw new BadRequestException('No employee profile linked to user');

    // Idempotency check for offline events
    if (payload.offlineEventId) {
      const existingByEvent = await this.prisma.attendanceRecord.findUnique({
        where: { offlineEventId: payload.offlineEventId },
      });
      if (existingByEvent) {
        return { record: existingByEvent, deduplicated: true };
      }
    }

    const now = new Date();
    const today = this.normalizeDate(now);
    const deviceTs = payload.deviceTimestamp ? new Date(payload.deviceTimestamp) : now;
    const isOffline = payload.source === 'PWA_OFFLINE';

    // Flag suspicious offline timestamp drift (> 6 hours difference from server receipt)
    const driftMs = Math.abs(now.getTime() - deviceTs.getTime());
    const flaggedForReview = isOffline && driftMs > 6 * 3600 * 1000;
    const flagReason = flaggedForReview
      ? `Offline device timestamp (${deviceTs.toISOString()}) differs from server receipt (${now.toISOString()}) by ${Math.round(driftMs / 3600000)}h.`
      : null;

    const existingToday = await this.prisma.attendanceRecord.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
    });

    if (existingToday) {
      // Conflict / duplicate check
      await this.prisma.attendanceException.create({
        data: {
          employeeId,
          attendanceRecordId: existingToday.id,
          type: isOffline ? 'OFFLINE_CONFLICT' : 'DUPLICATE_EVENT',
          severity: ExceptionSeverity.LOW,
          status: 'OPEN',
          deviceId: payload.deviceId,
          description: `Duplicate clock-in received for ${today.toISOString().slice(0, 10)}. Existing clock-in preserved.`,
        },
      });
      return { record: existingToday, conflict: true, deduplicated: false };
    }

    const record = await this.prisma.attendanceRecord.create({
      data: {
        employeeId,
        date: today,
        clockIn: now,
        status: flaggedForReview ? AttendanceStatus.FLAGGED : AttendanceStatus.PRESENT,
        source: payload.source || 'WEB',
        deviceId: payload.deviceId || null,
        offlineEventId: payload.offlineEventId || null,
        isOfflineSync: isOffline,
        deviceTimestamp: payload.deviceTimestamp ? deviceTs : null,
        serverReceivedAt: now,
        flaggedForReview,
        flagReason,
      },
    });

    if (flaggedForReview) {
      await this.prisma.attendanceException.create({
        data: {
          employeeId,
          attendanceRecordId: record.id,
          type: 'OFFLINE_CONFLICT',
          severity: ExceptionSeverity.MEDIUM,
          status: 'OPEN',
          description: flagReason!,
        },
      });
    }

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: isOffline ? 'OFFLINE_ATTENDANCE_SYNCED' : 'ATTENDANCE_CLOCK_IN',
      entityType: 'AttendanceRecord',
      entityId: record.id,
      newValueJson: { offlineEventId: payload.offlineEventId, flaggedForReview, serverReceivedAt: now },
    });

    this.events.emitEvent('attendance_update', { employeeId, action: 'CLOCK_IN', recordId: record.id });
    return { record, deduplicated: false, flaggedForReview };
  }

  async clockOut(employeeId: string, actor: any) {
    if (!employeeId) throw new BadRequestException('No employee profile linked to user');
    const today = this.normalizeDate(new Date());
    const existing = await this.prisma.attendanceRecord.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
    });
    if (!existing) throw new BadRequestException('No clock-in record found for today');

    const updated = await this.prisma.attendanceRecord.update({
      where: { id: existing.id },
      data: { clockOut: new Date(), status: existing.status === AttendanceStatus.MISSING_CLOCK_OUT ? AttendanceStatus.PRESENT : existing.status },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'ATTENDANCE_CLOCK_OUT',
      entityType: 'AttendanceRecord',
      entityId: updated.id,
    });
    return updated;
  }

  async syncOfflineBatch(
    employeeId: string,
    events: Array<{ offlineEventId: string; type: 'CLOCK_IN' | 'CLOCK_OUT'; deviceTimestamp: string; deviceId?: string }>,
    actor: any,
  ) {
    const results = [];
    for (const ev of events) {
      if (ev.type === 'CLOCK_IN') {
        const res = await this.clockIn(
          employeeId,
          { offlineEventId: ev.offlineEventId, deviceTimestamp: ev.deviceTimestamp, source: 'PWA_OFFLINE', deviceId: ev.deviceId },
          actor,
        );
        results.push({ offlineEventId: ev.offlineEventId, status: 'SYNCED', ...res });
      } else {
        const res = await this.clockOut(employeeId, actor);
        results.push({ offlineEventId: ev.offlineEventId, status: 'SYNCED', record: res });
      }
    }
    return { syncedCount: results.length, results, serverTime: new Date().toISOString() };
  }

  async createMissingClockOutDemo(employeeId: string, actor: any) {
    const targetEmpId = employeeId || actor.employeeId;
    if (!targetEmpId) throw new BadRequestException('Employee ID required');
    const emp = await this.prisma.employee.findUnique({ where: { id: targetEmpId } });
    if (!emp) throw new BadRequestException('Employee not found');

    const exc = await this.prisma.attendanceException.create({
      data: {
        employeeId: targetEmpId,
        type: 'MISSING_CLOCK_OUT',
        severity: ExceptionSeverity.MEDIUM,
        status: 'OPEN',
        locationId: emp.locationId,
        description: `Missing clock-out detected for ${emp.fullName} (${emp.employeeCode}) after shift end.`,
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'ATTENDANCE_EXCEPTION_CREATED',
      entityType: 'AttendanceException',
      entityId: exc.id,
      reason: 'Missing clock-out exception triggered for Autopilot investigation',
    });

    this.events.emitEvent('attendance_exception', exc);
    return exc;
  }

  async listRecords(viewer: { role: string; employeeId?: string }, limit = 50) {
    const where: any = {};
    if (viewer.role === Role.EMPLOYEE && viewer.employeeId) {
      where.employeeId = viewer.employeeId;
    }
    return this.prisma.attendanceRecord.findMany({
      where,
      include: { employee: { select: { id: true, employeeCode: true, fullName: true, department: true, location: true } } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });
  }

  async listExceptions(status?: string) {
    const where: any = {};
    if (status) where.status = status;
    return this.prisma.attendanceException.findMany({
      where,
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
        location: true,
      },
      orderBy: { detectedAt: 'desc' },
      take: 100,
    });
  }
}
