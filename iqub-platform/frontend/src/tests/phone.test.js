import {
  formatEthiopianPhoneDisplay,
  formatLocalPhoneInput,
  formatPhoneDisplay,
  isValidEthiopianPhone,
  maskPhoneNumber,
  normalizeEthiopianPhone,
  normalizePhoneNumber,
  sanitizeLocalPhoneInput,
} from '../utils/phone';

describe('Phone utilities (Ethiopia +251 & Burundi +257)', () => {
  it('normalizes valid Ethiopian 9xxxxxxxx and 7xxxxxxxx formats to E.164', () => {
    expect(normalizeEthiopianPhone('911000001')).toBe('+251911000001');
    expect(normalizeEthiopianPhone('0911 000 001')).toBe('+251911000001');
    expect(normalizeEthiopianPhone('+251 911-000-001')).toBe('+251911000001');
    expect(normalizeEthiopianPhone('251711000002')).toBe('+251711000002');
    expect(normalizeEthiopianPhone('0711000002')).toBe('+251711000002');
  });

  it('normalizes valid Burundi (+257) mobile numbers (8 and 9 digits)', () => {
    expect(normalizePhoneNumber('79123456', 'BI')).toBe('+25779123456');
    expect(normalizePhoneNumber('+257 79 123 456', 'BI')).toBe('+25779123456');
    expect(normalizePhoneNumber('25779123456', 'BI')).toBe('+25779123456');
    expect(normalizePhoneNumber('712345678', 'BI')).toBe('+257712345678');
    expect(normalizePhoneNumber('69123456', 'BI')).toBe('+25769123456');
  });

  it('rejects invalid and mismatched country numbers', () => {
    expect(normalizeEthiopianPhone('')).toBeNull();
    expect(normalizeEthiopianPhone('811000001')).toBeNull();
    expect(normalizeEthiopianPhone('09110000')).toBeNull();
    expect(normalizeEthiopianPhone('09110000012')).toBeNull();
    expect(normalizeEthiopianPhone('+25779123456')).toBeNull();
    expect(normalizePhoneNumber('+251911000001', 'BI')).toBeNull();
    expect(normalizePhoneNumber('1234567', 'BI')).toBeNull();
    expect(normalizePhoneNumber('81234567', 'BI')).toBeNull();
    expect(isValidEthiopianPhone('abc')).toBe(false);
  });

  it('strips repeated country codes and leading trunk zero cleanly', () => {
    expect(sanitizeLocalPhoneInput('+251 911 234 567', 'ET')).toBe('911234567');
    expect(sanitizeLocalPhoneInput('+251 +251 0911234567', 'ET')).toBe('911234567');
    expect(sanitizeLocalPhoneInput('0911234567', 'ET')).toBe('911234567');
    expect(sanitizeLocalPhoneInput('+257 79 123 456', 'BI')).toBe('79123456');
    expect(formatLocalPhoneInput('911234567', 'ET')).toBe('911 234 567');
    expect(formatLocalPhoneInput('79123456', 'BI')).toBe('79 123 456');
  });

  it('formats and masks phone numbers cleanly for both countries', () => {
    expect(formatEthiopianPhoneDisplay('0911000001')).toBe('+251 911 000 001');
    expect(formatPhoneDisplay('+25779123456', 'BI')).toBe('+257 79 123 456');
    expect(maskPhoneNumber('+251911000001')).toBe('+251 9•• ••• 001');
    expect(maskPhoneNumber('+25779123456')).toBe('+257 7•• ••• 456');
    expect(maskPhoneNumber('invalid')).toBe('');
  });
});
