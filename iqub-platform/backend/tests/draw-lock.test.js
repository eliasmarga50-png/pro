const { createDrawLock } = require('../src/modules/draws/draw-lock');

function setup() {
  const redis = {
    set: jest.fn(async () => 'OK'),
    eval: jest.fn(async () => 1),
  };
  return { redis, lock: createDrawLock({ redis }) };
}

test('runs once and releases the acquired lock', async () => {
  const { redis, lock } = setup();
  await expect(lock.run('cycle', async () => 'winner')).resolves.toBe('winner');
  const [key, token, options] = redis.set.mock.calls[0];
  expect(key).toBe('iqub:draw:cycle');
  expect(options).toEqual({ nx: true, px: 30000 });
  expect(redis.eval).toHaveBeenCalledWith(expect.any(String), [key], [token]);
});

test('rejects concurrent execution and unavailable Redis', async () => {
  const { redis, lock } = setup();
  const operation = jest.fn();
  redis.set
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error('offline'));
  await expect(lock.run('cycle', operation)).rejects.toMatchObject({
    code: 'DRAW_IN_PROGRESS',
    status: 409,
  });
  await expect(lock.run('cycle', operation)).rejects.toMatchObject({
    code: 'DRAW_LOCK_UNAVAILABLE',
    status: 503,
  });
  expect(operation).not.toHaveBeenCalled();
});

test('releases on failure and preserves the operation error', async () => {
  const { redis, lock } = setup();
  await expect(
    lock.run('cycle', async () => {
      throw new Error('transaction failed');
    }),
  ).rejects.toThrow('transaction failed');
  expect(redis.eval).toHaveBeenCalledTimes(1);
});

test('does not discard a committed result if release fails', async () => {
  const { redis, lock } = setup();
  redis.eval.mockRejectedValueOnce(new Error('offline'));
  await expect(lock.run('cycle', async () => 'winner')).resolves.toBe('winner');
});
