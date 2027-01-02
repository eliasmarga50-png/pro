const express = require('express');
const helmet = require('helmet');
const { createCorsMiddleware } = require('./config/cors');
const { createHealthRouter } = require('./shared/health.route');
const { notFoundHandler, errorHandler } = require('./shared/errors');
const { createRateLimiter } = require('./modules/auth/rate-limiter');
const { InMemoryOtpStore } = require('./modules/auth/otp.store');
const { InMemoryUserRepository } = require('./modules/auth/user.repository');
const { LocalTestSmsProvider } = require('./modules/auth/local-sms.provider');
const { createAuthService } = require('./modules/auth/auth.service');
const { createAuthRouter } = require('./modules/auth/auth.routes');
const { createAuthenticateMiddleware } = require('./middleware/authenticate');
const { createMfaService } = require('./modules/mfa/mfa.service');
const { createMfaRouter } = require('./modules/mfa/mfa.routes');
const { encryptText, decryptText } = require('./storage/encryption');
const { createEncryptedStorage } = require('./storage/encrypted-storage');
const { InMemoryKycRepository } = require('./modules/kyc/kyc.repository');
const { createKycService } = require('./modules/kyc/kyc.service');
const { createKycRouter } = require('./modules/kyc/kyc.routes');

function createApp(options = {}) {
  const app = express();
  const nodeEnv = options.nodeEnv || process.env.NODE_ENV || 'development';

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(createCorsMiddleware(options.allowedOrigins));

  // Payment webhooks need the raw body for signature checks, so they are
  // mounted before the JSON parser.
  if (options.webhookRouter) {
    app.use('/api/v1/webhooks', options.webhookRouter);
  }

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  const globalRateLimiter =
    options.globalRateLimiter ||
    createRateLimiter({
      windowSeconds: 60,
      maxRequests: 100,
      keyPrefix: 'rl:api',
      redisClient: options.redisClient,
    });
  app.use('/api/v1', globalRateLimiter);

  app.use(
    '/api/v1',
    createHealthRouter({
      checkDb: options.checkDb,
      checkRedis: options.checkRedis,
    }),
  );

  // Wire Auth, RBAC, MFA & KYC modules with injectable stores for production or tests.
  const jwtSecrets = options.jwtSecrets || {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-change-in-production-32b',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production-32b',
  };
  const encryptionKey =
    options.encryptionKey || process.env.KYC_ENCRYPTION_KEY || 'dev-kyc-encryption-key-change-me';
  const signingSecret =
    options.signingSecret || process.env.KYC_SIGNING_SECRET || jwtSecrets.accessSecret;

  const userRepository = options.userRepository || new InMemoryUserRepository();
  const otpStore = options.otpStore || new InMemoryOtpStore();
  const smsProvider = options.smsProvider || new LocalTestSmsProvider();
  const kycRepository = options.kycRepository || new InMemoryKycRepository();
  const storage =
    options.storage ||
    createEncryptedStorage({
      encryptionKey,
      signingSecret,
    });

  const authenticate = createAuthenticateMiddleware({ jwtSecrets });

  const authService =
    options.authService ||
    createAuthService({
      userRepository,
      otpStore,
      smsProvider,
      jwtSecrets,
      nodeEnv,
    });

  const mfaService =
    options.mfaService ||
    createMfaService({
      userRepository,
      jwtSecrets,
      encryptText: (val) => encryptText(val, encryptionKey),
      decryptText: (val) => decryptText(val, encryptionKey),
    });

  const kycService =
    options.kycService ||
    createKycService({
      kycRepository,
      userRepository,
      storage,
      auditLogger: options.auditLogger,
    });

  app.use(
    '/api/v1',
    createAuthRouter({
      authService,
      otpRateLimiter: options.otpRateLimiter,
      nodeEnv,
    }),
  );
  app.use(
    '/api/v1',
    createMfaRouter({
      mfaService,
      authenticate,
      nodeEnv,
    }),
  );
  app.use(
    '/api/v1',
    createKycRouter({
      kycService,
      authenticate,
    }),
  );

  for (const router of options.routers || []) {
    app.use('/api/v1', router);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = {
  createApp,
};
