import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

export async function GET(request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;

    const { searchParams } = new URL(request.url);
    const productId = Number(searchParams.get("product_id"));
    const warehouseId = Number(searchParams.get("warehouse_id"));

    if (!productId || !warehouseId) {
      return NextResponse.json(
        { success: false, message: "product_id and warehouse_id are required." },
        { status: 400 }
      );
    }

    const result = await db.query(
      `SELECT COALESCE(SUM(quantity), 0) AS available
         FROM stock
        WHERE product_id = $1 AND warehouse_id = $2`,
      [productId, warehouseId]
    );

    return NextResponse.json({
      success: true,
      available: Number(result.rows[0].available),
    });
  } catch (error) {
    console.error("Stock transfer available qty error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to load available quantity." },
      { status: 500 }
    );
  }
}