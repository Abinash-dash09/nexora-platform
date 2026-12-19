import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { EventsGateway } from './events.gateway';

@Global()
@Module({
  providers: [PrismaService, EventsGateway],
  exports: [PrismaService, EventsGateway],
})
export class PrismaModule {}
