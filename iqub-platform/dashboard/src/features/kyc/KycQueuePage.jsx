import { useCallback, useEffect, useState } from 'react';
import { fetchKycQueue } from '../../api/kyc';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';

export default function KycQueuePage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchKycQueue({ status: 'PENDING' });
      setItems(data.items || []);
    } catch (err) {
      setError(err?.message || 'Unable to load KYC queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const columns = [
    { key: 'fullName', header: 'Applicant' },
    { key: 'maskedPhone', header: 'Phone' },
    { key: 'documentType', header: 'Document Type' },
    { key: 'documentNumberMasked', header: 'Document No.' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (row) => new Date(row.submittedAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-6">
      <Card
        title="KYC Verification Queue"
        subtitle="Review member identity submissions"
      >
        {loading ? (
          <LoadingState label="Loading KYC submissions..." />
        ) : error ? (
          <ErrorState message={error} onRetry={loadQueue} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No KYC submissions found"
            description="All caught up. No records match the current filter."
          />
        ) : (
          <DataTable
            columns={columns}
            rows={items}
            rowKey="userId"
            caption="KYC verification submissions"
          />
        )}
      </Card>
    </div>
  );
}
