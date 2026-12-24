// Accept decimal text at the boundary and use integer santim for arithmetic.
function etbToMinor(value) {
  if (typeof value !== 'string' || !/^\d+(\.\d{1,2})?$/.test(value)) {
    throw new TypeError(
      'ETB must be a non-negative decimal string with at most two decimals',
    );
  }
  const [whole, fraction = ''] = value.split('.');
  const minor = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (minor > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError('ETB amount exceeds the supported range');
  }
  return Number(minor);
}

function minorToEtb(value) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError('Santim must be a non-negative safe integer');
  }
  const minor = BigInt(value);
  return `${minor / 100n}.${(minor % 100n).toString().padStart(2, '0')}`;
}

module.exports = { etbToMinor, minorToEtb };
