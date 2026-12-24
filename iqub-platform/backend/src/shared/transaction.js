const mongoose = require('mongoose');

/**
 * Runs `work(session)` inside a MongoDB ACID transaction.
 * `work` may be retried by the driver, so it must be safe to run twice.
 */
async function runInTransaction(work) {
  const session = await mongoose.startSession();

  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

function sessionOptions(session) {
  return session ? { session } : {};
}

module.exports = {
  runInTransaction,
  sessionOptions,
};
