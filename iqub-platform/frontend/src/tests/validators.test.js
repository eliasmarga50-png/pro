import {
  validateFullName,
  validateKycFile,
  validateKycForm,
  validateOtpCode,
  validatePhoneInput,
} from '../utils/validators';

describe('HW2 validators', () => {
  it('validates registration full name', () => {
    expect(validateFullName('')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.fullNameRequired',
      value: '',
    });
    expect(validateFullName('A')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.fullNameTooShort',
      value: 'A',
    });
    expect(validateFullName('A'.repeat(121))).toEqual({
      isValid: false,
      errorKey: 'auth.errors.fullNameTooLong',
      value: 'A'.repeat(121),
    });
    expect(validateFullName('  Abebe Kebede  ')).toEqual({
      isValid: true,
      errorKey: null,
      value: 'Abebe Kebede',
    });
  });
  it('validates Ethiopian (+251) and Burundi (+257) phone inputs', () => {
    expect(validatePhoneInput('', 'ET')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.phoneRequired',
      normalized: null,
    });
    expect(validatePhoneInput('12345', 'ET')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.phoneInvalidET',
      normalized: null,
    });
    expect(validatePhoneInput('911 000 001', 'ET')).toEqual({
      isValid: true,
      errorKey: null,
      normalized: '+251911000001',
    });
    expect(validatePhoneInput('79 123 456', 'BI')).toEqual({
      isValid: true,
      errorKey: null,
      normalized: '+25779123456',
    });
    expect(validatePhoneInput('12345', 'BI')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.phoneInvalidBI',
      normalized: null,
    });
  });

  it('validates 6-digit OTP code', () => {
    expect(validateOtpCode('')).toEqual({ isValid: false, errorKey: 'auth.errors.otpRequired' });
    expect(validateOtpCode('12345')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.otpIncomplete',
    });
    expect(validateOtpCode('12ab56')).toEqual({
      isValid: false,
      errorKey: 'auth.errors.otpIncomplete',
    });
    expect(validateOtpCode('987654')).toEqual({ isValid: true, errorKey: null });
  });

  it('validates KYC file MIME types and size limits', () => {
    const validPng = new File(['abc'], 'fayda.png', { type: 'image/png' });
    const validPdf = new File(['%PDF'], 'national-id.pdf', { type: 'application/pdf' });
    const invalidType = new File(['hi'], 'doc.txt', { type: 'text/plain' });
    const oversized = new File([new Uint8Array(6 * 1024 * 1024)], 'big.jpg', {
      type: 'image/jpeg',
    });

    expect(validateKycFile(null)).toEqual({ isValid: false, errorKey: 'kyc.errors.fileRequired' });
    expect(validateKycFile(validPng)).toEqual({ isValid: true, errorKey: null });
    expect(validateKycFile(validPdf)).toEqual({ isValid: true, errorKey: null });
    expect(validateKycFile(invalidType)).toEqual({
      isValid: false,
      errorKey: 'kyc.errors.fileType',
    });
    expect(validateKycFile(oversized)).toEqual({
      isValid: false,
      errorKey: 'kyc.errors.fileSize',
    });
  });

  it('validates KYC form required fields', () => {
    const emptyCheck = validateKycForm({ fullName: '', idNumber: '', file: null });
    expect(emptyCheck.isValid).toBe(false);
    expect(emptyCheck.errors).toEqual({
      fullName: 'kyc.errors.fullNameRequired',
      idNumber: 'kyc.errors.idNumberRequired',
      file: 'kyc.errors.fileRequired',
    });

    const validFile = new File(['img'], 'id.jpg', { type: 'image/jpeg' });
    expect(
      validateKycForm({ fullName: 'Abebe Kebede', idNumber: 'SYNTH-0001', file: validFile })
    ).toEqual({ isValid: true, errors: {} });
  });
});
