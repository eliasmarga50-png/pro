import { ApiError, apiRequest, isMocksEnabled } from './client';
import kycMock from './mocks/kyc.json';

// Only status overrides are held in memory for mock mode; signed URLs are never cached.
const mockStatusOverrides = new Map();

function applyMockStatus(item) {
  const override = mockStatusOverrides.get(item.userId);
  if (!override) return item;
  return { ...item, ...override };
}

export async function fetchKycQueue({ status = 'ALL', search = '' } = {}) {
  if (isMocksEnabled()) {
    const term = search.trim().toLowerCase();
    const items = kycMock.items.map(applyMockStatus).filter((item) => {
      const matchesStatus = status === 'ALL' || item.status === status;
      const matchesSearch =
        !term ||
        item.fullName.toLowerCase().includes(term) ||
        item.userId.toLowerCase().includes(term) ||
        item.documentNumberMasked.toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
    return { items };
  }

  const params = new URLSearchParams();
  if (status && status !== 'ALL') params.set('status', status);
  if (search.trim()) params.set('search', search.trim());
  const query = params.toString();
  const data = await apiRequest(`/admin/kyc${query ? `?${query}` : ''}`);
  return { items: Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [] };
}

export async function fetchFreshKycSignedUrl(userId) {
  if (!userId) {
    throw new ApiError({
      code: 'INVALID_USER_ID',
      message: 'User ID is required to load the ID preview.',
      details: null,
      status: 400,
    });
  }

  const { items } = await fetchKycQueue({ status: 'ALL', search: '' });
  const record = items.find((item) => item.userId === userId);
  if (!record?.idDocumentSignedUrl) {
    throw new ApiError({
      code: 'DOCUMENT_UNAVAILABLE',
      message: 'Signed ID document URL is unavailable.',
      details: null,
      status: 404,
    });
  }
  return record.idDocumentSignedUrl;
}

export async function updateKycStatus(userId, { status, reason = '' }) {
  if (!userId) {
    throw new ApiError({
      code: 'INVALID_USER_ID',
      message: 'User ID is required.',
      details: null,
      status: 400,
    });
  }

  if (status === 'REJECTED' && !String(reason).trim()) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      message: 'A rejection reason is required.',
      details: { field: 'reason' },
      status: 400,
    });
  }

  if (isMocksEnabled()) {
    const existing = kycMock.items.find((item) => item.userId === userId);
    if (!existing) {
      throw new ApiError({
        code: 'KYC_NOT_FOUND',
        message: 'KYC submission not found.',
        details: null,
        status: 404,
      });
    }

    const updated = {
      status,
      reviewedAt: new Date().toISOString(),
      rejectionReason: status === 'REJECTED' ? String(reason).trim() : null,
    };
    mockStatusOverrides.set(userId, updated);
    return { ...existing, ...updated };
  }

  return apiRequest(`/admin/kyc/${encodeURIComponent(userId)}`, {
    method: 'PATCH',
    body: {
      status,
      ...(status === 'REJECTED' ? { reason: String(reason).trim() } : {}),
    },
  });
}

export function resetKycMockOverrides() {
  mockStatusOverrides.clear();
}
