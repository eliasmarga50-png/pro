// Internal adapter contract. Provider-specific responses are normalized at
// the adapter boundary before reaching the financial services.
function requirePaymentProvider(provider) {
  if (
    !provider ||
    ['createReference', 'initiate', 'queryStatus'].some(
      (name) => typeof provider[name] !== 'function',
    )
  ) {
    throw new TypeError(
      'Payment provider must implement createReference, initiate and queryStatus',
    );
  }
  return provider;
}

module.exports = { requirePaymentProvider };
