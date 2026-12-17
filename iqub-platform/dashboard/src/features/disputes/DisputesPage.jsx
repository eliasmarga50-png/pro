import { useCallback, useEffect, useState } from 'react';
import { fetchDisputes, updateDisputeStatus } from '../../api/disputes';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import DisputeDetailPanel from './DisputeDetailPanel';

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All' },
  { value: 'OPEN', label: 'Open' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'RESOLVED', label: 'Resolved' },
];

export default function DisputesPage() {
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [disputes, setDisputes] = useState([]);
  const [selectedDisputeId, setSelectedDisputeId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [actionError, setActionError] = useState('');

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

  const handleUpdateDispute = async (disputeId, payload) => {
    setUpdating(true);
    setActionError('');
    setActionMessage('');
    try {
      await updateDisputeStatus(disputeId, payload);
      setActionMessage(`Dispute ${disputeId} updated to ${payload.status}.`);
      await loadDisputes();
    } catch (err) {
      setActionError(err?.message || 'Unable to update dispute.');
    } finally {
      setUpdating(false);
    }
  };

  const selectedDispute =
    disputes.find((item) => item.id === selectedDisputeId) || null;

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
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            setSelectedDisputeId(row.id);
          }}
        >
          View
        </Button>
      ),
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

      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700"
        >
          {actionError}
        </div>
      )}

      {actionMessage && (
        <div
          role="status"
          className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800"
        >
          {actionMessage}
        </div>
      )}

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
            onRowClick={(row) => setSelectedDisputeId(row.id)}
          />
        )}
      </Card>

      {selectedDispute && (
        <DisputeDetailPanel
          dispute={selectedDispute}
          updating={updating}
          onClose={() => setSelectedDisputeId(null)}
          onUpdateStatus={handleUpdateDispute}
        />
      )}
    </div>
  );
}
