import { Link } from 'react-router-dom';
import Card from '../components/ui/Card';

export default function NotFoundPage() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <Card className="max-w-md w-full text-center">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
          404
        </p>
        <h1 className="mt-1 text-xl font-bold text-slate-900">
          Page not found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          The requested admin portal route does not exist.
        </p>
        <div className="mt-5">
          <Link
            to="/"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            Back to dashboard
          </Link>
        </div>
      </Card>
    </div>
  );
}
