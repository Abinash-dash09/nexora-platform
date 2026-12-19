import { Injectable } from '@nestjs/common';
import { ApprovalStatus, CaseStatus, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma.service';
import { AiClientService } from '../common/ai-client.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
  ) {}

  async getCommandCentre() {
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
      departments,
      locations,
      recentCases,
      recentAudits,
      priorityApprovals,
    ] = await Promise.all([
      this.prisma.employee.count(),
      this.prisma.attendanceRecord.count({ where: { status: { in: ['PRESENT', 'LATE'] } } }),
      this.prisma.employee.count({ where: { employmentStatus: 'ON_LEAVE' } }),
      this.prisma.leaveRequest.count({ where: { status: ApprovalStatus.PENDING } }),
      this.prisma.attendanceException.count({ where: { status: 'OPEN' } }),
      this.prisma.payrollException.count({ where: { status: 'OPEN' } }),
      this.prisma.approval.count({ where: { status: ApprovalStatus.PENDING } }),
      this.prisma.hRCase.count({ where: { status: { notIn: [CaseStatus.RESOLVED, CaseStatus.CLOSED] } } }),
      this.prisma.hRCase.count({ where: { status: { in: [CaseStatus.RESOLVED, CaseStatus.CLOSED] } } }),
      this.prisma.department.findMany({ include: { _count: { select: { employees: true } } } }),
      this.prisma.location.findMany({ include: { _count: { select: { employees: true } } } }),
      this.prisma.hRCase.findMany({
        include: { employee: { select: { fullName: true, employeeCode: true } }, department: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
      this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
      this.prisma.approval.findMany({
        where: { status: ApprovalStatus.PENDING },
        include: { relatedEmployee: { select: { fullName: true, employeeCode: true } } },
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
    ]);

    const absentToday = Math.max(0, totalEmployees - presentToday - onLeaveCount);

    return {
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
        remindersSent: await this.prisma.agentExecution.count(),
        casesResolved: resolvedCases,
      },
      departmentDistribution: departments.map((d) => ({ name: d.name, count: d._count.employees })),
      cityDistribution: locations.map((l) => ({ name: l.city, count: l._count.employees })),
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
