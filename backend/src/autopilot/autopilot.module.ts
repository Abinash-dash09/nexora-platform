import { Module } from '@nestjs/common';
import { AutopilotService } from './autopilot.service';
import { AutopilotController } from './autopilot.controller';
import { AiClientService } from '../common/ai-client.service';

@Module({
  controllers: [AutopilotController],
  providers: [AutopilotService, AiClientService],
  exports: [AutopilotService],
})
export class AutopilotModule {}
