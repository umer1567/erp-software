import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

export const dynamic = "force-dynamic";

// =====================================================
// GET /api/journal-entries/lookups
// Dropdown data for the Journal Entries page:
// active customers and active suppliers only.
// =====================================================

export async function GET() {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    const [customersResult, suppliersResult] = await Promise.all([
      db.query(`
        SELECT customer_id, customer_code, customer_name
        FROM customers
        WHERE is_active = TRUE AND deleted_at IS NULL
        ORDER BY customer_name
      `),
      db.query(`
        SELECT supplier_id, supplier_code, supplier_name
        FROM suppliers
        WHERE is_active = TRUE AND deleted_at IS NULL
        ORDER BY supplier_name
      `),
    ]);

    return NextResponse.json(
      {
        success: true,
        customers: customersResult.rows,
        suppliers: suppliersResult.rows,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("JOURNAL LOOKUPS GET ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load customers and suppliers." },
      { status: 500 }
    );
  }
}