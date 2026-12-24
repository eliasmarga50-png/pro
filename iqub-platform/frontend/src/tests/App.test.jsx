import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';

describe('App foundation and localization', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.pushState({}, '', '/');
  });

  it('renders home page and switches languages cleanly across en, am, and om', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /welcome to digital ethiopian iqub/i })
    ).toBeInTheDocument();

    const desktopLangSelect = screen.getAllByLabelText(/language/i)[1];
    await user.selectOptions(desktopLangSelect, 'am');
    expect(screen.getByText('ዲጂታል የኢትዮጵያ እቁብ')).toBeInTheDocument();

    await user.selectOptions(desktopLangSelect, 'om');
    expect(screen.getByText('Iqubii Dijitaalaa Itoophiyaa')).toBeInTheDocument();
  });

  it('redirects unauthenticated users from protected /kyc route to /login', () => {
    window.history.pushState({}, '', '/kyc');
    render(<App />);
    expect(screen.getByRole('heading', { name: /sign in with phone number/i })).toBeInTheDocument();
  });
});
