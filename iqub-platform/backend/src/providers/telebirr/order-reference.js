// The caller must persist one UUID per payment attempt and reuse it on retries.
// Telebirr's merchant order ID accepts up to 64 alphanumeric characters.
function createOrderReference(paymentAttemptId) {
  if (
    typeof paymentAttemptId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      paymentAttemptId,
    )
  ) {
    throw new TypeError('A persisted UUID v4 payment attempt ID is required');
  }
  return `TB${paymentAttemptId.replace(/-/g, '').toLowerCase()}`;
}

module.exports = { createOrderReference };
