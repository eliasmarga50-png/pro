
const { NotificationService } = require('../src/modules/notifications/notification.service');
const { NotificationRetry } = require('../src/modules/notifications/notification.retry');

describe('NotificationService', () => {
  let mockSmsProvider;
  let mockNotificationModel;
  let service;
  let retry;

  beforeEach(() => {
    mockSmsProvider = {
      sendSms: jest.fn(),
    };

    mockNotificationModel = {
      create: jest.fn().mockImplementation(async (data) => ({
        ...data,
        save: jest.fn().mockResolvedValue(true),
      })),
    };

    retry = new NotificationRetry({
      maxAttempts: 3,
      initialDelayMs: 10,
      maxDelayMs: 50,
    });

    service = new NotificationService({
      smsProvider: mockSmsProvider,
      NotificationModel: mockNotificationModel,
      retry,
    });
  });

  test('creates an in-app notification', async () => {
    const result = await service.createInAppNotification({
      userId: 'user123',
      type: 'GENERAL',
      title: 'Test notification',
      message: 'Hello user',
    });

    expect(result.channel).toBe('IN_APP');
    expect(result.status).toBe('SENT');
    expect(mockNotificationModel.create).toHaveBeenCalledTimes(1);
  });

  test('sends an SMS successfully', async () => {
    mockSmsProvider.sendSms.mockResolvedValue({
      messageId: 'test-message-123',
    });

    const result = await service.sendSmsNotification({
      userId: 'user123',
      phoneNumber: '+251900000000',
      type: 'DUE_REMINDER',
      title: 'Payment reminder',
      templateType: 'dueReminder',
      language: 'en',
      values: {
        amountETB: 500,
        groupName: 'Test Group',
        dueDate: '2026-12-20',
      },
    });

    expect(result.notification.status).toBe('SENT');
    expect(result.fallbackUsed).toBe(false);
    expect(result.attempts).toBe(1);
    expect(mockSmsProvider.sendSms).toHaveBeenCalledTimes(1);
  });

  test('uses in-app fallback when SMS delivery fails', async () => {
    mockSmsProvider.sendSms.mockRejectedValue(
      new Error('SMS delivery failed'),
    );

    const result = await service.sendSmsNotification({
      userId: 'user123',
      phoneNumber: '+251900000000',
      type: 'DUE_REMINDER',
      title: 'Payment reminder',
      templateType: 'dueReminder',
      language: 'en',
      values: {
        amountETB: 500,
        groupName: 'Test Group',
        dueDate: '2026-12-20',
      },
    });

    expect(result.notification.status).toBe('FAILED');
    expect(result.fallbackNotification.channel).toBe('IN_APP');
    expect(result.fallbackUsed).toBe(true);
    expect(result.attempts).toBe(3);
    expect(mockSmsProvider.sendSms).toHaveBeenCalledTimes(3);
    expect(mockNotificationModel.create).toHaveBeenCalledTimes(2);
  });

  test('uses in-app fallback when no SMS provider is configured', async () => {
    const serviceWithoutProvider = new NotificationService({
      NotificationModel: mockNotificationModel,
      retry,
    });

    const result = await serviceWithoutProvider.sendSmsNotification({
      userId: 'user123',
      phoneNumber: '+251900000000',
      type: 'DUE_REMINDER',
      title: 'Payment reminder',
      templateType: 'dueReminder',
      language: 'en',
      values: {
        amountETB: 500,
        groupName: 'Test Group',
        dueDate: '2026-12-20',
      },
    });

    expect(result.notification.status).toBe('FAILED');
    expect(result.fallbackNotification.channel).toBe('IN_APP');
    expect(result.fallbackUsed).toBe(true);
    expect(result.attempts).toBe(3);
  });
});
