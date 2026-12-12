import { Hall } from '@/types';

export type RoomLayoutId = 'THEATER' | 'CLASSROOM' | 'BANQUET' | 'U_SHAPE' | 'OPEN_FLOOR';

export interface RoomLayoutOption {
  id: RoomLayoutId;
  label: string;
  description: string;
  fee: number;
  available: boolean;
  unavailableReason?: string;
}

export type EquipmentId = 'tables' | 'chairs' | 'microphones' | 'projector' | 'podium';

export interface EquipmentOption {
  id: EquipmentId;
  label: string;
  unitLabel: string;
  unitRate: number;
  maxQuantity: number;
  available: boolean;
  unavailableReason?: string;
}

export interface EquipmentSelection {
  id: EquipmentId;
  quantity: number;
}

function hallHasAmenity(hall: Hall, keywords: string[]): boolean {
  const haystack = `${hall.amenities.join(' ')} ${hall.description} ${hall.tagline}`.toLowerCase();
  return keywords.some((kw) => haystack.includes(kw.toLowerCase()));
}

export function getAvailableRoomLayoutsForHall(hall: Hall): RoomLayoutOption[] {
  return [
    {
      id: 'THEATER',
      label: 'Theater Seating',
      description: 'Forward-facing rows for talks, performances, and town halls.',
      fee: 0,
      available: true,
    },
    {
      id: 'OPEN_FLOOR',
      label: 'Open Floor',
      description: 'Cleared central hall space for exhibitions, yoga, or cultural events.',
      fee: 0,
      available: true,
    },
    {
      id: 'CLASSROOM',
      label: 'Classroom Setup',
      description: 'Tables and chairs arranged for workshops and seminars.',
      fee: 400,
      available: hall.capacity >= 30,
      unavailableReason: hall.capacity < 30 ? 'Requires hall capacity of 30+' : undefined,
    },
    {
      id: 'BANQUET',
      label: 'Banquet Rounds',
      description: 'Clustered dining tables for receptions and community dinners.',
      fee: 600,
      available: hall.capacity >= 50,
      unavailableReason: hall.capacity < 50 ? 'Requires hall capacity of 50+' : undefined,
    },
    {
      id: 'U_SHAPE',
      label: 'U-Shape / Council',
      description: 'Open-center table arrangement for interactive discussions.',
      fee: 350,
      available: true,
    },
  ];
}

export function getAvailableEquipmentForHall(hall: Hall): EquipmentOption[] {
  const hasAudio = hallHasAmenity(hall, ['audio', 'sound', 'pa', 'mic', 'stage', 'av']);
  const hasProjector = hallHasAmenity(hall, ['projector', 'screen', 'av', 'led', 'conference', 'seminar']);

  return [
    {
      id: 'tables',
      label: 'Folding Tables (6-ft)',
      unitLabel: 'per table',
      unitRate: 100,
      maxQuantity: Math.max(10, Math.min(80, Math.floor(hall.capacity / 6))),
      available: true,
    },
    {
      id: 'chairs',
      label: 'Extra Chairs',
      unitLabel: 'per chair',
      unitRate: 20,
      maxQuantity: hall.capacity,
      available: true,
    },
    {
      id: 'microphones',
      label: 'Wireless Microphones',
      unitLabel: 'per mic',
      unitRate: 250,
      maxQuantity: 6,
      available: hasAudio,
      unavailableReason: hasAudio ? undefined : 'PA/audio system not installed at this hall',
    },
    {
      id: 'projector',
      label: 'HD Projector & Screen',
      unitLabel: 'flat rate',
      unitRate: 800,
      maxQuantity: 1,
      available: hasProjector,
      unavailableReason: hasProjector ? undefined : 'Projector/AV rig not available at this hall',
    },
    {
      id: 'podium',
      label: 'Speaker Podium / Lectern',
      unitLabel: 'flat rate',
      unitRate: 300,
      maxQuantity: 2,
      available: true,
    },
  ];
}

export function calculateSetupAndEquipmentCharges(params: {
  hall: Hall;
  roomLayout?: RoomLayoutId;
  equipmentRequests?: EquipmentSelection[];
}): {
  layoutFee: number;
  equipmentFee: number;
  totalExtraCharges: number;
  lineItems: Array<{ label: string; amount: number }>;
  invalidItems: string[];
} {
  const layouts = getAvailableRoomLayoutsForHall(params.hall);
  const equipment = getAvailableEquipmentForHall(params.hall);

  const lineItems: Array<{ label: string; amount: number }> = [];
  const invalidItems: string[] = [];

  let layoutFee = 0;
  if (params.roomLayout) {
    const layoutOpt = layouts.find((l) => l.id === params.roomLayout);
    if (!layoutOpt || !layoutOpt.available) {
      invalidItems.push(`Room layout "${params.roomLayout}" is not available at ${params.hall.name}.`);
    } else if (layoutOpt.fee > 0) {
      layoutFee = layoutOpt.fee;
      lineItems.push({ label: `Room Layout: ${layoutOpt.label}`, amount: layoutOpt.fee });
    }
  }

  let equipmentFee = 0;
  for (const req of params.equipmentRequests || []) {
    if (!req.quantity || req.quantity <= 0) continue;
    const eqOpt = equipment.find((e) => e.id === req.id);
    if (!eqOpt || !eqOpt.available) {
      invalidItems.push(`${req.id} is not available at ${params.hall.name}.`);
      continue;
    }
    const qty = Math.min(req.quantity, eqOpt.maxQuantity);
    if (req.quantity > eqOpt.maxQuantity) {
      invalidItems.push(
        `Requested ${req.quantity} ${eqOpt.label}, but max available at ${params.hall.name} is ${eqOpt.maxQuantity}.`
      );
      continue;
    }
    const amount = qty * eqOpt.unitRate;
    equipmentFee += amount;
    lineItems.push({ label: `${eqOpt.label} × ${qty}`, amount });
  }

  return {
    layoutFee,
    equipmentFee,
    totalExtraCharges: layoutFee + equipmentFee,
    lineItems,
    invalidItems,
  };
}
