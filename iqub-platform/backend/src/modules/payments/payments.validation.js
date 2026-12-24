const { z } = require('zod');
const { objectIdSchema } = require('../../shared/validation');

const idParamsSchema = z.object({
  id: objectIdSchema,
});

const createContributionSchema = z
  .object({
    method: z.enum(['CHAPA', 'TELEBIRR', 'BANK_TRANSFER']),
    receiptUrl: z
      .string()
      .trim()
      .url()
      .refine((value) => value.startsWith('https://'), {
        message: 'receiptUrl must use https',
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.method === 'BANK_TRANSFER' && !data.receiptUrl) {
      ctx.addIssue({
        code: 'custom',
        path: ['receiptUrl'],
        message: 'receiptUrl is required for bank transfers',
      });
    }
  });

const verifyReceiptSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    reason: z.string().trim().min(3).max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECT' && !data.reason) {
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'A reason is required when rejecting a receipt',
      });
    }
  });

module.exports = {
  idParamsSchema,
  createContributionSchema,
  verifyReceiptSchema,
};
