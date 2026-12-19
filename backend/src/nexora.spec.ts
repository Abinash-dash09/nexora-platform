import { BadRequestException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { EmployeesService } from './employees/employees.service';
import { DigitalTwinService } from './digital-twin/digital-twin.service';
import { AttendanceService } from './attendance/attendance.service';
import { GmailService } from './gmail/gmail.service';
import { DashboardService } from './dashboard/dashboard.service';

describe('NEXORA Core Business & Security Logic', () => {
  it('redacts salary fields for EMPLOYEE viewing another employee', async () => {
    const mockPrisma: any = {
      employee: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'emp-2',
          fullName: 'Other User',
          baseSalary: 80000,
          hra: 32000,
          allowances: 10000,
          standardDeduction: 9000,
        }),
      },
    };
    const svc = new EmployeesService(mockPrisma, {} as any);
    await expect(svc.findOne('emp-2', { role: Role.EMPLOYEE, employeeId: 'emp-1' })).rejects.toThrow();

    const mgrResult = await svc.findOne('emp-2', { role: Role.DEPARTMENT_MANAGER, employeeId: 'emp-1' });
    expect(mgrResult.salaryRestricted).toBe(true);
    expect(mgrResult.baseSalary).toBeUndefined();
  });

  it('computes deterministic Payroll Digital Twin simulation without mutating live payroll', async () => {
    const mockPrisma: any = {
      employee: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'emp-1',
            employeeCode: 'NX-0001',
            fullName: 'Test Emp',
            baseSalary: 60000,
            hra: 24000,
            allowances: 9000,
            standardDeduction: 7000,
            department: { name: 'Engineering' },
            attendanceRecords: [{ lateMinutes: 20 }, { lateMinutes: 15 }, { lateMinutes: 30 }],
          },
        ]),
      },
      simulation: {
        create: jest.fn().mockImplementation(({ data }) => ({ id: 'sim-1', ...data, results: [data.results.create] })),
      },
      payrollRecord: { update: jest.fn() },
    };
    const mockAudit: any = { log: jest.fn() };
    const svc = new DigitalTwinService(mockPrisma, mockAudit);
    const sim = await svc.runSimulation(
      {
        name: 'Grace 2 Days',
        scenarioType: 'LATE_POLICY',
        effectiveDate: '2027-01-01',
        parameters: { graceDaysAllowed: 2, deductionPerExtraLate: 500 },
      },
      { userId: 'u1', email: 'payroll@nexora.io', role: Role.PAYROLL_ADMIN },
    );

    expect(sim.results[0].baselineTotal).toBe(86000);
    expect(sim.results[0].simulatedTotal).toBe(85500);
    expect(sim.results[0].differenceTotal).toBe(-500);
    expect(sim.results[0].affectedCount).toBe(1);
    expect(mockPrisma.payrollRecord.update).not.toHaveBeenCalled();
  });

  it('deduplicates offline attendance sync by offlineEventId', async () => {
    const existingRecord = { id: 'rec-1', offlineEventId: 'evt-abc' };
    const mockPrisma: any = {
      attendanceRecord: {
        findUnique: jest.fn().mockResolvedValueOnce(existingRecord),
      },
    };
    const svc = new AttendanceService(mockPrisma, {} as any, { emitEvent: jest.fn() } as any);
    const res = await svc.clockIn('emp-1', { offlineEventId: 'evt-abc', source: 'PWA_OFFLINE' }, { userId: 'u1' });
    expect(res.deduplicated).toBe(true);
    expect(res.record).toEqual(existingRecord);
  });

  it('deduplicates Gmail ingestion by gmailMessageId', async () => {
    const existingMsg = { id: 'm1', gmailMessageId: 'msg-999' };
    const mockPrisma: any = {
      gmailMessage: { findUnique: jest.fn().mockResolvedValue(existingMsg) },
    };
    const svc = new GmailService(mockPrisma, {} as any, {} as any, { emitEvent: jest.fn() } as any);
    const res = await svc.ingestEmail(
      { gmailMessageId: 'msg-999', sender: 'a@b.com', subject: 'Test', bodyText: 'Hello' },
      { userId: 'u1' },
    );
    expect(res.deduplicated).toBe(true);
  });

  it('filters command centre KPIs, trend, and distributions by locationId and date', async () => {
    const mockPrisma: any = {
      employee: {
        count: jest.fn().mockImplementation(({ where }) => {
          if (where?.employmentStatus === 'ON_LEAVE') return Promise.resolve(5);
          return Promise.resolve(where?.locationId === 'loc-blr' ? 500 : 1000);
        }),
      },
      attendanceRecord: {
        count: jest.fn().mockResolvedValue(120),
        findMany: jest.fn().mockResolvedValue([
          { date: new Date('2026-12-16T00:00:00.000Z'), status: 'PRESENT' },
          { date: new Date('2026-12-16T00:00:00.000Z'), status: 'LATE' },
          { date: new Date('2026-12-17T00:00:00.000Z'), status: 'PRESENT' },
          { date: new Date('2026-12-17T00:00:00.000Z'), status: 'ABSENT' },
        ]),
      },
      leaveRequest: { count: jest.fn().mockResolvedValue(2) },
      attendanceException: { count: jest.fn().mockResolvedValue(68) },
      payrollException: { count: jest.fn().mockResolvedValue(1) },
      approval: {
        count: jest.fn().mockResolvedValue(2),
        findMany: jest.fn().mockResolvedValue([]),
      },
      hRCase: {
        count: jest.fn().mockResolvedValue(3),
        findMany: jest.fn().mockResolvedValue([]),
      },
      agentExecution: { count: jest.fn().mockResolvedValue(4) },
      department: {
        findMany: jest.fn().mockResolvedValue([
          { name: 'Engineering', _count: { employees: 300 } },
          { name: 'Sales', _count: { employees: 200 } },
        ]),
      },
      location: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'loc-blr', name: 'Bengaluru HQ', city: 'Bengaluru', country: 'India', _count: { employees: 500 } },
          { id: 'loc-mum', name: 'Mumbai Tech Hub', city: 'Mumbai', country: 'India', _count: { employees: 300 } },
        ]),
      },
      auditLog: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const svc = new DashboardService(mockPrisma, {} as any);
    const result = await svc.getCommandCentre({ locationId: 'loc-blr', date: '2026-12-17' });

    expect(result.filters).toEqual({
      locationId: 'loc-blr',
      date: '2026-12-17',
      periodLabel: '2026-12',
    });
    expect(result.kpis.totalEmployees).toBe(500);
    expect(result.kpis.presentToday).toBe(120);
    expect(result.kpis.absentToday).toBe(375);
    expect(result.locations).toHaveLength(2);
    expect(result.cityDistribution).toEqual([{ id: 'loc-blr', name: 'Bengaluru', count: 500 }]);
    expect(result.attendanceTrend).toHaveLength(14);
    expect(result.attendanceTrend[12]).toMatchObject({ isoDate: '2026-12-16', rate: 100, present: 2, total: 2, hasData: true });
    expect(result.attendanceTrend[13]).toMatchObject({ isoDate: '2026-12-17', rate: 50, present: 1, total: 2, hasData: true });
    expect(result.attendanceSummary.averageRate).toBe(75);
    expect(result.attendanceSummary.daysWithData).toBe(2);
    expect(result.attendanceSummary.recordsLoggedOnDate).toBe(2);

    expect(mockPrisma.attendanceRecord.count).toHaveBeenCalledWith({
      where: {
        date: new Date('2026-12-17T00:00:00.000Z'),
        status: { in: ['PRESENT', 'LATE'] },
        employee: { locationId: 'loc-blr' },
      },
    });
    expect(mockPrisma.payrollException.count).toHaveBeenCalledWith({
      where: {
        status: 'OPEN',
        employee: { locationId: 'loc-blr' },
        payrollRecord: { periodLabel: '2026-12' },
      },
    });
    expect(mockPrisma.attendanceException.count).toHaveBeenCalledWith({
      where: {
        status: 'OPEN',
        OR: [{ locationId: 'loc-blr' }, { employee: { locationId: 'loc-blr' } }],
      },
    });
  });

  it('rejects invalid date parameters on command centre endpoint', async () => {
    const svc = new DashboardService({} as any, {} as any);
    await expect(svc.getCommandCentre({ date: '17-12-2026' })).rejects.toThrow(BadRequestException);
    await expect(svc.getCommandCentre({ date: '2026-02-31' })).rejects.toThrow(BadRequestException);
  });
});
