-- 1) Recycle Bin table
CREATE TABLE IF NOT EXISTS public.recycle_bin_items (
    recycle_bin_id        SERIAL PRIMARY KEY,
    company_id            INTEGER,
    module_key            VARCHAR(100) NOT NULL,
    source_table          VARCHAR(100) NOT NULL,
    source_record_id      VARCHAR(100) NOT NULL,
    record_label          TEXT,
    deleted_by            INTEGER,
    deleted_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deletion_reason       TEXT,
    record_snapshot       JSONB NOT NULL DEFAULT '{}'::jsonb,
    relationship_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_recycle_bin_items_module
    ON public.recycle_bin_items (module_key, deleted_at DESC);

-- 2) deleted_at / deleted_by columns (sirf wahan jahan table maujood ho)
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'customers', 'product_categories', 'products',
        'suppliers', 'warehouses'
    ]
    LOOP
        IF to_regclass('public.' || t) IS NOT NULL THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP', t);
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_by INTEGER', t);
            RAISE NOTICE 'OK: % ', t;
        ELSE
            RAISE NOTICE 'TABLE NAHI MILI: %', t;
        END IF;
    END LOOP;
END $$;

-- 3) recycle_bin permission
INSERT INTO public.permissions (permission_key, permission_name, module, description)
VALUES ('recycle_bin', 'Recycle Bin', 'Data Management', 'View, restore and permanently delete archived records')
ON CONFLICT (permission_key) DO NOTHING;

-- 4) ADMIN role ko poori ijazat
INSERT INTO public.role_permissions (role_id, permission_id, can_view, can_create, can_update, can_delete)
SELECT r.role_id, p.permission_id, TRUE, TRUE, TRUE, TRUE
FROM public.roles r
CROSS JOIN public.permissions p
WHERE UPPER(r.role_name) = 'ADMIN'
  AND p.permission_key = 'recycle_bin'
  AND NOT EXISTS (
      SELECT 1 FROM public.role_permissions rp
      WHERE rp.role_id = r.role_id AND rp.permission_id = p.permission_id
  );