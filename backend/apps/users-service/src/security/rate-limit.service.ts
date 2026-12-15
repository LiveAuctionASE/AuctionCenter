import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api.exception';

@Injectable()
export class RateLimitService {
  private readonly hits = new Map<string, number[]>();

  consume(key: string, limit: number, windowMs: number): void {
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter(
      (timestamp) => now - timestamp < windowMs,
    );
    if (recent.length >= limit) {
      this.hits.set(key, recent);
      throw new ApiException(
        429,
        'RATE_LIMITED',
        'Too many requests. Try again later.',
      );
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) {
      this.prune(now, windowMs);
    }
  }

  private prune(now: number, windowMs: number): void {
    for (const [key, timestamps] of this.hits) {
      const recent = timestamps.filter(
        (timestamp) => now - timestamp < windowMs,
      );
      if (recent.length === 0) this.hits.delete(key);
      else this.hits.set(key, recent);
    }
  }
}
