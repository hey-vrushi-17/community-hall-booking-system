'use client';

import * as React from 'react';
import {
  Building,
  Plus,
  Search,
  Edit3,
  Archive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Users,
  MapPin,
  Clock,
  IndianRupee,
  X,
  ExternalLink,
  KeyRound,
  Images,
  Upload,
  Trash2,
} from 'lucide-react';
import { Hall, VenueAccessInstructions, VenueAccessibilityDetails } from '@/types';
import { Button } from '@/components/ui/button';
import {
  ACCESSIBILITY_NEED_OPTIONS,
  getEffectiveHallAccessibility,
} from '@/lib/utils/accessibility';

interface HallManagementClientProps {
  initialHalls: Hall[];
}

interface HallFormData {
  name: string;
  tagline: string;
  description: string;
  capacity: number;
  hourlyRate: number;
  location: string;
  address: string;
  neighborhood: string;
  amenities: string;
  rulesAndPolicies: string;
  imageUrl: string;
  imageAlt: string;
  openTime: string;
  closeTime: string;
  operatingDays: string;
  setupBufferMinutes: number;
  cleaningBufferMinutes: number;
  latitude: string;
  longitude: string;
  featured: boolean;
  accessibility: VenueAccessibilityDetails;
}

const defaultAccessibility: VenueAccessibilityDetails = {
  entrances: { available: true, summary: 'Step-free main entrance with wide doorway clearance.' },
  ramps: { available: true, summary: 'Permanent graded access ramp with handrails.' },
  restrooms: { available: true, summary: 'Wheelchair-accessible ground-floor toilet with grab bars.' },
  lifts: { available: false, summary: 'Single-level ground floor venue.' },
  parking: { available: true, summary: 'Reserved accessible parking bays near main entry.' },
  seating: { available: true, summary: 'Dedicated wheelchair spaces with companion seating.' },
  assistance: { available: true, summary: 'On-site staff mobility assistance available on request.' },
};

const defaultFormData: HallFormData = {
  name: '',
  tagline: '',
  description: '',
  capacity: 150,
  hourlyRate: 500,
  location: '',
  address: '',
  neighborhood: '',
  amenities: 'Audio System, Projector, Wheelchair Accessible Entry, Parking',
  rulesAndPolicies: 'Standard municipal quiet hours apply after 10:00 PM.\nPremises must be cleared cleanly prior to handover.',
  imageUrl: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=1200&q=80',
  imageAlt: 'Interior of community hall',
  openTime: '08:00',
  closeTime: '22:00',
  operatingDays: 'Monday through Sunday',
  setupBufferMinutes: 0,
  cleaningBufferMinutes: 0,
  latitude: '',
  longitude: '',
  featured: false,
  accessibility: defaultAccessibility,
};

export function HallManagementClient({ initialHalls }: HallManagementClientProps) {
  const [halls, setHalls] = React.useState<Hall[]>(initialHalls);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'ACTIVE' | 'ARCHIVED'>('ALL');

  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [editingHall, setEditingHall] = React.useState<Hall | null>(null);
  const [formData, setFormData] = React.useState<HallFormData>(defaultFormData);
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  // Media & Floor Plan Manager state
  const [mediaTarget, setMediaTarget] = React.useState<Hall | null>(null);
  const [mediaType, setMediaType] = React.useState<'GALLERY' | 'PANORAMA' | 'FLOOR_PLAN'>('GALLERY');
  const [mediaUrlInput, setMediaUrlInput] = React.useState('');
  const [mediaAltInput, setMediaAltInput] = React.useState('');
  const [mediaFile, setMediaFile] = React.useState<File | null>(null);
  const [mediaBusy, setMediaBusy] = React.useState(false);
  const [mediaError, setMediaError] = React.useState<string | null>(null);

  const handleUploadMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaTarget || mediaBusy) return;
    setMediaBusy(true);
    setMediaError(null);
    try {
      let res: Response;
      if (mediaFile) {
        const fd = new FormData();
        fd.append('file', mediaFile);
        fd.append('mediaType', mediaType);
        if (mediaAltInput.trim()) {
          fd.append('alt', mediaAltInput.trim());
          fd.append('label', mediaAltInput.trim());
        }
        res = await fetch(`/api/admin/halls/${encodeURIComponent(mediaTarget.id)}/media`, {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await fetch(`/api/admin/halls/${encodeURIComponent(mediaTarget.id)}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaType,
            url: mediaUrlInput.trim(),
            alt: mediaAltInput.trim() || undefined,
            label: mediaAltInput.trim() || undefined,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setMediaError(data?.error || 'Failed to save hall media.');
        return;
      }
      if (data.hall) {
        setMediaTarget(data.hall);
        setHalls((prev) => prev.map((h) => (h.id === data.hall.id ? data.hall : h)));
      }
      setMediaFile(null);
      setMediaUrlInput('');
      setMediaAltInput('');
    } catch {
      setMediaError('Network error while uploading media.');
    } finally {
      setMediaBusy(false);
    }
  };

  const handleDeleteMedia = async (
    type: 'GALLERY' | 'PANORAMA' | 'FLOOR_PLAN',
    url: string
  ) => {
    if (!mediaTarget || mediaBusy) return;
    setMediaBusy(true);
    setMediaError(null);
    try {
      const res = await fetch(`/api/admin/halls/${encodeURIComponent(mediaTarget.id)}/media`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaType: type, url }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMediaError(data?.error || 'Failed to remove media.');
        return;
      }
      if (data.hall) {
        setMediaTarget(data.hall);
        setHalls((prev) => prev.map((h) => (h.id === data.hall.id ? data.hall : h)));
      }
    } catch {
      setMediaError('Network error while removing media.');
    } finally {
      setMediaBusy(false);
    }
  };

  const [archiveTarget, setArchiveTarget] = React.useState<Hall | null>(null);
  const [archiving, setArchiving] = React.useState(false);

  const [accessTarget, setAccessTarget] = React.useState<Hall | null>(null);
  const [accessForm, setAccessForm] = React.useState<VenueAccessInstructions | null>(null);
  const [accessLoading, setAccessLoading] = React.useState(false);
  const [accessSaving, setAccessSaving] = React.useState(false);
  const [accessError, setAccessError] = React.useState<string | null>(null);

  const [feedback, setFeedback] = React.useState<{ type: 'success' | 'error'; message: string } | null>(null);

  React.useEffect(() => {
    if (feedback) {
      const timer = setTimeout(() => setFeedback(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  const filteredHalls = React.useMemo(() => {
    return halls.filter((h) => {
      if (statusFilter === 'ACTIVE' && !h.isActive) return false;
      if (statusFilter === 'ARCHIVED' && h.isActive) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = h.name.toLowerCase().includes(q);
        const matchNeighborhood = h.neighborhood.toLowerCase().includes(q);
        const matchLocation = h.location.toLowerCase().includes(q);
        const matchAmenity = h.amenities.some((a) => a.toLowerCase().includes(q));
        if (!matchName && !matchNeighborhood && !matchLocation && !matchAmenity) {
          return false;
        }
      }

      return true;
    });
  }, [halls, statusFilter, searchQuery]);

  const activeCount = halls.filter((h) => h.isActive).length;
  const archivedCount = halls.filter((h) => !h.isActive).length;
  const totalCapacity = halls.reduce((sum, h) => sum + (h.isActive ? h.capacity : 0), 0);

  const openCreateModal = () => {
    setEditingHall(null);
    setFormData(defaultFormData);
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const openAccessModal = async (hall: Hall) => {
    setAccessTarget(hall);
    setAccessForm(null);
    setAccessError(null);
    setAccessLoading(true);
    try {
      const res = await fetch(`/api/admin/halls/${encodeURIComponent(hall.id)}/access`, {
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.access) {
        setAccessError(data?.error || 'Failed to load venue access instructions.');
      } else {
        setAccessForm(data.access);
      }
    } catch {
      setAccessError('Network error while loading venue access instructions.');
    } finally {
      setAccessLoading(false);
    }
  };

  const handleSaveAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessTarget || !accessForm) return;
    setAccessSaving(true);
    setAccessError(null);
    try {
      const res = await fetch(
        `/api/admin/halls/${encodeURIComponent(accessTarget.id)}/access`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(accessForm),
        }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAccessError(data?.error || 'Failed to save venue access instructions.');
        return;
      }
      setFeedback({
        type: 'success',
        message: data?.message || `Venue access instructions saved for ${accessTarget.name}.`,
      });
      setAccessTarget(null);
      setAccessForm(null);
    } catch {
      setAccessError('Network error while saving venue access instructions.');
    } finally {
      setAccessSaving(false);
    }
  };

  const openEditModal = (hall: Hall) => {
    setEditingHall(hall);
    setFormData({
      name: hall.name,
      tagline: hall.tagline || '',
      description: hall.description || '',
      capacity: hall.capacity,
      hourlyRate: hall.hourlyRate,
      location: hall.location,
      address: hall.address,
      neighborhood: hall.neighborhood,
      amenities: hall.amenities.join(', '),
      rulesAndPolicies: hall.rulesAndPolicies.join('\n'),
      imageUrl: hall.images[0]?.url || '',
      imageAlt: hall.images[0]?.alt || hall.name,
      openTime: hall.operatingHours?.open || '08:00',
      closeTime: hall.operatingHours?.close || '22:00',
      operatingDays: hall.operatingHours?.days || 'Monday through Sunday',
      setupBufferMinutes: hall.setupBufferMinutes ?? 0,
      cleaningBufferMinutes: hall.cleaningBufferMinutes ?? 0,
      latitude: typeof hall.latitude === 'number' ? String(hall.latitude) : '',
      longitude: typeof hall.longitude === 'number' ? String(hall.longitude) : '',
      featured: Boolean(hall.featured),
      accessibility: getEffectiveHallAccessibility(hall),
    });
    setErrorMsg(null);
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const amenitiesList = formData.amenities
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const rulesList = formData.rulesAndPolicies
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        name: formData.name.trim(),
        tagline: formData.tagline.trim(),
        description: formData.description.trim(),
        capacity: Number(formData.capacity),
        hourlyRate: Number(formData.hourlyRate),
        location: formData.location.trim(),
        address: formData.address.trim(),
        neighborhood: formData.neighborhood.trim(),
        latitude: formData.latitude.trim() ? Number(formData.latitude) : null,
        longitude: formData.longitude.trim() ? Number(formData.longitude) : null,
        amenities: amenitiesList,
        rulesAndPolicies: rulesList,
        featured: formData.featured,
        images: formData.imageUrl
          ? [{ url: formData.imageUrl.trim(), alt: formData.imageAlt.trim() || formData.name }]
          : [],
        operatingHours: {
          open: formData.openTime,
          close: formData.closeTime,
          days: formData.operatingDays,
        },
        setupBufferMinutes: Number(formData.setupBufferMinutes) || 0,
        cleaningBufferMinutes: Number(formData.cleaningBufferMinutes) || 0,
        accessibility: formData.accessibility,
      };

      if (editingHall) {
        const res = await fetch(`/api/admin/halls/${editingHall.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update hall');

        setHalls((prev) => prev.map((h) => (h.id === editingHall.id ? data.hall : h)));
        setFeedback({ type: 'success', message: `Facility "${data.hall.name}" updated successfully.` });
      } else {
        const res = await fetch('/api/admin/halls', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create hall');

        setHalls((prev) => [data.hall, ...prev]);
        setFeedback({ type: 'success', message: `New facility "${data.hall.name}" created and published.` });
      }

      setIsModalOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveToggle = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      const targetArchive = archiveTarget.isActive;
      const res = await fetch(`/api/admin/halls/${archiveTarget.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archive: targetArchive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update archive status');

      setHalls((prev) => prev.map((h) => (h.id === archiveTarget.id ? data.hall : h)));
      setFeedback({
        type: 'success',
        message: targetArchive
          ? `Facility "${data.hall.name}" archived. Hidden from public searches while preserving historical records.`
          : `Facility "${data.hall.name}" restored to active public service.`,
      });
      setArchiveTarget(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to change facility status.';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`p-4 rounded-md border flex items-center justify-between transition-all ${
            feedback.type === 'success'
              ? 'bg-[#E8F3EE] border-[#B7DDC9] text-[#1A3B2B]'
              : 'bg-[#FDF2F0] border-[#F8C9C4] text-[#B42318]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            <span className="text-sm font-medium">{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-stone-500 hover:text-stone-800 text-xs font-semibold px-2 py-1"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Total Facilities
            </span>
            <Building className="w-4 h-4 text-[#1A3B2B]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#1C1917]">{halls.length}</span>
            <span className="text-xs text-[#615B52]">catalogued</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Active Listings
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#1A3B2B]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#1A3B2B]">{activeCount}</span>
            <span className="text-xs text-[#615B52]">publicly bookable</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Archived
            </span>
            <Archive className="w-4 h-4 text-[#989082]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#615B52]">{archivedCount}</span>
            <span className="text-xs text-[#615B52]">offline / preserved</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-[#615B52]">
              Max Active Capacity
            </span>
            <Users className="w-4 h-4 text-[#18283E]" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-[#18283E]">{totalCapacity}</span>
            <span className="text-xs text-[#615B52]">citizens</span>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg border border-[#E5DFD5] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#989082]" />
            <input
              type="text"
              placeholder="Search facility name, city, or amenity..."
              aria-label="Search facilities"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-[#FBF9F5] border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
            />
          </div>

          <div className="flex items-center gap-1.5 bg-[#FBF9F5] p-1 rounded-md border border-[#E5DFD5]">
            {(['ALL', 'ACTIVE', 'ARCHIVED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors ${
                  statusFilter === tab
                    ? 'bg-white text-[#1A3B2B] shadow-xs font-semibold'
                    : 'text-[#615B52] hover:text-[#1C1917]'
                }`}
              >
                {tab === 'ALL'
                  ? `All (${halls.length})`
                  : tab === 'ACTIVE'
                  ? `Active (${activeCount})`
                  : `Archived (${archivedCount})`}
              </button>
            ))}
          </div>
        </div>

        <Button
          onClick={openCreateModal}
          className="bg-[#1A3B2B] hover:bg-[#142e22] text-white flex items-center justify-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>New Facility</span>
        </Button>
      </div>

      {filteredHalls.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#E5DFD5] p-12 text-center space-y-3">
          <Building className="w-12 h-12 text-[#989082] mx-auto opacity-50" />
          <h3 className="text-base font-semibold text-[#1C1917]">No community facilities found</h3>
          <p className="text-sm text-[#615B52] max-w-md mx-auto">
            {searchQuery
              ? `No facilities matched your search query "${searchQuery}".`
              : 'There are currently no facility records in this category.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHalls.map((hall) => {
            const primaryImage =
              hall.images[0]?.url ||
              'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?auto=format&fit=crop&w=600&q=80';
            return (
              <div
                key={hall.id}
                className={`bg-white rounded-lg border overflow-hidden transition-shadow hover:shadow-sm flex flex-col justify-between ${
                  hall.isActive ? 'border-[#E5DFD5]' : 'border-[#E5DFD5] opacity-75 bg-[#FAF8F5]'
                }`}
              >
                <div>
                  <div className="relative h-44 w-full bg-[#E5DFD5]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={primaryImage}
                      alt={hall.name}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 right-3 flex items-center gap-2">
                      {hall.isActive ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F3EE] text-[#1A3B2B] shadow-xs">
                          Active Public
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F3F1ED] text-[#615B52] shadow-xs">
                          Archived
                        </span>
                      )}
                    </div>
                    {hall.featured && (
                      <div className="absolute top-3 left-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-semibold bg-[#C85A32] text-white shadow-xs">
                          Featured
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-3">
                    <div>
                      <h3 className="text-lg font-bold text-[#1C1917] leading-snug">
                        {hall.name}
                      </h3>
                      <p className="text-xs text-[#C85A32] font-medium mt-0.5">
                        {hall.neighborhood}
                      </p>
                    </div>

                    <p className="text-xs text-[#615B52] line-clamp-2 leading-relaxed">
                      {hall.description}
                    </p>

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#F3F1ED] text-xs text-[#1C1917]">
                      <div className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#1A3B2B]" />
                        <span>Up to <strong>{hall.capacity}</strong> guests</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-[#18283E]" />
                        <span><strong>₹{hall.hourlyRate}</strong> / hour</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2 text-[#615B52]">
                        <Clock className="w-3.5 h-3.5 text-[#989082]" />
                        <span>
                          {hall.operatingHours?.open || '08:00'} – {hall.operatingHours?.close || '22:00'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2 text-[#615B52] truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#989082] shrink-0" />
                        <span className="truncate">{hall.address}</span>
                      </div>
                    </div>

                    <div className="pt-2 flex flex-wrap gap-1">
                      {hall.amenities.slice(0, 3).map((amenity, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 bg-[#FBF9F5] border border-[#E5DFD5] text-[#615B52] text-[11px] rounded"
                        >
                          {amenity}
                        </span>
                      ))}
                      {hall.amenities.length > 3 && (
                        <span className="px-1.5 py-0.5 text-[#989082] text-[11px]">
                          +{hall.amenities.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-[#E5DFD5] bg-[#FBF9F5] flex items-center justify-between gap-2">
                  <a
                    href={`/halls/${hall.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-[#18283E] hover:underline flex items-center gap-1 font-medium"
                  >
                    Public Page
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setMediaTarget(hall);
                        setMediaError(null);
                        setMediaFile(null);
                        setMediaUrlInput('');
                      }}
                      className="h-8 text-xs flex items-center gap-1 text-[#18283E] border-[#CBD9EA] bg-white hover:bg-[#EDF3FA]"
                      title="Upload gallery photos, 360° panoramas, and floor plans"
                    >
                      <Images className="w-3 h-3" />
                      Media
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openAccessModal(hall)}
                      className="h-8 text-xs flex items-center gap-1 text-[#1A3B2B] border-[#C6DFCE] bg-white hover:bg-[#EBF3EE]"
                      title="Configure arrival details, entry instructions, setup times, and staff contact"
                    >
                      <KeyRound className="w-3 h-3" />
                      Access
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEditModal(hall)}
                      className="h-8 text-xs flex items-center gap-1 text-[#1C1917] border-[#E5DFD5] bg-white hover:bg-[#F3F1ED]"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit
                    </Button>

                    <Button
                      variant={hall.isActive ? 'outline' : 'primary'}
                      size="sm"
                      onClick={() => setArchiveTarget(hall)}
                      className={`h-8 text-xs flex items-center gap-1 ${
                        hall.isActive
                          ? 'text-[#B42318] border-[#F8C9C4] bg-white hover:bg-[#FDF2F0]'
                          : 'bg-[#1A3B2B] text-white hover:bg-[#142e22]'
                      }`}
                    >
                      {hall.isActive ? (
                        <>
                          <Archive className="w-3 h-3" />
                          Archive
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3 h-3" />
                          Restore
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-lg border border-[#E5DFD5] shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col my-8">
            <div className="p-5 border-b border-[#E5DFD5] flex items-center justify-between bg-[#FBF9F5]">
              <div>
                <h3 className="text-lg font-bold text-[#1C1917]">
                  {editingHall ? `Edit Facility: ${editingHall.name}` : 'Register New Community Facility'}
                </h3>
                <p className="text-xs text-[#615B52]">
                  Configure capacity, operational hours, rules, amenities, and imagery.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="text-[#989082] hover:text-[#1C1917] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="m-5 p-3 rounded bg-[#FDF2F0] border border-[#F8C9C4] text-[#B42318] text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Facility Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Municipal Civic Hall"
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Tagline</label>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                    placeholder="Short subtitle"
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917]">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                />
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Capacity *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={formData.capacity}
                    onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Hourly Rate (₹) *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={formData.hourlyRate}
                    onChange={(e) => setFormData({ ...formData, hourlyRate: Number(e.target.value) })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Open Time</label>
                  <input
                    type="time"
                    value={formData.openTime}
                    onChange={(e) => setFormData({ ...formData, openTime: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Close Time</label>
                  <input
                    type="time"
                    value={formData.closeTime}
                    onChange={(e) => setFormData({ ...formData, closeTime: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">
                    Setup Buffer (minutes before booking)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={5}
                    value={formData.setupBufferMinutes}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        setupBufferMinutes: Math.max(0, Math.min(240, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                  <p className="text-[11px] text-[#615B52]">
                    Automatically blocks this many minutes before each approved event for setup.
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">
                    Cleaning Buffer (minutes after booking)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={5}
                    value={formData.cleaningBufferMinutes}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        cleaningBufferMinutes: Math.max(0, Math.min(240, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                  <p className="text-[11px] text-[#615B52]">
                    Automatically blocks this many minutes after each approved event for cleaning.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Location / Area *</label>
                  <input
                    type="text"
                    required
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">Street Address *</label>
                  <input
                    type="text"
                    required
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">City / District *</label>
                  <input
                    type="text"
                    required
                    value={formData.neighborhood}
                    onChange={(e) => setFormData({ ...formData, neighborhood: e.target.value })}
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>
              </div>

              {/* Coordinates & Live Map Preview */}
              <div className="p-3.5 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C85A32]" />
                    Map Coordinates &amp; Location Preview
                  </span>
                  <span className="text-[11px] text-[#615B52]">
                    Optional decimal coordinates (e.g., 12.9716, 77.5946)
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={-90}
                      max={90}
                      value={formData.latitude}
                      onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                      placeholder="12.9716"
                      className="w-full text-xs p-2 bg-white border border-[#E5DFD5] rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#47433E] mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={-180}
                      max={180}
                      value={formData.longitude}
                      onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                      placeholder="77.5946"
                      className="w-full text-xs p-2 bg-white border border-[#E5DFD5] rounded"
                    />
                  </div>
                </div>
                {(formData.address.trim() || (formData.latitude.trim() && formData.longitude.trim())) && (
                  <div className="rounded border border-[#E5DFD5] overflow-hidden bg-white">
                    <iframe
                      title="Admin hall map location preview"
                      className="w-full h-40 border-0"
                      loading="lazy"
                      src={`https://maps.google.com/maps?q=${encodeURIComponent(
                        formData.latitude.trim() && formData.longitude.trim()
                          ? `${formData.latitude.trim()},${formData.longitude.trim()}`
                          : `${formData.name || 'Hall'}, ${formData.address}`
                      )}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917]">
                  Amenities (comma-separated)
                </label>
                <input
                  type="text"
                  value={formData.amenities}
                  onChange={(e) => setFormData({ ...formData, amenities: e.target.value })}
                  className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E5DFD5]">
                <label className="text-xs font-semibold text-[#1C1917] block">
                  Venue Accessibility Details
                </label>
                <div className="grid grid-cols-1 gap-2.5">
                  {ACCESSIBILITY_NEED_OPTIONS.map((opt) => {
                    const feat = formData.accessibility[opt.key] || {
                      available: false,
                      summary: '',
                    };
                    return (
                      <div
                        key={opt.key}
                        className="p-2.5 rounded border border-[#E5DFD5] bg-[#FBF9F5] space-y-1.5"
                      >
                        <label className="flex items-center gap-2 text-xs font-semibold text-[#1C1917] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={feat.available}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                accessibility: {
                                  ...formData.accessibility,
                                  [opt.key]: { ...feat, available: e.target.checked },
                                },
                              })
                            }
                          />
                          <span>{opt.label}</span>
                        </label>
                        <input
                          type="text"
                          value={feat.summary}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              accessibility: {
                                ...formData.accessibility,
                                [opt.key]: { ...feat, summary: e.target.value },
                              },
                            })
                          }
                          placeholder={opt.description}
                          className="w-full text-xs p-2 bg-white border border-[#E5DFD5] rounded"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#1C1917]">
                  Rules &amp; Policies (one per line)
                </label>
                <textarea
                  rows={2}
                  value={formData.rulesAndPolicies}
                  onChange={(e) => setFormData({ ...formData, rulesAndPolicies: e.target.value })}
                  className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#1C1917]">
                    Primary Image URL
                  </label>
                  <input
                    type="url"
                    value={formData.imageUrl}
                    onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                    placeholder="https://images.unsplash.com/..."
                    className="w-full text-xs p-2.5 bg-[#FBF9F5] border border-[#E5DFD5] rounded"
                  />
                </div>

                <label className="flex items-center gap-2 pt-4 cursor-pointer text-xs font-semibold text-[#1C1917]">
                  <input
                    type="checkbox"
                    checked={formData.featured}
                    onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                    className="h-4 w-4 rounded border-[#CDC5B7] text-[#1A3B2B]"
                  />
                  <span>Feature this hall on the public landing page</span>
                </label>
              </div>

              <div className="p-4 border-t border-[#E5DFD5] bg-[#FBF9F5] flex items-center justify-end gap-3 -mx-5 -mb-5 mt-6">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  className="bg-[#1A3B2B] hover:bg-[#142e22] text-white text-xs px-5"
                >
                  {submitting
                    ? 'Saving...'
                    : editingHall
                    ? 'Save Changes'
                    : 'Create Facility'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {archiveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-lg border border-[#E5DFD5] shadow-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`p-2 rounded-full ${
                  archiveTarget.isActive ? 'bg-[#FDF2F0] text-[#B42318]' : 'bg-[#E8F3EE] text-[#1A3B2B]'
                }`}
              >
                {archiveTarget.isActive ? (
                  <Archive className="w-5 h-5" />
                ) : (
                  <RefreshCw className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1C1917]">
                  {archiveTarget.isActive ? 'Archive Facility' : 'Restore Facility'}
                </h3>
                <p className="text-xs text-[#615B52]">{archiveTarget.name}</p>
              </div>
            </div>

            <p className="text-xs text-[#615B52] leading-relaxed">
              {archiveTarget.isActive
                ? 'Archiving this facility hides it immediately from public listings. Existing booking records and audit logs remain preserved.'
                : 'Restoring this facility makes it active immediately so citizens can view and request dates again.'}
            </p>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E5DFD5]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setArchiveTarget(null)}
                disabled={archiving}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleArchiveToggle}
                disabled={archiving}
                className={`text-xs ${
                  archiveTarget.isActive
                    ? 'bg-[#B42318] hover:bg-[#912018] text-white'
                    : 'bg-[#1A3B2B] hover:bg-[#142e22] text-white'
                }`}
              >
                {archiving ? 'Updating...' : archiveTarget.isActive ? 'Confirm Archive' : 'Restore Facility'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {accessTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#E5DFD5] shadow-xl w-full max-w-2xl my-8 overflow-hidden">
            <div className="px-6 py-4 bg-[#FBF9F5] border-b border-[#E5DFD5] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#1C1917] flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#1A3B2B]" />
                  <span>Venue Access Instructions</span>
                </h2>
                <p className="text-xs text-[#615B52] mt-0.5">
                  {accessTarget.name} — Shown only to the relevant booker once approved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAccessTarget(null);
                  setAccessForm(null);
                }}
                className="p-1.5 text-[#615B52] hover:text-[#1C1917] rounded-md hover:bg-[#F3F1ED]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {accessLoading ? (
              <div className="p-8 text-center text-xs text-[#615B52]">
                Loading hall access instructions...
              </div>
            ) : accessForm ? (
              <form onSubmit={handleSaveAccess} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                {accessError && (
                  <div className="p-3 bg-[#FEF3F2] border border-[#FECDCA] rounded-md text-xs text-[#B42318] flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{accessError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Arrival Details *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={accessForm.arrivalDetails}
                    onChange={(e) =>
                      setAccessForm({ ...accessForm, arrivalDetails: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Entry Instructions (Key Collection / Security / Access Code) *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={accessForm.entryInstructions}
                    onChange={(e) =>
                      setAccessForm({ ...accessForm, entryInstructions: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                      Setup Lead Time (minutes before start) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={240}
                      required
                      value={accessForm.setupMinutesBefore}
                      onChange={(e) =>
                        setAccessForm({
                          ...accessForm,
                          setupMinutesBefore: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                      Teardown Buffer (minutes after end) *
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={240}
                      required
                      value={accessForm.teardownMinutesAfter}
                      onChange={(e) =>
                        setAccessForm({
                          ...accessForm,
                          teardownMinutesAfter: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                    Setup &amp; Teardown Notes
                  </label>
                  <textarea
                    rows={2}
                    value={accessForm.setupNotes}
                    onChange={(e) =>
                      setAccessForm({ ...accessForm, setupNotes: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E5DFD5]">
                  <div>
                    <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                      Staff Contact Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={accessForm.staffContactName}
                      onChange={(e) =>
                        setAccessForm({ ...accessForm, staffContactName: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                      Staff Role / Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={accessForm.staffContactRole}
                      onChange={(e) =>
                        setAccessForm({ ...accessForm, staffContactRole: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                      Staff Phone *
                    </label>
                    <input
                      type="text"
                      required
                      value={accessForm.staffContactPhone}
                      onChange={(e) =>
                        setAccessForm({ ...accessForm, staffContactPhone: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C1917] mb-1">
                      Staff Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={accessForm.staffContactEmail}
                      onChange={(e) =>
                        setAccessForm({ ...accessForm, staffContactEmail: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD5] rounded-md focus:outline-none focus:ring-1 focus:ring-[#1A3B2B]"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5DFD5] flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setAccessTarget(null);
                      setAccessForm(null);
                    }}
                    className="text-xs"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={accessSaving}
                    className="bg-[#1A3B2B] hover:bg-[#142e22] text-white text-xs"
                  >
                    {accessSaving ? 'Saving...' : 'Save Access Instructions'}
                  </Button>
                </div>
              </form>
            ) : (
              <div className="p-6 text-xs text-[#B42318]">
                {accessError || 'Unable to load venue access instructions.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hall Media, 360° Panorama & Floor Plan Manager Modal */}
      {mediaTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage media for ${mediaTarget.name}`}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-xl border border-[#E5DFD5] shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-[#E5DFD5] flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                  <Images className="w-4 h-4 text-[#1A3B2B]" />
                  Media, 360° Panoramas &amp; Floor Plan
                </h3>
                <p className="text-xs text-[#615B52]">{mediaTarget.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMediaTarget(null)}
                className="p-1.5 rounded-md hover:bg-[#F3EFE8] text-[#615B52]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 text-xs">
              {mediaError && (
                <div className="p-3 rounded bg-[#FEF3F2] border border-[#FECDCA] text-[#B42318]">
                  {mediaError}
                </div>
              )}

              <form onSubmit={handleUploadMedia} className="p-4 rounded-lg bg-[#FBF9F5] border border-[#E5DFD5] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">Asset Type</label>
                    <select
                      value={mediaType}
                      onChange={(e) =>
                        setMediaType(e.target.value as 'GALLERY' | 'PANORAMA' | 'FLOOR_PLAN')
                      }
                      className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white"
                    >
                      <option value="GALLERY">Gallery Photograph</option>
                      <option value="PANORAMA">360° Panoramic Image</option>
                      <option value="FLOOR_PLAN">Floor Plan Image</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">
                      Caption / Label (optional)
                    </label>
                    <input
                      type="text"
                      value={mediaAltInput}
                      onChange={(e) => setMediaAltInput(e.target.value)}
                      placeholder="e.g., Main Auditorium Stage View"
                      className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">
                      Upload Image to Supabase Storage (JPG/PNG/WEBP, max 10MB)
                    </label>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                      className="w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#1C1917] mb-1">
                      Or Paste Image URL
                    </label>
                    <input
                      type="url"
                      value={mediaUrlInput}
                      onChange={(e) => setMediaUrlInput(e.target.value)}
                      placeholder="https://..."
                      disabled={Boolean(mediaFile)}
                      className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={mediaBusy || (!mediaFile && !mediaUrlInput.trim())}
                    className="bg-[#1A3B2B] hover:bg-[#132B20] text-white text-xs gap-1.5"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{mediaBusy ? 'Uploading...' : 'Upload & Save Asset'}</span>
                  </Button>
                </div>
              </form>

              {/* Current Assets */}
              <div className="space-y-3">
                <h4 className="font-bold text-[#1C1917]">
                  Gallery Photos ({mediaTarget.images?.length || 0})
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {(mediaTarget.images || []).map((img) => (
                    <div
                      key={img.url}
                      className="rounded border border-[#E5DFD5] overflow-hidden bg-[#FBF9F5]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt={img.alt} className="w-full h-24 object-cover" />
                      <div className="p-1.5 flex items-center justify-between gap-1">
                        <span className="truncate text-[10px] text-[#615B52]">{img.alt}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia('GALLERY', img.url)}
                          className="text-[#B42318] p-1 hover:bg-[#FEF3F2] rounded"
                          aria-label="Remove photo"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <h4 className="font-bold text-[#1C1917] pt-2">
                  360° Panoramic Views ({mediaTarget.panoramicImages?.length || 0})
                </h4>
                {(mediaTarget.panoramicImages || []).length === 0 ? (
                  <p className="text-[#615B52]">No 360° panoramas uploaded yet (standard gallery is shown).</p>
                ) : (
                  <div className="space-y-1.5">
                    {(mediaTarget.panoramicImages || []).map((p) => (
                      <div
                        key={p.url}
                        className="p-2 rounded border border-[#E5DFD5] flex items-center justify-between gap-2"
                      >
                        <span className="truncate font-medium">{p.label || p.alt}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia('PANORAMA', p.url)}
                          className="text-[#B42318] text-[11px] font-semibold hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <h4 className="font-bold text-[#1C1917] pt-2">Custom Floor Plan</h4>
                {mediaTarget.floorPlanUrl ? (
                  <div className="p-2 rounded border border-[#E5DFD5] flex items-center justify-between gap-2">
                    <span className="truncate text-[#1A3B2B] font-medium">
                      {mediaTarget.floorPlanUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMedia('FLOOR_PLAN', mediaTarget.floorPlanUrl || '')}
                      className="text-[#B42318] text-[11px] font-semibold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <p className="text-[#615B52]">
                    Using interactive architectural floor plan zones (Seating, Stage, Entrance, Kitchen, Parking).
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
