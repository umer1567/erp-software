import { NextResponse } from "next/server";
import pool from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const [orders, suppliers, products] = await Promise.all([
      pool.query(`
        SELECT po.*, s.supplier_name
        FROM purchase_orders po
        LEFT JOIN suppliers s ON s.supplier_id = po.supplier_id
        ORDER BY po.purchase_order_id DESC
      `),
      pool.query(`
        SELECT supplier_id, supplier_name
        FROM suppliers
        WHERE is_active = true
        ORDER BY supplier_name
      `),
      pool.query(`
        SELECT product_id, product_name, sku, cost_price, purchase_unit
        FROM products
        WHERE is_active = true
        ORDER BY product_name
      `),
    ]);

    return NextResponse.json({
      success: true,
      purchaseOrders: orders.rows,
      suppliers: suppliers.rows,
      products: products.rows,
    });
  } catch (error) {
    console.error("Purchase Order GET Error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to fetch data" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  const client = await pool.connect();
  let transactionStarted = false;

  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { supplier_id, order_date, expected_date, notes, items } = body;

    if (!supplier_id || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { success: false, message: "Supplier aur items zaroori hain" },
        { status: 400 }
      );
    }

    const cleanItems = items.map((item) => {
      const quantity = Number(item.quantity);
      const rate = Number(item.rate || 0);

      if (!item.product_id || !Number.isFinite(quantity) || quantity <= 0) {
        throw new Error("Har item ka product aur quantity sahi hona chahiye");
      }
      if (!Number.isFinite(rate) || rate < 0) {
        throw new Error("Rate negative nahi ho sakta");
      }

      return {
        product_id: item.product_id,
        description: item.description || null,
        quantity,
        rate,
        amount: quantity * rate,
      };
    });

    const subtotal = cleanItems.reduce((sum, i) => sum + i.amount, 0);

    await client.query("BEGIN");
    transactionStarted = true;

    const poNumber = `PO-${Date.now()}`;

    const orderResult = await client.query(
      `INSERT INTO purchase_orders
       (po_number, supplier_id, order_date, expected_date, status,
        subtotal, tax_amount, discount_amount, total_amount, notes)
       VALUES ($1, $2, $3, $4, 'OPEN', $5, 0, 0, $5, $6)
       RETURNING *`,
      [
        poNumber,
        supplier_id,
        order_date || new Date().toISOString().slice(0, 10),
        expected_date || null,
        subtotal,
        notes || null,
      ]
    );

    const order = orderResult.rows[0];

    for (const item of cleanItems) {
      await client.query(
        `INSERT INTO purchase_order_items
         (purchase_order_id, product_id, description, quantity,
          received_quantity, rate, amount)
         VALUES ($1, $2, $3, $4, 0, $5, $6)`,
        [
          order.purchase_order_id,
          item.product_id,
          item.description,
          item.quantity,
          item.rate,
          item.amount,
        ]
      );
    }

    await client.query("COMMIT");
    transactionStarted = false;

    return NextResponse.json({
      success: true,
      message: "Purchase Order created successfully",
      order,
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    console.error("Purchase Order POST Error:", error);
    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to create Purchase Order",
      },
      { status: 400 }
    );
  } finally {
    client.release();
  }
}