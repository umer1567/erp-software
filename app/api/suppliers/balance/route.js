import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

export async function GET() {
    try {
        const tenant = await getTenantContext();
        if (!tenant) return unauthorizedResponse();
        const { db } = tenant;

        const result = await db.query(`
            SELECT
                x.*,
                (
                    x.opening_balance
                    + x.total_purchases
                    - x.total_paid
                ) AS balance
            FROM (
                SELECT
                    s.supplier_id,
                    s.supplier_code,
                    s.supplier_name,
                    s.phone,
                    s.email,
                    s.opening_balance,
                    s.credit_limit,
                    s.is_active,

                    COALESCE((
                        SELECT SUM(p.total_amount)
                        FROM purchases p
                        WHERE p.supplier_id = s.supplier_id
                    ), 0) AS total_purchases,

                    (
                        COALESCE((
                            SELECT SUM(pp.amount)
                            FROM purchase_payments pp
                            WHERE pp.supplier_id = s.supplier_id
                        ), 0)
                        +
                        COALESCE((
                            SELECT SUM(l.debit - l.credit)
                            FROM journal_entry_lines l
                            JOIN journal_entries e
                              ON e.journal_id = l.journal_id
                            WHERE l.party_type = 'SUPPLIER'
                              AND l.party_id = s.supplier_id
                              AND (e.reference_type IS NULL OR e.reference_type IN ('MAKE_PAYMENT', 'MAKE_RECEIPT'))
                              AND e.status = 'POSTED'
                        ), 0)
                    ) AS total_paid

                FROM suppliers s
            ) x
            ORDER BY x.supplier_id DESC
        `);

        return NextResponse.json({
            success: true,
            balances: result.rows,
        });

    } catch (error) {
        console.error("SUPPLIER BALANCE GET ERROR:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load supplier balances.",
                error: error.message,
            },
            { status: 500 }
        );
    }
}