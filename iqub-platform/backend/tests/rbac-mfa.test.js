const request = require('supertest');
const { createApp } = require('../src/app');
const { InMemoryUserRepository } = require('../src/modules/auth/user.repository');
const { InMemoryOtpStore } = require('../src/modules/auth/otp.store');
const { LocalTestSmsProvider } = require('../src/modules/auth/local-sms.provider');
const { issueTokenPair } = require('../src/modules/auth/jwt');
const { generateTotpCode } = require('../src/modules/mfa/totp');
const {
  GROUP_ROLES,
  requireGroupRole,
  requireKycVerified,
} = require('../src/middleware/rbac');

describe('RB2: Two-Tier RBAC Middleware & Super-Admin MFA', () => {
  const jwtSecrets = {
    accessSecret: 'test-access-secret-value-at-least-32-chars',
    refreshSecret: 'test-refresh-secret-value-at-least-32-chars',
  };

  function setup() {
    const userRepository = new InMemoryUserRepository();
    const otpStore = new InMemoryOtpStore();
    const smsProvider = new LocalTestSmsProvider();
    const app = createApp({
      jwtSecrets,
      userRepository,
      otpStore,
      smsProvider,
      nodeEnv: 'test',
    });
    return { app, userRepository };
  }

  test('blocks non-admin USER from /api/v1/admin/kyc with 403', async () => {
    const { app, userRepository } = setup();
    const user = await userRepository.create({
      phoneNumber: '+251911220001',
      platformRole: 'USER',
    });
    const { accessToken } = issueTokenPair(user, jwtSecrets);

    const res = await request(app)
      .get('/api/v1/admin/kyc')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  test('blocks SUPER_ADMIN without verified MFA from /api/v1/admin/kyc with MFA_REQUIRED', async () => {
    const { app, userRepository } = setup();
    const admin = await userRepository.create({
      phoneNumber: '+251911220002',
      platformRole: 'SUPER_ADMIN',
      mfaEnabled: true,
    });
    const { accessToken } = issueTokenPair(admin, jwtSecrets, { mfaVerified: false });

    const res = await request(app)
      .get('/api/v1/admin/kyc')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('MFA_REQUIRED');
  });

  test('allows SUPER_ADMIN to enroll and verify TOTP MFA to unlock admin routes', async () => {
    const { app, userRepository } = setup();
    const admin = await userRepository.create({
      phoneNumber: '+251911220003',
      platformRole: 'SUPER_ADMIN',
    });
    const { accessToken } = issueTokenPair(admin, jwtSecrets, { mfaVerified: false });

    const enrollRes = await request(app)
      .post('/api/v1/admin/mfa/enroll')
      .set('Authorization', `Bearer ${accessToken}`);

    expect(enrollRes.status).toBe(200);
    expect(enrollRes.body.secret).toBeDefined();
    expect(enrollRes.body.otpauthUri).toContain('otpauth://totp/');

    const badVerify = await request(app)
      .post('/api/v1/admin/mfa/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ code: '000000' });
    expect([401]).toContain(badVerify.status);

    const validCode = generateTotpCode(enrollRes.body.secret);
    const verifyRes = await request(app)
      .post('/api/v1/admin/mfa/verify')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ code: validCode });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.mfaVerified).toBe(true);
    expect(verifyRes.body.accessToken).toBeDefined();

    const adminRes = await request(app)
      .get('/api/v1/admin/kyc')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`);
    expect(adminRes.status).toBe(200);
  });

  test('requireGroupRole enforces group-level roles and rejects MEMBER from leader actions', async () => {
    const guard = requireGroupRole(
      [GROUP_ROLES.GROUP_LEADER, GROUP_ROLES.GROUP_TREASURER],
      async ({ userId }) => (userId === 'leader-1' ? GROUP_ROLES.GROUP_LEADER : GROUP_ROLES.MEMBER),
    );

    const memberErr = await new Promise((resolve) => {
      guard(
        { user: { id: 'member-1', platformRole: 'USER' }, params: { id: 'grp-1' } },
        {},
        (err) => resolve(err || null),
      );
    });
    expect(memberErr).not.toBeNull();
    expect(memberErr.statusCode).toBe(403);

    const leaderErr = await new Promise((resolve) => {
      guard(
        { user: { id: 'leader-1', platformRole: 'USER' }, params: { id: 'grp-1' } },
        {},
        (err) => resolve(err || null),
      );
    });
    expect(leaderErr).toBeNull();
  });

  test('requireKycVerified blocks unverified users with 403 KYC_REQUIRED', async () => {
    const guard = requireKycVerified();

    const blocked = await new Promise((resolve) => {
      guard({ user: { id: 'u1', kycStatus: 'PENDING' } }, {}, (err) => resolve(err || null));
    });
    expect(blocked).not.toBeNull();
    expect(blocked.statusCode).toBe(403);
    expect(blocked.code).toBe('KYC_REQUIRED');

    const allowed = await new Promise((resolve) => {
      guard({ user: { id: 'u2', kycStatus: 'VERIFIED' } }, {}, (err) => resolve(err || null));
    });
    expect(allowed).toBeNull();
  });
});
