const mongoose = require('mongoose');

async function connectDatabase(uri) {
  if (!uri) {
    return null;
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

async function checkDatabaseHealth() {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { status: 'down', message: 'MongoDB is not connected' };
  }

  try {
    await mongoose.connection.db.admin().ping();
    return { status: 'up' };
  } catch (err) {
    return { status: 'down', message: err.message };
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  checkDatabaseHealth,
};
