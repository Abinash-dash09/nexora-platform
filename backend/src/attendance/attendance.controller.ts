import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { AttendanceService } from './attendance.service';

@Controller('attendance')
@UseGuards(JwtAuthGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('records')
  async records(@Query('limit') limit?: string, @Req() req?: any) {
    return this.attendanceService.listRecords(req.user, limit ? parseInt(limit, 10) : 50);
  }

  @Get('exceptions')
  async exceptions(@Query('status') status?: string) {
    return this.attendanceService.listExceptions(status);
  }

  @Post('clock-in')
  async clockIn(@Body() body: any, @Req() req: any) {
    return this.attendanceService.clockIn(body.employeeId || req.user.employeeId, body, req.user);
  }

  @Post('clock-out')
  async clockOut(@Body() body: any, @Req() req: any) {
    return this.attendanceService.clockOut(body.employeeId || req.user.employeeId, req.user);
  }

  @Post('sync')
  async syncOffline(@Body() body: { events: any[] }, @Req() req: any) {
    return this.attendanceService.syncOfflineBatch(req.user.employeeId, body.events || [], req.user);
  }

  @Post('demo/missing-clock-out')
  async demoMissingClockOut(@Body() body: { employeeId?: string }, @Req() req: any) {
    return this.attendanceService.createMissingClockOutDemo(body.employeeId || req.user.employeeId, req.user);
  }
}
