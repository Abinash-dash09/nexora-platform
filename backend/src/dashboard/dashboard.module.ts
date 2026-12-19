import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';
import { AiClientService } from '../common/ai-client.service';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, AiClientService],
  exports: [DashboardService],
})
export class DashboardModule {}
