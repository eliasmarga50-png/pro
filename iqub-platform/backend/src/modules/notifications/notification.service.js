
const { Notification } = require('./notification.model');
const { getSmsTemplate } = require('./sms.templates');
const { NotificationRetry } = require('./notification.retry');

class NotificationService {
  constructor({
    smsProvider = null,
    NotificationModel = Notification,
    retry = new NotificationRetry(),
  } = {}) {
    this.smsProvider = smsProvider;
    this.NotificationModel = NotificationModel;
    this.retry = retry;
  }

  async createInAppNotification({
    userId,
    groupId = null,
    type,
    title,
    message,
    language = 'en',
  }) {
    return this.NotificationModel.create({
      userId,
      groupId,
      type,
      title,
      message,
      language,
      channel: 'IN_APP',
      status: 'SENT',
      sentAt: new Date(),
    });
  }

  async sendSmsNotification({
    userId,
    phoneNumber,
    groupId = null,
    type,
    title,
    templateType,
    language = 'en',
    values = {},
  }) {
    const message = getSmsTemplate(templateType, language, values);

    const notification = await this.NotificationModel.create({
      userId,
      groupId,
      type,
      title,
      message,
      language,
      channel: 'SMS',
      status: 'PENDING',
    });

    const delivery = await this.retry.execute(async () => {
      if (!this.smsProvider) {
        throw new Error('SMS provider is not configured');
      }

      return this.smsProvider.sendSms({
        to: phoneNumber,
        message,
      });
    });

    if (delivery.success) {
      notification.status = 'SENT';
      notification.sentAt = new Date();
      await notification.save();

      return {
        notification,
        fallbackUsed: false,
        attempts: delivery.attempts,
      };
    }

    notification.status = 'FAILED';
    await notification.save();

    const fallbackNotification = await this.createInAppNotification({
      userId,
      groupId,
      type,
      title,
      message,
      language,
    });

    return {
      notification,
      fallbackNotification,
      fallbackUsed: true,
      attempts: delivery.attempts,
      error: delivery.error.message,
    };
  }
}

module.exports = {
  NotificationService,
};
