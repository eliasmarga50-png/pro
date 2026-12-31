const { AppError } = require('../../shared/errors');

class InMemoryRateLimitStore {
  constructor() {
    this.buckets = new Map();
  }

  async increment(key, windowSeconds) {
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      const entry = { count: 1, resetAt: now + windowSeconds * 1000 };
      this.buckets.set(key, entry);
      return { count: entry.count, ttlSeconds: windowSeconds };
    }
    existing.count += 1;
    const ttlSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { count: existing.count, ttlSeconds };
  }

  clear() {
    this.buckets.clear();
  }
}

class RedisRateLimitStore {
  constructor(redisClient) {
    this.redisClient = redisClient;
  }

  async increment(key, windowSeconds) {
    const count = await this.redisClient.incr(key);
    if (count === 1) {
      await this.redisClient.expire(key, windowSeconds);
    }
    const ttl = await this.redisClient.ttl(key);
    return { count, ttlSeconds: ttl > 0 ? ttl : windowSeconds };
  }
}

function createRateLimiter(options = {}) {
  const {
    windowSeconds = 60,
    maxRequests = 100,
    keyPrefix = 'rl:api',
    store,
    redisClient,
    keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
    message = 'Too many requests. Please try again later.',
    code = 'RATE_LIMIT_EXCEEDED',
  } = options;

  const activeStore =
    store || (redisClient ? new RedisRateLimitStore(redisClient) : new InMemoryRateLimitStore());

  return async function rateLimitMiddleware(req, res, next) {
    try {
      const identifier = keyGenerator(req);
      const key = `${keyPrefix}:${identifier}`;
      const { count, ttlSeconds } = await activeStore.increment(key, windowSeconds);
      const remaining = Math.max(0, maxRequests - count);

      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(remaining));
      res.set('X-RateLimit-Reset', String(ttlSeconds));

      if (count > maxRequests) {
        res.set('Retry-After', String(ttlSeconds));
        return next(
          new AppError(429, code, message, [{ retryAfterSeconds: ttlSeconds }]),
        );
      }

      return next();
    } catch {
      // Fail open on transient Redis outage so legitimate traffic is not completely blocked.
      return next();
    }
  };
}

module.exports = {
  InMemoryRateLimitStore,
  RedisRateLimitStore,
  createRateLimiter,
};
