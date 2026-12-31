const {
  requirePaymentProvider,
} = require('../src/modules/payments/provider.contract');

describe('Payment provider contract', () => {
  test('accepts an adapter implementing all operations', () => {
    const provider = {
      createReference: jest.fn(),
      initiate: jest.fn(),
      queryStatus: jest.fn(),
    };
    expect(requirePaymentProvider(provider)).toBe(provider);
  });

  test.each([undefined, {}, { initiate: jest.fn() }])(
    'rejects incomplete adapters',
    (provider) => {
      expect(() => requirePaymentProvider(provider)).toThrow(TypeError);
    },
  );
});
