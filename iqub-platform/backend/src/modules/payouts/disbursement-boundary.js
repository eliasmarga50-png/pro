// The EL2 decision is pending. This boundary never initiates a transfer.
function createPendingDisbursementBoundary() {
  async function request() {
    return { disposition: 'AWAITING_APPROVAL' };
  }
  return { request };
}

module.exports = { createPendingDisbursementBoundary };
