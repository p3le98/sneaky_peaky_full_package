interface RateLimitOptions {
  windowMs: number;
  maxAttempts: number;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  reset: number;
}

export class RateLimiter {
  private readonly windowMs: number;
  private readonly maxAttempts: number;
  private readonly attempts: Map<string, { count: number; reset: number }>;

  constructor(options: RateLimitOptions) {
    this.windowMs = options.windowMs;
    this.maxAttempts = options.maxAttempts;
    this.attempts = new Map();
  }

  async checkLimit(identifier: string): Promise<RateLimitResult> {
    const now = Date.now();
    const attempt = this.attempts.get(identifier);

    if (!attempt || now > attempt.reset) {
      // New window
      this.attempts.set(identifier, {
        count: 1,
        reset: now + this.windowMs
      });
      return {
        allowed: true,
        remaining: this.maxAttempts - 1,
        reset: now + this.windowMs
      };
    }

    if (attempt.count >= this.maxAttempts) {
      return {
        allowed: false,
        remaining: 0,
        reset: attempt.reset
      };
    }

    // Increment count
    attempt.count++;
    return {
      allowed: true,
      remaining: this.maxAttempts - attempt.count,
      reset: attempt.reset
    };
  }

  resetLimit(identifier: string): void {
    this.attempts.delete(identifier);
  }
} 