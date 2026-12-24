const { env } = require('./config/env');
const { connectDatabase } = require('./config/database');
const { createRedisClient } = require('./config/redis');
const { monitor } = require('./monitoring');

function createRuntimeInitializer({ connectDatabase, createRedisClient, env }) {
  let initialization;
  return function initialize() {
    if (!initialization) {
      initialization = Promise.resolve()
        .then(async () => {
          await connectDatabase(env.MONGODB_URI);
          createRedisClient(
            env.UPSTASH_REDIS_REST_URL,
            env.UPSTASH_REDIS_REST_TOKEN,
          );
        })
        .catch((error) => {
          initialization = undefined;
          monitor.report('DEPENDENCY_INITIALIZATION_FAILED');
          throw error;
        });
    }
    return initialization;
  };
}

const initializeRuntime = createRuntimeInitializer({
  connectDatabase,
  createRedisClient,
  env,
});

module.exports = { createRuntimeInitializer, initializeRuntime };
