import { BadRequestException, Injectable } from '@nestjs/common';
import { ApprovalStatus, CaseStatus, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AiClientService } from '../common/ai-client.service';

export interface CommandCentreFilters {
  locationId?: string;
  date?: string;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
  ) {}

  private parseSelectedDate(dateParam?: string): { selectedDate: Date; isoDate: string } {
    const trimmed = dateParam?.trim();
    if (!trimmed) {
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      return { selectedDate: today, isoDate: today.toISOString().slice(0, 10) };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      throw new BadRequestException('Invalid date parameter. Expected YYYY-MM-DD format.');
    }
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== trimmed) {
      throw new BadRequestException('Invalid date parameter. Please provide a valid calendar date.');
    }
    return { selectedDate: parsed, isoDate: trimmed };
  }

  private formatShortDay(d: Date): string {
    return `${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`;
  }

  async getCommandCentre(filters?: CommandCentreFilters) {
    const rawLocation = filters?.locationId?.trim();
    const locationId = rawLocation && rawLocation.toLowerCase() !== 'all' ? rawLocation : undefined;
    const { selectedDate, isoDate } = this.parseSelectedDate(filters?.date);

    const trendStartDate = new Date(selectedDate);
    trendStartDate.setUTCDate(trendStartDate.getUTCDate() - 13);
    const periodLabel = isoDate.slice(0, 7);

    const employeeWhere = locationId ? { locationId } : {};
    const employeeRelWhere = locationId ? { employee: { locationId } } : {};
    const exceptionWhere = locationId
      ? { status: 'OPEN', OR: [{ locationId }, { employee: { locationId } }] }
      : { status: 'OPEN' };
    const approvalWhere = locationId
      ? { status: ApprovalStatus.PENDING, relatedEmployee: { locationId } }
      : { status: ApprovalStatus.PENDING };
    const agentExecWhere = locationId
      ? { hrCase: { employee: { locationId } } }
      : {};

    const [
      totalEmployees,
      presentToday,
      onLeaveCount,
      pendingLeaves,
      openAttendanceExceptions,
      openPayrollIssues,
      pendingApprovals,
      activeInvestigations,
      resolvedCases,
      remindersSent,
      departments,
      allLocations,
      trendRecords,
      recentCases,
      recentAudits,
      priorityApprovals,
    ] = await Promise.all([
      this.prisma.employee.count({ where: employeeWhere }),
      this.prisma.attendanceRecord.count({
        where: { date: selectedDate, status: { in: ['PRESENT', 'LATE'] }, ...employeeRelWhere },
      }),
      this.prisma.employee.count({ where: { ...employeeWhere, employmentStatus: 'ON_LEAVE' } }),
      this.prisma.leaveRequest.count({ where: { status: ApprovalStatus.PENDING, ...employeeRelWhere } }),
      this.prisma.attendanceException.count({ where: exceptionWhere }),
      this.prisma.payrollException.count({
        where: { status: 'OPEN', ...employeeRelWhere, payrollRecord: { periodLabel } },
      }),
      this.prisma.approval.count({ where: approvalWhere }),
      this.prisma.hRCase.count({
        where: { status: { notIn: [CaseStatus.RESOLVED, CaseStatus.CLOSED] }, ...employeeRelWhere },
      }),
      this.prisma.hRCase.count({
        where: { status: { in: [CaseStatus.RESOLVED, CaseStatus.CLOSED] }, ...employeeRelWhere },
      }),
      this.prisma.agentExecution.count({ where: agentExecWhere }),
      this.prisma.department.findMany({
        include: { _count: { select: { employees: { where: employeeWhere } } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.location.findMany({
        include: { _count: { select: { employees: true } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { date: { gte: trendStartDate, lte: selectedDate }, ...employeeRelWhere },
        select: { date: true, status: true },
      }),
      this.prisma.hRCase.findMany({
        where: employeeRelWhere,
        include: { employee: { select: { fullName: true, employeeCode: true } }, department: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
      this.prisma.approval.findMany({
        where: approvalWhere,
        include: { relatedEmployee: { select: { fullName: true, employeeCode: true } } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

    const absentToday = Math.max(0, totalEmployees - presentToday - onLeaveCount);

    // Build 14-day attendance trend buckets ending on selectedDate
    const dailyBuckets = new Map<string, { present: number; total: number }>();
    for (const rec of trendRecords) {
      const key = new Date(rec.date).toISOString().slice(0, 10);
      const bucket = dailyBuckets.get(key) || { present: 0, total: 0 };
      bucket.total += 1;
      if (rec.status === 'PRESENT' || rec.status === 'LATE') {
        bucket.present += 1;
      }
      dailyBuckets.set(key, bucket);
    }

    const attendanceTrend: Array<{
      isoDate: string;
      day: string;
      rate: number;
      present: number;
      total: number;
      hasData: boolean;
    }> = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(trendStartDate);
      d.setUTCDate(d.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      const bucket = dailyBuckets.get(key) || { present: 0, total: 0 };
      const hasData = bucket.total > 0;
      const rate = hasData ? Math.round((bucket.present / bucket.total) * 1000) / 10 : 0;
      attendanceTrend.push({
        isoDate: key,
        day: this.formatShortDay(d),
        rate,
        present: bucket.present,
        total: bucket.total,
        hasData,
      });
    }

    const loggedDays = attendanceTrend.filter((d) => d.hasData);
    const averageRate =
      loggedDays.length > 0
        ? Math.round((loggedDays.reduce((sum, d) => sum + d.rate, 0) / loggedDays.length) * 10) / 10
        : 0;
    const selectedDayBucket = dailyBuckets.get(isoDate) || { present: 0, total: 0 };

    const scopedLocations = locationId
      ? allLocations.filter((l) => l.id === locationId)
      : allLocations;

    return {
      filters: {
        locationId: locationId || null,
        date: isoDate,
        periodLabel,
      },
      locations: allLocations.map((l) => ({
        id: l.id,
        name: l.name,
        city: l.city,
        country: l.country,
        employeeCount: l._count.employees,
      })),
      kpis: {
        totalEmployees,
        presentToday,
        absentToday,
        pendingLeaves,
        attendanceExceptions: openAttendanceExceptions,
        payrollIssues: openPayrollIssues,
        pendingApprovals,
        activeInvestigations,
      },
      autopilotActivity: {
        issuesDetected: openAttendanceExceptions + openPayrollIssues,
        investigationsCompleted: activeInvestigations + resolvedCases,
        actionsAwaitingApproval: pendingApprovals,
        remindersSent,
        casesResolved: resolvedCases,
      },
      attendanceTrend,
      attendanceSummary: {
        averageRate,
        daysWithData: loggedDays.length,
        recordsLoggedOnDate: selectedDayBucket.total,
        rangeStart: trendStartDate.toISOString().slice(0, 10),
        rangeEnd: isoDate,
      },
      departmentDistribution: departments.map((d) => ({ name: d.name, count: d._count.employees })),
      cityDistribution: scopedLocations.map((l) => ({ id: l.id, name: l.city, count: l._count.employees })),
      aiOperationsFeed: recentCases.map((c) => ({
        id: c.id,
        caseNumber: c.caseNumber,
        eventType: c.category,
        title: c.title,
        priority: c.priority,
        target: c.employee?.fullName || c.department?.name || 'Organization',
        time: c.createdAt,
        status: c.status,
        recommendedAction: c.aiSummary || 'Review investigation evidence',
      })),
      priorityActionCentre: priorityApprovals,
      recentActivity: recentAudits,
    };
  }

  async queryIntelligence(question: string, user: { role: string; email: string; employeeId?: string }) {
    // Retrieve policy documents (permission-aware)
    const policies = await this.prisma.policyDocument.findMany({ where: { isActive: true } });

    // Execute controlled read-only analytics queries (never arbitrary SQL!)
    const [totalEmployees, pendingLeaves, openAttEx, openPayrollEx, openCases, deptStats] = await Promise.all([
      this.prisma.employee.count(),
      this.prisma.leaveRequest.count({ where: { status: ApprovalStatus.PENDING } }),
      this.prisma.attendanceException.count({ where: { status: 'OPEN' } }),
      ([Role.SUPER_ADMIN, Role.PAYROLL_ADMIN, Role.HR_ADMIN] as Role[]).includes(user.role as Role)
        ? this.prisma.payrollException.count({ where: { status: 'OPEN' } })
        : Promise.resolve(null),
      this.prisma.hRCase.count({ where: { status: { notIn: [CaseStatus.RESOLVED, CaseStatus.CLOSED] } } }),
      this.prisma.department.findMany({
        include: {
          _count: { select: { employees: true, cases: true } },
        },
      }),
    ]);

    const contextData = {
      totalEmployees,
      pendingLeaveRequests: pendingLeaves,
      openAttendanceExceptions: openAttEx,
      openPayrollExceptions: openPayrollEx === null ? 'RESTRICTED_FOR_ROLE' : openPayrollEx,
      unresolvedHrCases: openCases,
      departments: deptStats.map((d) => ({ name: d.name, employees: d._count.employees, openCases: d._count.cases })),
      policies: policies.map((p) => ({ title: p.title, category: p.category, content: p.content })),
    };

    const qLower = question.toLowerCase();
    let fallbackAnswer = `Based on live NEXORA records: there are ${totalEmployees} employees, ${pendingLeaves} pending leave requests, ${openAttEx} open attendance exceptions, and ${openCases} unresolved HR cases.`;
    if (qLower.includes('policy') || qLower.includes('leave')) {
      fallbackAnswer = policies.map((p) => `**${p.title}**: ${p.content}`).join('\n\n');
    } else if (qLower.includes('payroll') && openPayrollEx === null) {
      fallbackAnswer = 'Payroll exception details are restricted for your current role. Please contact Payroll Admin.';
    } else if (qLower.includes('payroll')) {
      fallbackAnswer = `There are currently ${openPayrollEx} open payroll exceptions requiring Payroll Admin review.`;
    }

    const aiRes = await this.aiClient.post(
      '/api/v1/intelligence/ask',
      {
        question,
        userRole: user.role,
        contextData,
      },
      {
        answer: fallbackAnswer,
        sources: policies.map((p) => p.title),
        recommendedActions: ['Review open cases in NEXORA Autopilot', 'Check Sherlock for clustered device exceptions'],
      },
    );

    return {
      question,
      answer: aiRes.answer,
      sources: aiRes.sources,
      recommendedActions: aiRes.recommendedActions,
      aiAvailable: aiRes.aiAvailable,
      metricsSnapshot: {
        totalEmployees,
        pendingLeaves,
        openAttendanceExceptions: openAttEx,
        unresolvedHrCases: openCases,
      },
    };
  }

  async getReports() {
    const [departments, attendanceByStatus, exceptionsByType, casesByStatus, automationExecs] = await Promise.all([
      this.prisma.department.findMany({ include: { _count: { select: { employees: true, cases: true } } } }),
      this.prisma.attendanceRecord.groupBy({ by: ['status'], _count: true }),
      this.prisma.attendanceException.groupBy({ by: ['type'], _count: true }),
      this.prisma.hRCase.groupBy({ by: ['status'], _count: true }),
      this.prisma.automationExecution.groupBy({ by: ['status'], _count: true }),
    ]);

    return {
      departments: departments.map((d) => ({ name: d.name, employees: d._count.employees, cases: d._count.cases })),
      attendanceByStatus: attendanceByStatus.map((a) => ({ status: a.status, count: a._count })),
      exceptionsByType: exceptionsByType.map((e) => ({ type: e.type, count: e._count })),
      casesByStatus: casesByStatus.map((c) => ({ status: c.status, count: c._count })),
      automationExecs: automationExecs.map((a) => ({ status: a.status, count: a._count })),
    };
  }

  async getSystemHealth() {
    let dbOk = false;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }
    const aiHealth = await this.aiClient.getHealth();
    return {
      backend: 'ONLINE',
      database: dbOk ? 'CONNECTED' : 'UNAVAILABLE',
      aiService: aiHealth,
      timestamp: new Date().toISOString(),
    };
  }
}
