const { z } = require('zod');

const paymentsEnvSchema = z.object({
  CHAPA_SECRET_KEY: z.string().trim().optional().default(''),
  CHAPA_WEBHOOK_SECRET: z.string().trim().optional().default(''),
  CHAPA_BASE_URL: z.string().url().default('https://api.chapa.co/v1'),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  // How often the reconciler checks PENDING payments (design: every 5 minutes).
  RECONCILE_INTERVAL_MS: z.coerce.number().int().positive().default(300000),
  // A payment must be this old before the reconciler touches it.
  RECONCILE_MIN_AGE_MS: z.coerce.number().int().min(0).default(120000),
  // PENDING payments the provider has never heard of are abandoned after this.
  PAYMENT_ABANDON_AFTER_MS: z.coerce.number().int().positive().default(3600000),
});

function loadPaymentsConfig(rawEnv = process.env) {
  const parsed = paymentsEnvSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid payments configuration: ${details}`);
  }

  const data = parsed.data;

  return {
    chapaSecretKey: data.CHAPA_SECRET_KEY,
    chapaWebhookSecret: data.CHAPA_WEBHOOK_SECRET || data.CHAPA_SECRET_KEY,
    chapaBaseUrl: data.CHAPA_BASE_URL,
    frontendOrigin: data.FRONTEND_ORIGIN,
    reconcileIntervalMs: data.RECONCILE_INTERVAL_MS,
    reconcileMinAgeMs: data.RECONCILE_MIN_AGE_MS,
    abandonAfterMs: data.PAYMENT_ABANDON_AFTER_MS,
  };
}

module.exports = {
  loadPaymentsConfig,
};
