import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../features/auth/AuthContext';
import { AppRouter } from '../routes/AppRouter';
import { translate } from '../locales';
import { clearSession } from '../services/authService';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name) => (String(name).toLowerCase() === 'content-type' ? 'application/json' : null),
    },
    json: async () => body,
  };
}

function renderAppAt(initialRoute = '/login', locale = 'en') {
  const t = (key, fallback = '') => translate(key, locale, fallback);
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <AppRouter locale={locale} setLocale={vi.fn()} t={t} />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('HW2 Phone OTP & KYC flows', () => {
  beforeEach(() => {
    clearSession();
    window.sessionStorage.clear();
    window.localStorage.clear();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:synthetic-preview');
    } else {
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:synthetic-preview');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    }
  });

  it('defaults to Ethiopia (+251), updates placeholder for Burundi (+257), and prevents duplicate country codes', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(jsonResponse({ message: 'OTP sent' }, 200));

    renderAppAt('/login');

    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByText('DIGITAL ETHIOPIAN IQUB PLATFORM')).toBeInTheDocument();
    expect(screen.queryByText(/how onboarding works/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/post \/api\/v1/i)).not.toBeInTheDocument();

    const countrySelect = screen.getByLabelText(/country calling code/i);
    const phoneInput = screen.getByLabelText(/phone number/i);

    expect(countrySelect).toHaveValue('ET');
    expect(phoneInput).toHaveAttribute('placeholder', '911 234 567');
    expect(phoneInput.getAttribute('placeholder')).not.toContain('09');

    await user.click(phoneInput);
    await user.paste('+251 0911 234 567');
    expect(phoneInput).toHaveValue('911 234 567');
    expect(screen.getByText('+251 911 234 567')).toBeInTheDocument();

    await user.selectOptions(countrySelect, 'BI');
    expect(phoneInput).toHaveAttribute('placeholder', '79 123 456');

    await user.clear(phoneInput);
    await user.type(phoneInput, '79123456');
    expect(screen.getByText('+257 79 123 456')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/auth/otp/request'),
        expect.objectContaining({
          method: 'POST',
          credentials: 'include',
          body: JSON.stringify({ phoneNumber: '+25779123456' }),
        })
      );
    });
  });

  it('validates Ethiopian phone number and shows honest unavailable error on 404', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      jsonResponse({ code: 'NOT_FOUND', message: 'Route not found', details: [] }, 404)
    );

    renderAppAt('/login');

    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/please enter your phone number/i);

    const phoneInput = screen.getByLabelText(/phone number/i);
    await user.type(phoneInput, '12345');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid ethiopian mobile number/i);

    await user.clear(phoneInput);
    await user.type(phoneInput, '911000001');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/currently unavailable/i);
    });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/otp/request'),
      expect.objectContaining({
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({ phoneNumber: '+251911000001' }),
      })
    );
  });

  it('completes OTP request -> paste verify -> redirects unverified user to KYC and submits PDF', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'OTP sent' }, 200))
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: 'synthetic-jwt-for-test-only',
          user: {
            id: 'user-synthetic-1',
            fullName: '',
            phoneNumber: '+251911000001',
            platformRole: 'USER',
            groupRole: 'MEMBER',
            kycStatus: 'NONE',
          },
        })
      )
      .mockResolvedValueOnce(jsonResponse({ kycStatus: 'PENDING' }, 201));

    renderAppAt('/login');

    await user.type(screen.getByLabelText(/phone number/i), '911000001');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /verify phone number/i })).toBeInTheDocument();
    });

    expect(screen.getByText('+251 9•• ••• 001')).toBeInTheDocument();
    expect(screen.getByText(/resend code in/i)).toBeInTheDocument();

    const firstDigit = screen.getByLabelText('OTP digit 1');
    await user.click(firstDigit);
    await user.paste('654321');
    await user.click(screen.getByRole('button', { name: /verify & continue/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /identity verification \(kyc\)/i })).toBeVisible();
    });

    // Access token must never be stored in web storage
    expect(window.sessionStorage.getItem('iqub_fe_session')).not.toContain('synthetic-jwt');
    expect(window.localStorage.length).toBe(0);

    // Submit KYC with PDF preview
    await user.type(screen.getByLabelText(/full legal name/i), 'Abebe Kebede');
    await user.type(screen.getByLabelText(/national \/ fayda id number/i), 'SYNTH-FAN-001');

    const pdfFile = new File(['%PDF-1.4'], 'fayda-id.pdf', { type: 'application/pdf' });
    const fileInput = screen.getByLabelText(/id document file/i);
    await user.upload(fileInput, pdfFile);

    expect(screen.getByText('fayda-id.pdf')).toBeInTheDocument();
    expect(screen.getByText(/pdf document ready for upload/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /submit for verification/i }));

    await waitFor(() => {
      expect(screen.getByText('PENDING')).toBeInTheDocument();
    });
    expect(screen.getByText(/verification under review/i)).toBeInTheDocument();

    const kycCall = fetchMock.mock.calls[2];
    expect(kycCall[0]).toContain('/auth/kyc');
    expect(kycCall[1].body).toBeInstanceOf(FormData);
    expect(kycCall[1].headers.Authorization).toBe('Bearer synthetic-jwt-for-test-only');
  });

  it('shows image preview on upload and cleans up object URL on remove', async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem(
      'iqub_fe_session',
      JSON.stringify({
        user: {
          id: 'u1',
          fullName: 'Almaz Tesfaye',
          phoneMasked: '+251 9•• ••• 002',
          platformRole: 'USER',
          groupRole: 'MEMBER',
          kycStatus: 'NONE',
        },
      })
    );

    renderAppAt('/kyc');

    const imgFile = new File(['fake-image'], 'id-front.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/id document file/i), imgFile);

    expect(screen.getByRole('img', { name: 'id-front.png' })).toHaveAttribute(
      'src',
      'blob:synthetic-preview'
    );

    await user.click(screen.getByRole('button', { name: /remove/i }));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-preview');
  });

  it('shows rejection reason and lets REJECTED user reopen the resubmission form', async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem(
      'iqub_fe_session',
      JSON.stringify({
        user: {
          id: 'u2',
          fullName: 'Kebede Alemu',
          phoneMasked: '+251 9•• ••• 003',
          platformRole: 'USER',
          groupRole: 'MEMBER',
          kycStatus: 'REJECTED',
          kycRejectionReason: 'Image is blurry',
        },
      })
    );

    renderAppAt('/kyc');

    expect(screen.getByText('REJECTED')).toBeInTheDocument();
    expect(screen.getByText(/image is blurry/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /update & resubmit documents/i }));
    expect(screen.getByRole('button', { name: /submit for verification/i })).toBeInTheDocument();
  });

  it('displays OTP expired error from backend response', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'OTP sent' }, 200))
      .mockResolvedValueOnce(
        jsonResponse({ code: 'OTP_EXPIRED', message: 'OTP expired', details: [] }, 401)
      );

    renderAppAt('/login');

    await user.type(screen.getByLabelText(/phone number/i), '911000009');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByLabelText('OTP digit 1')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('OTP digit 1'));
    await user.paste('112233');
    await user.click(screen.getByRole('button', { name: /verify & continue/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/verification code has expired/i);
    });
  });

  it('redirects verified users to member dashboard after OTP verify', async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(jsonResponse({ message: 'OTP sent' }, 200))
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: 'synthetic-jwt-verified',
          user: {
            id: 'u-verified',
            fullName: 'Chaltu Bekele',
            phoneNumber: '+251911000004',
            platformRole: 'USER',
            groupRole: 'MEMBER',
            kycStatus: 'VERIFIED',
          },
        })
      );

    renderAppAt('/login');

    await user.type(screen.getByLabelText(/phone number/i), '911000004');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    await waitFor(() => {
      expect(screen.getByLabelText('OTP digit 1')).toBeInTheDocument();
    });

    await user.click(screen.getByLabelText('OTP digit 1'));
    await user.paste('223344');
    await user.click(screen.getByRole('button', { name: /verify & continue/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /member dashboard \(abal\)/i })).toBeVisible();
    });
  });

  it('prevents duplicate submissions while login request is loading', async () => {
    const user = userEvent.setup();
    let resolveRequest;
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = () => resolve(jsonResponse({ message: 'OTP sent' }, 200));
        })
    );

    renderAppAt('/login');

    await user.type(screen.getByLabelText(/phone number/i), '911000005');
    const submitBtn = screen.getByRole('button', { name: /^sign in$/i });
    await user.click(submitBtn);

    expect(submitBtn).toBeDisabled();
    expect(submitBtn).toHaveAttribute('aria-busy', 'true');
    await user.click(submitBtn);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveRequest();
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /verify phone number/i })).toBeInTheDocument();
    });
  });
});
