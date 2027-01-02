const crypto = require('crypto');

const OTP_TTL_SECONDS = 5 * 60; // 5 minutes
const OTP_MAX_ATTEMPTS = 5;

function hashOtp(otp, salt) {
  return crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

class InMemoryOtpStore {
  constructor() {
    this.entries = new Map();
    this.revokedRefreshJtis = new Set();
  }

  async saveOtp(phoneNumber, record, ttlSeconds = OTP_TTL_SECONDS) {
    this.entries.set(phoneNumber, {
      ...record,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async getOtp(phoneNumber) {
    const entry = this.entries.get(phoneNumber);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
      this.entries.delete(phoneNumber);
      return null;
    }
    return { ...entry };
  }

  async deleteOtp(phoneNumber) {
    this.entries.delete(phoneNumber);
  }

  async revokeRefreshJti(jti, _ttlSeconds) {
    if (jti) {
      this.revokedRefreshJtis.add(jti);
    }
  }

  async isRefreshJtiRevoked(jti) {
    return this.revokedRefreshJtis.has(jti);
  }

  clear() {
    this.entries.clear();
    this.revokedRefreshJtis.clear();
  }
}

class RedisOtpStore {
  constructor(redisClient) {
    this.redisClient = redisClient;
  }

  async saveOtp(phoneNumber, record, ttlSeconds = OTP_TTL_SECONDS) {
    await this.redisClient.set(`otp:${phoneNumber}`, JSON.stringify(record), { ex: ttlSeconds });
  }

  async getOtp(phoneNumber) {
    const raw = await this.redisClient.get(`otp:${phoneNumber}`);
    if (!raw) return null;
    return typeof raw === 'string' ? JSON.parse(raw) : raw;
  }

  async deleteOtp(phoneNumber) {
    await this.redisClient.del(`otp:${phoneNumber}`);
  }

  async revokeRefreshJti(jti, ttlSeconds) {
    if (jti) {
      await this.redisClient.set(`revoked:jti:${jti}`, '1', { ex: ttlSeconds });
    }
  }

  async isRefreshJtiRevoked(jti) {
    const val = await this.redisClient.get(`revoked:jti:${jti}`);
    return Boolean(val);
  }
}

module.exports = {
  OTP_TTL_SECONDS,
  OTP_MAX_ATTEMPTS,
  hashOtp,
  generateOtpCode,
  InMemoryOtpStore,
  RedisOtpStore,
};
