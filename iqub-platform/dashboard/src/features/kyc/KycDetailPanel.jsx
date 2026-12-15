import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import StatusBadge from '../../components/ui/StatusBadge';
import SignedIdPreview from './SignedIdPreview';

export default function KycDetailPanel({
  applicant,
  onClose,
  children,
  footerActions,
}) {
  if (!applicant) return null;

  return (
    <Card
      title={`KYC Detail: ${applicant.fullName}`}
      subtitle={`User ID: ${applicant.userId}`}
      actions={
        <div className="flex items-center gap-2">
          <StatusBadge status={applicant.status} />
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-xs font-medium text-slate-500">Full Name</dt>
          <dd className="mt-0.5 text-slate-900 font-medium">{applicant.fullName}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Phone</dt>
          <dd className="mt-0.5 text-slate-900">{applicant.maskedPhone}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Document Type</dt>
          <dd className="mt-0.5 text-slate-900">{applicant.documentType}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Document Number</dt>
          <dd className="mt-0.5 text-slate-900">{applicant.documentNumberMasked}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">Submitted At</dt>
          <dd className="mt-0.5 text-slate-900">
            {new Date(applicant.submittedAt).toLocaleString()}
          </dd>
        </div>
        {applicant.reviewedAt && (
          <div>
            <dt className="text-xs font-medium text-slate-500">Reviewed At</dt>
            <dd className="mt-0.5 text-slate-900">
              {new Date(applicant.reviewedAt).toLocaleString()}
            </dd>
          </div>
        )}
      </dl>

      {applicant.rejectionReason && (
        <div className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
          <span className="font-semibold">Rejection reason:</span>{' '}
          {applicant.rejectionReason}
        </div>
      )}

      <div className="mt-5">
        <SignedIdPreview userId={applicant.userId} />
      </div>

      {children && <div className="mt-5">{children}</div>}

      {footerActions && (
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
          {footerActions}
        </div>
      )}
    </Card>
  );
}
