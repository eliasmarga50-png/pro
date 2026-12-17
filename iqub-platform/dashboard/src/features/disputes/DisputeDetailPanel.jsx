import { useState } from 'react';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';

export default function DisputeDetailPanel({
  dispute,
  updating = false,
  onClose,
  onUpdateStatus,
}) {
  const [note, setNote] = useState('');

  if (!dispute) return null;

  const handleAction = async (nextStatus) => {
    await onUpdateStatus(dispute.id, { status: nextStatus, note });
    setNote('');
  };

  return (
    <Card
      title={`Dispute ${dispute.id} — ${dispute.groupName}`}
      subtitle={`Reported by ${dispute.reporterName}`}
      actions={
        <div className="flex items-center gap-2">
          <StatusBadge status={dispute.status} />
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
        <div>
          <dt className="text-xs font-medium text-slate-500">Category</dt>
          <dd className="mt-0.5 text-slate-900 font-medium">{dispute.category}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Amount</dt>
          <dd className="mt-0.5 text-slate-900 font-medium">
            {Number(dispute.amountEtb || 0).toLocaleString()} ETB
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Opened</dt>
          <dd className="mt-0.5 text-slate-900">
            {new Date(dispute.createdAt).toLocaleString()}
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <h3 className="text-xs font-medium uppercase tracking-wider text-slate-500">
          Summary
        </h3>
        <p className="mt-1 text-sm text-slate-800">{dispute.summary}</p>
      </div>

      <div className="mt-4">
        <h3 className="text-xs font-medium uppercase tracking-wider text-slate-500">
          Investigation Notes
        </h3>
        {dispute.notes?.length ? (
          <ul className="mt-1.5 space-y-1 text-sm text-slate-700 list-disc list-inside">
            {dispute.notes.map((entry, idx) => (
              <li key={idx}>{entry}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-slate-500">No notes added yet.</p>
        )}
      </div>

      {dispute.status !== 'RESOLVED' && (
        <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
          <div>
            <label
              htmlFor="dispute-note"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Add resolution note (optional)
            </label>
            <input
              id="dispute-note"
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Document investigation findings..."
              disabled={updating}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {dispute.status === 'OPEN' && (
              <Button
                variant="secondary"
                size="sm"
                disabled={updating}
                onClick={() => handleAction('UNDER_REVIEW')}
              >
                Mark Under Review
              </Button>
            )}
            <Button
              size="sm"
              disabled={updating}
              onClick={() => handleAction('RESOLVED')}
            >
              {updating ? 'Updating...' : 'Resolve Dispute'}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
