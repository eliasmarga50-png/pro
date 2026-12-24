const { randomUUID } = require('node:crypto');
const { DrawError } = require('./draw-eligibility');

const RELEASE_LOCK =
  "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end";

function createDrawLock({ redis, ttlMs = 30000, onReleaseError = () => {} }) {
  async function run(cycleId, operation) {
    const key = `iqub:draw:${cycleId}`;
    const token = randomUUID();
    let acquired;
    try {
      acquired = await redis.set(key, token, { nx: true, px: ttlMs });
    } catch {
      throw new DrawError('DRAW_LOCK_UNAVAILABLE', 503);
    }
    if (!acquired) throw new DrawError('DRAW_IN_PROGRESS');

    try {
      return await operation();
    } finally {
      try {
        await redis.eval(RELEASE_LOCK, [key], [token]);
      } catch (error) {
        // Expiry releases the lock if Redis is temporarily unavailable.
        try {
          onReleaseError(error);
        } catch {
          // Reporting must not change the outcome of a committed draw.
        }
      }
    }
  }
  return { run };
}

module.exports = { createDrawLock };
