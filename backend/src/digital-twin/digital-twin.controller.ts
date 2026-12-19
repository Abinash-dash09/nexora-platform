import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { DigitalTwinService, RunSimulationDto } from './digital-twin.service';

@Controller('digital-twin')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DigitalTwinController {
  constructor(private readonly digitalTwinService: DigitalTwinService) {}

  @Get('simulations')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async list() {
    return this.digitalTwinService.listSimulations();
  }

  @Post('simulate')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async simulate(@Body() body: RunSimulationDto, @Req() req: any) {
    return this.digitalTwinService.runSimulation(body, req.user);
  }

  @Post('simulations/:id/submit')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async submit(@Param('id') id: string, @Req() req: any) {
    return this.digitalTwinService.submitForReview(id, req.user);
  }
}
