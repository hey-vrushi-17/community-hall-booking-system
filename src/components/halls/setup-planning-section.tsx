'use client';

import * as React from 'react';
import { Clock, Wrench, LayoutGrid } from 'lucide-react';
import { Hall } from '@/types';
import {
  EquipmentId,
  getAvailableEquipmentForHall,
  getAvailableRoomLayoutsForHall,
  RoomLayoutId,
} from '@/lib/config/equipment-catalog';

const TIME_BUFFER_OPTIONS = [
  { value: 0, label: '0 mins (None)' },
  { value: 15, label: '15 mins' },
  { value: 30, label: '30 mins (Standard)' },
  { value: 45, label: '45 mins' },
  { value: 60, label: '60 mins (1 hour)' },
  { value: 90, label: '90 mins (1.5 hours)' },
  { value: 120, label: '120 mins (2 hours)' },
];

interface SetupPlanningSectionProps {
  hall: Hall;
  roomLayout: RoomLayoutId;
  onRoomLayoutChange: (layout: RoomLayoutId) => void;
  setupMinutes: number;
  onSetupMinutesChange: (minutes: number) => void;
  cleanupMinutes: number;
  onCleanupMinutesChange: (minutes: number) => void;
  equipmentQuantities: Record<EquipmentId, number>;
  onEquipmentQuantityChange: (id: EquipmentId, quantity: number) => void;
  heading?: string;
}

export function SetupPlanningSection({
  hall,
  roomLayout,
  onRoomLayoutChange,
  setupMinutes,
  onSetupMinutesChange,
  cleanupMinutes,
  onCleanupMinutesChange,
  equipmentQuantities,
  onEquipmentQuantityChange,
  heading,
}: SetupPlanningSectionProps) {
  const availableLayouts = React.useMemo(() => getAvailableRoomLayoutsForHall(hall), [hall]);
  const availableEquipment = React.useMemo(() => getAvailableEquipmentForHall(hall), [hall]);

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-bold uppercase tracking-wider text-[#1C1917] border-b border-[#E5DFD5] pb-2">
        {heading || `Setup, Room Layout & Equipment (${hall.name})`}
      </h2>

      {/* Room Layout */}
      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[#47433E]">
          <LayoutGrid className="w-3.5 h-3.5 text-[#1A3B2B]" />
          <span>Room Layout Preference</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {availableLayouts.map((layout) => {
            const isSelected = roomLayout === layout.id;
            return (
              <button
                key={layout.id}
                type="button"
                disabled={!layout.available}
                onClick={() => onRoomLayoutChange(layout.id)}
                className={`p-3 rounded-md border text-left text-xs transition-colors ${
                  !layout.available
                    ? 'bg-[#F5F2EB] border-[#E5DFD5] text-[#8A8275] opacity-60 cursor-not-allowed'
                    : isSelected
                    ? 'bg-[#EBF3EE] border-[#1A3B2B] text-[#1A3B2B] ring-1 ring-[#1A3B2B]'
                    : 'bg-[#FBF9F5] border-[#E5DFD5] text-[#1C1917] hover:border-[#1A3B2B]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span>{layout.label}</span>
                  <span>{layout.fee > 0 ? `+₹${layout.fee}` : 'Included'}</span>
                </div>
                <p className="text-[11px] text-[#615B52] mt-1">
                  {layout.available ? layout.description : layout.unavailableReason}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Setup & Cleanup Time */}
      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[#47433E]">
          <Clock className="w-3.5 h-3.5 text-[#1A3B2B]" />
          <span>Setup &amp; Cleanup Time</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-1.5">
            <label
              htmlFor={`setup-minutes-${hall.id}`}
              className="block text-xs font-semibold text-[#1C1917]"
            >
              Pre-Event Setup Time
            </label>
            <select
              id={`setup-minutes-${hall.id}`}
              value={setupMinutes}
              onChange={(e) => onSetupMinutesChange(Number(e.target.value))}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
            >
              {TIME_BUFFER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#615B52]">
              Time needed before event start for stage, seating, and AV checks.
            </p>
          </div>

          <div className="p-3 rounded-md border border-[#E5DFD5] bg-[#FBF9F5] space-y-1.5">
            <label
              htmlFor={`cleanup-minutes-${hall.id}`}
              className="block text-xs font-semibold text-[#1C1917]"
            >
              Post-Event Cleanup Time
            </label>
            <select
              id={`cleanup-minutes-${hall.id}`}
              value={cleanupMinutes}
              onChange={(e) => onCleanupMinutesChange(Number(e.target.value))}
              className="w-full h-9 px-2.5 rounded border border-[#D8CBB8] bg-white text-xs text-[#1C1917]"
            >
              {TIME_BUFFER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#615B52]">
              Time needed after event end for teardown and premises clearance.
            </p>
          </div>
        </div>
      </div>

      {/* Equipment Requests */}
      <div className="space-y-2">
        <label className="flex items-center gap-1.5 text-xs font-semibold text-[#47433E]">
          <Wrench className="w-3.5 h-3.5 text-[#1A3B2B]" />
          <span>Equipment Needs (Optional)</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {availableEquipment.map((eq) => (
            <div
              key={eq.id}
              className={`p-3 rounded-md border flex items-center justify-between gap-3 text-xs ${
                eq.available
                  ? 'bg-[#FBF9F5] border-[#E5DFD5]'
                  : 'bg-[#F5F2EB] border-[#E5DFD5] opacity-65'
              }`}
            >
              <div>
                <span className="font-bold text-[#1C1917] block">{eq.label}</span>
                {eq.available ? (
                  <span className="text-[11px] text-[#615B52]">
                    ₹{eq.unitRate} {eq.unitLabel} (Max {eq.maxQuantity})
                  </span>
                ) : (
                  <span className="text-[11px] text-[#B42318]">
                    Unavailable: {eq.unavailableReason}
                  </span>
                )}
              </div>
              <input
                type="number"
                min={0}
                max={eq.maxQuantity}
                disabled={!eq.available}
                aria-label={`${eq.label} quantity`}
                value={equipmentQuantities[eq.id] || 0}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(eq.maxQuantity, Number(e.target.value) || 0));
                  onEquipmentQuantityChange(eq.id, val);
                }}
                className="w-20 h-8 px-2 rounded border border-[#D8CBB8] bg-white text-xs text-right"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
