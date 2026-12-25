const mongoose = require('mongoose');
const { Cycle, cycleSchema } = require('../src/modules/groups/cycle.model');

function objectId() {
  return new mongoose.Types.ObjectId();
}

describe('Cycle model', () => {
  const validCycle = () => ({
    groupId: objectId(),
    cycleNumber: 1,
    dueDate: new Date('2027-01-10'),
    drawDate: new Date('2027-01-12'),
  });

  test('accepts a valid cycle and defaults status to OPEN', async () => {
    const cycle = new Cycle(validCycle());

    await expect(cycle.validate()).resolves.toBeUndefined();
    expect(cycle.status).toBe('OPEN');
    expect(cycle.winnerMembershipId).toBeNull();
  });

  test('requires groupId, cycleNumber, dueDate and drawDate', async () => {
    const error = await new Cycle({}).validate().catch((err) => err);

    expect(error.errors.groupId).toBeDefined();
    expect(error.errors.cycleNumber).toBeDefined();
    expect(error.errors.dueDate).toBeDefined();
    expect(error.errors.drawDate).toBeDefined();
  });

  test('rejects invalid status and non-integer cycle numbers', async () => {
    const error = await new Cycle({
      ...validCycle(),
      status: 'FINISHED',
      cycleNumber: 1.5,
    })
      .validate()
      .catch((err) => err);

    expect(error.errors.status).toBeDefined();
    expect(error.errors.cycleNumber).toBeDefined();
  });

  test('rejects a draw date earlier than the due date', async () => {
    const error = await new Cycle({
      ...validCycle(),
      drawDate: new Date('2027-01-01'),
    })
      .validate()
      .catch((err) => err);

    expect(error.errors.drawDate).toBeDefined();
  });

  test('requires a winner once the cycle is DRAWN', async () => {
    const error = await new Cycle({ ...validCycle(), status: 'DRAWN' })
      .validate()
      .catch((err) => err);

    expect(error.errors.winnerMembershipId).toBeDefined();
  });

  test('declares a unique {groupId, cycleNumber} index', () => {
    const uniqueIndex = cycleSchema
      .indexes()
      .find(([fields]) => fields.groupId === 1 && fields.cycleNumber === 1);

    expect(uniqueIndex).toBeDefined();
    expect(uniqueIndex[1].unique).toBe(true);
  });
});
