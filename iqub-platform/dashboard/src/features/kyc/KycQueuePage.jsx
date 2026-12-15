import { useCallback, useEffect, useState } from 'react';
import { fetchKycQueue, updateKycStatus } from '../../api/kyc';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import LoadingState from '../../components/ui/LoadingState';
import StatusBadge from '../../components/ui/StatusBadge';
import KycDetailPanel from './KycDetailPanel';
import RejectKycModal from './RejectKycModal';

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'ALL', label: 'All statuses' },
];

export default function KycQueuePage() {
  const [items, setItems] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [statusFilter, setStatusFilter] = useState('PENDING');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [rejectModalOpen, setRejectModalOpen] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchKycQueue({
        status: statusFilter,
        search: searchQuery,
      });
      setItems(data.items || []);
    } catch (err) {
      setError(err?.message || 'Unable to load KYC queue.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const handleApprove = async (userId) => {
    setActionLoading(true);
    setActionError('');
    setActionSuccess('');
    try {
      await updateKycStatus(userId, { status: 'APPROVED' });
      setActionSuccess('KYC submission approved.');
      setSelectedUserId(null);
      await loadQueue();
    } catch (err) {
      setActionError(err?.message || 'Failed to approve KYC submission.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (reason) => {
    if (!selectedApplicant) return;
    setActionLoading(true);
    setActionError('');
    setActionSuccess('');
    try {
      await updateKycStatus(selectedApplicant.userId, {
        status: 'REJECTED',
        reason,
      });
      setActionSuccess('KYC submission rejected.');
      setRejectModalOpen(false);
      setSelectedUserId(null);
      await loadQueue();
    } catch (err) {
      setActionError(err?.message || 'Failed to reject KYC submission.');
    } finally {
      setActionLoading(false);
    }
  };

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
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(event) => {
            event.stopPropagation();
            setSelectedUserId(row.userId);
          }}
        >
          Inspect
        </Button>
      ),
    },
  ];

  const selectedApplicant =
    items.find((item) => item.userId === selectedUserId) || null;

  return (
    <div className="space-y-6">
      {actionError && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700"
        >
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800"
        >
          {actionSuccess}
        </div>
      )}

      <Card
        title="KYC Verification Queue"
        subtitle="Review member identity submissions"
      >
        <div className="mb-4 flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor="kyc-search" className="sr-only">
              Search KYC applicants
            </label>
            <input
              id="kyc-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by applicant name, user ID, or document number..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="sm:w-48">
            <label htmlFor="kyc-status-filter" className="sr-only">
              Filter by KYC status
            </label>
            <select
              id="kyc-status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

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
            onRowClick={(row) => setSelectedUserId(row.userId)}
          />
        )}
      </Card>

      {selectedApplicant && (
        <KycDetailPanel
          applicant={selectedApplicant}
          onClose={() => setSelectedUserId(null)}
          footerActions={
            selectedApplicant.status === 'PENDING' && (
              <>
                <Button
                  onClick={() => handleApprove(selectedApplicant.userId)}
                  disabled={actionLoading}
                >
                  {actionLoading ? 'Approving...' : 'Approve KYC'}
                </Button>
                <Button
                  variant="danger"
                  onClick={() => setRejectModalOpen(true)}
                  disabled={actionLoading}
                >
                  Reject KYC
                </Button>
              </>
            )
          }
        />
      )}

      <RejectKycModal
        isOpen={rejectModalOpen}
        applicantName={selectedApplicant?.fullName}
        loading={actionLoading}
        onClose={() => setRejectModalOpen(false)}
        onConfirm={handleReject}
      />
    </div>
  );
}
