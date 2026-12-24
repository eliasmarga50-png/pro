const {
  NotificationRetry,
} = require('../src/modules/notifications/notification.retry');

describe('NotificationRetry', () => {
  let retry;

  beforeEach(() => {
    retry = new NotificationRetry({
      maxAttempts: 3,
      initialDelayMs: 10,
      maxDelayMs: 100,
    });
  });

  test('calculates exponential backoff delays', () => {
    expect(retry.getDelay(1)).toBe(10);
    expect(retry.getDelay(2)).toBe(20);
    expect(retry.getDelay(3)).toBe(40);
  });

  test('does not exceed the maximum delay', () => {
    expect(retry.getDelay(5)).toBe(100);
  });

  test('rejects invalid attempt numbers', () => {
    expect(() => retry.getDelay(0)).toThrow(
      'Attempt must be a positive integer',
    );
  });

  test('identifies whether another retry is allowed', () => {
    expect(retry.canRetry(1)).toBe(true);
    expect(retry.canRetry(2)).toBe(true);
    expect(retry.canRetry(3)).toBe(false);
  });

  test('returns success when the operation succeeds', async () => {
    const operation = jest.fn().mockResolvedValue('SMS sent');

    const result = await retry.execute(operation);

    expect(result.success).toBe(true);
    expect(result.result).toBe('SMS sent');
    expect(result.attempts).toBe(1);
  });

  test('retries after failure and eventually succeeds', async () => {
    const operation = jest
      .fn()
      .mockRejectedValueOnce(new Error('Temporary failure'))
      .mockRejectedValueOnce(new Error('Temporary failure'))
      .mockResolvedValue('SMS sent');

    const result = await retry.execute(operation);

    expect(result.success).toBe(true);
    expect(result.result).toBe('SMS sent');
    expect(result.attempts).toBe(3);
    expect(operation).toHaveBeenCalledTimes(3);
  });

  test('stops after reaching the maximum attempts', async () => {
    const operation = jest
      .fn()
      .mockRejectedValue(new Error('SMS delivery failed'));

    const result = await retry.execute(operation);

    expect(result.success).toBe(false);
    expect(result.error.message).toBe('SMS delivery failed');
    expect(result.attempts).toBe(3);
    expect(operation).toHaveBeenCalledTimes(3);
  });

  test('rejects an invalid operation', async () => {
    await expect(retry.execute('not a function')).rejects.toThrow(
      'Operation must be a function',
    );
  });
});
