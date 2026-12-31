const mongoose = require('mongoose');
const {
  DrawResult,
  drawResultSchema,
} = require('../src/modules/draws/draw-result.model');

test('requires a nonempty set of eligible memberships', async () => {
  const record = new DrawResult({
    groupId: new mongoose.Types.ObjectId(),
    cycleId: new mongoose.Types.ObjectId(),
    winnerMembershipId: new mongoose.Types.ObjectId(),
    eligibleMembershipIds: [],
  });
  await expect(record.validate()).rejects.toMatchObject({
    errors: { eligibleMembershipIds: expect.any(Error) },
  });
});

test('declares one draw result per cycle', () => {
  expect(drawResultSchema.indexes()).toEqual(
    expect.arrayContaining([
      [{ cycleId: 1 }, expect.objectContaining({ unique: true })],
    ]),
  );
});
