const express = require('express');
const { AppError } = require('../../shared/errors');
const { idParamsSchema } = require('./payments.validation');

function requireUser(req) {
  if (!req.user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Authentication required');
  }
  return req.user;
}

/** `requireAuth` must set req.user = { id, platformRole } or respond 401. */
function createContributionRouter({
  contributionService,
  progressService = null,
  requireAuth,
}) {
  const router = express.Router();

  router.post(
    '/cycles/:id/contributions',
    requireAuth,
    async (req, res, next) => {
      try {
        const user = requireUser(req);
        const { id } = idParamsSchema.parse(req.params);
        const result = await contributionService.createContribution({
          cycleId: id,
          userId: user.id,
          body: req.body,
        });

        return res.status(201).json(result);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.patch(
    '/contributions/:id/verify',
    requireAuth,
    async (req, res, next) => {
      try {
        const user = requireUser(req);
        const { id } = idParamsSchema.parse(req.params);
        const result = await contributionService.verifyManualReceipt({
          contributionId: id,
          actorId: user.id,
          body: req.body,
        });

        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  );

  if (progressService) {
    router.get(
      '/cycles/:id/contributions/progress',
      requireAuth,
      async (req, res, next) => {
        try {
          const user = requireUser(req);
          const { id } = idParamsSchema.parse(req.params);
          const progress = await progressService.getProgressForMember({
            cycleId: id,
            userId: user.id,
          });

          return res.status(200).json({ progress });
        } catch (err) {
          return next(err);
        }
      },
    );
  }

  return router;
}

module.exports = {
  createContributionRouter,
};
