const express = require('express');

/**
 * Mounted BEFORE express.json() in app.js: the HMAC signature is computed over
 * the exact bytes Chapa sent, so this route needs the raw body.
 */
function createWebhookRouter({ chapaWebhookService }) {
  const router = express.Router();

  router.post(
    '/chapa',
    express.raw({ type: () => true, limit: '1mb' }),
    async (req, res, next) => {
      try {
        const result = await chapaWebhookService.handle({
          rawBody: req.body,
          headers: req.headers,
        });

        return res.status(200).json({ status: 'received', ...result });
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}

module.exports = {
  createWebhookRouter,
};
