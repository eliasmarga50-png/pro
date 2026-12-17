import { ApiError, isMocksEnabled } from './client';
import { fetchKycQueue } from './kyc';
import disputesMock from './mocks/disputes.json';
import { fetchReconciliation } from './payments';

const mockDisputeOverrides = new Map();

function applyDisputeOverride(dispute) {
  const override = mockDisputeOverrides.get(dispute.id);
  if (!override) return dispute;
  return { ...dispute, ...override };
}

export async function fetchDisputes({ status = 'ALL' } = {}) {
  if (!isMocksEnabled()) {
    // TODO(disputes-endpoint): Wire to backend disputes endpoint once defined.
    throw new ApiError({
      code: 'ENDPOINT_NOT_DEFINED',
      message: 'Disputes API endpoint is not yet defined. Enable VITE_USE_MOCKS=true for mock data.',
      details: null,
      status: 501,
    });
  }

  const items = disputesMock.disputes
    .map(applyDisputeOverride)
    .filter((item) => status === 'ALL' || item.status === status);

  return { items };
}

export async function updateDisputeStatus(disputeId, { status, note }) {
  if (!isMocksEnabled()) {
    throw new ApiError({
      code: 'ENDPOINT_NOT_DEFINED',
      message: 'Dispute update endpoint is not yet defined.',
      details: null,
      status: 501,
    });
  }

  const existing = disputesMock.disputes.find((d) => d.id === disputeId);
  if (!existing) {
    throw new ApiError({
      code: 'DISPUTE_NOT_FOUND',
      message: 'Dispute record not found.',
      details: null,
      status: 404,
    });
  }

  const current = applyDisputeOverride(existing);
  const nextNotes = note
    ? [...current.notes, String(note).trim()]
    : current.notes;

  const updated = {
    ...current,
    status: status || current.status,
    notes: nextNotes,
  };
  mockDisputeOverrides.set(disputeId, updated);
  return updated;
}

export async function fetchPlatformAnalytics() {
  if (isMocksEnabled()) {
    return disputesMock.analytics;
  }

  // Derive analytics strictly from the allowed endpoints: GET /admin/kyc and GET /admin/reconciliation.
  const [kycResult, reconResult] = await Promise.all([
    fetchKycQueue({ status: 'ALL' }),
    fetchReconciliation({ provider: 'ALL' }),
  ]);

  const kycItems = kycResult.items || [];
  const transactions = reconResult.transactions || [];
  const retryPendingPayouts = reconResult.retryPendingPayouts || [];

  const pendingKycCount = kycItems.filter((item) => item.status === 'PENDING').length;
  const approvedCount = kycItems.filter((item) => item.status === 'APPROVED').length;
  const rejectedCount = kycItems.filter((item) => item.status === 'REJECTED').length;
  const dailyVolumeEtb = transactions.reduce(
    (sum, txn) => sum + Number(txn.amountEtb || 0),
    0
  );

  return {
    stats: {
      activeIqubGroups: new Set(transactions.map((t) => t.groupName).filter(Boolean)).size,
      pendingKycCount,
      dailyVolumeEtb,
      retryPendingPayouts: retryPendingPayouts.length,
      openDisputes: 0,
    },
    dailyVolumeSeries: [],
    kycBreakdown: [
      { label: 'Approved', count: approvedCount, color: '#059669' },
      { label: 'Pending', count: pendingKycCount, color: '#d97706' },
      { label: 'Rejected', count: rejectedCount, color: '#e11d48' },
    ],
  };
}
