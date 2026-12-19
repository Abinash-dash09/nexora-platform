import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { SherlockService } from './sherlock.service';

@Controller('sherlock')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SherlockController {
  constructor(private readonly sherlockService: SherlockService) {}

  @Get('patterns')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.DEPARTMENT_MANAGER, Role.PAYROLL_ADMIN)
  async patterns() {
    return this.sherlockService.analyzePatterns();
  }

  @Post('create-case')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.DEPARTMENT_MANAGER)
  async createCase(@Body() body: any, @Req() req: any) {
    return this.sherlockService.createCaseFromPattern(body, req.user);
  }
}
