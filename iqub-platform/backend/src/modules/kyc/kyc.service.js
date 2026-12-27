const { AppError } = require('../../shared/errors');
const { maskDocumentNumber } = require('../auth/phone');

function createKycService({ kycRepository, userRepository, storage, auditLogger }) {
  async function recordAudit(entry) {
    if (typeof auditLogger === 'function') {
      await auditLogger(entry);
    }
  }

  async function submitKyc({ userId, fullName, documentType, idNumber, fileBuffer, mimeType }) {
    const stored = await storage.putEncryptedDocument({
      buffer: fileBuffer,
      mimeType,
      ownerId: userId,
    });

    const record = await kycRepository.upsertByUserId(userId, {
      fullName: String(fullName).trim(),
      documentType: documentType || 'FAYDA_ID',
      documentNumberMasked: maskDocumentNumber(idNumber),
      documentObjectKey: stored.objectKey,
      mimeType: stored.mimeType,
    });

    await userRepository.updateById(userId, {
      fullName: String(fullName).trim(),
      kycStatus: 'PENDING',
      kycRejectionReason: null,
    });

    await recordAudit({
      actorId: userId,
      action: 'kyc.submitted',
      targetType: 'User',
      targetId: userId,
      metadata: {
        documentType: record.documentType,
        documentNumberMasked: record.documentNumberMasked,
      },
    });

    return {
      userId: record.userId,
      kycStatus: record.status,
      documentType: record.documentType,
      documentNumberMasked: record.documentNumberMasked,
      submittedAt: record.submittedAt,
      message: 'KYC document submitted for review',
    };
  }

  async function listQueue({ status = 'ALL', search = '' } = {}) {
    const records = await kycRepository.list({ status, search });
    return {
      items: records.map((item) => {
        const signed = storage.createSignedUrl(item.documentObjectKey);
        return {
          userId: item.userId,
          fullName: item.fullName,
          documentType: item.documentType,
          documentNumberMasked: item.documentNumberMasked,
          status: item.status,
          rejectionReason: item.rejectionReason,
          submittedAt: item.submittedAt,
          reviewedAt: item.reviewedAt,
          idDocumentSignedUrl: signed.url,
          signedUrlExpiresAt: signed.expiresAt,
        };
      }),
    };
  }

  async function reviewKyc({ targetUserId, adminUserId, status, reason }) {
    if (!['VERIFIED', 'REJECTED'].includes(status)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Status must be VERIFIED or REJECTED');
    }
    if (status === 'REJECTED' && !String(reason || '').trim()) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'A rejection reason is required when rejecting KYC',
        [{ field: 'reason', message: 'Rejection reason is required' }],
      );
    }

    const existing = await kycRepository.findByUserId(targetUserId);
    if (!existing) {
      throw new AppError(404, 'KYC_NOT_FOUND', 'KYC submission not found');
    }

    const reviewedAt = new Date().toISOString();
    const rejectionReason = status === 'REJECTED' ? String(reason).trim() : null;

    const updated = await kycRepository.updateReview(targetUserId, {
      status,
      rejectionReason,
      reviewedBy: adminUserId,
      reviewedAt,
    });

    await userRepository.updateById(targetUserId, {
      kycStatus: status,
      kycRejectionReason: rejectionReason,
    });

    await recordAudit({
      actorId: adminUserId,
      action: status === 'VERIFIED' ? 'kyc.approved' : 'kyc.rejected',
      targetType: 'User',
      targetId: targetUserId,
      metadata: {
        status,
        reason: rejectionReason,
        documentNumberMasked: existing.documentNumberMasked,
      },
    });

    return {
      userId: updated.userId,
      status: updated.status,
      kycStatus: updated.status,
      rejectionReason: updated.rejectionReason,
      reviewedAt: updated.reviewedAt,
    };
  }

  async function serveSignedDocument(token) {
    try {
      return await storage.getDecryptedDocumentByToken(token);
    } catch (err) {
      if (err.code === 'SIGNED_URL_EXPIRED') {
        throw new AppError(403, 'SIGNED_URL_EXPIRED', 'Signed document URL has expired');
      }
      if (err.code === 'DOCUMENT_NOT_FOUND') {
        throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
      }
      throw new AppError(403, 'INVALID_DOCUMENT_TOKEN', 'Invalid or tampered document URL');
    }
  }

  return {
    submitKyc,
    listQueue,
    reviewKyc,
    serveSignedDocument,
  };
}

module.exports = {
  createKycService,
};
