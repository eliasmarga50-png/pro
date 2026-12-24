const {
  validatePaymentAmount,
} = require('../src/providers/telebirr/payment-amount');

describe('Telebirr internal payment amount', () => {
  test('accepts an ETB amount in integer santim', () => {
    expect(
      validatePaymentAmount({ amountMinor: 12550, currency: 'ETB' }),
    ).toEqual({
      amountMinor: 12550,
      currency: 'ETB',
    });
  });

  test.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '100'])(
    'rejects invalid minor units %s',
    (amountMinor) => {
      expect(() =>
        validatePaymentAmount({ amountMinor, currency: 'ETB' }),
      ).toThrow(RangeError);
    },
  );

  test('rejects missing and non-ETB currencies', () => {
    expect(() => validatePaymentAmount()).toThrow(RangeError);
    expect(() =>
      validatePaymentAmount({ amountMinor: 100, currency: 'USD' }),
    ).toThrow(RangeError);
  });
});
