import { useEffect, useState } from 'react';
import { fetchFreshKycSignedUrl } from '../../api/kyc';
import Button from '../../components/ui/Button';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';

export default function SignedIdPreview({ userId }) {
  const [signedUrl, setSignedUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Clear ephemeral signed URL whenever applicant changes or component unmounts (never cache).
  useEffect(() => {
    setSignedUrl(null);
    setError('');
    return () => {
      setSignedUrl(null);
    };
  }, [userId]);

  const handleLoadPreview = async () => {
    setLoading(true);
    setError('');
    try {
      const freshUrl = await fetchFreshKycSignedUrl(userId);
      setSignedUrl(freshUrl);
    } catch (err) {
      setSignedUrl(null);
      setError(err?.message || 'Unable to load signed ID preview.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl p-4 bg-slate-50">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Identity Document Preview
          </h3>
          <p className="text-xs text-slate-500">
            Ephemeral signed URL fetched on demand and never cached.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleLoadPreview}
            disabled={loading}
          >
            {signedUrl ? 'Refresh Signed URL' : 'Load Signed ID Preview'}
          </Button>
          {signedUrl && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSignedUrl(null)}
            >
              Hide
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Fetching fresh signed URL..." />
      ) : error ? (
        <ErrorState message={error} onRetry={handleLoadPreview} />
      ) : signedUrl ? (
        <div className="bg-white border border-slate-200 rounded-lg p-2 flex justify-center">
          <img
            src={signedUrl}
            alt="Applicant identity document"
            referrerPolicy="no-referrer"
            className="max-h-72 w-auto rounded object-contain"
          />
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Click &ldquo;Load Signed ID Preview&rdquo; to request a short-lived document preview.
        </p>
      )}
    </div>
  );
}
