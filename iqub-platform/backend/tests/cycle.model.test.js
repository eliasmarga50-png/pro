const mongoose = require('mongoose');
const { Cycle, cycleSchema } = require('../src/models/cycle.model');

function cycle(overrides = {}) {
  return new Cycle({
    groupId: new mongoose.Types.ObjectId(),
    cycleNumber: 1,
    dueDate: '2026-01-01T00:00:00Z',
    drawDate: '2026-01-02T00:00:00Z',
    ...overrides,
  });
}

describe('Cycle model', () => {
  test('defaults to an open cycle', async () => {
    const record = cycle();
    await expect(record.validate()).resolves.toBeUndefined();
    expect(record.status).toBe('OPEN');
  });

  test.each([0, -1, 1.5])(
    'rejects invalid cycle number %s',
    async (cycleNumber) => {
      await expect(cycle({ cycleNumber }).validate()).rejects.toMatchObject({
        errors: { cycleNumber: expect.any(Error) },
      });
    },
  );

  test('requires group and dates and rejects unknown states', async () => {
    await expect(
      cycle({
        groupId: undefined,
        dueDate: undefined,
        status: 'UNKNOWN',
      }).validate(),
    ).rejects.toMatchObject({
      errors: {
        groupId: expect.any(Error),
        dueDate: expect.any(Error),
        status: expect.any(Error),
      },
    });
  });

  test('declares one cycle number per group', () => {
    expect(cycleSchema.indexes()).toEqual(
      expect.arrayContaining([
        [
          { groupId: 1, cycleNumber: 1 },
          expect.objectContaining({ unique: true }),
        ],
      ]),
    );
  });
});
