const request = require('supertest');
const { createApp } = require('../src/app');
const {
  createContributionRouter,
} = require('../src/modules/payments/contribution.router');
const { buildFixture } = require('./helpers/payments-fixture');
const { oid } = require('./helpers/fakes');

function requireAuth(req, res, next) {
  const id = req.headers['x-test-user'];
  if (!id) {
    return res.status(401).json({
      code: 'UNAUTHENTICATED',
      message: 'Login required',
      details: [],
    });
  }
  req.user = { id, platformRole: 'USER' };
  return next();
}

function setup({ withProgress = true } = {}) {
  const fx = buildFixture();
  fx.groupsPort.countActiveMembers.mockResolvedValue(2);
  const cycle = fx.seedCycle();
  const memberId = String(oid());
  fx.addMember({ userId: memberId, groupId: cycle.groupId });
  fx.seedContribution({ cycleId: cycle._id, status: 'VERIFIED' });

  const app = createApp({
    routers: [
      createContributionRouter({
        contributionService: fx.contributionService,
        progressService: withProgress ? fx.progressService : null,
        requireAuth,
      }),
    ],
  });

  return { app, cycle, memberId };
}

describe('GET /api/v1/cycles/{id}/contributions/progress', () => {
  test('a member sees counts for their cycle', async () => {
    const { app, cycle, memberId } = setup();

    const res = await request(app)
      .get(`/api/v1/cycles/${cycle._id}/contributions/progress`)
      .set('x-test-user', memberId);

    expect(res.status).toBe(200);
    expect(res.body.progress).toMatchObject({
      required: 2,
      verified: 1,
      missing: 1,
      complete: false,
    });
  });

  test('requires login, group membership and a valid id', async () => {
    const { app, cycle } = setup();

    const anonymous = await request(app).get(
      `/api/v1/cycles/${cycle._id}/contributions/progress`,
    );
    expect(anonymous.status).toBe(401);

    const outsider = await request(app)
      .get(`/api/v1/cycles/${cycle._id}/contributions/progress`)
      .set('x-test-user', String(oid()));
    expect(outsider.status).toBe(403);

    const badId = await request(app)
      .get('/api/v1/cycles/nope/contributions/progress')
      .set('x-test-user', String(oid()));
    expect(badId.status).toBe(400);
  });

  test('the route does not exist when no progress service is wired', async () => {
    const { app, cycle, memberId } = setup({ withProgress: false });

    const res = await request(app)
      .get(`/api/v1/cycles/${cycle._id}/contributions/progress`)
      .set('x-test-user', memberId);

    expect(res.status).toBe(404);
  });
});
