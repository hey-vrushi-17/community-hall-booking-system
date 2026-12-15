import { EquipmentId, RoomLayoutId } from '@/lib/config/equipment-catalog';

const BOOKING_DRAFT_STORAGE_KEY = 'civicspaces_booking_draft_v1';
const DRAFT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface SafeBookingDraft {
  hallId: string;
  hallSlug?: string;
  bookingDate?: string;
  startTime?: string;
  endTime?: string;
  eventName?: string;
  eventType?: string;
  expectedAttendees?: number;
  specialRequests?: string;
  roomLayout?: RoomLayoutId;
  setupMinutes?: number;
  cleanupMinutes?: number;
  equipmentQuantities?: Record<EquipmentId, number>;
  savedAt: number;
}

export function saveBookingDraft(draft: Omit<SafeBookingDraft, 'savedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: SafeBookingDraft = {
      ...draft,
      savedAt: Date.now(),
    };
    window.sessionStorage.setItem(BOOKING_DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadBookingDraft(hallId?: string): SafeBookingDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(BOOKING_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SafeBookingDraft;
    if (!parsed || typeof parsed !== 'object' || !parsed.savedAt) {
      return null;
    }
    if (Date.now() - parsed.savedAt > DRAFT_TTL_MS) {
      window.sessionStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
      return null;
    }
    if (hallId && parsed.hallId !== hallId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearBookingDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(BOOKING_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
