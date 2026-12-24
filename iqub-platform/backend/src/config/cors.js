const cors = require('cors');
const { env } = require('./env');

function createCorsMiddleware(
  allowedOrigins = [env.FRONTEND_ORIGIN, env.DASHBOARD_ORIGIN],
) {
  const originSet = new Set(allowedOrigins.filter(Boolean));

  return cors({
    origin(origin, callback) {
      if (!origin || originSet.has(origin)) {
        return callback(null, true);
      }

      const error = new Error(`Origin ${origin} is not allowed by CORS policy`);
      error.statusCode = 403;
      error.code = 'CORS_ORIGIN_FORBIDDEN';
      return callback(error);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
}

module.exports = {
  createCorsMiddleware,
};
