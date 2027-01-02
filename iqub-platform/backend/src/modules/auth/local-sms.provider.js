const { SmsProvider } = require('../notifications/sms.provider');
const { maskPhoneNumber } = require('./phone');

/**
 * Local test SMS driver for offline development and automated tests.
 * Never logs raw OTP codes in production.
 */
class LocalTestSmsProvider extends SmsProvider {
  constructor() {
    super();
    this.sentMessages = [];
  }

  async sendSms({ to, message }) {
    const record = {
      to,
      toMasked: maskPhoneNumber(to),
      message,
      sentAt: new Date().toISOString(),
      provider: 'local-test',
    };
    this.sentMessages.push(record);
    return {
      success: true,
      provider: 'local-test',
      messageId: `local-${this.sentMessages.length}`,
    };
  }

  getLastMessage(phoneNumber) {
    for (let i = this.sentMessages.length - 1; i >= 0; i -= 1) {
      if (this.sentMessages[i].to === phoneNumber) {
        return this.sentMessages[i];
      }
    }
    return null;
  }

  clear() {
    this.sentMessages = [];
  }
}

module.exports = {
  LocalTestSmsProvider,
};
