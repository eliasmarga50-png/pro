const { performance } = require('node:perf_hooks');

async function runSmoke(baseUrl, { fetchImpl = fetch, timeoutMs = 5000 } = {}) {
  if (!baseUrl)
    throw new Error('Provide the backend base URL as the first argument');
  const url = new URL('/api/v1/health', baseUrl);
  const started = performance.now();
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok)
    throw new Error(`Health endpoint returned HTTP ${response.status}`);
  const body = await response.json();
  if (
    body.status !== 'ok' ||
    body.services?.api !== 'up' ||
    body.services?.mongodb !== 'up' ||
    body.services?.redis !== 'up'
  ) {
    throw new Error('Health response reports an unhealthy dependency');
  }
  return {
    status: body.status,
    elapsedMs: Math.round(performance.now() - started),
  };
}

if (require.main === module) {
  runSmoke(process.argv[2]).then(
    (result) =>
      process.stdout.write(`Health smoke passed in ${result.elapsedMs} ms.\n`),
    (error) => {
      process.stderr.write(`Health smoke failed. ${error.message}\n`);
      process.exitCode = 1;
    },
  );
}

module.exports = { runSmoke };
