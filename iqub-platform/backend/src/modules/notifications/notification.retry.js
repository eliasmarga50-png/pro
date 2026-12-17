
class NotificationRetry {
  constructor({
    maxAttempts = 4,
    initialDelayMs = 60_000,
    maxDelayMs = 15 * 60_000,
  } = {}) {
    this.maxAttempts = maxAttempts;
    this.initialDelayMs = initialDelayMs;
    this.maxDelayMs = maxDelayMs;
  }

  getDelay(attempt) {
    if (!Number.isInteger(attempt) || attempt < 1) {
      throw new Error('Attempt must be a positive integer');
    }

    return Math.min(
      this.initialDelayMs * 2 ** (attempt - 1),
      this.maxDelayMs,
    );
  }

  canRetry(attempt) {
    return Number.isInteger(attempt) &&
      attempt >= 1 &&
      attempt < this.maxAttempts;
  }

  async execute(operation) {
    if (typeof operation !== 'function') {
      throw new Error('Operation must be a function');
    }

    let lastError;

    for (let attempt = 1; attempt <= this.maxAttempts; attempt += 1) {
      try {
        const result = await operation(attempt);

        return {
          success: true,
          result,
          attempts: attempt,
        };
      } catch (error) {
        lastError = error;

        if (!this.canRetry(attempt)) {
          break;
        }

        await new Promise((resolve) => {
          setTimeout(resolve, this.getDelay(attempt));
        });
      }
    }

    return {
      success: false,
      error: lastError,
      attempts: this.maxAttempts,
    };
  }
}

module.exports = {
  NotificationRetry,
};
