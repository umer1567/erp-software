ALTER TABLE public.purchase_orders
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS deleted_by INTEGER;

CREATE INDEX IF NOT EXISTS idx_purchase_orders_active_recycle
    ON public.purchase_orders (company_id, purchase_order_id)
    WHERE deleted_at IS NULL;