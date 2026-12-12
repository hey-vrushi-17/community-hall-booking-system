'use client';

import * as React from 'react';
import {
  FileText,
  Plus,
  Trash2,
  Download,
  Building,
  Calendar,
} from 'lucide-react';
import {
  Booking,
  DocumentTemplate,
  DocumentTemplateCategory,
  DocumentTemplateTarget,
  Hall,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

interface TemplatesManagementClientProps {
  initialTemplates: DocumentTemplate[];
  halls: Hall[];
  bookings: Booking[];
}

const CATEGORY_LABELS: Record<DocumentTemplateCategory, string> = {
  EVENT_RULES: 'Event Rules',
  SETUP_INSTRUCTIONS: 'Setup Instructions',
  REQUIRED_FORM: 'Required Form',
  OTHER: 'Other Document',
};

export function TemplatesManagementClient({
  initialTemplates,
  halls,
  bookings,
}: TemplatesManagementClientProps) {
  const [templates, setTemplates] = React.useState<DocumentTemplate[]>(initialTemplates);
  const [targetType, setTargetType] = React.useState<DocumentTemplateTarget>('HALL');
  const [targetId, setTargetId] = React.useState<string>(halls[0]?.id || '');
  const [category, setCategory] = React.useState<DocumentTemplateCategory>('EVENT_RULES');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [contentText, setContentText] = React.useState('');
  const [file, setFile] = React.useState<File | null>(null);

  const [submitting, setSubmitting] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [banner, setBanner] = React.useState<{ type: 'success' | 'error'; text: string } | null>(null);

  React.useEffect(() => {
    if (targetType === 'HALL') {
      setTargetId(halls[0]?.id || '');
    } else {
      setTargetId(bookings[0]?.id || '');
    }
  }, [targetType, halls, bookings]);

  const handleAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!title.trim() || !targetId) {
      setBanner({ type: 'error', text: 'Please enter a document title and select a target hall or booking.' });
      return;
    }

    if (!contentText.trim() && !file) {
      setBanner({ type: 'error', text: 'Enter document text/instructions or upload a file.' });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category', category);
      formData.append('description', description.trim());
      formData.append('targetType', targetType);
      formData.append('targetId', targetId);
      formData.append('contentText', contentText.trim());
      if (file) {
        formData.append('file', file);
      }

      const res = await fetch('/api/admin/templates', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'error', text: data?.error || 'Failed to attach template.' });
        return;
      }

      setTemplates((prev) => [data.template, ...prev]);
      setTitle('');
      setDescription('');
      setContentText('');
      setFile(null);
      setBanner({ type: 'success', text: `Attached "${data.template.title}" successfully.` });
    } catch {
      setBanner({ type: 'error', text: 'Network error while attaching document template.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/templates?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setTemplates((prev) => prev.filter((t) => t.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {banner && (
        <Alert variant={banner.type === 'success' ? 'success' : 'error'}>
          {banner.text}
        </Alert>
      )}

      {/* Attach New Template Form */}
      <form
        onSubmit={handleAttach}
        className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4"
      >
        <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2 border-b border-[#E5DFD5] pb-3">
          <Plus className="w-4 h-4 text-[#1A3B2B]" />
          <span>Attach Event Rules, Setup Instructions, or Required Form</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Attach To</label>
            <select
              value={targetType}
              onChange={(e) => setTargetType(e.target.value as DocumentTemplateTarget)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="HALL">Specific Hall (All Bookings)</option>
              <option value="BOOKING">Specific Booking</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#47433E] mb-1">
              {targetType === 'HALL' ? 'Select Hall' : 'Select Booking'}
            </label>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              {targetType === 'HALL'
                ? halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name} ({h.neighborhood})
                    </option>
                  ))
                : bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.referenceNumber} — {b.eventName} ({b.hallName})
                    </option>
                  ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Document Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Standard Hall Event Rules & Noise Policy"
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#47433E] mb-1">Category *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DocumentTemplateCategory)}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
            >
              <option value="EVENT_RULES">Event Rules</option>
              <option value="SETUP_INSTRUCTIONS">Setup Instructions</option>
              <option value="REQUIRED_FORM">Required Form</option>
              <option value="OTHER">Other Document</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47433E] mb-1">
            Short Summary (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief note shown to bookers..."
            className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47433E] mb-1">
            Document Text / Rules / Setup Checklist
          </label>
          <textarea
            rows={4}
            value={contentText}
            onChange={(e) => setContentText(e.target.value)}
            placeholder="Paste standard rules, load-in/setup instructions, or form instructions here..."
            className="w-full p-2.5 rounded border border-[#D8CBB8] bg-[#FBF9F5] text-xs"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#47433E] mb-1">
            Optional File Attachment (PDF, PNG, JPG, WEBP, TXT — Max 5 MB)
          </label>
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-[#47433E] file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-[#D8CBB8] file:bg-[#FBF9F5] file:text-xs file:font-semibold"
          />
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={submitting}
            className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            {submitting ? 'Attaching...' : 'Attach Document Template'}
          </Button>
        </div>
      </form>

      {/* Attached Templates List */}
      <section className="civic-card p-5 bg-white border border-[#E5DFD5] space-y-4">
        <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#1A3B2B]" />
          <span>Attached Templates ({templates.length})</span>
        </h2>

        {templates.length === 0 ? (
          <p className="text-xs text-[#615B52] py-6 text-center">
            No document templates attached yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5DFD5]">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#1C1917]">{tpl.title}</span>
                    <Badge variant="warning" className="text-[10px]">
                      {CATEGORY_LABELS[tpl.category]}
                    </Badge>
                    <Badge variant="default" className="text-[10px] inline-flex items-center gap-1">
                      {tpl.targetType === 'HALL' ? (
                        <Building className="w-3 h-3" />
                      ) : (
                        <Calendar className="w-3 h-3" />
                      )}
                      {tpl.targetType}: {tpl.targetLabel || tpl.targetId}
                    </Badge>
                  </div>
                  {tpl.description && <p className="text-[#47433E]">{tpl.description}</p>}
                  {tpl.fileName && (
                    <p className="text-[11px] text-[#615B52]">Attachment: {tpl.fileName}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <a href={`/api/templates?downloadId=${encodeURIComponent(tpl.id)}`}>
                    <Button type="button" variant="outline" size="sm" className="text-xs gap-1">
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </Button>
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deletingId === tpl.id}
                    onClick={() => handleDelete(tpl.id)}
                    className="text-xs text-[#B42318] border-[#FECDCA] hover:bg-[#FEF3F2]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
