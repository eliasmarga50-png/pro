const { runSmoke } = require('./smoke-api');

async function checkClientPage(url, fetchImpl) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(5000) });
  if (
    !response.ok ||
    !response.headers.get('content-type')?.includes('text/html')
  ) {
    throw new Error('Client page is unavailable or did not return HTML');
  }
}

async function smokeClients({
  frontendUrl,
  dashboardUrl,
  backendUrl,
  fetchImpl = fetch,
}) {
  if (!frontendUrl || !dashboardUrl || !backendUrl) {
    throw new Error('Frontend, dashboard and backend URLs are required');
  }
  const [, , health] = await Promise.all([
    checkClientPage(frontendUrl, fetchImpl),
    checkClientPage(dashboardUrl, fetchImpl),
    runSmoke(backendUrl, { fetchImpl }),
  ]);
  return health;
}

if (require.main === module) {
  const [frontendUrl, dashboardUrl, backendUrl] = process.argv.slice(2);
  smokeClients({ frontendUrl, dashboardUrl, backendUrl }).then(
    () => process.stdout.write('Client pages and backend health responded.\n'),
    () => {
      process.stderr.write('Client smoke check failed.\n');
      process.exitCode = 1;
    },
  );
}

module.exports = { smokeClients };
