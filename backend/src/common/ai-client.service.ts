import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private readonly baseUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';

  async post<T = any>(path: string, payload: unknown, fallback: T): Promise<T & { aiAvailable: boolean }> {
    try {
      const res = await axios.post(`${this.baseUrl}${path}`, payload, { timeout: 15000 });
      return { ...res.data, aiAvailable: true };
    } catch (err) {
      this.logger.warn(`AI Service unavailable on ${path}: ${(err as Error).message}`);
      return { ...fallback, aiAvailable: false };
    }
  }

  async getHealth(): Promise<{ status: string; geminiConfigured: boolean; model: string }> {
    try {
      const res = await axios.get(`${this.baseUrl}/health`, { timeout: 4000 });
      return res.data;
    } catch {
      return { status: 'UNAVAILABLE', geminiConfigured: false, model: 'unknown' };
    }
  }
}
