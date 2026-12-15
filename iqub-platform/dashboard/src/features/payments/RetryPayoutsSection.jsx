import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';

export default function RetryPayoutsSection({ payouts = [] }) {
  const columns = [
    { key: 'recipientName', header: 'Recipient' },
    { key: 'groupName', header: 'Iqub Group' },
    { key: 'provider', header: 'Provider' },
    {
      key: 'amountEtb',
      header: 'Amount (ETB)',
      render: (row) => `${Number(row.amountEtb || 0).toLocaleString()} ETB`,
    },
    { key: 'attemptCount', header: 'Attempts' },
    {
      key: 'lastError',
      header: 'Last Error',
      render: (row) => row.lastError || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <Card
      title="RETRY_PENDING Payouts"
      subtitle="Failed payouts awaiting manual retry"
    >
      {payouts.length === 0 ? (
        <EmptyState
          title="No retry-pending payouts"
          description="All payouts have settled or no records match this provider."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={payouts}
          rowKey="id"
          caption="Retry pending payouts"
        />
      )}
    </Card>
  );
}
