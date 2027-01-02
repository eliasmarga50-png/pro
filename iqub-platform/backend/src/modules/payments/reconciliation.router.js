const express = require('express');

/**
 * `requireSuperAdmin` must check the Super-Admin role (with MFA) or reject the
 * request, exactly like the KYC admin routes.
 */
function createReconciliationRouter({
  reconciliationService,
  requireSuperAdmin,
}) {
  const router = express.Router();

  router.get(
    '/admin/reconciliation',
    requireSuperAdmin,
    async (req, res, next) => {
      try {
        const result = await reconciliationService.getReconciliation(req.query);
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  );

  return router;
}

module.exports = {
  createReconciliationRouter,
};
