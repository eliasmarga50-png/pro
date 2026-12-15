import { ApiError, apiRequest, isMocksEnabled } from './client';
import webhooksMock from './mocks/webhooks.json';

const mockPayoutOverrides = new Map();

function applyPayoutOverride(payout) {
  const override = mockPayoutOverrides.get(payout.id);
  if (!override) return payout;
  return { ...payout, ...override };
}

export async function fetchReconciliation({ provider = 'ALL' } = {}) {
  const normalizedProvider = String(provider || 'ALL').toUpperCase();

  if (isMocksEnabled()) {
    const matchesProvider = (item) =>
      normalizedProvider === 'ALL' || item.provider === normalizedProvider;

    return {
      transactions: webhooksMock.transactions.filter(matchesProvider),
      webhookLogs: webhooksMock.webhookLogs.filter(matchesProvider),
      retryPendingPayouts: webhooksMock.retryPendingPayouts
        .map(applyPayoutOverride)
        .filter(matchesProvider),
    };
  }

  const params = new URLSearchParams();
  if (normalizedProvider !== 'ALL') {
    params.set('provider', normalizedProvider);
  }
  const query = params.toString();
  const data = await apiRequest(`/admin/reconciliation${query ? `?${query}` : ''}`);

  return {
    transactions: data?.transactions || [],
    webhookLogs: data?.webhookLogs || [],
    retryPendingPayouts: data?.retryPendingPayouts || [],
  };
}

export async function retryPayout(payoutId) {
  if (!payoutId) {
    throw new ApiError({
      code: 'INVALID_PAYOUT_ID',
      message: 'Payout ID is required.',
      details: null,
      status: 400,
    });
  }

  if (isMocksEnabled()) {
    const existing = webhooksMock.retryPendingPayouts.find((p) => p.id === payoutId);
    if (!existing) {
      throw new ApiError({
        code: 'PAYOUT_NOT_FOUND',
        message: 'Payout record not found.',
        details: null,
        status: 404,
      });
    }

    const prev = applyPayoutOverride(existing);
    const updated = {
      ...prev,
      status: 'SUCCESS',
      attemptCount: prev.attemptCount + 1,
      lastError: null,
      updatedAt: new Date().toISOString(),
    };
    mockPayoutOverrides.set(payoutId, updated);
    return updated;
  }

  return apiRequest(`/payouts/${encodeURIComponent(payoutId)}/retry`, {
    method: 'PATCH',
  });
}
