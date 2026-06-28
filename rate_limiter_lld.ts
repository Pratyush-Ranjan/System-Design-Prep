RateLimitService
RateLimitFactory (fixed window, sliding window, token bucket)
User (version)

export enum UserVersion {
  FREE,
  PREMIUM,
  ENTERPRISE,
}
export class User {
  constructor(
    public readonly id: string,
    public readonly version: UserVersion,
  ) {}
}
class Mutex {
  async runExclusive<T>(fn: () => T) {
    return fn();
  }
}
export interface RateLimiter {
  allowRequest(userId: string): Promise<boolean>;
}

export class FixedWindowRateLimiter implements RateLimiter {

    private lock = new Mutex();

    private requests = new Map<
        string,
        {
            window: number;
            count: number;
        }
    >();

    constructor(
        private limit: number,
        private windowMs: number,
    ) {}

    async allowRequest(userId: string): Promise<boolean> {

        return this.lock.runExclusive(() => {

            const currentWindow = Math.floor(Date.now() / this.windowMs);

            let request = this.requests.get(userId);

            if (!request || request.window !== currentWindow) {

                request = {
                    window: currentWindow,
                    count: 0,
                };

                this.requests.set(userId, request);
            }

            if (request.count >= this.limit) {
                return false;
            }

            request.count++;

            return true;
        });
    }
}

export class RollingFixedWindowRateLimiter implements RateLimiter {
  private lock = new Mutex();
  private requests = new Map<string, { windowStart: number; count: number }>();
  constructor(
    private limit: number,
    private windowMs: number,
  ) {}
  async allowRequest(userId: string) {
    return this.lock.runExclusive(() => {
      const now = Date.now();
      let e = this.requests.get(userId);
      if (!e || now - e.windowStart >= this.windowMs) {
        e = { windowStart: now, count: 0 };
        this.requests.set(userId, e);
      }
      if (e.count >= this.limit) return false;
      e.count++;
      return true;
    });
  }
}
export class SlidingWindowRateLimiter implements RateLimiter {
  private lock = new Mutex();
  private requests = new Map<string, number[]>();
  constructor(
    private limit: number,
    private windowMs: number,
  ) {}
  async allowRequest(userId: string) {
    return this.lock.runExclusive(() => {
      const now = Date.now();
      const arr = this.requests.get(userId) ?? [];
      while (arr.length && now - arr[0] >= this.windowMs) arr.shift();
      if (arr.length >= this.limit) {
        this.requests.set(userId, arr);
        return false;
      }
      arr.push(now);
      this.requests.set(userId, arr);
      return true;
    });
  }
}
export class TokenBucketRateLimiter implements RateLimiter {
  private lock = new Mutex();
  private buckets = new Map<string, { tokens: number; lastRefill: number }>();
  constructor(
    private capacity: number,
    private refillPerSec: number,
  ) {}
  async allowRequest(userId: string) {
    return this.lock.runExclusive(() => {
      const now = Date.now();
      let b = this.buckets.get(userId);
      if (!b) {
        b = { tokens: this.capacity, lastRefill: now };
        this.buckets.set(userId, b);
      }
      const refill = Math.floor(
        ((now - b.lastRefill) / 1000) * this.refillPerSec,
      );
      if (refill > 0) {
        b.tokens = Math.min(this.capacity, b.tokens + refill);
        b.lastRefill = now;
      }
      if (b.tokens <= 0) return false;
      b.tokens--;
      return true;
    });
  }
}
export class RateLimiterFactory {
  constructor(
    private free: RateLimiter,
    private premium: RateLimiter,
    private enterprise: RateLimiter,
  ) {}
  getLimiter(v: UserVersion) {
    switch (v) {
      case UserVersion.FREE:
        return this.free;
      case UserVersion.PREMIUM:
        return this.premium;
      default:
        return this.enterprise;
    }
  }
}
export class RateLimiterService {
  constructor(private factory: RateLimiterFactory) {}
  async allowRequest(user: User) {
    return this.factory.getLimiter(user.version).allowRequest(user.id);
  }
}
