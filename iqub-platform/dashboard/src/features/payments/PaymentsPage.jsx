import { useCallback, useEffect, useState } from 'react';
import { fetchReconciliation } from '../../api/payments';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';

export default function PaymentsPage() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReconciliation = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReconciliation();
      setTransactions(data.transactions || []);
    } catch (err) {
      setError(err?.message || 'Unable to load payment transactions.');
    } finally {
      setLoading(false);
    }
  }, []);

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
            description="No payment transactions match the selected filter."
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
    </div>
  );
}
