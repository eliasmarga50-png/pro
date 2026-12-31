import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App foundation and localization', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  it('renders clean home page with Create Account and Sign In paths and switches languages across en, am, and om', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /welcome to digital ethiopian iqub/i })
    ).toBeInTheDocument();
    expect(screen.queryByText(/new to iqub\?/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/already have an account\?/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^register$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^create account$/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^sign in$/i })).toBeInTheDocument();
    expect(screen.queryByText(/how onboarding works/i)).not.toBeInTheDocument();

    const desktopLangSelect = screen.getAllByLabelText(/language/i)[1];
    await user.selectOptions(desktopLangSelect, 'am');
    expect(
      screen.getByRole('heading', { name: 'እንኳን ወደ ዲጂታል የኢትዮጵያ እቁብ በደህና መጡ' })
    ).toBeInTheDocument();

    await user.selectOptions(desktopLangSelect, 'om');
    expect(
      screen.getByRole('heading', {
        name: 'Baga gara Iqubii Dijitaalaa Itoophiyaatti nagaan dhuftan',
      })
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected /kyc route to /login', () => {
    window.history.pushState({}, '', '/kyc');
    render(<App />);
    expect(screen.getByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });
});
