const mongoose = require('mongoose');
const { IqubGroup, groupSchema } = require('../src/models/iqub-group.model');
const {
  Membership,
  membershipSchema,
} = require('../src/models/membership.model');

describe('Group and membership models', () => {
  test('validates exact group contribution amounts', async () => {
    const group = new IqubGroup({
      name: 'Example',
      contributionAmountETB: '125.50',
      cycleFrequency: 'WEEKLY',
      maxMembers: 10,
      inviteCode: 'EXAMPLE',
      status: 'ACTIVE',
    });
    await expect(group.validate()).resolves.toBeUndefined();
    expect(group.contributionAmountETB.toString()).toBe('125.50');
    group.contributionAmountETB = '1.001';
    await expect(group.validate()).rejects.toMatchObject({
      errors: { contributionAmountETB: expect.any(Error) },
    });
  });

  test('defaults membership to pending and requires its identifiers', async () => {
    const membership = new Membership({
      groupId: new mongoose.Types.ObjectId(),
    });
    expect(membership.status).toBe('PENDING');
    await expect(membership.validate()).rejects.toMatchObject({
      errors: { userId: expect.any(Error) },
    });
  });

  test('declares group invite and member uniqueness', () => {
    expect(groupSchema.indexes()).toEqual(
      expect.arrayContaining([
        [{ inviteCode: 1 }, expect.objectContaining({ unique: true })],
      ]),
    );
    expect(membershipSchema.indexes()).toEqual(
      expect.arrayContaining([
        [{ groupId: 1, userId: 1 }, expect.objectContaining({ unique: true })],
      ]),
    );
  });
});
