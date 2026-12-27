const { z } = require('zod');
const { normalizeEthiopianPhone } = require('./phone');

const phoneField = z
  .string()
  .trim()
  .min(1, 'Phone number is required')
  .transform((value, ctx) => {
    const normalized = normalizeEthiopianPhone(value);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Enter a valid Ethiopian phone number (+2519XXXXXXXX or +2517XXXXXXXX)',
      });
      return z.NEVER;
    }
    return normalized;
  });

const otpRequestSchema = z
  .object({
    phoneNumber: z.string().optional(),
    phone: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.phoneNumber && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phoneNumber'],
        message: 'Phone number is required',
      });
    }
  })
  .transform((data, ctx) => {
    const raw = data.phoneNumber || data.phone;
    const parsed = phoneField.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ ...issue, path: ['phoneNumber'] });
      }
      return z.NEVER;
    }
    return { phoneNumber: parsed.data };
  });

const otpVerifySchema = z
  .object({
    phoneNumber: z.string().optional(),
    phone: z.string().optional(),
    otp: z.string().optional(),
    code: z.string().optional(),
    fullName: z.string().trim().max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.phoneNumber && !data.phone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['phoneNumber'],
        message: 'Phone number is required',
      });
    }
    const rawOtp = String(data.otp ?? data.code ?? '').trim();
    if (!/^\d{6}$/.test(rawOtp)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['otp'],
        message: 'OTP must be a 6-digit numeric code',
      });
    }
  })
  .transform((data, ctx) => {
    const parsedPhone = phoneField.safeParse(data.phoneNumber || data.phone);
    if (!parsedPhone.success) {
      for (const issue of parsedPhone.error.issues) {
        ctx.addIssue({ ...issue, path: ['phoneNumber'] });
      }
      return z.NEVER;
    }
    return {
      phoneNumber: parsedPhone.data,
      otp: String(data.otp ?? data.code ?? '').trim(),
      fullName: data.fullName,
    };
  });

module.exports = {
  otpRequestSchema,
  otpVerifySchema,
};
