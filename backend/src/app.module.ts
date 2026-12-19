import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './common/prisma.module';
import { AuditModule } from './audit/audit.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AuthModule } from './auth/auth.module';
import { EmployeesModule } from './employees/employees.module';
import { AttendanceModule } from './attendance/attendance.module';
import { LeaveModule } from './leave/leave.module';
import { PayrollModule } from './payroll/payroll.module';
import { ApprovalsModule } from './approvals/approvals.module';
import { AutopilotModule } from './autopilot/autopilot.module';
import { SherlockModule } from './sherlock/sherlock.module';
import { DigitalTwinModule } from './digital-twin/digital-twin.module';
import { GmailModule } from './gmail/gmail.module';
import { AutomationModule } from './automation/automation.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { QueueService } from './common/queue.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuditModule,
    NotificationsModule,
    AuthModule,
    EmployeesModule,
    AttendanceModule,
    LeaveModule,
    PayrollModule,
    ApprovalsModule,
    AutopilotModule,
    SherlockModule,
    DigitalTwinModule,
    GmailModule,
    AutomationModule,
    DashboardModule,
  ],
  providers: [QueueService],
})
export class AppModule {}
