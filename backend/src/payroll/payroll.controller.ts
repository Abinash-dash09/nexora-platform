import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { PayrollService } from './payroll.service';

@Controller('payroll')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PayrollController {
  constructor(private readonly payrollService: PayrollService) {}

  @Get('summary')
  @Roles(Role.SUPER_ADMIN, Role.PAYROLL_ADMIN, Role.HR_ADMIN)
  async summary(@Query('period') period?: string) {
    return this.payrollService.getSummary(period || '2026-12');
  }

  @Get('records')
  async records(@Query('period') period?: string, @Req() req?: any) {
    return this.payrollService.listRecords(req.user, period || '2026-12');
  }

  @Get('exceptions')
  @Roles(Role.SUPER_ADMIN, Role.PAYROLL_ADMIN, Role.HR_ADMIN)
  async exceptions(@Req() req: any) {
    return this.payrollService.listExceptions(req.user);
  }

  @Patch('records/:id/approve')
  @Roles(Role.SUPER_ADMIN, Role.PAYROLL_ADMIN)
  async approve(@Param('id') id: string, @Req() req: any) {
    return this.payrollService.approveRecord(id, req.user);
  }

  @Patch('exceptions/:id/resolve')
  @Roles(Role.SUPER_ADMIN, Role.PAYROLL_ADMIN)
  async resolveException(@Param('id') id: string, @Body() body: { note?: string }, @Req() req: any) {
    return this.payrollService.resolveException(id, body.note || '', req.user);
  }
}
