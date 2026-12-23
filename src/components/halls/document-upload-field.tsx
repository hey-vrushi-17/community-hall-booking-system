'use client';

import * as React from 'react';
import { Upload, FileText, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { EventDocumentRequirement, UploadedBookingDocument } from '@/types';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 3;
const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

interface DocumentUploadFieldProps {
  documents: UploadedBookingDocument[];
  onChange: (docs: UploadedBookingDocument[]) => void;
  eventType?: string;
}

export function DocumentUploadField({
  documents,
  onChange,
  eventType,
}: DocumentUploadFieldProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [uploadingName, setUploadingName] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [rawRequirements, setRawRequirements] = React.useState<EventDocumentRequirement[]>([]);
  const [selectedRequirement, setSelectedRequirement] = React.useState<string>('');
  const requirements = eventType ? rawRequirements : [];

  React.useEffect(() => {
    if (!eventType) return;
    let active = true;
    fetch(`/api/document-requirements?eventType=${encodeURIComponent(eventType)}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.requirements)) {
          setRawRequirements(data.requirements);
          if (data.requirements[0]?.documentName) {
            setSelectedRequirement(data.requirements[0].documentName);
          } else {
            setSelectedRequirement('');
          }
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [eventType]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    if (documents.length >= MAX_FILES) {
      setError(`Maximum ${MAX_FILES} supporting documents can be attached.`);
      return;
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      setError('Unsupported file type. Please upload a PDF, JPG, PNG, or WEBP file.');
      return;
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      setError('File exceeds the 5 MB size limit. Please choose a smaller file.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    if (selectedRequirement) {
      formData.append('requirementLabel', selectedRequirement);
    }

    setUploadingName(file.name);
    setUploadProgress(0);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/bookings/documents');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        const pct = Math.round((event.loaded / event.total) * 100);
        setUploadProgress(pct);
      }
    };

    xhr.onload = () => {
      setUploadProgress(null);
      setUploadingName(null);
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data.document) {
          onChange([...documents, data.document]);
        } else {
          setError(data.error || 'Failed to upload document.');
        }
      } catch {
        setError('Unexpected response from document upload service.');
      }
    };

    xhr.onerror = () => {
      setUploadProgress(null);
      setUploadingName(null);
      setError('Network error while uploading document. Please try again.');
    };

    xhr.send(formData);
  };

  const removeDocument = (id: string) => {
    onChange(documents.filter((d) => d.id !== id));
    setError(null);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#1C1917]">
          {requirements.some((r) => r.isRequired)
            ? 'Required & Supporting Documents'
            : 'Supporting Documents (Optional — Permits / Organization ID)'}
        </label>
        <span className="text-[11px] text-[#8A8275]">
          PDF, JPG, PNG, WEBP • Max 5 MB each ({documents.length}/{MAX_FILES})
        </span>
      </div>

      {requirements.length > 0 && (
        <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] space-y-1.5 text-xs">
          <div className="font-semibold text-[#1C1917]">
            Configured Documents for {eventType}:
          </div>
          <ul className="space-y-1">
            {requirements.map((req) => (
              <li key={req.id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-[#47433E]">
                  <strong>{req.documentName}</strong>
                  {req.description ? ` — ${req.description}` : ''}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded font-semibold shrink-0 ${
                    req.isRequired
                      ? 'bg-[#FAEEE8] text-[#C85A32] border border-[#F1CEBF]'
                      : 'bg-white text-[#615B52] border border-[#E5DFD5]'
                  }`}
                >
                  {req.isRequired ? 'Required' : 'Optional'}
                </span>
              </li>
            ))}
          </ul>
          <div className="pt-1 flex items-center gap-2">
            <label htmlFor="doc-req-label" className="text-[11px] font-semibold text-[#47433E]">
              Document Type:
            </label>
            <select
              id="doc-req-label"
              value={selectedRequirement}
              onChange={(e) => setSelectedRequirement(e.target.value)}
              className="h-7 px-2 rounded border border-[#D8CBB8] bg-white text-[11px]"
            >
              {requirements.map((r) => (
                <option key={r.id} value={r.documentName}>
                  {r.documentName}
                </option>
              ))}
              <option value="Supporting Document">Other Supporting Document</option>
            </select>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-dashed border-[#CDC5B7] bg-[#FBF9F5] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-[#615B52]">
          Attach event permits, non-profit certificates, or authorization letters. Stored privately
          and accessible only to you and authorized staff.
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          onChange={handleFileSelect}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploadProgress !== null || documents.length >= MAX_FILES}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white border border-[#E5DFD5] text-[#1A3B2B] hover:border-[#1A3B2B] disabled:opacity-40 disabled:cursor-not-allowed shrink-0 transition-colors"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{uploadProgress !== null ? 'Uploading...' : 'Attach Document'}</span>
        </button>
      </div>

      {uploadProgress !== null && (
        <div className="p-2.5 rounded-md bg-white border border-[#E5DFD5] space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[#1C1917]">
            <span className="truncate font-medium">Uploading {uploadingName}…</span>
            <span className="font-mono font-semibold text-[#1A3B2B]">{uploadProgress}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#F3EFE8] overflow-hidden">
            <div
              className="h-full bg-[#1A3B2B] transition-all duration-150"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="p-2.5 rounded-md bg-[#FEF3F2] border border-[#FECDCA] text-xs text-[#B42318] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {documents.length > 0 && (
        <ul className="space-y-1.5">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-2 p-2 rounded-md bg-white border border-[#E5DFD5] text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#1A3B2B] shrink-0" />
                <FileText className="w-3.5 h-3.5 text-[#615B52] shrink-0" />
                <span className="truncate font-medium text-[#1C1917]">{doc.name}</span>
                <span className="text-[11px] text-[#8A8275] shrink-0">
                  ({Math.max(1, Math.round(doc.size / 1024))} KB)
                </span>
              </div>
              <button
                type="button"
                onClick={() => removeDocument(doc.id)}
                aria-label={`Remove ${doc.name}`}
                className="p-1 text-[#8A8275] hover:text-[#B42318] rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
