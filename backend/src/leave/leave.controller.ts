import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { LeaveService } from './leave.service';

@Controller('leave')
@UseGuards(JwtAuthGuard, RolesGuard)
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  @Get('types')
  async types() {
    return this.leaveService.getTypes();
  }

  @Get('balances')
  async balances(@Req() req: any, @Query('employeeId') employeeId?: string) {
    return this.leaveService.getBalances(employeeId || req.user.employeeId);
  }

  @Get('requests')
  async requests(@Query('status') status?: string, @Req() req?: any) {
    return this.leaveService.listRequests(req.user, status);
  }

  @Post('apply')
  async apply(@Body() body: any, @Req() req: any) {
    return this.leaveService.applyLeave(body, req.user);
  }

  @Patch('requests/:id/decide')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.DEPARTMENT_MANAGER)
  async decide(@Param('id') id: string, @Body() body: { decision: 'APPROVED' | 'REJECTED'; reason?: string }, @Req() req: any) {
    return this.leaveService.decide(id, body.decision, body.reason, req.user);
  }
}
