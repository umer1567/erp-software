-- PURCHASE RETURNS - MANUAL RETURN SUPPORT
-- Alters ONLY the two purchase return tables created earlier.
-- No existing purchase, stock or sales table is changed.

ALTER TABLE purchase_returns
    ALTER COLUMN purchase_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS warehouse_id INTEGER,
    ADD COLUMN IF NOT EXISTS return_type  VARCHAR(10) NOT NULL DEFAULT 'CREDIT',
    ADD COLUMN IF NOT EXISTS reference_no VARCHAR(100),
    ADD COLUMN IF NOT EXISTS is_manual    BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE purchase_return_items
    ALTER COLUMN purchase_item_id DROP NOT NULL,
    ADD COLUMN IF NOT EXISTS item_description TEXT,
    ADD COLUMN IF NOT EXISTS uom VARCHAR(50);