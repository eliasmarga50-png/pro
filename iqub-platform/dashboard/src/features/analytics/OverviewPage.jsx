import { useCallback, useEffect, useState } from 'react';
import { fetchPlatformAnalytics } from '../../api/disputes';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import AnalyticsCharts from './AnalyticsCharts';

export default function OverviewPage() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPlatformAnalytics();
      setAnalytics(data);
    } catch (err) {
      setError(err?.message || 'Unable to load platform analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return <LoadingState label="Loading platform analytics..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadAnalytics} />;
  }

  if (!analytics?.stats) {
    return (
      <EmptyState
        title="No analytics available"
        description="Platform telemetry is not available yet."
      />
    );
  }

  const { stats } = analytics;
  const statCards = [
    {
      label: 'Active Iqub Groups',
      value: Number(stats.activeIqubGroups || 0).toLocaleString(),
      tone: 'text-slate-900',
    },
    {
      label: 'Pending KYC Queue',
      value: Number(stats.pendingKycCount || 0).toLocaleString(),
      tone: 'text-amber-600',
    },
    {
      label: 'Daily Payment Volume',
      value: `${Number(stats.dailyVolumeEtb || 0).toLocaleString()} ETB`,
      tone: 'text-emerald-700',
    },
    {
      label: 'RETRY_PENDING Payouts',
      value: Number(stats.retryPendingPayouts || 0).toLocaleString(),
      tone: 'text-rose-600',
    },
    {
      label: 'Open Disputes',
      value: Number(stats.openDisputes || 0).toLocaleString(),
      tone: 'text-sky-700',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Platform Operations Overview
        </h2>
        <p className="text-sm text-slate-500">
          Real-time KYC, payment reconciliation, and dispute metrics
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <p className="text-xs font-medium text-slate-500">{stat.label}</p>
            <p className={`mt-2 text-2xl font-bold tracking-tight ${stat.tone}`}>
              {stat.value}
            </p>
          </Card>
        ))}
      </div>

      <AnalyticsCharts
        dailyVolumeSeries={analytics.dailyVolumeSeries}
        kycBreakdown={analytics.kycBreakdown}
      />
    </div>
  );
}
