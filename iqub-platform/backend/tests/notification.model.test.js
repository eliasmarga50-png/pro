
const mongoose = require('mongoose');
const {
  Notification,
} = require('../src/modules/notifications/notification.model');

describe('Notification model', () => {
  const validNotification = {
    userId: new mongoose.Types.ObjectId(),
    type: 'DUE_REMINDER',
    title: 'Contribution reminder',
    message: 'Your contribution is due soon.',
  };

  test('creates a notification with valid data', () => {
    const notification = new Notification(validNotification);

    expect(notification.userId).toEqual(validNotification.userId);
    expect(notification.type).toBe('DUE_REMINDER');
    expect(notification.title).toBe('Contribution reminder');
    expect(notification.message).toBe('Your contribution is due soon.');
  });

  test('applies default values', () => {
    const notification = new Notification(validNotification);

    expect(notification.language).toBe('en');
    expect(notification.channel).toBe('IN_APP');
    expect(notification.status).toBe('PENDING');
    expect(notification.isRead).toBe(false);
    expect(notification.sentAt).toBeNull();
  });

  test('requires userId, type, title, and message', async () => {
    const notification = new Notification({});

    let error;

    try {
      await notification.validate();
    } catch (validationError) {
      error = validationError;
    }

    expect(error).toBeDefined();
    expect(error.errors.userId).toBeDefined();
    expect(error.errors.type).toBeDefined();
    expect(error.errors.title).toBeDefined();
    expect(error.errors.message).toBeDefined();
  });

  test('rejects unsupported notification types', async () => {
    const notification = new Notification({
      ...validNotification,
      type: 'UNKNOWN',
    });

    let error;

    try {
      await notification.validate();
    } catch (validationError) {
      error = validationError;
    }

    expect(error).toBeDefined();
    expect(error.errors.type).toBeDefined();
  });

  test('allows notification read status to be updated', () => {
    const notification = new Notification(validNotification);

    notification.isRead = true;

    expect(notification.isRead).toBe(true);
  });
});
