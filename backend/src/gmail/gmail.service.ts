import { Injectable, NotFoundException } from '@nestjs/common';
import { CaseStatus, ExceptionSeverity } from '@prisma/client';
import { google } from 'googleapis';
import { PrismaService } from '../common/prisma.service';
import { AiClientService } from '../common/ai-client.service';
import { AuditService } from '../audit/audit.service';
import { EventsGateway } from '../common/events.gateway';

@Injectable()
export class GmailService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
    private readonly auditService: AuditService,
    private readonly events: EventsGateway,
  ) {}

  private isOAuthConfigured(): boolean {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  }

  async getStatus() {
    const account = await this.prisma.gmailAccount.findFirst({ orderBy: { updatedAt: 'desc' } });
    return {
      oauthConfigured: this.isOAuthConfigured(),
      account,
    };
  }

  getAuthUrl() {
    if (!this.isOAuthConfigured()) {
      return {
        configured: false,
        message: 'Google OAuth credentials not configured in .env. Use Demo Mode for email ingestion.',
        authUrl: null,
      };
    }
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3001/api/gmail/callback',
    );
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/gmail.readonly', 'https://www.googleapis.com/auth/userinfo.email'],
      prompt: 'consent',
    });
    return { configured: true, authUrl };
  }

  async handleOAuthCallback(code: string) {
    if (!this.isOAuthConfigured()) {
      return { status: 'NOT_CONFIGURED' };
    }
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET,
      process.env.GOOGLE_REDIRECT_URI,
    );
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const profile = await oauth2.userinfo.get();
    const email = profile.data.email || 'connected@gmail.com';

    const account = await this.prisma.gmailAccount.upsert({
      where: { email },
      update: {
        accessTokenEnc: tokens.access_token || null,
        refreshTokenEnc: tokens.refresh_token || null,
        status: 'CONNECTED',
        isDemoMode: false,
        lastSyncAt: new Date(),
      },
      create: {
        email,
        accessTokenEnc: tokens.access_token || null,
        refreshTokenEnc: tokens.refresh_token || null,
        status: 'CONNECTED',
        isDemoMode: false,
        lastSyncAt: new Date(),
      },
    });
    return account;
  }

  async disconnect(id: string, actor: any) {
    const updated = await this.prisma.gmailAccount.update({
      where: { id },
      data: { status: 'DISCONNECTED', accessTokenEnc: null, refreshTokenEnc: null },
    });
    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'GMAIL_DISCONNECTED',
      entityType: 'GmailAccount',
      entityId: id,
    });
    return updated;
  }

  async listMessages(category?: string, status?: string) {
    const where: any = {};
    if (category && category !== 'ALL') where.category = category;
    if (status && status !== 'ALL') where.status = status;

    return this.prisma.gmailMessage.findMany({
      where,
      include: {
        hrCase: {
          include: {
            employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
            assignedOwner: { select: { id: true, fullName: true, email: true } },
          },
        },
        thread: true,
      },
      orderBy: { receivedAt: 'desc' },
      take: 50,
    });
  }

  async ingestEmail(
    payload: { gmailMessageId?: string; gmailThreadId?: string; sender: string; subject: string; bodyText: string; isDemoData?: boolean },
    actor: any,
  ) {
    const msgId = payload.gmailMessageId || `demo-msg-${Date.now()}`;
    const threadIdStr = payload.gmailThreadId || `demo-thread-${Date.now()}`;

    // Idempotent deduplication check
    const existing = await this.prisma.gmailMessage.findUnique({ where: { gmailMessageId: msgId } });
    if (existing) {
      return { message: existing, deduplicated: true };
    }

    // Match employee by sender email if possible
    const matchedEmp = await this.prisma.employee.findFirst({
      where: { email: { equals: payload.sender.trim(), mode: 'insensitive' } },
      include: { department: true },
    });

    // Classify & extract via Python AI service (treating email body as untrusted input)
    const fallbackCategory = /salary|pay|deduction|slip/i.test(payload.subject + payload.bodyText)
      ? 'Payroll Issue'
      : /leave|vacation|pto|sick/i.test(payload.subject + payload.bodyText)
      ? 'Leave Request'
      : /clock|attendance|punch|biometric/i.test(payload.subject + payload.bodyText)
      ? 'Attendance Issue'
      : 'General HR Query';

    const aiRes = await this.aiClient.post(
      '/api/v1/gmail/classify',
      {
        sender: payload.sender,
        subject: payload.subject,
        bodyText: payload.bodyText.slice(0, 4000),
      },
      {
        category: fallbackCategory,
        priority: /urgent|asap|critical|missing/i.test(payload.subject + payload.bodyText) ? 'HIGH' : 'MEDIUM',
        summary: `${fallbackCategory} from ${payload.sender}: ${payload.subject}`,
        requestedAction: 'Review employee request and verify records',
        missingInformation: [],
        suggestedReply: `Thank you for contacting HR Operations. We have logged your ${fallbackCategory.toLowerCase()} and created a tracking case. An HR specialist will follow up shortly.`,
      },
    );

    const caseCount = await this.prisma.hRCase.count();
    const caseNumber = `NX-GML-${3001 + caseCount}`;
    const priorityEnum = aiRes.priority === 'CRITICAL' ? ExceptionSeverity.CRITICAL : aiRes.priority === 'HIGH' ? ExceptionSeverity.HIGH : ExceptionSeverity.MEDIUM;

    const hrCase = await this.prisma.hRCase.create({
      data: {
        caseNumber,
        title: `[Gmail] ${payload.subject}`,
        category: aiRes.category.toUpperCase().includes('PAYROLL') ? 'PAYROLL' : aiRes.category.toUpperCase().includes('LEAVE') ? 'LEAVE' : 'GMAIL_REQUEST',
        priority: priorityEnum,
        status: CaseStatus.OPEN,
        source: 'GMAIL',
        employeeId: matchedEmp?.id || null,
        departmentId: matchedEmp?.departmentId || null,
        assignedOwnerId: actor.userId,
        description: payload.bodyText.slice(0, 1000),
        aiSummary: aiRes.summary,
      },
    });

    const thread = await this.prisma.gmailThread.upsert({
      where: { gmailThreadId: threadIdStr },
      update: { lastMessageAt: new Date(), hrCaseId: hrCase.id },
      create: {
        gmailThreadId: threadIdStr,
        subject: payload.subject,
        participantEmail: payload.sender,
        lastMessageAt: new Date(),
        hrCaseId: hrCase.id,
      },
    });

    const msg = await this.prisma.gmailMessage.create({
      data: {
        gmailMessageId: msgId,
        threadId: thread.id,
        sender: payload.sender,
        recipient: 'hr-ops@nexora.io',
        subject: payload.subject,
        bodySnippet: payload.bodyText.slice(0, 140),
        bodyText: payload.bodyText,
        receivedAt: new Date(),
        category: aiRes.category,
        priority: aiRes.priority,
        aiSummary: aiRes.summary,
        extractedJson: {
          requestedAction: aiRes.requestedAction,
          missingInformation: aiRes.missingInformation,
          matchedEmployee: matchedEmp ? { id: matchedEmp.id, name: matchedEmp.fullName, code: matchedEmp.employeeCode } : null,
        },
        suggestedReply: aiRes.suggestedReply,
        status: 'CASE_CREATED',
        isDemoData: payload.isDemoData ?? !this.isOAuthConfigured(),
        hrCaseId: hrCase.id,
      },
      include: { hrCase: true },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'GMAIL_CASE_CREATED',
      entityType: 'GmailMessage',
      entityId: msg.id,
      hrCaseId: hrCase.id,
      newValueJson: { caseNumber, category: aiRes.category, isDemoData: msg.isDemoData },
    });

    this.events.emitEvent('gmail_ingested', { messageId: msg.id, caseNumber });
    return { message: msg, hrCase, deduplicated: false };
  }

  async authorizeAndSendReply(messageId: string, replyText: string, actor: any) {
    const msg = await this.prisma.gmailMessage.findUnique({ where: { id: messageId } });
    if (!msg) throw new NotFoundException('Gmail message not found');

    const updated = await this.prisma.gmailMessage.update({
      where: { id: messageId },
      data: { status: 'REPLIED', suggestedReply: replyText },
    });

    if (msg.hrCaseId) {
      await this.prisma.hRCase.update({
        where: { id: msg.hrCaseId },
        data: { status: CaseStatus.RESOLVED, resolvedAt: new Date(), resolutionNotes: `Authorized reply sent by ${actor.email}` },
      });
    }

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'GMAIL_REPLY_AUTHORIZED',
      entityType: 'GmailMessage',
      entityId: messageId,
      hrCaseId: msg.hrCaseId || undefined,
      reason: 'Human-authorized email response dispatched',
    });

    return updated;
  }
}
