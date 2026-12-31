const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config();

const nonEmptyUrl = z.string().url();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5000),
    FRONTEND_ORIGIN: nonEmptyUrl.default('http://localhost:5173'),
    DASHBOARD_ORIGIN: nonEmptyUrl.default('http://localhost:5174'),
    MONGODB_URI: z.string().trim().optional().default(''),
    UPSTASH_REDIS_REST_URL: z.string().trim().optional().default(''),
    UPSTASH_REDIS_REST_TOKEN: z.string().trim().optional().default(''),
    JWT_ACCESS_SECRET: z.string().trim().optional().default(''),
    JWT_REFRESH_SECRET: z.string().trim().optional().default(''),
    KYC_ENCRYPTION_KEY: z.string().trim().optional().default(''),
    KYC_SIGNING_SECRET: z.string().trim().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (!data.MONGODB_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI is required in production',
        });
      }
      if (!data.UPSTASH_REDIS_REST_URL) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['UPSTASH_REDIS_REST_URL'],
          message: 'UPSTASH_REDIS_REST_URL is required in production',
        });
      }
      if (!data.UPSTASH_REDIS_REST_TOKEN) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['UPSTASH_REDIS_REST_TOKEN'],
          message: 'UPSTASH_REDIS_REST_TOKEN is required in production',
        });
      }
    }

    if (data.UPSTASH_REDIS_REST_URL && !nonEmptyUrl.safeParse(data.UPSTASH_REDIS_REST_URL).success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['UPSTASH_REDIS_REST_URL'],
        message: 'UPSTASH_REDIS_REST_URL must be a valid URL',
      });
    }
  });

function validateEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    const error = new Error(
      `Invalid environment configuration: ${details.map((d) => `${d.field}: ${d.message}`).join('; ')}`
    );
    error.details = details;
    throw error;
  }

  return parsed.data;
}

const env = validateEnv();

module.exports = {
  env,
  validateEnv,
};
