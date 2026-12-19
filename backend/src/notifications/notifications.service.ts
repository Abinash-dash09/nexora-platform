import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { EventsGateway } from '../common/events.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsGateway,
  ) {}

  async create(data: {
    userId: string;
    title: string;
    message: string;
    type?: string;
    entityType?: string;
    entityId?: string;
  }) {
    const notif = await this.prisma.notification.create({ data });
    this.events.emitEvent('notification', notif);
    return notif;
  }

  async findForUser(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async markRead(id: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: { id, userId },
      data: { isRead: true },
    });
  }

  async markAllRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
  }
}
