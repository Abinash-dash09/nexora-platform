import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { AutomationService } from './automation.service';

@Controller('automation')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AutomationController {
  constructor(private readonly automationService: AutomationService) {}

  @Get('rules')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async rules() {
    return this.automationService.listRules();
  }

  @Get('executions')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async executions() {
    return this.automationService.listExecutions();
  }

  @Post('rules')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async create(@Body() body: any, @Req() req: any) {
    return this.automationService.createRule(body, req.user);
  }

  @Patch('rules/:id/toggle')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async toggle(@Param('id') id: string, @Body() body: { isEnabled: boolean }, @Req() req: any) {
    return this.automationService.toggleRule(id, body.isEnabled, req.user);
  }

  @Post('rules/:id/execute')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async execute(@Param('id') id: string, @Body() body: { entityType?: string; entityId?: string }, @Req() req: any) {
    return this.automationService.executeRule(id, body.entityType || 'ManualTrigger', body.entityId || 'manual', req.user);
  }
}
