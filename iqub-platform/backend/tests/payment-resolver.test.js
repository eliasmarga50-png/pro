const { buildFixture, makeGateway } = require('./helpers/payments-fixture');
const { oid } = require('./helpers/fakes');

function setup(options) {
  const fx = buildFixture(options);
  const cycle = fx.seedCycle();
  return { fx, cycle };
}

describe('PaymentResolver and settlement', () => {
  test('a confirmed payment becomes VERIFIED and is written to the ledger', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockResolvedValue({
      status: 'SUCCESS',
      amountETB: 1050,
      currency: 'ETB',
    });
    const contribution = fx.seedContribution({
      cycleId: cycle._id,
      penaltyETB: 50,
    });

    const result = await fx.resolver.resolve(contribution);

    expect(result).toEqual({ outcome: 'VERIFIED' });
    expect(fx.Contribution.store[0].status).toBe('VERIFIED');
    expect(fx.LedgerEntry.store.map((e) => [e.entryType, e.amountETB])).toEqual(
      [
        ['CONTRIBUTION', 1000],
        ['PENALTY', 50],
      ],
    );
    expect(fx.LedgerEntry.store[0]).toMatchObject({
      groupId: cycle.groupId,
      cycleId: cycle._id,
      referenceId: contribution._id,
    });
    expect(fx.AuditLog.store[0]).toMatchObject({
      action: 'PAYMENT_VERIFIED',
      targetType: 'CONTRIBUTION',
    });
  });

  test('resolving the same payment twice never double-counts the ledger', async () => {
    const { fx, cycle } = setup();
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    await fx.resolver.resolve(contribution);
    const second = await fx.resolver.resolve(fx.Contribution.store[0]);

    expect(second).toEqual({ outcome: 'ALREADY_VERIFIED' });
    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('two concurrent settlements credit the ledger only once', async () => {
    const { fx, cycle } = setup();
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    await Promise.all([
      fx.resolver.resolve(contribution),
      fx.resolver.resolve(contribution),
    ]);

    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('an amount that does not match is not credited and is audited', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockResolvedValue({
      status: 'SUCCESS',
      amountETB: 10,
      currency: 'ETB',
    });
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    const result = await fx.resolver.resolve(contribution);

    expect(result).toEqual({ outcome: 'AMOUNT_MISMATCH' });
    expect(fx.Contribution.store[0].status).toBe('PENDING');
    expect(fx.LedgerEntry.store).toHaveLength(0);
    expect(fx.AuditLog.store[0].action).toBe('PAYMENT_AMOUNT_MISMATCH');
  });

  test('a payment in another currency is not credited', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockResolvedValue({
      status: 'SUCCESS',
      amountETB: 1000,
      currency: 'USD',
    });
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    expect(await fx.resolver.resolve(contribution)).toEqual({
      outcome: 'AMOUNT_MISMATCH',
    });
    expect(fx.LedgerEntry.store).toHaveLength(0);
  });

  test('a failed payment is marked REJECTED so the member can try again', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockResolvedValue({ status: 'FAILED' });
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    expect(await fx.resolver.resolve(contribution)).toEqual({
      outcome: 'FAILED',
    });
    expect(fx.Contribution.store[0].status).toBe('REJECTED');
    expect(fx.LedgerEntry.store).toHaveLength(0);
  });

  test('a pending payment stays pending', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockResolvedValue({ status: 'PENDING' });
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    expect(await fx.resolver.resolve(contribution)).toEqual({
      outcome: 'STILL_PENDING',
    });
    expect(fx.Contribution.store[0].status).toBe('PENDING');
  });

  test('an unknown reference is abandoned only after the grace period', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockResolvedValue({ status: 'NOT_FOUND' });
    const young = fx.seedContribution({ cycleId: cycle._id });
    const old = fx.seedContribution({
      cycleId: cycle._id,
      createdAt: new Date(fx.clock.now().getTime() - 2 * 60 * 60 * 1000),
    });

    expect(await fx.resolver.resolve(young)).toEqual({
      outcome: 'STILL_PENDING',
    });
    expect(await fx.resolver.resolve(old)).toEqual({ outcome: 'ABANDONED' });
    expect(fx.Contribution.store[1].status).toBe('REJECTED');
  });

  test('a late success is still credited after the payment was rejected', async () => {
    const { fx, cycle } = setup();
    const contribution = fx.seedContribution({
      cycleId: cycle._id,
      status: 'REJECTED',
    });

    expect(await fx.resolver.resolve(contribution)).toEqual({
      outcome: 'VERIFIED',
    });
    expect(fx.LedgerEntry.store).toHaveLength(1);
  });

  test('a provider outage becomes a retryable 503 and changes nothing', async () => {
    const { fx, cycle } = setup();
    fx.gateway.verifyTransaction.mockRejectedValue(new Error('timeout'));
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    await expect(fx.resolver.resolve(contribution)).rejects.toMatchObject({
      statusCode: 503,
      code: 'GATEWAY_UNAVAILABLE',
    });
    expect(fx.Contribution.store[0].status).toBe('PENDING');
  });

  test('if writing the ledger fails, the VERIFIED status is rolled back', async () => {
    const { fx, cycle } = setup({ failLedgerWhen: () => true });
    const contribution = fx.seedContribution({ cycleId: cycle._id });

    await expect(fx.resolver.resolve(contribution)).rejects.toThrow(
      /simulated create failure/,
    );
    expect(fx.Contribution.store[0].status).toBe('PENDING');
    expect(fx.LedgerEntry.store).toHaveLength(0);
  });

  test('a method with no configured gateway is reported clearly', async () => {
    const { fx } = setup();
    const contribution = fx.seedContribution({
      method: 'TELEBIRR',
      cycleId: oid(),
    });

    await expect(fx.resolver.resolve(contribution)).rejects.toMatchObject({
      statusCode: 501,
      code: 'PAYMENT_METHOD_UNAVAILABLE',
    });
  });

  test('makeGateway helper returns independent mocks', () => {
    expect(makeGateway()).not.toBe(makeGateway());
  });
});
