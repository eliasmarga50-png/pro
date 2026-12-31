const { randomInt } = require('node:crypto');
const { DrawError } = require('./draw-eligibility');

function selectWinner(eligibleIds, randomIndex = randomInt) {
  if (!Array.isArray(eligibleIds) || eligibleIds.length === 0) {
    throw new DrawError('NO_ELIGIBLE_MEMBERS');
  }
  const index = randomIndex(eligibleIds.length);
  if (!Number.isInteger(index) || index < 0 || index >= eligibleIds.length) {
    throw new RangeError('Winner index is outside the eligible list');
  }
  return eligibleIds[index];
}

module.exports = { selectWinner };
