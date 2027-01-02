const { z } = require('zod');
const { objectIdSchema } = require('../../shared/validation');

const ENTRY_TYPES = ['CONTRIBUTION', 'PENALTY', 'PAYOUT', 'CORRECTION'];

const ledgerParamsSchema = z.object({
  id: objectIdSchema,
});

const ledgerQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    cycleId: objectIdSchema.optional(),
    entryType: z.enum(ENTRY_TYPES).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '"from" must not be after "to"',
    path: ['from'],
  });

module.exports = {
  ENTRY_TYPES,
  ledgerParamsSchema,
  ledgerQuerySchema,
};
