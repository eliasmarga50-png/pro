const {
  validateProductionEnvironment,
} = require('../scripts/validate-production-env');

test('requires production dependency configuration', () => {
  expect(() => validateProductionEnvironment({})).toThrow(
    'Invalid environment configuration',
  );
});

test('accepts complete production dependency fields without connecting', () => {
  expect(() =>
    validateProductionEnvironment({
      MONGODB_URI: 'mongodb://example.test/iqub',
      UPSTASH_REDIS_REST_URL: 'https://example.test',
      UPSTASH_REDIS_REST_TOKEN: 'test-placeholder',
    }),
  ).not.toThrow();
});
