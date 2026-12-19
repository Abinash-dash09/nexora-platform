import { Module } from '@nestjs/common';
import { GmailService } from './gmail.service';
import { GmailController } from './gmail.controller';
import { AiClientService } from '../common/ai-client.service';

@Module({
  controllers: [GmailController],
  providers: [GmailService, AiClientService],
  exports: [GmailService],
})
export class GmailModule {}
