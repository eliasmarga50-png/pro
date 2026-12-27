const crypto = require('crypto');
const { User } = require('../users/user.model');

class InMemoryUserRepository {
  constructor() {
    this.users = new Map();
    this.phoneIndex = new Map();
  }

  async findByPhone(phoneNumber) {
    const id = this.phoneIndex.get(phoneNumber);
    if (!id) return null;
    const user = this.users.get(id);
    return user ? { ...user } : null;
  }

  async findById(id) {
    const user = this.users.get(String(id));
    return user ? { ...user } : null;
  }

  async create(data) {
    const existingId = this.phoneIndex.get(data.phoneNumber);
    if (existingId) {
      const err = new Error('Duplicate phoneNumber');
      err.code = 11000;
      throw err;
    }

    const id = data.id || crypto.randomBytes(12).toString('hex');
    const now = new Date().toISOString();
    const record = {
      id,
      _id: id,
      fullName: data.fullName || '',
      phoneNumber: data.phoneNumber,
      platformRole: data.platformRole || 'USER',
      kycStatus: data.kycStatus || 'NONE',
      kycRejectionReason: data.kycRejectionReason ?? null,
      mfaEnabled: Boolean(data.mfaEnabled),
      mfaSecretEncrypted: data.mfaSecretEncrypted ?? null,
      isActive: data.isActive !== false,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(id, record);
    this.phoneIndex.set(record.phoneNumber, id);
    return { ...record };
  }

  async updateById(id, patch) {
    const key = String(id);
    const existing = this.users.get(key);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.users.set(key, updated);
    return { ...updated };
  }

  clear() {
    this.users.clear();
    this.phoneIndex.clear();
  }
}

class MongooseUserRepository {
  constructor(model = User) {
    this.model = model;
  }

  toPublicObject(doc) {
    if (!doc) return null;
    const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
    return {
      ...obj,
      id: String(obj._id),
    };
  }

  async findByPhone(phoneNumber) {
    const doc = await this.model.findOne({ phoneNumber }).select('+mfaSecretEncrypted');
    return this.toPublicObject(doc);
  }

  async findById(id) {
    const doc = await this.model.findById(id).select('+mfaSecretEncrypted');
    return this.toPublicObject(doc);
  }

  async create(data) {
    const doc = await this.model.create(data);
    return this.toPublicObject(doc);
  }

  async updateById(id, patch) {
    const doc = await this.model
      .findByIdAndUpdate(id, { $set: patch }, { new: true })
      .select('+mfaSecretEncrypted');
    return this.toPublicObject(doc);
  }
}

module.exports = {
  InMemoryUserRepository,
  MongooseUserRepository,
};
