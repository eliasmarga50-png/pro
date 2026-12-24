const {
  createOrderReference,
} = require('../src/providers/telebirr/order-reference');

describe('Telebirr order reference', () => {
  const attempt = '550e8400-e29b-41d4-a716-446655440000';

  test('returns the same provider-compatible reference on retry', () => {
    const reference = createOrderReference(attempt);
    expect(reference).toBe('TB550e8400e29b41d4a716446655440000');
    expect(reference).toMatch(/^[A-Za-z0-9]{1,64}$/);
    expect(createOrderReference(attempt.toUpperCase())).toBe(reference);
  });

  test('keeps distinct payment attempts distinct', () => {
    expect(
      createOrderReference('550e8400-e29b-41d4-a716-446655440001'),
    ).not.toBe(createOrderReference(attempt));
  });

  test.each([
    undefined,
    null,
    '',
    'invalid',
    '550e8400-e29b-11d4-a716-446655440000',
  ])('rejects invalid attempt IDs %s', (value) => {
    expect(() => createOrderReference(value)).toThrow(TypeError);
  });
});
