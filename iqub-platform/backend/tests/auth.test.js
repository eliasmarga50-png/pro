const request = require('supertest');
const { createApp } = require('../src/app');
const { InMemoryUserRepository } = require('../src/modules/auth/user.repository');
const { InMemoryOtpStore } = require('../src/modules/auth/otp.store');
const { LocalTestSmsProvider } = require('../src/modules/auth/local-sms.provider');
const { createRateLimiter } = require('../src/modules/auth/rate-limiter');

describe('RB1: Phone OTP Auth, JWT Sessions & Rate Limiting', () => {
  const allowedOrigins = ['http://localhost:5173', 'http://localhost:5174'];
  const jwtSecrets = {
    accessSecret: 'test-access-secret-value-at-least-32-chars',
    refreshSecret: 'test-refresh-secret-value-at-least-32-chars',
  };

  function setupTestApp(overrides = {}) {
    const userRepository = new InMemoryUserRepository();
    const otpStore = new InMemoryOtpStore();
    const smsProvider = new LocalTestSmsProvider();
    const app = createApp({
      allowedOrigins,
      jwtSecrets,
      userRepository,
      otpStore,
      smsProvider,
      nodeEnv: 'test',
      checkDb: async () => ({ status: 'up' }),
      checkRedis: async () => ({ status: 'up' }),
      ...overrides,
    });
    return { app, userRepository, otpStore, smsProvider };
  }

  test('requests OTP, verifies using phoneNumber/otp, issues 15m JWT and httpOnly refresh cookie', async () => {
    const { app, smsProvider } = setupTestApp();

    const reqRes = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '0911223344' });

    expect(reqRes.status).toBe(200);
    expect(reqRes.body.phoneMasked).toBe('+25191****44');
    expect(smsProvider.sentMessages).toHaveLength(1);
    const otpMatch = smsProvider.sentMessages[0].message.match(/(\d{6})/);
    expect(otpMatch).not.toBeNull();
    const otp = otpMatch[1];

    const verifyRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phoneNumber: '+251911223344', otp });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.accessToken).toBeDefined();
    expect(verifyRes.body.accessTokenExpiresIn).toBe(900);
    expect(verifyRes.body.user.platformRole).toBe('USER');
    expect(verifyRes.body.user.kycStatus).toBe('NONE');

    const cookies = verifyRes.headers['set-cookie'];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('iq_refresh_token=');
    expect(cookies[0]).toContain('HttpOnly');

    // Reusing the same OTP must fail (replay protection).
    const replayRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phoneNumber: '+251911223344', otp });
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.code).toBe('OTP_EXPIRED');
  });

  test('accepts dashboard { phone, code } field aliases seamlessly', async () => {
    const { app, smsProvider } = setupTestApp();

    const reqRes = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phone: '+251922334455' });
    expect(reqRes.status).toBe(200);

    const otp = smsProvider.sentMessages[0].message.match(/(\d{6})/)[1];
    const verifyRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phone: '+251922334455', code: otp });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.accessToken).toBeDefined();
  });

  test('rejects invalid OTP and locks after maximum attempts', async () => {
    const { app, smsProvider } = setupTestApp();

    await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '+251933445566' });
    const otp = smsProvider.sentMessages[0].message.match(/(\d{6})/)[1];
    const wrongOtp = otp === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post('/api/v1/auth/otp/verify')
        .send({ phoneNumber: '+251933445566', otp: wrongOtp });
      expect(res.status).toBe(401);
      expect(res.body.code).toBe('INVALID_OTP');
    }

    const lockedRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phoneNumber: '+251933445566', otp });
    expect(lockedRes.status).toBe(429);
    expect(lockedRes.body.code).toBe('OTP_MAX_ATTEMPTS');
  });

  test('rotates refresh token on /auth/refresh and revokes old cookie on /auth/logout', async () => {
    const { app, smsProvider } = setupTestApp();

    await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '+251944556677' });
    const otp = smsProvider.sentMessages[0].message.match(/(\d{6})/)[1];

    const verifyRes = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phoneNumber: '+251944556677', otp });
    const firstCookie = verifyRes.headers['set-cookie'][0];

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeDefined();
    const secondCookie = refreshRes.headers['set-cookie'][0];

    // Old rotated cookie must be rejected.
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', firstCookie);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe('REFRESH_TOKEN_REVOKED');

    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', secondCookie);
    expect(logoutRes.status).toBe(200);

    const afterLogoutRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', secondCookie);
    expect(afterLogoutRes.status).toBe(401);
  });

  test('rate limits OTP bursts with 429', async () => {
    const otpRateLimiter = createRateLimiter({
      windowSeconds: 60,
      maxRequests: 2,
      keyPrefix: 'rl:otp:test',
      code: 'OTP_RATE_LIMIT_EXCEEDED',
    });
    const { app } = setupTestApp({ otpRateLimiter });

    const r1 = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '+251911000001' });
    const r2 = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '+251911000001' });
    const r3 = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '+251911000001' });

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r3.status).toBe(429);
    expect(r3.body.code).toBe('OTP_RATE_LIMIT_EXCEEDED');
  });

  test('returns 400 validation error for invalid Ethiopian phone number', async () => {
    const { app } = setupTestApp();
    const res = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '12345' });

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
});
