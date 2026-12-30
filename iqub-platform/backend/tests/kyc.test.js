const request = require('supertest');
const { createApp } = require('../src/app');
const { InMemoryUserRepository } = require('../src/modules/auth/user.repository');
const { InMemoryKycRepository } = require('../src/modules/kyc/kyc.repository');
const { createEncryptedStorage } = require('../src/storage/encrypted-storage');
const { issueTokenPair } = require('../src/modules/auth/jwt');

describe('RB3: Encrypted KYC Service, Signed URLs & Admin Review', () => {
  const jwtSecrets = {
    accessSecret: 'test-access-secret-value-at-least-32-chars',
    refreshSecret: 'test-refresh-secret-value-at-least-32-chars',
  };

  function setup() {
    const userRepository = new InMemoryUserRepository();
    const kycRepository = new InMemoryKycRepository();
    const auditEvents = [];
    const storage = createEncryptedStorage({
      encryptionKey: 'test-aes-256-key-material',
      signingSecret: 'test-signed-url-secret',
    });

    const app = createApp({
      jwtSecrets,
      userRepository,
      kycRepository,
      storage,
      auditLogger: async (event) => auditEvents.push(event),
      nodeEnv: 'test',
    });

    return { app, userRepository, kycRepository, storage, auditEvents };
  }

  test('encrypts uploaded ID, serves via short-lived signed URL, and logs admin approval', async () => {
    const { app, userRepository, kycRepository, storage, auditEvents } = setup();

    const user = await userRepository.create({
      phoneNumber: '+251911777888',
      platformRole: 'USER',
    });
    const admin = await userRepository.create({
      phoneNumber: '+251911999000',
      platformRole: 'SUPER_ADMIN',
      mfaEnabled: true,
    });

    const userToken = issueTokenPair(user, jwtSecrets).accessToken;
    const adminToken = issueTokenPair(admin, jwtSecrets, { mfaVerified: true }).accessToken;

    const rawBytes = Buffer.from('synthetic-fayda-id-image-bytes');
    const submitRes = await request(app)
      .post('/api/v1/auth/kyc')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        fullName: 'Abebe Bikila',
        documentType: 'FAYDA_ID',
        idNumber: 'FIN-123456789',
        documentBase64: rawBytes.toString('base64'),
        mimeType: 'image/png',
      });

    expect(submitRes.status).toBe(201);
    expect(submitRes.body.kycStatus).toBe('PENDING');
    expect(submitRes.body.documentNumberMasked).toBe('*********6789');

    // Stored bytes must be encrypted (not plaintext).
    const storedRecord = await kycRepository.findByUserId(user.id);
    const rawEncrypted = storage.getRawEncryptedObject(storedRecord.documentObjectKey);
    expect(rawEncrypted).not.toBeNull();
    expect(rawEncrypted.ciphertext.includes(rawBytes)).toBe(false);

    // Super-Admin lists queue and fetches signed URL.
    const queueRes = await request(app)
      .get('/api/v1/admin/kyc?status=PENDING')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.items).toHaveLength(1);
    const signedUrl = queueRes.body.items[0].idDocumentSignedUrl;
    expect(signedUrl).toContain('/api/v1/kyc/documents/');

    // Fetching signed URL returns decrypted bytes with no-store cache header.
    const docRes = await request(app).get(signedUrl);
    expect(docRes.status).toBe(200);
    expect(docRes.headers['cache-control']).toContain('no-store');
    expect(Buffer.compare(docRes.body, rawBytes)).toBe(0);

    // Tampered token must be rejected.
    const tamperedRes = await request(app).get(`${signedUrl}tampered`);
    expect(tamperedRes.status).toBe(403);
    expect(tamperedRes.body.code).toBe('INVALID_DOCUMENT_TOKEN');

    // Admin approves KYC.
    const approveRes = await request(app)
      .patch(`/api/v1/admin/kyc/${user.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.status).toBe('VERIFIED');

    const updatedUser = await userRepository.findById(user.id);
    expect(updatedUser.kycStatus).toBe('VERIFIED');
    expect(auditEvents.map((e) => e.action)).toEqual(['kyc.submitted', 'kyc.approved']);
  });

  test('rejecting KYC requires a reason and records it in user and audit log', async () => {
    const { app, userRepository, auditEvents } = setup();
    const user = await userRepository.create({
      phoneNumber: '+251911555666',
      platformRole: 'USER',
    });
    const admin = await userRepository.create({
      phoneNumber: '+251911666777',
      platformRole: 'SUPER_ADMIN',
      mfaEnabled: true,
    });
    const userToken = issueTokenPair(user, jwtSecrets).accessToken;
    const adminToken = issueTokenPair(admin, jwtSecrets, { mfaVerified: true }).accessToken;

    await request(app)
      .post('/api/v1/auth/kyc')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        fullName: 'Kebede Michael',
        documentType: 'NATIONAL_ID',
        idNumber: 'NID-99887766',
        documentBase64: Buffer.from('blurry-id').toString('base64'),
        mimeType: 'image/jpeg',
      });

    const missingReasonRes = await request(app)
      .patch(`/api/v1/admin/kyc/${user.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'REJECTED' });
    expect(missingReasonRes.status).toBe(400);

    const rejectRes = await request(app)
      .patch(`/api/v1/admin/kyc/${user.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'REJECTED', reason: 'Document photo is blurry' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.rejectionReason).toBe('Document photo is blurry');
    expect(auditEvents[1].action).toBe('kyc.rejected');
  });
});
