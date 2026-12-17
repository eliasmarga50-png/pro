const { z } = require('zod');

const createGroupSchema = z.object({
  name: z.string().trim().min(3).max(100),

  contributionAmountETB: z.number().positive(),

  cycleFrequency: z.enum([
    'WEEKLY',
    'BIWEEKLY',
    'MONTHLY',
  ]),

  maxMembers: z.number().int().min(2).max(100),
});

function validateCreateGroup(data) {
  return createGroupSchema.parse(data);
}

module.exports = {
  createGroupSchema,
  validateCreateGroup,
};