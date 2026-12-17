
class SmsProvider {
  async sendSms(_options) {
    throw new Error('sendSms() must be implemented by a provider');
  }
}

module.exports = {
  SmsProvider,
};
