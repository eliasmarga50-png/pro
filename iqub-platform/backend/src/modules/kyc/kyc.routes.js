const express = require('express');
const { z } = require('zod');
const { requireSuperAdminMfa } = require('../../middleware/rbac');
const { AppError } = require('../../shared/errors');

const kycSubmitSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  documentType: z
    .enum(['NATIONAL_ID', 'FAYDA_ID', 'PASSPORT', 'DRIVING_LICENSE'])
    .default('FAYDA_ID'),
  idNumber: z.string().trim().min(4, 'ID number is required').max(40),
  documentBase64: z.string().min(1, 'Encoded document content is required'),
  mimeType: z
    .enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
    .default('image/jpeg'),
});

const kycReviewSchema = z
  .object({
    status: z.enum(['VERIFIED', 'REJECTED']),
    reason: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.status === 'REJECTED' && !data.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reason'],
        message: 'A rejection reason is required when rejecting KYC',
      });
    }
  });

function createKycRouter({ kycService, authenticate }) {
  const router = express.Router();

  router.post('/auth/kyc', authenticate, async (req, res, next) => {
    try {
      const parsed = kycSubmitSchema.parse(req.body);
      const fileBuffer = Buffer.from(parsed.documentBase64, 'base64');
      if (fileBuffer.length === 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid document payload');
      }

      const result = await kycService.submitKyc({
        userId: req.user.id,
        fullName: parsed.fullName,
        documentType: parsed.documentType,
        idNumber: parsed.idNumber,
        fileBuffer,
        mimeType: parsed.mimeType,
      });

      return res.status(201).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/admin/kyc', authenticate, requireSuperAdminMfa(), async (req, res, next) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status : 'ALL';
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const result = await kycService.listQueue({ status, search });
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.patch(
    '/admin/kyc/:userId',
    authenticate,
    requireSuperAdminMfa(),
    async (req, res, next) => {
      try {
        const parsed = kycReviewSchema.parse(req.body);
        const result = await kycService.reviewKyc({
          targetUserId: req.params.userId,
          adminUserId: req.user.id,
          status: parsed.status,
          reason: parsed.reason,
        });
        return res.status(200).json(result);
      } catch (err) {
        return next(err);
      }
    },
  );

  router.get('/kyc/documents/:token', async (req, res, next) => {
    try {
      const file = await kycService.serveSignedDocument(req.params.token);
      res.set('Content-Type', file.mimeType);
      res.set('Cache-Control', 'no-store, private');
      return res.status(200).send(file.buffer);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createKycRouter,
};
