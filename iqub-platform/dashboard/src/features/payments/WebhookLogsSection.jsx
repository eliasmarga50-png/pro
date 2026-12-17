import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import StatusBadge from '../../components/ui/StatusBadge';

export default function WebhookLogsSection({ logs = [] }) {
  const columns = [
    { key: 'provider', header: 'Provider' },
    { key: 'eventType', header: 'Event' },
    { key: 'reference', header: 'Reference' },
    {
      key: 'httpStatus',
      header: 'HTTP',
      render: (row) => <span className="font-mono text-xs">{row.httpStatus}</span>,
    },
    { key: 'attempts', header: 'Attempts' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'receivedAt',
      header: 'Received At',
      render: (row) => new Date(row.receivedAt).toLocaleString(),
    },
  ];

  return (
    <Card
      title="Webhook Delivery Logs"
      subtitle="Inbound Chapa and Telebirr webhook delivery statuses"
    >
      {logs.length === 0 ? (
        <EmptyState
          title="No webhook logs"
          description="No webhook delivery events match the selected provider."
        />
      ) : (
        <DataTable
          columns={columns}
          rows={logs}
          rowKey="id"
          caption="Webhook delivery logs"
        />
      )}
    </Card>
  );
}
