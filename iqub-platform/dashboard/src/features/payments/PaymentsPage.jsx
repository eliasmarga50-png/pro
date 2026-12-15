import { useCallback, useEffect, useState } from 'react';
import { fetchReconciliation } from '../../api/payments';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import RetryPayoutsSection from './RetryPayoutsSection';
import WebhookLogsSection from './WebhookLogsSection';

const PROVIDERS = [
  { value: 'ALL', label: 'All Providers' },
  { value: 'CHAPA', label: 'Chapa' },
  { value: 'TELEBIRR', label: 'Telebirr' },
];

export default function PaymentsPage() {
  const [provider, setProvider] = useState('ALL');
  const [transactions, setTransactions] = useState([]);
  const [webhookLogs, setWebhookLogs] = useState([]);
  const [retryPayouts, setRetryPayouts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReconciliation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReconciliation({ provider });
      setTransactions(data.transactions || []);
      setWebhookLogs(data.webhookLogs || []);
      setRetryPayouts(data.retryPendingPayouts || []);
    } catch (err) {
      setError(err?.message || 'Unable to load payment transactions.');
    } finally {
      setLoading(false);
    }
  }, [provider]);

  useEffect(() => {
    loadReconciliation();
  }, [loadReconciliation]);

  const transactionColumns = [
    { key: 'reference', header: 'Reference' },
    { key: 'provider', header: 'Provider' },
    { key: 'type', header: 'Type' },
    { key: 'groupName', header: 'Iqub Group' },
    {
      key: 'amountEtb',
      header: 'Amount (ETB)',
      render: (row) => `${Number(row.amountEtb || 0).toLocaleString()} ETB`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'createdAt',
      header: 'Timestamp',
      render: (row) => new Date(row.createdAt).toLocaleString(),
    },
  ];

  return (
    <div className="space-y-6">
      <div
        className="flex flex-wrap items-center justify-between gap-3"
        role="group"
        aria-label="Filter payments by provider"
      >
        <div className="flex flex-wrap gap-2">
          {PROVIDERS.map((item) => (
            <Button
              key={item.value}
              size="sm"
              variant={provider === item.value ? 'primary' : 'secondary'}
              aria-pressed={provider === item.value}
              onClick={() => setProvider(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      <Card
        title="Payment Transactions"
        subtitle="Chapa and Telebirr contribution and payout ledger"
      >
        {loading ? (
          <LoadingState label="Loading reconciliation transactions..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadReconciliation} />
        ) : transactions.length === 0 ? (
          <EmptyState
            title="No transactions found"
            description="No payment transactions match the selected provider."
          />
        ) : (
          <DataTable
            columns={transactionColumns}
            rows={transactions}
            rowKey="id"
            caption="Payment transactions"
          />
        )}
      </Card>

      {!loading && !error && (
        <>
          <RetryPayoutsSection payouts={retryPayouts} />
          <WebhookLogsSection logs={webhookLogs} />
        </>
      )}
    </div>
  );
}
