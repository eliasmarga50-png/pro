const rawApiBaseUrl = import.meta.env.VITE_API_BASE_URL;
const rawDefaultLang = import.meta.env.VITE_DEFAULT_LANG;
const rawUseMockApi = import.meta.env.VITE_USE_MOCK_API;

export const ENV = {
  API_BASE_URL:
    (rawApiBaseUrl && rawApiBaseUrl.trim().replace(/\/+$/, '')) || 'http://localhost:5000/api/v1',
  DEFAULT_LANG: (rawDefaultLang && rawDefaultLang.trim()) || 'en',
  USE_MOCK_API: rawUseMockApi === 'true',
  IS_DEV: Boolean(import.meta.env.DEV),
  REQUEST_TIMEOUT_MS: 15000,
};
