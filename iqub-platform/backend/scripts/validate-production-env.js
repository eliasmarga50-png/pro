const { validateEnv } = require('../src/config/env');

function validateProductionEnvironment(raw) {
  validateEnv({ ...raw, NODE_ENV: 'production' });
}

if (require.main === module) {
  try {
    validateProductionEnvironment(process.env);
    process.stdout.write('Production environment fields are valid.\n');
  } catch (error) {
    const fields = Array.isArray(error.details)
      ? error.details.map((item) => item.field)
      : [];
    process.stderr.write(
      `Production environment validation failed. Fields: ${fields.join(', ') || 'unknown'}\n`,
    );
    process.exitCode = 1;
  }
}

module.exports = { validateProductionEnvironment };
