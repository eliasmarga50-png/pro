export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  OTP_VERIFY: '/login/verify',
  KYC: '/kyc',
  MEMBER_DASHBOARD: '/member',
  GROUP_ADMIN_DASHBOARD: '/group-admin',
};

export const PLATFORM_ROLES = {
  USER: 'USER',
  SUPER_ADMIN: 'SUPER_ADMIN',
};

export const GROUP_ROLES = {
  MEMBER: 'MEMBER',
  GROUP_LEADER: 'GROUP_LEADER',
  GROUP_TREASURER: 'GROUP_TREASURER',
};

export const KYC_STATUSES = {
  NONE: 'NONE',
  PENDING: 'PENDING',
  VERIFIED: 'VERIFIED',
  REJECTED: 'REJECTED',
};

export const OTP_CONFIG = {
  LENGTH: 6,
  RESEND_COOLDOWN_SECONDS: 60,
};

export const DEFAULT_COUNTRY_CODE = 'ET';

export const SUPPORTED_COUNTRIES = [
  {
    code: 'ET',
    name: 'Ethiopia',
    dialCode: '+251',
    dialDigits: '251',
    placeholder: '911 234 567',
    minLength: 9,
    maxLength: 9,
    localPattern: /^[79]\d{8}$/,
    errorKey: 'auth.errors.phoneInvalidET',
  },
  {
    code: 'BI',
    name: 'Burundi',
    dialCode: '+257',
    dialDigits: '257',
    placeholder: '79 123 456',
    minLength: 8,
    maxLength: 9,
    localPattern: /^[67]\d{7,8}$/,
    errorKey: 'auth.errors.phoneInvalidBI',
  },
];

export const KYC_UPLOAD_CONSTRAINTS = {
  MAX_FILE_SIZE_BYTES: 5 * 1024 * 1024, // 5 MB default pending backend size limit confirmation
  MAX_FILE_SIZE_MB: 5,
  ACCEPTED_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
  ACCEPTED_EXTENSIONS: '.jpg,.jpeg,.png,.webp,.pdf',
  DOCUMENT_TYPES: [
    { value: 'FAYDA_ID', labelKey: 'kyc.docTypes.fayda' },
    { value: 'NATIONAL_ID', labelKey: 'kyc.docTypes.national' },
    { value: 'PASSPORT', labelKey: 'kyc.docTypes.passport' },
    { value: 'DRIVING_LICENSE', labelKey: 'kyc.docTypes.drivingLicense' },
  ],
};

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'am', label: 'አማርኛ' },
  { code: 'om', label: 'Afaan Oromoo' },
];
