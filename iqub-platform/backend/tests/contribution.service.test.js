const { buildFixture } = require('./helpers/payments-fixture');
const { oid } = require('./helpers/fakes');
const { ZodError } = require('zod');

function setup(options) {
  const fx = buildFixture(options);
  const cycle = fx.seedCycle();
  const userId = String(oid());
  const membership = fx.addMember({ userId, groupId: cycle.groupId });
  return { fx, cycle, userId, membership };
}

describe('ContributionService.createContribution', () => {
  test('bank transfer creates a PENDING contribution with the group amount, not the client amount', async () => {
    const { fx, cycle, userId } = setup();

    const result = await fx.contributionService.createContribution({
      cycleId: String(cycle._id),
      userId,
      body: {
        method: 'BANK_TRANSFER',
        receiptUrl: 'https://files.example/receipt.png',
        amountETB: 1,
      },
    });

    expect(result.checkoutUrl).toBeUndefined();
    expect(result.contribution).toMatchObject({
      method: 'BANK_TRANSFER',
      status: 'PENDING',
      amountETB: 1000,
      receiptUrl: 'https://files.example/receipt.png',
    });
    expect(fx.gateway.initializeTransaction).not.toHaveBeenCalled();
  });

  test('a Chapa contribution stores providerRef first and returns the checkout url', async () => {
    const { fx, cycle, userId } = setup();
    fx.groupsPort.calculatePenaltyETB.mockResolvedValue(50);

    const result = await fx.contributionService.createContribution({
      cycleId: String(cycle._id),
      userId,
      body: { method: 'CHAPA' },
    });

    expect(result.checkoutUrl).toBe('https://pay.example/checkout');
    expect(result.contribution).toMatchObject({
      method: 'CHAPA',
      status: 'PENDING',
      penaltyETB: 50,
      providerRef: 'IQ-fixed-1',
    });
    expect(fx.gateway.initializeTransaction).toHaveBeenCalledWith({
      amountETB: 1050,
      txRef: 'IQ-fixed-1',
      returnUrl: 'https://app.example/payments/complete?tx_ref=IQ-fixed-1',
      customer: { phoneNumber: '0911000000' },
    });
  });

  test('if the gateway cannot start the payment the contribution is REJECTED and a 502 is returned', async () => {
    const { fx, cycle, userId } = setup();
    fx.gateway.initializeTransaction.mockRejectedValue(new Error('down'));

    await expect(
      fx.contributionService.createContribution({
        cycleId: String(cycle._id),
        userId,
        body: { method: 'CHAPA' },
      }),
    ).rejects.toMatchObject({ statusCode: 502, code: 'PAYMENT_GATEWAY_ERROR' });

    expect(fx.Contribution.store[0].status).toBe('REJECTED');
  });

  test('a member can retry after a REJECTED attempt without creating a second record', async () => {
    const { fx, cycle, userId } = setup();
    fx.gateway.initializeTransaction.mockRejectedValueOnce(new Error('down'));

    await expect(
      fx.contributionService.createContribution({
        cycleId: String(cycle._id),
        userId,
        body: { method: 'CHAPA' },
      }),
    ).rejects.toThrow();

    const retry = await fx.contributionService.createContribution({
      cycleId: String(cycle._id),
      userId,
      body: { method: 'CHAPA' },
    });

    expect(retry.checkoutUrl).toBeDefined();
    expect(fx.Contribution.store).toHaveLength(1);
    expect(fx.Contribution.store[0].status).toBe('PENDING');
  });

  test('paying twice is blocked while a payment is pending or after it is verified', async () => {
    const { fx, cycle, userId } = setup();
    const body = {
      method: 'BANK_TRANSFER',
      receiptUrl: 'https://files.example/r.png',
    };
    const args = { cycleId: String(cycle._id), userId, body };

    await fx.contributionService.createContribution(args);
    await expect(
      fx.contributionService.createContribution(args),
    ).rejects.toMatchObject({ statusCode: 409, code: 'PAYMENT_IN_PROGRESS' });

    fx.Contribution.store[0].status = 'VERIFIED';
    await expect(
      fx.contributionService.createContribution(args),
    ).rejects.toMatchObject({ statusCode: 409, code: 'ALREADY_CONTRIBUTED' });
  });

  test('only active members of the cycle group can contribute', async () => {
    const { fx, cycle } = setup();
    const outsider = String(oid());
    const pending = String(oid());
    fx.addMember({
      userId: pending,
      groupId: cycle.groupId,
      status: 'PENDING',
    });

    for (const userId of [outsider, pending]) {
      await expect(
        fx.contributionService.createContribution({
          cycleId: String(cycle._id),
          userId,
          body: { method: 'CHAPA' },
        }),
      ).rejects.toMatchObject({ statusCode: 403, code: 'NOT_A_GROUP_MEMBER' });
    }
  });

  test('unknown or closed cycles are rejected', async () => {
    const { fx, userId } = setup();
    const closed = fx.seedCycle({ status: 'CLOSED' });

    await expect(
      fx.contributionService.createContribution({
        cycleId: String(oid()),
        userId,
        body: { method: 'CHAPA' },
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'CYCLE_NOT_FOUND' });

    await expect(
      fx.contributionService.createContribution({
        cycleId: String(closed._id),
        userId,
        body: { method: 'CHAPA' },
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: 'CYCLE_NOT_OPEN' });
  });

  test('a method without a configured gateway returns 501', async () => {
    const { fx, cycle, userId } = setup();

    await expect(
      fx.contributionService.createContribution({
        cycleId: String(cycle._id),
        userId,
        body: { method: 'TELEBIRR' },
      }),
    ).rejects.toMatchObject({
      statusCode: 501,
      code: 'PAYMENT_METHOD_UNAVAILABLE',
    });
  });

  test('invalid bodies fail validation', async () => {
    const { fx, cycle, userId } = setup();
    const args = { cycleId: String(cycle._id), userId };

    await expect(
      fx.contributionService.createContribution({
        ...args,
        body: { method: 'BANK_TRANSFER' },
      }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      fx.contributionService.createContribution({
        ...args,
        body: { method: 'CASH' },
      }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      fx.contributionService.createContribution({
        ...args,
        body: {
          method: 'BANK_TRANSFER',
          receiptUrl: 'http://insecure.example/r.png',
        },
      }),
    ).rejects.toBeInstanceOf(ZodError);
  });
});

describe('ContributionService.verifyManualReceipt', () => {
  async function withReceipt() {
    const ctx = setup();
    const { fx, cycle, userId } = ctx;
    const leaderId = String(oid());
    const leader = fx.addMember({
      userId: leaderId,
      groupId: cycle.groupId,
      groupRole: 'GROUP_LEADER',
    });
    const { contribution } = await fx.contributionService.createContribution({
      cycleId: String(cycle._id),
      userId,
      body: {
        method: 'BANK_TRANSFER',
        receiptUrl: 'https://files.example/receipt.png',
      },
    });
    return { ...ctx, leaderId, leader, contributionId: contribution.id };
  }

  test('a leader approving the receipt verifies it and writes the ledger and audit log', async () => {
    const { fx, leaderId, contributionId } = await withReceipt();

    const result = await fx.contributionService.verifyManualReceipt({
      contributionId,
      actorId: leaderId,
      body: { decision: 'APPROVE' },
    });

    expect(result.contribution.status).toBe('VERIFIED');
    expect(fx.LedgerEntry.store).toHaveLength(1);
    expect(fx.AuditLog.store[0]).toMatchObject({
      action: 'RECEIPT_VERIFIED',
      actorId: leaderId,
    });
  });

  test('a treasurer can also reject with a reason, and nothing reaches the ledger', async () => {
    const { fx, cycle, contributionId } = await withReceipt();
    const treasurerId = String(oid());
    fx.addMember({
      userId: treasurerId,
      groupId: cycle.groupId,
      groupRole: 'GROUP_TREASURER',
    });

    const result = await fx.contributionService.verifyManualReceipt({
      contributionId,
      actorId: treasurerId,
      body: { decision: 'REJECT', reason: 'Receipt is unreadable' },
    });

    expect(result.contribution.status).toBe('REJECTED');
    expect(fx.LedgerEntry.store).toHaveLength(0);
    expect(fx.AuditLog.store[0].metadata).toMatchObject({
      reason: 'Receipt is unreadable',
    });
  });

  test('rejecting without a reason fails validation', async () => {
    const { fx, leaderId, contributionId } = await withReceipt();

    await expect(
      fx.contributionService.verifyManualReceipt({
        contributionId,
        actorId: leaderId,
        body: { decision: 'REJECT' },
      }),
    ).rejects.toBeInstanceOf(ZodError);
  });

  test('regular members and outsiders cannot review receipts', async () => {
    const { fx, cycle, userId, contributionId } = await withReceipt();
    const otherMember = String(oid());
    fx.addMember({ userId: otherMember, groupId: cycle.groupId });

    for (const actorId of [userId, otherMember, String(oid())]) {
      await expect(
        fx.contributionService.verifyManualReceipt({
          contributionId,
          actorId,
          body: { decision: 'APPROVE' },
        }),
      ).rejects.toMatchObject({
        statusCode: 403,
        code: 'INSUFFICIENT_GROUP_ROLE',
      });
    }
  });

  test('a treasurer cannot approve their own receipt', async () => {
    const ctx = setup();
    const { fx, cycle } = ctx;
    const treasurerId = String(oid());
    fx.addMember({
      userId: treasurerId,
      groupId: cycle.groupId,
      groupRole: 'GROUP_TREASURER',
    });
    const { contribution } = await fx.contributionService.createContribution({
      cycleId: String(cycle._id),
      userId: treasurerId,
      body: {
        method: 'BANK_TRANSFER',
        receiptUrl: 'https://files.example/r.png',
      },
    });

    await expect(
      fx.contributionService.verifyManualReceipt({
        contributionId: contribution.id,
        actorId: treasurerId,
        body: { decision: 'APPROVE' },
      }),
    ).rejects.toMatchObject({
      statusCode: 403,
      code: 'SELF_VERIFICATION_FORBIDDEN',
    });
  });

  test('a receipt can only be reviewed once, and only bank receipts are reviewable', async () => {
    const { fx, cycle, leaderId, contributionId } = await withReceipt();

    await fx.contributionService.verifyManualReceipt({
      contributionId,
      actorId: leaderId,
      body: { decision: 'APPROVE' },
    });
    await expect(
      fx.contributionService.verifyManualReceipt({
        contributionId,
        actorId: leaderId,
        body: { decision: 'APPROVE' },
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONTRIBUTION_NOT_PENDING',
    });
    expect(fx.LedgerEntry.store).toHaveLength(1);

    const gatewayPayment = fx.seedContribution({ cycleId: cycle._id });
    await expect(
      fx.contributionService.verifyManualReceipt({
        contributionId: String(gatewayPayment._id),
        actorId: leaderId,
        body: { decision: 'APPROVE' },
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'NOT_A_MANUAL_RECEIPT' });

    await expect(
      fx.contributionService.verifyManualReceipt({
        contributionId: String(oid()),
        actorId: leaderId,
        body: { decision: 'APPROVE' },
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'CONTRIBUTION_NOT_FOUND',
    });
  });
});
