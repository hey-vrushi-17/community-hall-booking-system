'use client';

import * as React from 'react';
import {
  Images,
  Compass,
  Map as MapIcon,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
} from 'lucide-react';
import { FloorPlanZone, FloorPlanZoneType, Hall } from '@/types';
import { Button } from '@/components/ui/button';

interface HallInteractivePreviewProps {
  hall: Hall;
}

type PreviewMode = 'GALLERY' | 'PANORAMA' | 'FLOOR_PLAN';

const ZONE_STYLES: Record<
  FloorPlanZoneType,
  { fill: string; border: string; badge: string; label: string }
> = {
  SEATING: {
    fill: 'rgba(26, 59, 43, 0.14)',
    border: '#1A3B2B',
    badge: 'bg-[#EBF3EE] text-[#1A3B2B] border-[#CDE3D5]',
    label: 'Seating Area',
  },
  STAGE: {
    fill: 'rgba(200, 90, 50, 0.18)',
    border: '#C85A32',
    badge: 'bg-[#FEF6EE] text-[#C85A32] border-[#F9DBAF]',
    label: 'Stage / Dais',
  },
  ENTRANCE: {
    fill: 'rgba(24, 40, 62, 0.14)',
    border: '#18283E',
    badge: 'bg-[#EDF3FA] text-[#18283E] border-[#CBD9EA]',
    label: 'Main Entrance',
  },
  KITCHEN: {
    fill: 'rgba(180, 35, 24, 0.12)',
    border: '#B42318',
    badge: 'bg-[#FEF3F2] text-[#B42318] border-[#FECDCA]',
    label: 'Kitchen / Pantry',
  },
  PARKING: {
    fill: 'rgba(97, 91, 82, 0.14)',
    border: '#615B52',
    badge: 'bg-[#F5F2EB] text-[#47433E] border-[#D8CBB8]',
    label: 'Parking Area',
  },
};

function getDefaultFloorPlanZones(hall: Hall): FloorPlanZone[] {
  if (hall.floorPlanZones && hall.floorPlanZones.length > 0) {
    return hall.floorPlanZones;
  }
  return [
    {
      id: 'zone-stage',
      type: 'STAGE',
      label: 'Main Stage & AV Dais',
      description: 'Elevated presentation stage with podium and AV hookups.',
      x: 24,
      y: 8,
      width: 52,
      height: 16,
    },
    {
      id: 'zone-seating',
      type: 'SEATING',
      label: `Main Seating Zone (${hall.capacity} capacity)`,
      description: `Configurable seating area accommodating up to ${hall.capacity} guests with accessible aisles.`,
      x: 18,
      y: 28,
      width: 64,
      height: 44,
    },
    {
      id: 'zone-entrance',
      type: 'ENTRANCE',
      label: 'Main Entrance & Foyer',
      description: 'Step-free accessible main entry, check-in desk, and lobby.',
      x: 34,
      y: 78,
      width: 32,
      height: 14,
    },
    {
      id: 'zone-kitchen',
      type: 'KITCHEN',
      label: 'Kitchen & Catering Prep',
      description: 'Service pantry and catering staging area with rear service access.',
      x: 4,
      y: 30,
      width: 11,
      height: 32,
    },
    {
      id: 'zone-parking',
      type: 'PARKING',
      label: 'Visitor & Accessible Parking',
      description: 'Adjacent parking bays with accessible drop-off lane.',
      x: 84,
      y: 30,
      width: 13,
      height: 42,
    },
  ];
}

export function HallInteractivePreview({ hall }: HallInteractivePreviewProps) {
  const galleryImages =
    hall.images && hall.images.length > 0
      ? hall.images
      : [
          {
            url: 'https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1200&q=80',
            alt: hall.name,
            credit: 'Civic Venues',
          },
        ];

  const panoramas = hall.panoramicImages || [];
  const hasPanoramas = panoramas.length > 0;
  const floorPlanZones = React.useMemo(() => getDefaultFloorPlanZones(hall), [hall]);

  const [mode, setMode] = React.useState<PreviewMode>('GALLERY');
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [fullscreenOpen, setFullscreenOpen] = React.useState(false);

  // 360° Panorama state
  const [activePanoIndex, setActivePanoIndex] = React.useState(0);
  const [panoOffsetX, setPanoOffsetX] = React.useState(50);
  const [isDraggingPano, setIsDraggingPano] = React.useState(false);
  const dragStartXRef = React.useRef(0);

  // Floor Plan zoom & selection state
  const [zoomPercent, setZoomPercent] = React.useState(100);
  const [selectedZone, setSelectedZone] = React.useState<FloorPlanZone>(floorPlanZones[0]);

  React.useEffect(() => {
    if (!fullscreenOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreenOpen(false);
      if (mode === 'GALLERY' && galleryImages.length > 1) {
        if (e.key === 'ArrowRight') {
          setActiveIndex((prev) => (prev + 1) % galleryImages.length);
        } else if (e.key === 'ArrowLeft') {
          setActiveIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fullscreenOpen, mode, galleryImages.length]);

  const activePhoto = galleryImages[activeIndex] || galleryImages[0];
  const activePano = panoramas[activePanoIndex];

  return (
    <div className="space-y-3">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={mode === 'GALLERY' ? 'primary' : 'outline'}
            onClick={() => setMode('GALLERY')}
            className="text-xs gap-1.5"
          >
            <Images className="w-3.5 h-3.5" />
            <span>Photo Gallery ({galleryImages.length})</span>
          </Button>
          {hasPanoramas && (
            <Button
              type="button"
              size="sm"
              variant={mode === 'PANORAMA' ? 'primary' : 'outline'}
              onClick={() => setMode('PANORAMA')}
              className="text-xs gap-1.5"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>360° Panorama ({panoramas.length})</span>
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant={mode === 'FLOOR_PLAN' ? 'primary' : 'outline'}
            onClick={() => setMode('FLOOR_PLAN')}
            className="text-xs gap-1.5"
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>Interactive Floor Plan</span>
          </Button>
        </div>

        {(mode === 'GALLERY' || mode === 'PANORAMA') && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setFullscreenOpen(true)}
            className="text-xs gap-1.5"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Fullscreen</span>
          </Button>
        )}
      </div>

      {/* Main Viewport */}
      {mode === 'GALLERY' && (
        <div className="space-y-2.5">
          <div className="relative aspect-16/9 md:aspect-21/9 w-full rounded-lg overflow-hidden border border-[#E5DFD5] bg-[#EAE4DB]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhoto.url}
              alt={activePhoto.alt || hall.name}
              className="w-full h-full object-cover"
            />
            {galleryImages.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous hall photo"
                  onClick={() =>
                    setActiveIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  aria-label="Next hall photo"
                  onClick={() => setActiveIndex((prev) => (prev + 1) % galleryImages.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 text-white flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
            {activePhoto.credit && (
              <div className="absolute bottom-2 right-2 text-[10px] text-white/90 bg-black/45 px-2 py-0.5 rounded backdrop-blur-xs">
                Photo: {activePhoto.credit}
              </div>
            )}
          </div>

          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img.url}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`View photo ${idx + 1}: ${img.alt || hall.name}`}
                  className={`relative w-20 h-14 rounded-md overflow-hidden border-2 shrink-0 transition-all ${
                    idx === activeIndex
                      ? 'border-[#1A3B2B] ring-2 ring-[#1A3B2B]/25'
                      : 'border-[#E5DFD5] opacity-80 hover:opacity-100'
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.alt || `${hall.name} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'PANORAMA' && activePano && (
        <div className="space-y-2.5">
          <div
            role="region"
            aria-label="360-degree hall panorama"
            onPointerDown={(e) => {
              setIsDraggingPano(true);
              dragStartXRef.current = e.clientX;
            }}
            onPointerMove={(e) => {
              if (!isDraggingPano) return;
              const delta = e.clientX - dragStartXRef.current;
              dragStartXRef.current = e.clientX;
              setPanoOffsetX((prev) => prev - delta * 0.2);
            }}
            onPointerUp={() => setIsDraggingPano(false)}
            onPointerLeave={() => setIsDraggingPano(false)}
            className="relative aspect-16/9 md:aspect-21/9 w-full rounded-lg overflow-hidden border border-[#E5DFD5] bg-[#1C1917] cursor-grab active:cursor-grabbing select-none"
            style={{
              backgroundImage: `url("${activePano.url}")`,
              backgroundSize: 'auto 100%',
              backgroundRepeat: 'repeat-x',
              backgroundPosition: `${panoOffsetX}% center`,
            }}
          >
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/60 text-white text-[11px] font-semibold flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#F9DBAF]" />
              <span>360° Interactive View &bull; Drag to pan</span>
            </div>
            <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPanoOffsetX((prev) => prev - 18)}
                className="h-8 px-2 bg-white/90 text-xs"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPanoOffsetX(50)}
                className="h-8 px-2.5 bg-white/90 text-xs"
              >
                Reset
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setPanoOffsetX((prev) => prev + 18)}
                className="h-8 px-2 bg-white/90 text-xs"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {panoramas.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {panoramas.map((p, idx) => (
                <button
                  key={`${p.url}-${idx}`}
                  type="button"
                  onClick={() => {
                    setActivePanoIndex(idx);
                    setPanoOffsetX(50);
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold border ${
                    idx === activePanoIndex
                      ? 'bg-[#1A3B2B] text-white border-[#1A3B2B]'
                      : 'bg-white text-[#47433E] border-[#E5DFD5]'
                  }`}
                >
                  {p.label || `Panorama ${idx + 1}`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {mode === 'FLOOR_PLAN' && (
        <div className="civic-card p-4 bg-white border border-[#E5DFD5] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DFD5] pb-2.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(Object.keys(ZONE_STYLES) as FloorPlanZoneType[]).map((type) => (
                <span
                  key={type}
                  className={`px-2 py-0.5 rounded border font-semibold ${ZONE_STYLES[type].badge}`}
                >
                  {ZONE_STYLES[type].label}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={zoomPercent <= 100}
                onClick={() => setZoomPercent((z) => Math.max(100, z - 25))}
                className="h-8 px-2 text-xs"
                aria-label="Zoom out floor plan"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs font-mono font-semibold text-[#1C1917] w-11 text-center">
                {zoomPercent}%
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={zoomPercent >= 250}
                onClick={() => setZoomPercent((z) => Math.min(250, z + 25))}
                className="h-8 px-2 text-xs"
                aria-label="Zoom in floor plan"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setZoomPercent(100)}
                className="h-8 px-2 text-xs"
                aria-label="Reset floor plan zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          <div className="overflow-auto rounded-lg border border-[#E5DFD5] bg-[#FBF9F5] max-h-[420px]">
            <div
              className="relative mx-auto transition-all duration-150"
              style={{ width: `${zoomPercent}%`, minWidth: '100%', aspectRatio: '16 / 9' }}
            >
              {hall.floorPlanUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={hall.floorPlanUrl}
                  alt={`${hall.name} floor plan`}
                  className="w-full h-full object-contain bg-white"
                />
              ) : (
                <div className="w-full h-full bg-[#FAF8F4] relative">
                  <div className="absolute inset-3 border-2 border-dashed border-[#CDC5B7] rounded-md pointer-events-none" />
                </div>
              )}

              {floorPlanZones.map((zone) => {
                const style = ZONE_STYLES[zone.type];
                const isSelected = selectedZone?.id === zone.id;
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => setSelectedZone(zone)}
                    style={{
                      left: `${zone.x}%`,
                      top: `${zone.y}%`,
                      width: `${zone.width}%`,
                      height: `${zone.height}%`,
                      backgroundColor: style.fill,
                      borderColor: style.border,
                    }}
                    className={`absolute rounded-md border-2 p-1.5 flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                      isSelected ? 'ring-2 ring-[#1A3B2B] shadow-sm z-10' : 'hover:opacity-90'
                    }`}
                  >
                    <span className="text-[10px] sm:text-xs font-bold text-[#1C1917] leading-tight">
                      {zone.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {selectedZone && (
            <div className="p-3 rounded-md bg-[#FBF9F5] border border-[#E5DFD5] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-[#1C1917]">{selectedZone.label}</span>
                {selectedZone.description && (
                  <p className="text-[#615B52] mt-0.5">{selectedZone.description}</p>
                )}
              </div>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 self-start sm:self-center ${
                  ZONE_STYLES[selectedZone.type].badge
                }`}
              >
                {ZONE_STYLES[selectedZone.type].label}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {fullscreenOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${hall.name} fullscreen media viewer`}
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            aria-label="Close fullscreen view"
            onClick={() => setFullscreenOpen(false)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>

          {mode === 'PANORAMA' && activePano ? (
            <div
              className="w-full max-w-6xl h-[75vh] rounded-lg overflow-hidden border border-white/20"
              style={{
                backgroundImage: `url("${activePano.url}")`,
                backgroundSize: 'auto 100%',
                backgroundRepeat: 'repeat-x',
                backgroundPosition: `${panoOffsetX}% center`,
              }}
            />
          ) : (
            <div className="relative max-w-6xl w-full flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePhoto.url}
                alt={activePhoto.alt || hall.name}
                className="max-h-[82vh] max-w-full rounded-lg object-contain"
              />
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() =>
                      setActiveIndex(
                        (prev) => (prev - 1 + galleryImages.length) % galleryImages.length
                      )
                    }
                    className="absolute left-2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center"
                  >
                    <ChevronLeft className="w-6 h-6" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => setActiveIndex((prev) => (prev + 1) % galleryImages.length)}
                    className="absolute right-2 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 text-white flex items-center justify-center"
                  >
                    <ChevronRight className="w-6 h-6" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
