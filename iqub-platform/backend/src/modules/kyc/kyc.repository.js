class InMemoryKycRepository {
  constructor() {
    this.records = new Map();
  }

  async upsertByUserId(userId, data) {
    const key = String(userId);
    const now = new Date().toISOString();
    const record = {
      userId: key,
      fullName: data.fullName,
      documentType: data.documentType,
      documentNumberMasked: data.documentNumberMasked,
      documentObjectKey: data.documentObjectKey,
      mimeType: data.mimeType,
      status: 'PENDING',
      rejectionReason: null,
      reviewedBy: null,
      reviewedAt: null,
      submittedAt: now,
      updatedAt: now,
    };
    this.records.set(key, record);
    return { ...record };
  }

  async findByUserId(userId) {
    const rec = this.records.get(String(userId));
    return rec ? { ...rec } : null;
  }

  async list({ status, search } = {}) {
    const term = String(search || '').trim().toLowerCase();
    return Array.from(this.records.values())
      .filter((item) => {
        const matchesStatus = !status || status === 'ALL' || item.status === status;
        const matchesSearch =
          !term ||
          item.fullName.toLowerCase().includes(term) ||
          item.userId.toLowerCase().includes(term) ||
          item.documentNumberMasked.toLowerCase().includes(term);
        return matchesStatus && matchesSearch;
      })
      .map((item) => ({ ...item }));
  }

  async updateReview(userId, patch) {
    const key = String(userId);
    const existing = this.records.get(key);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.records.set(key, updated);
    return { ...updated };
  }

  clear() {
    this.records.clear();
  }
}

module.exports = {
  InMemoryKycRepository,
};
