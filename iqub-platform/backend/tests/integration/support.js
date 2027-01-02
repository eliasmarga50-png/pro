const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const mongoose = require('mongoose');

const uri = process.env.MONGODB_URI_TEST;

const oid = () => new mongoose.Types.ObjectId();
const randomRef = () => `IQ-${crypto.randomBytes(8).toString('hex')}`;

/** Asserts the promise rejects and the error matches every given field. */
async function rejectsWith(promise, expected) {
  await assert.rejects(promise, (err) => {
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(err[key], value, `error.${key}`);
    }
    return true;
  });
}

/** Stand-in for a payment provider that tests can script. */
function createStubGateway(initialResult) {
  const gateway = {
    calls: [],
    result: initialResult,
    async verifyTransaction(ref) {
      gateway.calls.push(ref);
      const { result } = gateway;
      return typeof result === 'function' ? result(ref) : result;
    },
  };
  return gateway;
}

async function connectFreshDatabase() {
  const dbName = `iqub_it_${crypto.randomBytes(4).toString('hex')}`;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 8000 });
  return dbName;
}

async function prepareModels(models) {
  for (const Model of Object.values(models)) {
    await Model.createCollection();
    await Model.init();
  }
}

async function dropAndDisconnect() {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
}

module.exports = {
  uri,
  oid,
  randomRef,
  rejectsWith,
  createStubGateway,
  connectFreshDatabase,
  prepareModels,
  dropAndDisconnect,
};
