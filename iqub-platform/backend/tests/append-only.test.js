const mongoose = require('mongoose');
const { LedgerEntry } = require('../src/modules/ledger/ledger-entry.model');
const { AuditLog } = require('../src/modules/admin/audit-log.model');

function objectId() {
  return new mongoose.Types.ObjectId();
}

describe('Append-only ledger and audit models', () => {
  test('ledger entries accept valid append-only financial records', async () => {
    const entry = new LedgerEntry({
      groupId: objectId(),
      cycleId: objectId(),
      entryType: 'CONTRIBUTION',
      amountETB: 1000,
      referenceId: objectId(),
    });

    await expect(entry.validate()).resolves.toBeUndefined();
  });

  test('ledger entries reject invalid entry types and missing references', async () => {
    const entry = new LedgerEntry({
      groupId: objectId(),
      cycleId: objectId(),
      entryType: 'UNKNOWN',
      amountETB: 1000,
    });

    await expect(entry.validate()).rejects.toBeInstanceOf(
      mongoose.Error.ValidationError,
    );
  });

  test('audit logs accept masked append-only events', async () => {
    const log = new AuditLog({
      actorId: objectId(),
      action: 'KYC_APPROVED',
      targetType: 'USER',
      targetId: objectId(),
      metadata: { kycStatus: 'VERIFIED' },
    });

    await expect(log.validate()).resolves.toBeUndefined();
  });

  test('query updates and deletes are blocked by append-only middleware', async () => {
    await expect(
      LedgerEntry.updateOne({ _id: objectId() }, { amountETB: 2000 }).exec(),
    ).rejects.toThrow(/cannot be updated or deleted/);

    await expect(AuditLog.deleteMany({}).exec()).rejects.toThrow(
      /cannot be updated or deleted/,
    );
  });

  test('existing documents cannot be saved after creation', () => {
    const log = new AuditLog({
      actorId: objectId(),
      action: 'KYC_APPROVED',
      targetType: 'USER',
      targetId: objectId(),
    });
    log.isNew = false;

    return expect(log.save()).rejects.toThrow(
      'Append-only records cannot be updated',
    );
  });
});
