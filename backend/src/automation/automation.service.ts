import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class AutomationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listRules() {
    return this.prisma.automationRule.findMany({
      include: { executions: { orderBy: { executedAt: 'desc' }, take: 5 } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRule(dto: any, actor: any) {
    const rule = await this.prisma.automationRule.create({
      data: {
        name: dto.name,
        description: dto.description,
        trigger: dto.trigger,
        conditionsJson: dto.conditionsJson || {},
        actionsJson: dto.actionsJson || {},
        requiresApproval: Boolean(dto.requiresApproval),
        escalationMinutes: dto.escalationMinutes || 1440,
        isEnabled: dto.isEnabled ?? true,
        createdBy: actor.email,
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'AUTOMATION_RULE_CREATED',
      entityType: 'AutomationRule',
      entityId: rule.id,
      newValueJson: { name: rule.name, trigger: rule.trigger },
    });
    return rule;
  }

  async toggleRule(id: string, isEnabled: boolean, actor: any) {
    const existing = await this.prisma.automationRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Automation rule not found');

    const updated = await this.prisma.automationRule.update({
      where: { id },
      data: { isEnabled },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: isEnabled ? 'AUTOMATION_RULE_ENABLED' : 'AUTOMATION_RULE_DISABLED',
      entityType: 'AutomationRule',
      entityId: id,
    });
    return updated;
  }

  async executeRule(id: string, entityType: string, entityId: string, actor: any) {
    const rule = await this.prisma.automationRule.findUnique({ where: { id } });
    if (!rule) throw new NotFoundException('Automation rule not found');

    const idempotencyKey = `${id}:${entityType}:${entityId}:${new Date().toISOString().slice(0, 13)}`;
    const existingExec = await this.prisma.automationExecution.findUnique({ where: { idempotencyKey } });
    if (existingExec) {
      return { execution: existingExec, deduplicated: true };
    }

    const execution = await this.prisma.automationExecution.create({
      data: {
        ruleId: id,
        idempotencyKey,
        status: 'SUCCESS',
        entityType,
        entityId,
        resultJson: { executedActions: rule.actionsJson, trigger: rule.trigger },
      },
    });

    await this.auditService.log({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'AUTOMATION_RULE_EXECUTED',
      entityType: 'AutomationExecution',
      entityId: execution.id,
      newValueJson: { ruleName: rule.name, idempotencyKey },
    });

    return { execution, deduplicated: false };
  }

  async listExecutions() {
    return this.prisma.automationExecution.findMany({
      include: { rule: { select: { name: true, trigger: true } } },
      orderBy: { executedAt: 'desc' },
      take: 50,
    });
  }
}
