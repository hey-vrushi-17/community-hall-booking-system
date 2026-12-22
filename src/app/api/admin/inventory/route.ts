import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';
import {
  createInventoryItem,
  listHallInventory,
  listInventoryHistory,
  updateInventoryItem,
} from '@/lib/services/inventory-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';

const categoryEnum = z.enum([
  'CHAIRS',
  'TABLES',
  'PROJECTORS',
  'SPEAKERS',
  'AIR_CONDITIONERS',
  'KITCHEN_EQUIPMENT',
  'OTHER',
]);

const conditionEnum = z.enum([
  'EXCELLENT',
  'GOOD',
  'FAIR',
  'NEEDS_REPAIR',
  'OUT_OF_SERVICE',
]);

const createSchema = z.object({
  hallId: z.string().trim().min(1),
  itemName: z.string().trim().min(2).max(120),
  category: categoryEnum,
  equipmentKey: z.string().trim().max(40).nullable().optional(),
  totalQuantity: z.coerce.number().int().min(0).max(5000),
  availableQuantity: z.coerce.number().int().min(0).max(5000),
  damagedQuantity: z.coerce.number().int().min(0).max(5000).optional(),
  missingQuantity: z.coerce.number().int().min(0).max(5000).optional(),
  condition: conditionEnum.default('GOOD'),
  repairScheduledDate: z.string().trim().nullable().optional(),
  repairNotes: z.string().trim().max(500).nullable().optional(),
});

const patchSchema = z.object({
  id: z.string().trim().min(1),
  hallId: z.string().trim().min(1).optional(),
  itemName: z.string().trim().min(2).max(120).optional(),
  category: categoryEnum.optional(),
  totalQuantity: z.coerce.number().int().min(0).max(5000).optional(),
  availableQuantity: z.coerce.number().int().min(0).max(5000).optional(),
  damagedQuantity: z.coerce.number().int().min(0).max(5000).optional(),
  missingQuantity: z.coerce.number().int().min(0).max(5000).optional(),
  condition: conditionEnum.optional(),
  repairScheduledDate: z.string().trim().nullable().optional(),
  repairNotes: z.string().trim().max(500).nullable().optional(),
  actionType: z
    .enum(['UPDATED', 'DAMAGE_OR_MISSING_RECORDED', 'REPAIR_SCHEDULED'])
    .optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const hallId = new URL(request.url).searchParams.get('hallId')?.trim() || undefined;
    const [items, history, halls] = await Promise.all([
      listHallInventory({ hallId }),
      listInventoryHistory(hallId),
      getAllHallsAdmin(true),
    ]);

    return NextResponse.json(
      { items, history, halls },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load hall inventory.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid inventory item details.' },
        { status: 422 }
      );
    }

    const item = await createInventoryItem(parsed.data, session.user.email);
    return NextResponse.json({ success: true, item }, { status: 201 });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to add inventory item.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireAdminOnly();
    if (!session.isAuthenticated || !session.user) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid inventory update.' },
        { status: 422 }
      );
    }

    const { id, ...updates } = parsed.data;
    const item = await updateInventoryItem(id, updates, session.user.email);
    return NextResponse.json({ success: true, item });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    const message = err instanceof Error ? err.message : 'Failed to update inventory item.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
