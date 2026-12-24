const { percentile, benchmarkHealth } = require('../scripts/benchmark-health');

test('calculates nearest-rank percentiles without mutating samples', () => {
  const samples = [30, 10, 20, 40];
  expect(percentile(samples, 0.5)).toBe(20);
  expect(percentile(samples, 0.95)).toBe(40);
  expect(samples).toEqual([30, 10, 20, 40]);
});

test('runs a bounded sequential health benchmark', async () => {
  const smoke = jest
    .fn()
    .mockResolvedValueOnce({ elapsedMs: 10 })
    .mockResolvedValueOnce({ elapsedMs: 30 });
  await expect(
    benchmarkHealth('https://example.test', { iterations: 2, smoke }),
  ).resolves.toEqual({
    samples: 2,
    p50Ms: 10,
    p95Ms: 30,
  });
  expect(smoke).toHaveBeenCalledTimes(2);
  await expect(
    benchmarkHealth('https://example.test', { iterations: 101, smoke }),
  ).rejects.toThrow();
});
