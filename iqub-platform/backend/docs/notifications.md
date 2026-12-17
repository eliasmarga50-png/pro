
# Notification Module — MH2

## 1. Overview

The notification module is part of the Digital Ethiopian Iqub Platform backend.

It provides the foundation for:
- In-app notifications.
- SMS notifications.
- Due-date reminders.
- Draw reminders.
- Multilingual notification messages.
- SMS retry handling.
- In-app fallback when SMS delivery fails.

The module is designed to support multiple SMS providers through a common provider interface.

## 2. Module Structure

Location: `src/modules/notifications/`

| File | Responsibility |
|---|---|
| `sms.provider.js` | Defines the common SMS provider interface. |
| `ethio-telecom.provider.js` | Provides the initial Ethio Telecom adapter. |
| `sms.templates.js` | Contains multilingual SMS templates. |
| `notification.model.js` | Defines the notification database model. |
| `notification.service.js` | Handles notification creation and delivery. |
| `notification.retry.js` | Implements exponential-backoff retry logic. |

## 3. Supported Languages

The notification template system currently supports:

- English (`en`)
- Amharic (`am`)
- Afaan Oromoo (`om`)

If an unsupported language is requested, the system uses English.

## 4. Notification Templates

Three template types are available:

### Due Reminder

Notifies members about upcoming contribution deadlines.

Required placeholders:
- `amountETB`
- `groupName`
- `dueDate`

### Draw Reminder

Notifies members about upcoming Iqub draws.

Required placeholders:
- `groupName`
- `drawDate`

### General Notification

Provides a general message associated with an Iqub group.

Required placeholders:
- `groupName`
- `message`

Missing placeholders remain unchanged in the generated message.

## 5. Notification Database Model

The notification model currently includes:

| Field | Description |
|---|---|
| `userId` | Recipient user ID. |
| `groupId` | Related group ID; optional. |
| `type` | Notification category. |
| `title` | Notification title. |
| `message` | Notification content. |
| `language` | Message language. |
| `channel` | IN_APP or SMS. |
| `status` | PENDING, SENT or FAILED. |
| `isRead` | Indicates whether an in-app notification was read. |
| `sentAt` | Delivery timestamp. |
| `createdAt` | Creation timestamp. |
| `updatedAt` | Last update timestamp. |

These fields are provisional and should be coordinated with the database model owner before final integration.

## 6. SMS Provider Architecture

The system uses a common `SmsProvider` interface.

The initial provider implementation targets Ethio Telecom.

The adapter currently:
- Validates provider configuration.
- Validates recipient and message input.
- Prevents live SMS sending until API authentication is verified.

**Important:** Actual SMS delivery is not enabled yet.

Before production integration, the team must verify:
- API access and authentication.
- Provider account availability.
- Sender ID registration.
- Pricing and service limits.
- Actual API request and response formats.

Provider selection remains subject to team approval.

## 7. Retry Mechanism

The notification retry component implements exponential backoff.

Default configuration:
- Maximum attempts: 4.
- Initial delay: 60 seconds.
- Maximum delay: 15 minutes.

If SMS delivery fails:
1. The system retries the SMS operation.
2. It stops after the configured maximum attempts.
3. The SMS notification is marked FAILED.
4. An in-app fallback notification is created.

The current retry mechanism is in-memory. It does not persist retry jobs across server restarts.

Production deployment requires durable job scheduling and retry tracking.

## 8. Notification Service

The notification service provides:

- `createInAppNotification()`
- `sendSmsNotification()`

SMS delivery is attempted through the configured provider.

If delivery succeeds, the notification status becomes SENT.

If all attempts fail, the system creates an in-app fallback.

## 9. Testing

Automated tests cover:
- Notification model validation.
- Notification service behavior.
- SMS provider validation.
- Retry calculations and execution.
- Multilingual templates.
- In-app fallback behavior.

Latest verified backend test result:

- Test suites: 7 passed.
- Tests: 36 passed.
- ESLint: passed.

## 10. Pending Integration Work

The following work remains:

1. Verify Ethio Telecom API access and authentication.
2. Implement actual SMS delivery.
3. Confirm notification database fields with the database model owner.
4. Integrate notification delivery with Groups and Cycles.
5. Integrate draw reminders with the Draws module.
6. Coordinate OTP integration with the authentication developer.
7. Implement durable retry and scheduled delivery.
8. Add authenticated notification API endpoints.
9. Add notification ownership and authorization checks.
10. Perform cross-module integration testing.

## 11. Security Considerations

- SMS credentials must be stored in environment variables.
- Never commit API tokens or passwords.
- Notification endpoints must require authentication.
- Users must only access their own notifications.
- SMS sending must not be enabled before provider authentication is verified.
- Sensitive information must not be exposed in notification messages or logs.

## 12. Current Implementation Status

The notification foundation is implemented and tested.

However, live SMS delivery, scheduled reminders, authenticated API endpoints, and cross-module integration remain pending.
