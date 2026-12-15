import { useCallback, useEffect, useState } from 'react';
import { fetchDisputes } from '../../api/disputes';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'RESOLVED', label: 'Resolved' },
];

export default function DisputesPage() {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [disputes, setDisputes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDisputes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDisputes({ status: statusFilter });
      setDisputes(data.items || []);
    } catch (err) {
      setError(err?.message || 'Unable to load disputes.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadDisputes();
  }, [loadDisputes]);

  const columns = [
    { key: 'id', header: 'Dispute ID' },
    { key: 'groupName', header: 'Iqub Group' },
    { key: 'reporterName', header: 'Reporter' },
    { key: 'category', header: 'Category' },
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
      header: 'Opened',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-6">
      <div
        className="flex flex-wrap gap-2"
        role="group"
        aria-label="Filter disputes by status"
      >
        {STATUS_FILTERS.map((opt) => (
          <Button
            key={opt.value}
            size="sm"
            variant={statusFilter === opt.value ? 'primary' : 'secondary'}
            aria-pressed={statusFilter === opt.value}
            onClick={() => setStatusFilter(opt.value)}
          >
            {opt.label}
          </Button>
        ))}
      </div>

      <Card
        title="Member & Payout Disputes"
        subtitle="Track and resolve escalated group issues"
      >
        {loading ? (
          <LoadingState label="Loading disputes..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadDisputes} />
        ) : disputes.length === 0 ? (
          <EmptyState
            title="No disputes found"
            description="No dispute records match the selected status filter."
          />
        ) : (
          <DataTable
            columns={columns}
            rows={disputes}
            rowKey="id"
            caption="Disputes list"
          />
        )}
      </Card>
    </div>
  );
}
