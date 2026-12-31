import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, ShieldAlert, Trash2, UploadCloud } from 'lucide-react';
import { KYC_STATUSES, KYC_UPLOAD_CONSTRAINTS, ROUTES } from '../../config/constants';
import { submitKyc } from '../../services/authService';
import { formatFileSize } from '../../utils/formatters';
import { validateKycFile, validateKycForm } from '../../utils/validators';
import { IqubLogo } from '../../components/common/IqubLogo';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/AuthContext';

function resolveKycSubmitError(err, t) {
  if (!err) {
    return t('kyc.errors.submitFailed');
  }
  if (err.code === 'NETWORK_ERROR') {
    return t('auth.errors.networkError');
  }
  if (err.code === 'REQUEST_TIMEOUT') {
    return t('auth.errors.timeout');
  }
  if (err.status === 401 || err.code === 'UNAUTHORIZED') {
    return t('kyc.errors.unauthorized');
  }
  if (err.status === 404 || err.code === 'NOT_FOUND') {
    return t('kyc.errors.endpointUnavailable');
  }
  if (err.status === 400 && err.message && err.message !== 'Request failed') {
    return err.message;
  }
  return t('kyc.errors.submitFailed');
}

export function KycSubmissionPage({ t }) {
  const { user, isAuthenticated, updateKycStatus } = useAuth();
  const currentStatus = (user && user.kycStatus) || KYC_STATUSES.NONE;

  const [fullName, setFullName] = useState((user && user.fullName) || '');
  const [documentType, setDocumentType] = useState(KYC_UPLOAD_CONSTRAINTS.DOCUMENT_TYPES[0].value);
  const [idNumber, setIdNumber] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showResubmitForm, setShowResubmitForm] = useState(false);

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!selectedFile || !selectedFile.type.startsWith('image/')) {
      setPreviewUrl('');
      return undefined;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const handleFileChange = (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
      return;
    }

    const check = validateKycFile(file);
    if (!check.isValid) {
      setSelectedFile(null);
      setFieldErrors((prev) => ({ ...prev, file: t(check.errorKey) }));
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
    setFieldErrors((prev) => ({ ...prev, file: '' }));
    setApiError('');
    setSuccessMessage('');
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setFieldErrors((prev) => ({ ...prev, file: '' }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError('');
    setSuccessMessage('');

    if (!isAuthenticated) {
      setApiError(t('kyc.authRequiredNotice'));
      return;
    }

    const validation = validateKycForm({
      fullName,
      idNumber,
      file: selectedFile,
    });

    if (!validation.isValid) {
      const translatedErrors = {};
      Object.entries(validation.errors).forEach(([field, key]) => {
        translatedErrors[field] = t(key);
      });
      setFieldErrors(translatedErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const result = await submitKyc({
        fullName,
        documentType,
        idNumber,
        file: selectedFile,
      });

      updateKycStatus(result.kycStatus, {
        fullName: fullName.trim(),
        kycRejectionReason: '',
      });
      setSuccessMessage(t('kyc.submittedSuccess'));
      setShowResubmitForm(false);
      handleRemoveFile();
      setIdNumber('');
    } catch (err) {
      setApiError(resolveKycSubmitError(err, t));
    } finally {
      setIsSubmitting(false);
    }
  };

  const shouldShowForm =
    currentStatus === KYC_STATUSES.NONE ||
    (currentStatus === KYC_STATUSES.REJECTED && showResubmitForm);

  const instructions = t('kyc.instructions');
  const instructionList = Array.isArray(instructions) ? instructions : [];

  return (
    <section className="mx-auto w-full max-w-2xl space-y-6">
      <div className="rounded-card border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <IqubLogo variant="primary" alt="" className="mt-0.5 h-16 w-auto shrink-0" />
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">{t('kyc.title')}</h1>
              <p className="mt-1 text-sm text-slate-600">{t('kyc.subtitle')}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-xs font-medium text-slate-500">{t('kyc.statusLabel')}</span>
            <StatusBadge
              status={currentStatus}
              label={t(`kyc.statuses.${currentStatus}.badge`, currentStatus)}
            />
          </div>
        </div>

        <div
          className={`mb-6 rounded-control border p-4 ${
            currentStatus === KYC_STATUSES.VERIFIED
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : currentStatus === KYC_STATUSES.PENDING
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : currentStatus === KYC_STATUSES.REJECTED
                  ? 'border-red-200 bg-red-50 text-red-900'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
          }`}
        >
          <h2 className="text-sm font-semibold">{t(`kyc.statuses.${currentStatus}.title`)}</h2>
          <p className="mt-1 text-sm">{t(`kyc.statuses.${currentStatus}.description`)}</p>

          {currentStatus === KYC_STATUSES.REJECTED && user && user.kycRejectionReason ? (
            <p className="mt-2 rounded bg-white/70 px-3 py-2 text-xs font-medium text-red-900">
              {t('kyc.statuses.REJECTED.reasonLabel')}: {user.kycRejectionReason}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            {currentStatus === KYC_STATUSES.REJECTED && !showResubmitForm ? (
              <Button variant="primary" size="sm" onClick={() => setShowResubmitForm(true)}>
                {t('kyc.resubmitButton')}
              </Button>
            ) : null}

            {currentStatus === KYC_STATUSES.VERIFIED || currentStatus === KYC_STATUSES.PENDING ? (
              <Link
                to={ROUTES.MEMBER_DASHBOARD}
                className="inline-flex min-h-[36px] items-center rounded-control border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-100"
              >
                {t('kyc.goToDashboard')}
              </Link>
            ) : null}
          </div>
        </div>

        {successMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 flex items-start gap-2 rounded-control border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        ) : null}

        {shouldShowForm ? (
          <>
            <div className="mb-6 rounded-control border border-teal-200 bg-brand-soft p-4">
              <h2 className="text-sm font-semibold text-teal-900">{t('kyc.instructionsTitle')}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-teal-900 sm:text-sm">
                {instructionList.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="kyc-full-name"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  {t('kyc.fullNameLabel')}
                </label>
                <input
                  id="kyc-full-name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder={t('kyc.fullNamePlaceholder')}
                  value={fullName}
                  disabled={isSubmitting}
                  aria-invalid={fieldErrors.fullName ? 'true' : 'false'}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (fieldErrors.fullName) {
                      setFieldErrors((prev) => ({ ...prev, fullName: '' }));
                    }
                  }}
                  className={`min-h-[44px] w-full rounded-control border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-50 ${
                    fieldErrors.fullName
                      ? 'border-red-500 focus:ring-red-200'
                      : 'border-slate-300 focus:border-brand focus:ring-brand/30'
                  }`}
                />
                {fieldErrors.fullName ? (
                  <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {fieldErrors.fullName}
                  </p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="kyc-doc-type"
                    className="mb-1.5 block text-sm font-medium text-slate-800"
                  >
                    {t('kyc.docTypeLabel')}
                  </label>
                  <select
                    id="kyc-doc-type"
                    name="documentType"
                    value={documentType}
                    disabled={isSubmitting}
                    onChange={(e) => setDocumentType(e.target.value)}
                    className="min-h-[44px] w-full rounded-control border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:bg-slate-50"
                  >
                    {KYC_UPLOAD_CONSTRAINTS.DOCUMENT_TYPES.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.labelKey)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="kyc-id-number"
                    className="mb-1.5 block text-sm font-medium text-slate-800"
                  >
                    {t('kyc.idNumberLabel')}
                  </label>
                  <input
                    id="kyc-id-number"
                    name="idNumber"
                    type="text"
                    placeholder={t('kyc.idNumberPlaceholder')}
                    value={idNumber}
                    disabled={isSubmitting}
                    aria-invalid={fieldErrors.idNumber ? 'true' : 'false'}
                    onChange={(e) => {
                      setIdNumber(e.target.value);
                      if (fieldErrors.idNumber) {
                        setFieldErrors((prev) => ({ ...prev, idNumber: '' }));
                      }
                    }}
                    className={`min-h-[44px] w-full rounded-control border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-50 ${
                      fieldErrors.idNumber
                        ? 'border-red-500 focus:ring-red-200'
                        : 'border-slate-300 focus:border-brand focus:ring-brand/30'
                    }`}
                  />
                  {fieldErrors.idNumber ? (
                    <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.idNumber}
                    </p>
                  ) : null}
                </div>
              </div>

              <div>
                <label
                  htmlFor="kyc-file-input"
                  className="mb-1.5 block text-sm font-medium text-slate-800"
                >
                  {t('kyc.docFileLabel')}
                </label>

                <input
                  ref={fileInputRef}
                  id="kyc-file-input"
                  name="document"
                  type="file"
                  accept={KYC_UPLOAD_CONSTRAINTS.ACCEPTED_EXTENSIONS}
                  disabled={isSubmitting}
                  onChange={handleFileChange}
                  className="sr-only"
                />

                {!selectedFile ? (
                  <label
                    htmlFor="kyc-file-input"
                    className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed p-6 text-center transition-colors ${
                      fieldErrors.file
                        ? 'border-red-400 bg-red-50/40'
                        : 'border-slate-300 bg-slate-50 hover:border-brand hover:bg-brand-soft/40'
                    }`}
                  >
                    <UploadCloud className="h-8 w-8 text-brand" aria-hidden="true" />
                    <span className="text-sm font-medium text-slate-800">
                      {t('kyc.chooseFile')}
                    </span>
                    <span className="text-xs text-slate-500">{t('kyc.dropHint')}</span>
                  </label>
                ) : (
                  <div className="space-y-3 rounded-card border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        {t('kyc.previewTitle')}
                      </p>
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="kyc-file-input"
                          className="inline-flex min-h-[34px] cursor-pointer items-center rounded-control border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-100"
                        >
                          {t('kyc.replaceFile')}
                        </label>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isSubmitting}
                          onClick={handleRemoveFile}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {t('kyc.removeFile')}
                        </Button>
                      </div>
                    </div>

                    {previewUrl ? (
                      <div className="overflow-hidden rounded-control border border-slate-200 bg-white">
                        <img
                          src={previewUrl}
                          alt={selectedFile.name}
                          className="max-h-64 w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-control border border-slate-200 bg-white p-3">
                        <FileText className="h-8 w-8 shrink-0 text-brand" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">
                            {selectedFile.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {t('kyc.pdfPreviewLabel')} · {formatFileSize(selectedFile.size)}
                          </p>
                        </div>
                      </div>
                    )}

                    <p className="truncate text-xs text-slate-600">
                      {selectedFile.name} ({formatFileSize(selectedFile.size)})
                    </p>
                  </div>
                )}

                {fieldErrors.file ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {fieldErrors.file}
                  </p>
                ) : null}
              </div>

              {apiError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-control border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                >
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{apiError}</span>
                </div>
              ) : null}

              <Button
                type="submit"
                size="lg"
                isLoading={isSubmitting}
                loadingLabel={t('kyc.submittingKyc')}
                className="w-full"
              >
                {t('kyc.submitKyc')}
              </Button>
            </form>
          </>
        ) : null}
      </div>
    </section>
  );
}
