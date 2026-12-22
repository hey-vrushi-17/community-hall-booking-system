import { Metadata } from 'next';
import { connection } from 'next/server';
import { redirect } from 'next/navigation';
import { Package } from 'lucide-react';
import { requireAdminOnly } from '@/lib/auth/admin-auth';
import { listHallInventory, listInventoryHistory } from '@/lib/services/inventory-store';
import { getAllHallsAdmin } from '@/lib/services/hall-service';
import { InventoryManagementClient } from '@/components/admin/inventory-management-client';

export const metadata: Metadata = {
  title: 'Hall Inventory Management | CivicSpaces Admin',
  description: 'Track hall chairs, tables, projectors, speakers, air conditioners, kitchen equipment, condition, and repairs.',
};

export const instant = false;

export default async function AdminInventoryPage() {
  await connection();
  const session = await requireAdminOnly();
  if (!session.isAuthenticated || !session.user) {
    redirect('/admin/calendar');
  }

  const [items, history, halls] = await Promise.all([
    listHallInventory(),
    listInventoryHistory(),
    getAllHallsAdmin(true),
  ]);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5DFD5] pb-5">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EBF3EE] text-[#1A3B2B] text-xs font-semibold mb-2">
          <Package className="w-3.5 h-3.5" />
          <span>Equipment &amp; Assets</span>
        </div>
        <h1 className="text-2xl font-bold text-[#1C1917] tracking-tight">
          Hall Inventory Management
        </h1>
        <p className="text-sm text-[#615B52] mt-1">
          Track chairs, tables, projectors, speakers, air conditioners, and kitchen equipment across facilities, record damaged or missing units, and schedule repairs.
        </p>
      </div>

      <InventoryManagementClient
        initialItems={items}
        initialHistory={history}
        halls={halls}
      />
    </div>
  );
}
