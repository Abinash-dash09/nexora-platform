import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../common/jwt-auth.guard';
import { RolesGuard } from '../common/roles.guard';
import { Roles } from '../common/roles.decorator';
import { GmailService } from './gmail.service';

@Controller('gmail')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GmailController {
  constructor(private readonly gmailService: GmailService) {}

  @Get('status')
  async status() {
    return this.gmailService.getStatus();
  }

  @Get('auth-url')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async authUrl() {
    return this.gmailService.getAuthUrl();
  }

  @Get('callback')
  async callback(@Query('code') code: string) {
    return this.gmailService.handleOAuthCallback(code);
  }

  @Post('disconnect/:id')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN)
  async disconnect(@Param('id') id: string, @Req() req: any) {
    return this.gmailService.disconnect(id, req.user);
  }

  @Get('messages')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN, Role.DEPARTMENT_MANAGER)
  async messages(@Query('category') category?: string, @Query('status') status?: string) {
    return this.gmailService.listMessages(category, status);
  }

  @Post('demo/ingest')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async ingestDemo(@Body() body: any, @Req() req: any) {
    return this.gmailService.ingestEmail({ ...body, isDemoData: true }, req.user);
  }

  @Post('messages/:id/reply')
  @Roles(Role.SUPER_ADMIN, Role.HR_ADMIN, Role.PAYROLL_ADMIN)
  async reply(@Param('id') id: string, @Body() body: { replyText: string }, @Req() req: any) {
    return this.gmailService.authorizeAndSendReply(id, body.replyText, req.user);
  }
}
