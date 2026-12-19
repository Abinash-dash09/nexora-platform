import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { ApprovalStatus, Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { ApprovalsService } from './approvals.service';

@Controller('approvals')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get()
  async list(@Query('status') status?: string, @Req() req?: any) {
    return this.approvalsService.findAll(status, req.user);
  }

  @Patch(':id/decide')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN, Role.DEPARTMENT_MANAGER)
  async decide(
    @Param('id') id: string,
    @Body() body: { status: ApprovalStatus; note?: string },
    @Req() req: any,
  ) {
    return this.approvalsService.decide(id, body.status, body.note, req.user);
  }
}
