import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('health')
  async health() {
    return this.dashboardService.getSystemHealth();
  }

  @Get('command-centre')
  @UseGuards(JwtAuthGuard)
  async commandCentre() {
    return this.dashboardService.getCommandCentre();
  }

  @Post('intelligence/ask')
  @UseGuards(JwtAuthGuard)
  async askIntelligence(@Body() body: { question: string }, @Req() req: any) {
    return this.dashboardService.queryIntelligence(body.question, req.user);
  }

  @Get('reports')
  @UseGuards(JwtAuthGuard)
  async reports() {
    return this.dashboardService.getReports();
  }
}
