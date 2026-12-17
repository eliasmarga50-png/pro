const {
  validateCreateGroup,
} = require('../../src/modules/groups/groups.validation');

describe('Group creation validation', () => {
  const validGroup = {
    name: 'University Iqub',
    contributionAmountETB: 500,
    cycleFrequency: 'MONTHLY',
    maxMembers: 10,
  };

  test('accepts valid group information', () => {
    expect(validateCreateGroup(validGroup)).toEqual(validGroup);
  });

  test('rejects a short group name', () => {
    expect(() =>
      validateCreateGroup({ ...validGroup, name: 'AB' })
    ).toThrow();
  });

  test('rejects zero contribution amount', () => {
    expect(() =>
      validateCreateGroup({
        ...validGroup,
        contributionAmountETB: 0,
      })
    ).toThrow();
  });

  test('rejects unsupported cycle frequency', () => {
    expect(() =>
      validateCreateGroup({
        ...validGroup,
        cycleFrequency: 'YEARLY',
      })
    ).toThrow();
  });

  test('rejects decimal member limit', () => {
    expect(() =>
      validateCreateGroup({
        ...validGroup,
        maxMembers: 2.5,
      })
    ).toThrow();
  });
});