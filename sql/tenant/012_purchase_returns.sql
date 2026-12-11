

CREATE TABLE IF NOT EXISTS purchase_returns (
    purchase_return_id SERIAL PRIMARY KEY,
    company_id         INTEGER NOT NULL,
    return_number      VARCHAR(50) NOT NULL,
    purchase_id        INTEGER NOT NULL REFERENCES purchases(purchase_id),
    supplier_id        INTEGER,
    return_date        DATE NOT NULL DEFAULT CURRENT_DATE,
    gross_amount       NUMERIC(14,2) NOT NULL DEFAULT 0,
    discount_amount    NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax_amount         NUMERIC(14,2) NOT NULL DEFAULT 0,
    net_amount         NUMERIC(14,2) NOT NULL DEFAULT 0,
    notes              TEXT,
    status             VARCHAR(20) NOT NULL DEFAULT 'RECORDED',
    created_at         TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (company_id, return_number)
);

CREATE TABLE IF NOT EXISTS purchase_return_items (
    purchase_return_item_id SERIAL PRIMARY KEY,
    purchase_return_id      INTEGER NOT NULL REFERENCES purchase_returns(purchase_return_id) ON DELETE CASCADE,
    purchase_item_id        INTEGER NOT NULL REFERENCES purchase_items(purchase_item_id),
    product_id              INTEGER,
    return_quantity         NUMERIC(14,3) NOT NULL CHECK (return_quantity > 0),
    unit_cost               NUMERIC(14,2) NOT NULL DEFAULT 0,
    discount                NUMERIC(14,2) NOT NULL DEFAULT 0,
    tax                     NUMERIC(14,2) NOT NULL DEFAULT 0,
    line_total              NUMERIC(14,2) NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_purchase_returns_purchase ON purchase_returns (purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchase_return_items_item ON purchase_return_items (purchase_item_id);