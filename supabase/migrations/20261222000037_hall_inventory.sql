-- ==============================================================================
-- Hall Inventory Management Module (Tables, RLS & History)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.hall_inventory_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  hall_id UUID NOT NULL REFERENCES public.halls(id) ON DELETE CASCADE,
  hall_name TEXT NOT NULL,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'CHAIRS',
      'TABLES',
      'PROJECTORS',
      'SPEAKERS',
      'AIR_CONDITIONERS',
      'KITCHEN_EQUIPMENT',
      'OTHER'
    )
  ),
  equipment_key TEXT,
  total_quantity INTEGER NOT NULL DEFAULT 0 CHECK (total_quantity >= 0),
  available_quantity INTEGER NOT NULL DEFAULT 0 CHECK (
    available_quantity >= 0 AND available_quantity <= total_quantity
  ),
  damaged_quantity INTEGER NOT NULL DEFAULT 0 CHECK (damaged_quantity >= 0),
  missing_quantity INTEGER NOT NULL DEFAULT 0 CHECK (missing_quantity >= 0),
  condition TEXT NOT NULL DEFAULT 'GOOD' CHECK (
    condition IN ('EXCELLENT', 'GOOD', 'FAIR', 'NEEDS_REPAIR', 'OUT_OF_SERVICE')
  ),
  repair_scheduled_date DATE,
  repair_notes TEXT,
  last_inspected_at TIMESTAMPTZ,
  updated_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hall_inventory_hall
  ON public.hall_inventory_items(hall_id);

CREATE INDEX IF NOT EXISTS idx_hall_inventory_category
  ON public.hall_inventory_items(category);

CREATE TABLE IF NOT EXISTS public.hall_inventory_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  inventory_item_id UUID NOT NULL REFERENCES public.hall_inventory_items(id) ON DELETE CASCADE,
  hall_id UUID NOT NULL,
  action TEXT NOT NULL,
  summary TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  previous_quantity INTEGER,
  new_quantity INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hall_inventory_history_item
  ON public.hall_inventory_history(inventory_item_id);

ALTER TABLE public.hall_inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hall_inventory_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view hall inventory availability" ON public.hall_inventory_items;
CREATE POLICY "Public can view hall inventory availability"
  ON public.hall_inventory_items FOR SELECT
  TO anon, authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "Only admins can manage hall inventory items" ON public.hall_inventory_items;
CREATE POLICY "Only admins can manage hall inventory items"
  ON public.hall_inventory_items FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Only admins can view and record inventory history" ON public.hall_inventory_history;
CREATE POLICY "Only admins can view and record inventory history"
  ON public.hall_inventory_history FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
