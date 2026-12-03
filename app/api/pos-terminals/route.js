
import { NextResponse } from "next/server";
import pool from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT
        t.id,
        t.code,
        t.name,
        t.user_id,
        t.warehouse_id,
        t.payment_methods,
        t.price_type,
        t.is_active,
        t.opening_cash,
        t.status,
        u.full_name,
        u.username,
        w.warehouse_name
      FROM pos_terminals t
      LEFT JOIN users u ON u.user_id = t.user_id
      LEFT JOIN warehouses w ON w.warehouse_id = t.warehouse_id
      ORDER BY t.id DESC
    `);

    const terminals = result.rows.map((t) => ({
      ...t,
      payment_methods: Array.isArray(t.payment_methods)
        ? t.payment_methods
        : (() => {
            try {
              return JSON.parse(t.payment_methods || '["Cash"]');
            } catch {
              return ["Cash"];
            }
          })(),
    }));

    return NextResponse.json({ success: true, terminals });
  } catch (error) {
    console.error("POS TERMINALS GET ERROR:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();

    const {
      code,
      name,
      userId,
      warehouseId,
       accountId,
      paymentMethods = ["Cash"],
      priceType = "Retail",
      defaultCustomerId = null,
      isActive = true,
    } = body;

    if (!name?.trim() || !userId || !warehouseId) {
      return NextResponse.json(
        { success: false, message: "Name, employee and warehouse are required." },
        { status: 400 }
      );
    }

    if (!Array.isArray(paymentMethods) || paymentMethods.length === 0) {
      return NextResponse.json(
        { success: false, message: "Select a payment method." },
        { status: 400 }
      );
    }

    const result = await pool.query(
      `
      INSERT INTO pos_terminals (
        code,
        name,
        user_id,
        warehouse_id,
         account_id,
        payment_methods,
        price_type,
        default_customer_id,
        is_active,
        opening_cash,
        status
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0,'closed')
      RETURNING *
      `,
     [
  code,
  name.trim(),
  Number(userId),
  Number(warehouseId),
  Number(accountId),
  JSON.stringify(paymentMethods),
  priceType,
  defaultCustomerId,
  Boolean(isActive),
]
    );

    return NextResponse.json(
      { success: true, terminal: result.rows[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error("POS TERMINALS POST ERROR:", error);
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }
}
