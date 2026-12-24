const {
  EthioTelecomProvider,
} = require('../src/modules/notifications/ethio-telecom.provider');

describe('EthioTelecomProvider', () => {
  test('rejects incomplete configuration', async () => {
    const provider = new EthioTelecomProvider({
      baseUrl: '',
      tenantId: '',
      accessToken: '',
    });

    await expect(
      provider.sendSms({
        to: '+251900000000',
        message: 'Test notification',
      }),
    ).rejects.toThrow('Ethio Telecom configuration is incomplete');
  });

  test('rejects missing recipient or message', async () => {
    const provider = new EthioTelecomProvider({
      baseUrl: 'https://example.com',
      tenantId: 'test-tenant',
      accessToken: 'test-token',
    });

    await expect(provider.sendSms({ to: '', message: 'Test' })).rejects.toThrow(
      'Recipient and message are required',
    );
  });

  test('keeps live SMS sending disabled until authentication is verified', async () => {
    const provider = new EthioTelecomProvider({
      baseUrl: 'https://example.com',
      tenantId: 'test-tenant',
      accessToken: 'test-token',
    });

    await expect(
      provider.sendSms({
        to: '+251900000000',
        message: 'Test notification',
      }),
    ).rejects.toThrow(
      'Ethio Telecom API authentication must be verified before live sending',
    );
  });
});
