import {
  formatEthiopianPhoneDisplay,
  isValidEthiopianPhone,
  maskPhoneNumber,
  normalizeEthiopianPhone,
} from '../utils/phone';

describe('Ethiopian phone utilities', () => {
  it('normalizes valid 9xxxxxxxx and 7xxxxxxxx formats to E.164', () => {
    expect(normalizeEthiopianPhone('911000001')).toBe('+251911000001');
    expect(normalizeEthiopianPhone('0911 000 001')).toBe('+251911000001');
    expect(normalizeEthiopianPhone('+251 911-000-001')).toBe('+251911000001');
    expect(normalizeEthiopianPhone('251711000002')).toBe('+251711000002');
    expect(normalizeEthiopianPhone('0711000002')).toBe('+251711000002');
  });

  it('rejects invalid phone numbers', () => {
    expect(normalizeEthiopianPhone('')).toBeNull();
    expect(normalizeEthiopianPhone('811000001')).toBeNull();
    expect(normalizeEthiopianPhone('09110000')).toBeNull();
    expect(normalizeEthiopianPhone('09110000012')).toBeNull();
    expect(normalizeEthiopianPhone('+14155551234')).toBeNull();
    expect(isValidEthiopianPhone('abc')).toBe(false);
  });

  it('formats and masks Ethiopian phone numbers cleanly', () => {
    expect(formatEthiopianPhoneDisplay('0911000001')).toBe('+251 911 000 001');
    expect(maskPhoneNumber('+251911000001')).toBe('+251 9•• ••• 001');
    expect(maskPhoneNumber('invalid')).toBe('');
  });
});
