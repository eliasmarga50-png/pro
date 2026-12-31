import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from './components/layout/ErrorBoundary';
import { AuthProvider } from './features/auth/AuthContext';
import { useLocale } from './hooks/useLocale';
import { AppRouter } from './routes/AppRouter';

export default function App() {
  const { locale, setLocale, t } = useLocale();

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRouter locale={locale} setLocale={setLocale} t={t} />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
