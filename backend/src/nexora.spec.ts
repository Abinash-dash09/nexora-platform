import { Role } from '@prisma/client';
import { EmployeesService } from './employees/employees.service';
import { DigitalTwinService } from './digital-twin/digital-twin.service';
import { AttendanceService } from './attendance/attendance.service';
import { GmailService } from './gmail/gmail.service';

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
});
