import { NextRequest, NextResponse } from 'next/server';
import { listHallInventory } from '@/lib/services/inventory-store';
import { rethrowNextControlFlowError } from '@/lib/supabase/config';

export async function GET(request: NextRequest) {
  try {
    const hallId = new URL(request.url).searchParams.get('hallId')?.trim();
    if (!hallId) {
      return NextResponse.json({ error: 'hallId query parameter is required.' }, { status: 400 });
    }

    const items = await listHallInventory({ hallId });
    const publicItems = items.map((item) => ({
      id: item.id,
      hallId: item.hallId,
      itemName: item.itemName,
      category: item.category,
      equipmentKey: item.equipmentKey,
      availableQuantity: item.availableQuantity,
      totalQuantity: item.totalQuantity,
      condition: item.condition,
      isAvailable: item.condition !== 'OUT_OF_SERVICE' && item.availableQuantity > 0,
    }));

    return NextResponse.json({ items: publicItems }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err: unknown) {
    rethrowNextControlFlowError(err);
    return NextResponse.json({ error: 'Failed to load hall equipment availability.' }, { status: 500 });
  }
}
