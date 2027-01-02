const express = require('express');
const { AppError } = require('../../shared/errors');
const { ledgerParamsSchema } = require('./ledger.validation');

/**
 * `requireAuth` is the auth module's middleware. It must set
 * req.user = { id, platformRole } or respond 401.
 */
function createLedgerRouter({ ledgerService, requireAuth }) {
  const router = express.Router();

  router.get('/iqubs/:id/ledger', requireAuth, async (req, res, next) => {
    try {
      if (!req.user) {
        throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
      }

      const { id } = ledgerParamsSchema.parse(req.params);
      const result = await ledgerService.listLedger({
        groupId: id,
        userId: req.user.id,
        query: req.query,
      });

      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createLedgerRouter,
};
