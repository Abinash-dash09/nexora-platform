import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';

@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private connection: IORedis | null = null;
  private hrQueue: Queue | null = null;
  private redisAvailable = false;

  async onModuleInit() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    try {
      this.connection = new IORedis(redisUrl, {
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
        lazyConnect: true,
      });
      this.connection.on('error', (err) => {
        if (this.redisAvailable) {
          this.logger.warn(`Redis connection error: ${err.message}`);
        }
        this.redisAvailable = false;
      });
      await this.connection.connect();
      this.redisAvailable = true;
      this.hrQueue = new Queue('nexora-hr-ops', { connection: this.connection as any });
      this.logger.log('Connected to Redis & initialized BullMQ queue');
    } catch {
      this.redisAvailable = false;
      this.logger.warn('Redis unavailable; BullMQ background jobs will run in local synchronous fallback mode');
    }
  }

  async enqueue(jobName: string, data: Record<string, unknown>) {
    if (this.redisAvailable && this.hrQueue) {
      return this.hrQueue.add(jobName, data, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
    }
    return { id: `local-${Date.now()}`, name: jobName, mode: 'synchronous-fallback' };
  }

  isRedisConnected(): boolean {
    return this.redisAvailable;
  }

  async onModuleDestroy() {
    if (this.hrQueue) await this.hrQueue.close();
    if (this.connection) this.connection.disconnect();
  }
}
