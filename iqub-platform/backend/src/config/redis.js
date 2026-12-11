const { Redis } = require('@upstash/redis');

let redisClient = null;

function createRedisClient(url, token) {
  if (!url || !token) {
    return null;
  }

  redisClient = new Redis({ url, token });
  return redisClient;
}

function getRedisClient() {
  return redisClient;
}

async function checkRedisHealth(client = redisClient) {
  if (!client) {
    return { status: 'down', message: 'Upstash Redis is not configured' };
  }

  try {
    const pong = await client.ping();
    if (pong === 'PONG' || pong === 'OK' || pong === true) {
      return { status: 'up' };
    }
    return { status: 'down', message: 'Unexpected Redis ping response' };
  } catch (err) {
    return { status: 'down', message: err.message };
  }
}

module.exports = {
  createRedisClient,
  getRedisClient,
  checkRedisHealth,
};
