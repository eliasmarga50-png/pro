import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { GROUP_ROLES, ROUTES, SUPPORTED_LANGUAGES } from '../../config/constants';
import { useAuth } from '../../features/auth/AuthContext';
import { IqubLogo } from '../common/IqubLogo';
import { Button } from '../ui/Button';

export function AppLayout({ locale, setLocale, t, children }) {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const canAccessGroupAdmin =
    user &&
    (user.groupRole === GROUP_ROLES.GROUP_LEADER || user.groupRole === GROUP_ROLES.GROUP_TREASURER);

  const handleLogout = () => {
    logout();
    navigate(ROUTES.LOGIN);
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-control px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-brand-soft text-brand'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-surface-muted text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-3">
            <Link
              to={ROUTES.HOME}
              className="flex items-center gap-2.5"
              aria-label={t('app.title')}
            >
              <IqubLogo variant="icon" alt="" className="h-9 w-9 sm:hidden" />
              <IqubLogo
                variant="horizontal"
                alt={t('app.title')}
                className="hidden h-9 w-auto sm:block"
              />
              <span className="text-sm font-bold leading-tight text-slate-900 sm:hidden">
                {t('app.title')}
              </span>
            </Link>

            <div className="flex items-center gap-2 sm:hidden">
              <label htmlFor="lang-select-mobile" className="sr-only">
                {t('app.language')}
              </label>
              <select
                id="lang-select-mobile"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="min-h-[38px] rounded-control border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-1">
              <NavLink to={ROUTES.HOME} className={navLinkClass} end>
                {t('nav.home')}
              </NavLink>
              {!isAuthenticated ? (
                <NavLink to={ROUTES.LOGIN} className={navLinkClass}>
                  {t('nav.login')}
                </NavLink>
              ) : (
                <>
                  <NavLink to={ROUTES.KYC} className={navLinkClass}>
                    {t('nav.kyc')}
                  </NavLink>
                  <NavLink to={ROUTES.MEMBER_DASHBOARD} className={navLinkClass}>
                    {t('nav.member')}
                  </NavLink>
                  {canAccessGroupAdmin ? (
                    <NavLink to={ROUTES.GROUP_ADMIN_DASHBOARD} className={navLinkClass}>
                      {t('nav.groupAdmin')}
                    </NavLink>
                  ) : null}
                </>
              )}
            </nav>

            <div className="hidden items-center gap-2 sm:flex">
              <label htmlFor="lang-select-desktop" className="sr-only">
                {t('app.language')}
              </label>
              <select
                id="lang-select-desktop"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="min-h-[38px] rounded-control border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            {isAuthenticated ? (
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                {t('nav.logout')}
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:py-8">{children}</main>

      <footer className="mt-auto bg-[#141f25] text-slate-200">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-2 px-4 py-4 sm:flex-row">
          <IqubLogo variant="dark" alt={t('app.title')} className="h-11 w-auto" />
          <p className="text-center text-xs text-slate-300 sm:text-right">{t('app.subtitle')}</p>
        </div>
      </footer>
    </div>
  );
}
