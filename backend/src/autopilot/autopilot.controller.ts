import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { AutopilotService } from './autopilot.service';

@Controller('autopilot')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AutopilotController {
  constructor(private readonly autopilotService: AutopilotService) {}

  @Get('overview')
  async overview() {
    return this.autopilotService.getOverview();
  }

  @Patch('config')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async updateConfig(@Body() body: any, @Req() req: any) {
    return this.autopilotService.updateConfig(body, req.user);
  }

  @Post('monitor/run')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.DEPARTMENT_MANAGER)
  async runMonitoring(@Req() req: any) {
    return this.autopilotService.runMonitoringCycle(req.user);
  }

  @Post('cases/:id/respond')
  async respond(@Param('id') id: string, @Body() body: { responseText: string }, @Req() req: any) {
    return this.autopilotService.recordEmployeeResponse(id, body.responseText, req.user);
  }

  @Patch('cases/:id/resolve')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.DEPARTMENT_MANAGER, Role.PAYROLL_ADMIN)
  async resolve(@Param('id') id: string, @Body() body: { resolutionNotes?: string }, @Req() req: any) {
    return this.autopilotService.resolveCase(id, body.resolutionNotes || '', req.user);
  }
}
