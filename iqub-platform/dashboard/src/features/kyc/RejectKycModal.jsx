import { useState } from 'react';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';

export default function RejectKycModal({
  isOpen,
  applicantName,
  loading = false,
  onClose,
  onConfirm,
}) {
  const [reason, setReason] = useState('');
  const [validationError, setValidationError] = useState('');

  const handleClose = () => {
    setReason('');
    setValidationError('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const cleaned = reason.trim();
    if (!cleaned) {
      setValidationError('Please provide a reason for rejecting this KYC submission.');
      return;
    }

    setValidationError('');
    await onConfirm(cleaned);
    setReason('');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Reject KYC${applicantName ? ` — ${applicantName}` : ''}`}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="reject-kyc-form"
            variant="danger"
            disabled={loading}
          >
            {loading ? 'Rejecting...' : 'Confirm Rejection'}
          </Button>
        </>
      }
    >
      <form id="reject-kyc-form" onSubmit={handleSubmit} className="space-y-3" noValidate>
        {validationError && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700"
          >
            {validationError}
          </div>
        )}
        <div>
          <label
            htmlFor="kyc-rejection-reason"
            className="block text-sm font-medium text-slate-700 mb-1"
          >
            Rejection reason
          </label>
          <textarea
            id="kyc-rejection-reason"
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe why the identity document could not be verified..."
            disabled={loading}
            required
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>
      </form>
    </Modal>
  );
}
