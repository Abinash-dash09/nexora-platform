import { PrismaClient, Role, EmploymentStatus, EmploymentType, AttendanceStatus, ExceptionSeverity, CaseStatus, ApprovalStatus, AutonomyLevel } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const FIRST_NAMES = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Sai', 'Reyansh', 'Ayaan', 'Krishna', 'Ishaan',
  'Diya', 'Ananya', 'Aadhya', 'Pari', 'Saanvi', 'Myra', 'Ira', 'Anvi', 'Riya', 'Kavya',
  'Rohan', 'Karan', 'Vikram', 'Neha', 'Pooja', 'Sneha', 'Rahul', 'Siddharth', 'Meera', 'Tanvi',
  'Nikhil', 'Pranav', 'Shreya', 'Aditi', 'Dev', 'Kabir', 'Tara', 'Zoya', 'Manish', 'Swati'
];

const LAST_NAMES = [
  'Sharma', 'Verma', 'Patel', 'Reddy', 'Nair', 'Iyer', 'Gupta', 'Mehta', 'Kapoor', 'Joshi',
  'Kulkarni', 'Deshmukh', 'Rao', 'Menon', 'Sinha', 'Bose', 'Das', 'Malhotra', 'Chopra', 'Bhat'
];

const DESIGNATIONS: Record<string, string[]> = {
  ENG: ['Software Engineer', 'Senior Software Engineer', 'Staff Engineer', 'QA Engineer', 'DevOps Engineer'],
  PRD: ['Product Manager', 'Senior Product Manager', 'Product Designer', 'UX Researcher'],
  POP: ['HR Specialist', 'Talent Acquisition Lead', 'People Partner', 'HR Operations Analyst'],
  FIN: ['Payroll Specialist', 'Finance Analyst', 'Senior Accountant', 'Compensation Analyst'],
  CUS: ['Customer Success Manager', 'Support Specialist', 'Implementation Lead'],
  SLS: ['Account Executive', 'Sales Development Rep', 'Enterprise Sales Manager']
};

async function main() {
  console.log('Seeding NEXORA database...');

  // 1. Locations
  const locations = await Promise.all([
    prisma.location.upsert({
      where: { name: 'Bengaluru HQ' },
      update: {},
      create: {
        name: 'Bengaluru HQ',
        city: 'Bengaluru',
        country: 'India',
        timezone: 'Asia/Kolkata',
        biometricDevices: ['BIO-BLR-01', 'BIO-BLR-02', 'BIO-BLR-03', 'BIO-BLR-04']
      }
    }),
    prisma.location.upsert({
      where: { name: 'Mumbai Tech Hub' },
      update: {},
      create: {
        name: 'Mumbai Tech Hub',
        city: 'Mumbai',
        country: 'India',
        timezone: 'Asia/Kolkata',
        biometricDevices: ['BIO-MUM-01', 'BIO-MUM-02']
      }
    }),
    prisma.location.upsert({
      where: { name: 'Hyderabad Operations' },
      update: {},
      create: {
        name: 'Hyderabad Operations',
        city: 'Hyderabad',
        country: 'India',
        timezone: 'Asia/Kolkata',
        biometricDevices: ['BIO-HYD-01', 'BIO-HYD-02']
      }
    })
  ]);

  // 2. Departments
  const deptDefs = [
    { name: 'Engineering', code: 'ENG' },
    { name: 'Product & Design', code: 'PRD' },
    { name: 'People Operations', code: 'POP' },
    { name: 'Finance & Payroll', code: 'FIN' },
    { name: 'Customer Success', code: 'CUS' },
    { name: 'Enterprise Sales', code: 'SLS' }
  ];
  const departments = await Promise.all(
    deptDefs.map((d) =>
      prisma.department.upsert({
        where: { code: d.code },
        update: {},
        create: d
      })
    )
  );

  // 3. Shifts
  const shifts = await Promise.all([
    prisma.shift.upsert({
      where: { name: 'General Day Shift' },
      update: {},
      create: { name: 'General Day Shift', startTime: '09:00', endTime: '18:00', graceMinutes: 15, lateThresholdMinutes: 15 }
    }),
    prisma.shift.upsert({
      where: { name: 'Early Operations Shift' },
      update: {},
      create: { name: 'Early Operations Shift', startTime: '07:30', endTime: '16:30', graceMinutes: 15, lateThresholdMinutes: 15 }
    }),
    prisma.shift.upsert({
      where: { name: 'Late Global Shift' },
      update: {},
      create: { name: 'Late Global Shift', startTime: '13:00', endTime: '22:00', graceMinutes: 15, lateThresholdMinutes: 15 }
    })
  ]);

  // 4. Create 1,000 synthetic employees if not already seeded
  const existingEmpCount = await prisma.employee.count();
  if (existingEmpCount < 1000) {
    console.log('Creating 1,000 fictional employees...');
    const empBatch = [];
    for (let i = 1; i <= 1000; i++) {
      const fn = FIRST_NAMES[(i * 7) % FIRST_NAMES.length];
      const ln = LAST_NAMES[(i * 13) % LAST_NAMES.length];
      const dept = departments[i % departments.length];
      const loc = locations[i % 10 < 5 ? 0 : i % 10 < 8 ? 1 : 2]; // ~50% BLR, 30% MUM, 20% HYD
      const shift = shifts[i % shifts.length];
      const desigList = DESIGNATIONS[dept.code] || ['Specialist'];
      const desig = desigList[i % desigList.length];
      const baseSalary = 55000 + ((i % 25) * 4500);
      const hra = Math.round(baseSalary * 0.4);
      const allowances = Math.round(baseSalary * 0.15);
      const standardDeduction = Math.round(baseSalary * 0.12);

      empBatch.push({
        employeeCode: `NX-${String(i).padStart(4, '0')}`,
        fullName: `${fn} ${ln}`,
        email: `emp${i}.${fn.toLowerCase()}.${ln.toLowerCase()}@nexora-demo.io`,
        phone: `+91-98${String(10000000 + i).slice(0, 8)}`,
        designation: desig,
        departmentId: dept.id,
        locationId: loc.id,
        shiftId: shift.id,
        joiningDate: new Date(2023 + (i % 3), i % 12, (i % 28) + 1),
        employmentStatus: i % 40 === 0 ? EmploymentStatus.ON_LEAVE : EmploymentStatus.ACTIVE,
        employmentType: i % 15 === 0 ? EmploymentType.CONTRACT : EmploymentType.FULL_TIME,
        baseSalary,
        hra,
        allowances,
        standardDeduction
      });
    }
    await prisma.employee.createMany({ data: empBatch, skipDuplicates: true });
  }

  const allEmployees = await prisma.employee.findMany({ orderBy: { employeeCode: 'asc' } });
  const engDept = departments.find((d) => d.code === 'ENG')!;
  const popDept = departments.find((d) => d.code === 'POP')!;
  const finDept = departments.find((d) => d.code === 'FIN')!;
  const blrLoc = locations[0];

  // Assign a manager to engineering employees
  const managerEmp = allEmployees.find((e) => e.departmentId === engDept.id) || allEmployees[0];
  const demoEmployee = allEmployees.find((e) => e.id !== managerEmp.id && e.departmentId === engDept.id) || allEmployees[1];
  const hrEmp = allEmployees.find((e) => e.departmentId === popDept.id) || allEmployees[2];
  const payrollEmp = allEmployees.find((e) => e.departmentId === finDept.id) || allEmployees[3];

  await prisma.employee.update({
    where: { id: demoEmployee.id },
    data: { managerId: managerEmp.id }
  });

  // 5. Users (5 Roles)
  const passwordHash = await bcrypt.hash('Nexora@2026', 10);
  const userSeeds = [
    { email: 'superadmin@nexora.io', fullName: 'Vikramaditya Rao (Super Admin)', role: Role.SUPER_ADMIN, employeeId: allEmployees[0].id },
    { email: 'hr@nexora.io', fullName: 'Ananya Sharma (HR Admin)', role: Role.HR_ADMIN, employeeId: hrEmp.id },
    { email: 'payroll@nexora.io', fullName: 'Siddharth Mehta (Payroll Admin)', role: Role.PAYROLL_ADMIN, employeeId: payrollEmp.id },
    { email: 'manager@nexora.io', fullName: `${managerEmp.fullName} (Eng Manager)`, role: Role.DEPARTMENT_MANAGER, employeeId: managerEmp.id },
    { email: 'employee@nexora.io', fullName: `${demoEmployee.fullName} (Employee)`, role: Role.EMPLOYEE, employeeId: demoEmployee.id }
  ];

  const users: Record<string, any> = {};
  for (const u of userSeeds) {
    users[u.role] = await prisma.user.upsert({
      where: { email: u.email },
      update: { passwordHash, role: u.role, employeeId: u.employeeId },
      create: { email: u.email, fullName: u.fullName, passwordHash, role: u.role, employeeId: u.employeeId }
    });
  }

  // 6. Leave Types & Balances
  const leaveTypeDefs = [
    { name: 'Annual Leave', code: 'AL', annualQuota: 18, requiresHrApproval: false, isPaid: true },
    { name: 'Sick Leave', code: 'SL', annualQuota: 12, requiresHrApproval: false, isPaid: true },
    { name: 'Casual Leave', code: 'CL', annualQuota: 8, requiresHrApproval: false, isPaid: true },
    { name: 'Parental Leave', code: 'PL', annualQuota: 90, requiresHrApproval: true, isPaid: true }
  ];
  const leaveTypes = await Promise.all(
    leaveTypeDefs.map((lt) =>
      prisma.leaveType.upsert({ where: { code: lt.code }, update: {}, create: lt })
    )
  );

  // Seed leave balances for first 100 employees + demo users
  const balanceTargetIds = Array.from(new Set([
    ...allEmployees.slice(0, 100).map((e) => e.id),
    demoEmployee.id,
    managerEmp.id,
    hrEmp.id,
    payrollEmp.id
  ]));

  const balanceBatch = [];
  for (const empId of balanceTargetIds) {
    for (const lt of leaveTypes) {
      balanceBatch.push({
        employeeId: empId,
        leaveTypeId: lt.id,
        year: 2026,
        allocated: lt.annualQuota,
        used: lt.code === 'AL' ? 3 : 1,
        pending: 0,
        available: lt.annualQuota - (lt.code === 'AL' ? 3 : 1)
      });
    }
  }
  await prisma.leaveBalance.createMany({ data: balanceBatch, skipDuplicates: true });

  // 7. Attendance Records (today & yesterday) + Exceptions
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);

  const existingAtt = await prisma.attendanceRecord.count();
  if (existingAtt === 0) {
    const attBatch = [];
    for (let i = 0; i < 200; i++) {
      const emp = allEmployees[i];
      const isLate = i % 9 === 0;
      const isMissingOut = i === 1 || i % 35 === 0;
      const clockIn = new Date(today);
      clockIn.setUTCHours(isLate ? 4 : 3, isLate ? 45 : 30, 0, 0); // IST offset approx
      const clockOut = isMissingOut ? null : new Date(today.getTime() + 9 * 3600 * 1000);

      attBatch.push({
        employeeId: emp.id,
        date: today,
        clockIn,
        clockOut,
        status: isMissingOut ? AttendanceStatus.MISSING_CLOCK_OUT : isLate ? AttendanceStatus.LATE : AttendanceStatus.PRESENT,
        source: i % 5 === 0 ? 'BIOMETRIC' : 'WEB',
        deviceId: i % 5 === 0 ? 'BIO-BLR-01' : null,
        lateMinutes: isLate ? 28 : 0,
        overtimeMinutes: i % 11 === 0 ? 65 : 0
      });
    }
    await prisma.attendanceRecord.createMany({ data: attBatch, skipDuplicates: true });
  }

  // 8. Sherlock Demo Pattern: 68 employees at Bengaluru HQ affected by BIO-BLR-04 sync failure
  const existingExceptions = await prisma.attendanceException.count();
  if (existingExceptions === 0) {
    const blrEmployees = allEmployees.filter((e) => e.locationId === blrLoc.id).slice(0, 68);
    const sherlockExBatch = blrEmployees.map((emp) => ({
      employeeId: emp.id,
      type: 'DEVICE_SYNC_FAILURE',
      severity: ExceptionSeverity.HIGH,
      status: 'OPEN',
      deviceId: 'BIO-BLR-04',
      locationId: blrLoc.id,
      description: `Biometric terminal BIO-BLR-04 failed to upload punch log for ${emp.fullName} (${emp.employeeCode}) at Bengaluru HQ.`
    }));
    await prisma.attendanceException.createMany({ data: sherlockExBatch });

    // Plus a few Missing Clock-Out & Late Arrival exceptions
    await prisma.attendanceException.createMany({
      data: [
        {
          employeeId: demoEmployee.id,
          type: 'MISSING_CLOCK_OUT',
          severity: ExceptionSeverity.MEDIUM,
          status: 'OPEN',
          locationId: demoEmployee.locationId,
          description: `Missing clock-out detected for ${demoEmployee.fullName} on ${yesterday.toISOString().slice(0, 10)}.`
        },
        {
          employeeId: allEmployees[5].id,
          type: 'DUPLICATE_EVENT',
          severity: ExceptionSeverity.LOW,
          status: 'OPEN',
          deviceId: 'BIO-MUM-01',
          locationId: locations[1].id,
          description: `Duplicate clock-in event received within 45 seconds from device BIO-MUM-01.`
        }
      ]
    });
  }

  // 9. Leave Requests & Approvals
  const existingLeaves = await prisma.leaveRequest.count();
  if (existingLeaves === 0) {
    const lr1 = await prisma.leaveRequest.create({
      data: {
        employeeId: demoEmployee.id,
        leaveTypeId: leaveTypes[0].id,
        startDate: new Date('2026-12-24'),
        endDate: new Date('2026-12-26'),
        daysCount: 3,
        reason: 'Year-end family travel',
        status: ApprovalStatus.PENDING
      }
    });
    const lr2 = await prisma.leaveRequest.create({
      data: {
        employeeId: allEmployees[8].id,
        leaveTypeId: leaveTypes[1].id,
        startDate: new Date('2026-12-18'),
        endDate: new Date('2026-12-19'),
        daysCount: 2,
        reason: 'Medical checkup and recovery',
        status: ApprovalStatus.PENDING
      }
    });

    await prisma.approval.createMany({
      data: [
        {
          requestType: 'LEAVE',
          entityType: 'LeaveRequest',
          entityId: lr1.id,
          requesterId: users[Role.EMPLOYEE].id,
          relatedEmployeeId: demoEmployee.id,
          assignedApproverId: users[Role.DEPARTMENT_MANAGER].id,
          priority: ExceptionSeverity.MEDIUM,
          status: ApprovalStatus.PENDING,
          description: `${demoEmployee.fullName} requested 3 days of Annual Leave (Dec 24 - Dec 26, 2026).`,
          evidenceJson: { availableBalance: 15, overlappingTeamLeaves: 1 }
        },
        {
          requestType: 'LEAVE',
          entityType: 'LeaveRequest',
          entityId: lr2.id,
          relatedEmployeeId: allEmployees[8].id,
          assignedApproverId: users[Role.HR_ADMIN].id,
          priority: ExceptionSeverity.HIGH,
          status: ApprovalStatus.PENDING,
          description: `${allEmployees[8].fullName} requested 2 days of Sick Leave.`,
          evidenceJson: { availableBalance: 11 }
        }
      ]
    });
  }

  // 10. Payroll Records & Exceptions (Period 2026-12)
  const existingPayroll = await prisma.payrollRecord.count();
  if (existingPayroll === 0) {
    const periodStart = new Date('2026-12-01');
    const periodEnd = new Date('2026-12-31');
    const sampleEmps = allEmployees.slice(0, 60);

    for (let idx = 0; idx < sampleEmps.length; idx++) {
      const emp = sampleEmps[idx];
      const gross = Number(emp.baseSalary) + Number(emp.hra) + Number(emp.allowances);
      const ded = Number(emp.standardDeduction);
      const anomaly = idx === 2 ? 18500 : 0; // Unexpected salary spike on emp[2]
      const net = gross - ded + anomaly;
      const isFlagged = idx === 2 || idx === 7 || idx === 12;

      const pr = await prisma.payrollRecord.create({
        data: {
          employeeId: emp.id,
          periodStart,
          periodEnd,
          periodLabel: '2026-12',
          grossSalary: gross + anomaly,
          totalDeductions: ded,
          overtimePay: idx % 5 === 0 ? 2400 : 0,
          netSalary: net,
          status: isFlagged ? 'FLAGGED' : 'VALIDATED',
          validatedAt: new Date()
        }
      });

      if (idx === 2) {
        await prisma.payrollException.create({
          data: {
            payrollRecordId: pr.id,
            employeeId: emp.id,
            type: 'UNEXPECTED_SALARY_CHANGE',
            severity: ExceptionSeverity.CRITICAL,
            description: `Gross salary jumped by 18,500 compared to prior month without an approved compensation revision.`,
            expectedValue: String(gross),
            actualValue: String(gross + anomaly),
            status: 'OPEN'
          }
        });
      } else if (idx === 7) {
        await prisma.payrollException.create({
          data: {
            payrollRecordId: pr.id,
            employeeId: emp.id,
            type: 'MISSING_ATTENDANCE',
            severity: ExceptionSeverity.HIGH,
            description: `3 unresolved attendance exceptions found in pay period 2026-12.`,
            expectedValue: '0 unresolved exceptions',
            actualValue: '3 unresolved exceptions',
            status: 'OPEN'
          }
        });
      }
    }
  }

  // 11. Agent Configuration & Initial Autopilot Cases
  await prisma.agentConfiguration.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      autonomyLevel: AutonomyLevel.LEVEL_2_ASSIST,
      monitoringEnabled: true,
      autoRemindEnabled: true,
      escalationHours: 24,
      enabledWorkflowsJson: {
        missingClockOut: true,
        leaveReminder: true,
        payrollCheck: true,
        gmailTriage: true
      }
    }
  });

  const existingCases = await prisma.hRCase.count();
  if (existingCases === 0) {
    const c1 = await prisma.hRCase.create({
      data: {
        caseNumber: 'NX-CASE-1001',
        title: `Missing Clock-Out Investigation: ${demoEmployee.fullName}`,
        category: 'ATTENDANCE',
        priority: ExceptionSeverity.MEDIUM,
        status: CaseStatus.AWAITING_RESPONSE,
        source: 'AUTOPILOT',
        employeeId: demoEmployee.id,
        departmentId: demoEmployee.departmentId,
        assignedOwnerId: users[Role.HR_ADMIN].id,
        description: 'Employee clocked in at 09:04 AM but no clock-out punch was recorded by shift end.',
        aiSummary: 'Autopilot checked shift schedule (09:00-18:00) and verified no approved half-day leave exists. Clarification draft prepared for employee.'
      }
    });

    const inv1 = await prisma.investigation.create({
      data: {
        hrCaseId: c1.id,
        agentName: 'InvestigationAgent',
        status: 'COMPLETED',
        rootCause: 'Unrecorded shift exit — no approved leave or device outage detected for employee.',
        confidence: 0.89,
        summary: 'Verified employee shift (General Day Shift 09:00-18:00), confirmed active clock-in at 09:04, and confirmed zero overlapping leave requests.',
        actionPlanJson: [
          'Send polite clarification request to employee',
          'Await employee confirmation of actual departure time',
          'Route to Department Manager for authorized attendance correction'
        ],
        suggestedMessage: `Hi ${demoEmployee.fullName}, NEXORA Autopilot noticed a missing clock-out on your attendance log for yesterday. Could you please confirm your departure time so your manager can review and update your record?`,
        completedAt: new Date()
      }
    });

    await prisma.investigationEvidence.createMany({
      data: [
        {
          investigationId: inv1.id,
          evidenceType: 'CONFIRMED_DATA',
          source: 'AttendanceRecord',
          title: 'Shift & Clock-In Verified',
          detailsJson: { shift: 'General Day Shift', clockIn: '09:04:12', clockOut: null },
          isConfirmed: true
        },
        {
          investigationId: inv1.id,
          evidenceType: 'CONFIRMED_DATA',
          source: 'LeaveRequest',
          title: 'No Overlapping Leave Found',
          detailsJson: { approvedLeavesOnDate: 0 },
          isConfirmed: true
        }
      ]
    });

    await prisma.agentExecution.create({
      data: {
        agentRole: 'INVESTIGATION',
        workflowName: 'MissingClockOutWorkflow',
        hrCaseId: c1.id,
        autonomyLevel: AutonomyLevel.LEVEL_2_ASSIST,
        status: 'COMPLETED',
        requiresApproval: false,
        outputJson: { caseNumber: 'NX-CASE-1001', confidence: 0.89 }
      }
    });
  }

  // 12. Automation Rules
  const existingRules = await prisma.automationRule.count();
  if (existingRules === 0) {
    await prisma.automationRule.createMany({
      data: [
        {
          name: 'Missing Clock-Out Clarification',
          description: 'Automatically open an Autopilot investigation and send a clarification reminder when a clock-out is missing.',
          trigger: 'ATTENDANCE_EXCEPTION_CREATED',
          conditionsJson: { exceptionType: 'MISSING_CLOCK_OUT', graceHours: 2 },
          actionsJson: { createCase: true, sendReminder: true, escalateAfterHours: 24 },
          requiresApproval: false,
          escalationMinutes: 1440,
          isEnabled: true
        },
        {
          name: 'Pending Leave Approval Escalation',
          description: 'Remind department manager if a leave request remains pending for more than 24 hours.',
          trigger: 'LEAVE_PENDING',
          conditionsJson: { pendingHoursGreaterThan: 24 },
          actionsJson: { notifyManager: true, escalateToHrAfterHours: 48 },
          requiresApproval: false,
          escalationMinutes: 2880,
          isEnabled: true
        },
        {
          name: 'Critical Payroll Anomaly Alert',
          description: 'Immediately notify Payroll Admin and create a high-priority approval item for unexpected salary changes.',
          trigger: 'PAYROLL_EXCEPTION',
          conditionsJson: { severity: 'CRITICAL' },
          actionsJson: { notifyPayrollAdmin: true, blockAutoApproval: true },
          requiresApproval: true,
          escalationMinutes: 240,
          isEnabled: true
        }
      ]
    });
  }

  // 13. Policy Documents (for HR Intelligence RAG)
  const policies = [
    {
      title: 'NEXORA Attendance & Punctuality Policy 2026',
      category: 'ATTENDANCE',
      version: '2.1',
      content: 'Employees are assigned a standard 9-hour shift including breaks with a 15-minute grace period. More than 3 late arrivals in a calendar month without prior manager approval triggers a half-day leave deduction or attendance review. Missing clock-outs must be clarified within 24 hours and approved by the reporting manager.'
    },
    {
      title: 'NEXORA Leave & Time-Off Policy 2026',
      category: 'LEAVE',
      version: '3.0',
      content: 'Full-time employees receive 18 Annual Leaves, 12 Sick Leaves, and 8 Casual Leaves per calendar year. Leaves up to 3 days require Department Manager approval. Parental Leave and extended leaves exceeding 5 consecutive days require both Manager and HR Admin approval.'
    },
    {
      title: 'NEXORA Payroll & Overtime Policy 2026',
      category: 'PAYROLL',
      version: '1.4',
      content: 'Payroll is processed monthly on the last working day. Pre-approved overtime beyond shift hours is compensated at 1.5x hourly base rate. Any salary variance exceeding 5% without an approved compensation letter is automatically flagged by Payroll Intelligence for Payroll Admin sign-off.'
    }
  ];

  for (const p of policies) {
    await prisma.policyDocument.upsert({
      where: { title: p.title },
      update: { content: p.content, version: p.version },
      create: {
        ...p,
        chunksJson: p.content.split('. ').map((c, idx) => ({ chunkIndex: idx, text: c.trim() }))
      }
    });
  }

  // 14. Demo Gmail Account & Sample Message
  await prisma.gmailAccount.upsert({
    where: { email: 'hr-ops-demo@nexora.io' },
    update: {},
    create: {
      email: 'hr-ops-demo@nexora.io',
      status: 'DEMO_MODE',
      isDemoMode: true,
      lastSyncAt: new Date()
    }
  });

  // 15. Initial Audit Log
  const existingAudits = await prisma.auditLog.count();
  if (existingAudits === 0) {
    await prisma.auditLog.create({
      data: {
        actorEmail: 'system@nexora.io',
        actorRole: 'SYSTEM',
        action: 'SEED_DATABASE',
        entityType: 'System',
        entityId: 'nexora-init',
        reason: 'Initialized NEXORA synthetic workforce dataset (1,000 employees, 3 locations, 6 departments).'
      }
    });
  }

  console.log('NEXORA database seed completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
