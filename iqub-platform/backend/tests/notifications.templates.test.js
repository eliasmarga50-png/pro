const {
  getSmsTemplate,
  smsTemplates,
} = require('../src/modules/notifications/sms.templates');

describe('SMS templates', () => {
  test('provides English, Amharic, and Afaan Oromoo templates', () => {
    expect(smsTemplates.en).toBeDefined();
    expect(smsTemplates.am).toBeDefined();
    expect(smsTemplates.om).toBeDefined();
  });

  test('replaces placeholders in English due reminders', () => {
    const message = getSmsTemplate('dueReminder', 'en', {
      amountETB: 500,
      groupName: 'Test Group',
      dueDate: '2026-12-20',
    });

    expect(message).toContain('500');
    expect(message).toContain('Test Group');
    expect(message).toContain('2026-12-20');
  });

  test('uses English when an unsupported language is requested', () => {
    const message = getSmsTemplate('drawReminder', 'fr', {
      groupName: 'Test Group',
      drawDate: '2026-12-25',
    });

    expect(message).toContain('Reminder');
    expect(message).toContain('Test Group');
  });

  test('throws an error for an unknown template type', () => {
    expect(() => getSmsTemplate('unknownType', 'en')).toThrow(
      'Unknown SMS template type: unknownType',
    );
  });

  test('keeps missing placeholders unchanged', () => {
    const message = getSmsTemplate('dueReminder', 'en', {
      groupName: 'Test Group',
    });

    expect(message).toContain('{amountETB}');
    expect(message).toContain('{dueDate}');
  });
});
