
const { SmsProvider } = require('./sms.provider');

class EthioTelecomProvider extends SmsProvider {
  constructor({ baseUrl, tenantId, accessToken }) {
    super();

    this.baseUrl = baseUrl;
    this.tenantId = tenantId;
    this.accessToken = accessToken;
  }

  async sendSms({ to, message }) {
    if (!this.baseUrl || !this.tenantId || !this.accessToken) {
      throw new Error('Ethio Telecom configuration is incomplete');
    }

    if (!to || !message) {
      throw new Error('Recipient and message are required');
    }

    throw new Error(
      'Ethio Telecom API authentication must be verified before live sending'
    );
  }
}

module.exports = {
  EthioTelecomProvider,
};
