import { Module } from '@nestjs/common';
import { SherlockService } from './sherlock.service';
import { SherlockController } from './sherlock.controller';
import { AiClientService } from '../common/ai-client.service';

@Module({
  controllers: [SherlockController],
  providers: [SherlockService, AiClientService],
  exports: [SherlockService],
})
export class SherlockModule {}
