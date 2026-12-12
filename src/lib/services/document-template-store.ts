import {
  DocumentTemplate,
  DocumentTemplateCategory,
  DocumentTemplateTarget,
} from '@/types';
import { createAdminClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { bookingStore } from '@/lib/services/booking-store';

interface DatabaseTemplateRow {
  id: string;
  title: string;
  category: DocumentTemplateCategory;
  description: string | null;
  target_type: DocumentTemplateTarget;
  target_id: string;
  target_label: string | null;
  content_text: string | null;
  file_name: string | null;
  file_path: string | null;
  mime_type: string | null;
  file_size: number | null;
  attached_by: string;
  created_at: string;
  updated_at: string;
}

function mapTemplateRow(row: DatabaseTemplateRow): DocumentTemplate {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    targetType: row.target_type,
    targetId: row.target_id,
    targetLabel: row.target_label || undefined,
    contentText: row.content_text,
    fileName: row.file_name,
    filePath: row.file_path,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    attachedBy: row.attached_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingTableError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('document_templates'))
  );
}

async function reconstructTemplatesFromAuditLogs(): Promise<DocumentTemplate[]> {
  const events = await bookingStore.getAuditEvents();
  const ordered = [...events].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const map = new Map<string, DocumentTemplate>();
  for (const ev of ordered) {
    if (ev.entityType !== 'DocumentTemplate') continue;
    if (ev.action === 'DOCUMENT_TEMPLATE_REMOVED') {
      map.delete(ev.entityId);
      continue;
    }
    const tpl = ev.metadata?.template as DocumentTemplate | undefined;
    if (tpl?.id) {
      map.set(tpl.id, tpl);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function listDocumentTemplates(filter?: {
  targetType?: DocumentTemplateTarget;
  targetId?: string;
}): Promise<DocumentTemplate[]> {
  let all: DocumentTemplate[] = [];
  let loadedFromDb = false;

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('document_templates')
        .select('*')
        .order('created_at', { ascending: false });
      if (!error && data) {
        all = (data as unknown as DatabaseTemplateRow[]).map(mapTemplateRow);
        loadedFromDb = true;
      } else if (error && !isMissingTableError(error)) {
        console.error('List templates error:', error);
      }
    }
  }

  if (!loadedFromDb) {
    all = await reconstructTemplatesFromAuditLogs();
  }

  return all.filter((t) => {
    if (filter?.targetType && t.targetType !== filter.targetType) return false;
    if (filter?.targetId && t.targetId !== filter.targetId) return false;
    return true;
  });
}

export async function getTemplatesForBooking(params: {
  bookingId: string;
  hallId: string;
}): Promise<DocumentTemplate[]> {
  const all = await listDocumentTemplates();
  return all.filter(
    (t) =>
      (t.targetType === 'BOOKING' && t.targetId === params.bookingId) ||
      (t.targetType === 'HALL' && t.targetId === params.hallId)
  );
}

export async function getDocumentTemplateById(id: string): Promise<DocumentTemplate | null> {
  const all = await listDocumentTemplates();
  return all.find((t) => t.id === id) || null;
}

export async function createDocumentTemplate(params: {
  title: string;
  category: DocumentTemplateCategory;
  description?: string;
  targetType: DocumentTemplateTarget;
  targetId: string;
  targetLabel?: string;
  contentText?: string;
  fileName?: string | null;
  filePath?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  attachedBy: string;
}): Promise<DocumentTemplate> {
  const nowIso = new Date().toISOString();
  const tpl: DocumentTemplate = {
    id: `tpl-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`,
    title: params.title.trim(),
    category: params.category,
    description: params.description?.trim() || null,
    targetType: params.targetType,
    targetId: params.targetId,
    targetLabel: params.targetLabel,
    contentText: params.contentText?.trim() || null,
    fileName: params.fileName || null,
    filePath: params.filePath || null,
    mimeType: params.mimeType || null,
    fileSize: params.fileSize ?? null,
    attachedBy: params.attachedBy,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      const { data, error } = await adminClient
        .from('document_templates')
        .insert({
          id: tpl.id,
          title: tpl.title,
          category: tpl.category,
          description: tpl.description,
          target_type: tpl.targetType,
          target_id: tpl.targetId,
          target_label: tpl.targetLabel || null,
          content_text: tpl.contentText,
          file_name: tpl.fileName,
          file_path: tpl.filePath,
          mime_type: tpl.mimeType,
          file_size: tpl.fileSize,
          attached_by: tpl.attachedBy,
          created_at: tpl.createdAt,
          updated_at: tpl.updatedAt,
        })
        .select('*')
        .single();

      if (!error && data) {
        const mapped = mapTemplateRow(data as unknown as DatabaseTemplateRow);
        await bookingStore.recordAuditEvent({
          actorEmail: params.attachedBy,
          action: 'DOCUMENT_TEMPLATE_ATTACHED',
          entityType: 'DocumentTemplate',
          entityId: mapped.id,
          summary: `Attached ${mapped.category} template "${mapped.title}" to ${mapped.targetType} (${mapped.targetLabel || mapped.targetId})`,
          metadata: { template: mapped },
        });
        return mapped;
      }
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail: params.attachedBy,
    action: 'DOCUMENT_TEMPLATE_ATTACHED',
    entityType: 'DocumentTemplate',
    entityId: tpl.id,
    summary: `Attached ${tpl.category} template "${tpl.title}" to ${tpl.targetType} (${tpl.targetLabel || tpl.targetId})`,
    metadata: { template: tpl },
  });
  return tpl;
}

export async function deleteDocumentTemplate(id: string, actorEmail: string): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const adminClient = createAdminClient();
    if (adminClient) {
      await adminClient.from('document_templates').delete().eq('id', id);
    }
  }

  await bookingStore.recordAuditEvent({
    actorEmail,
    action: 'DOCUMENT_TEMPLATE_REMOVED',
    entityType: 'DocumentTemplate',
    entityId: id,
    summary: `Removed document template ${id}`,
  });

  return true;
}
