const { runSmoke } = require('./smoke-api');

function percentile(samples, fraction) {
  if (!samples.length || fraction <= 0 || fraction > 1) {
    throw new RangeError(
      'A nonempty sample and percentile in (0, 1] are required',
    );
  }
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1];
}

async function benchmarkHealth(
  baseUrl,
  { iterations = 10, smoke = runSmoke } = {},
) {
  if (
    !baseUrl ||
    !Number.isSafeInteger(iterations) ||
    iterations < 1 ||
    iterations > 100
  ) {
    throw new RangeError(
      'A target and between 1 and 100 iterations are required',
    );
  }
  const samples = [];
  for (let i = 0; i < iterations; i += 1) {
    const result = await smoke(baseUrl);
    samples.push(result.elapsedMs);
  }
  return {
    samples: samples.length,
    p50Ms: percentile(samples, 0.5),
    p95Ms: percentile(samples, 0.95),
  };
}

if (require.main === module) {
  benchmarkHealth(process.argv[2]).then(
    (result) => process.stdout.write(`${JSON.stringify(result)}\n`),
    () => {
      process.stderr.write('Health benchmark failed.\n');
      process.exitCode = 1;
    },
  );
}

module.exports = { percentile, benchmarkHealth };
