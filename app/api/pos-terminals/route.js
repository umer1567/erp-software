import { NextResponse } from "next/server";
import pool, { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const MODULE = "sales";

async function checkAccess(request, action) {
  const user = await getCurrentUser(request);

  if (!user) {
    return {
      allowed: false,
      status: 401,
      message: "Please log in to continue.",
    };
  }

  const roleId = user.roleId ?? user.role_id;
  const roleName = String(
    user.roleName ?? user.role_name ?? ""
  ).toUpperCase();

  if (roleName === "ADMIN") {
    return { allowed: true, user };
  }

  if (!roleId || !(await hasPermission(roleId, MODULE, action))) {
    return {
      allowed: false,
      status: 403,
      message: `You do not have permission to ${action} POS terminals.`,
    };
  }

  return { allowed: true, user };
}

export async function GET(request) {
  try {
    const access = await checkAccess(request, "view");

    if (!access.allowed) {
      return NextResponse.json(
        { success: false, message: access.message },
        { status: access.status }
      );
    }

    const user = access.user;
    const companyId = Number(user.companyId ?? user.company_id);

    if (!Number.isSafeInteger(companyId) || companyId <= 0) {
      return NextResponse.json(
        { success: false, message: "Company could not be verified." },
        { status: 403 }
      );
    }

    const db = await getTenantDb(user);

    const result = await db.query(`
      SELECT
        t.id,
        t.code,
        t.name,
        t.user_id,
        t.warehouse_id,
        t.account_id,
        t.default_customer_id,
        t.payment_methods,
        t.price_type,
        t.is_active,
        t.opening_cash,
        t.status,
        w.warehouse_name
      FROM pos_terminals t
      LEFT JOIN warehouses w
        ON w.warehouse_id = t.warehouse_id
      ORDER BY t.id DESC
    `);

    const userIds = [
      ...new Set(result.rows.map((terminal) => terminal.user_id).filter(Boolean)),
    ];

    let employeeMap = new Map();

    if (userIds.length > 0) {
      const employees = await pool.query(
        `
        SELECT user_id, full_name, username
        FROM users
        WHERE company_id = $1
          AND user_id = ANY($2)
        `,
        [companyId, userIds]
      );

      employeeMap = new Map(
        employees.rows.map((employee) => [
          String(employee.user_id),
          employee,
        ])
      );
    }

    const terminals = result.rows.map((terminal) => {
      let paymentMethods = terminal.payment_methods;

      if (typeof paymentMethods === "string") {
        try {
          paymentMethods = JSON.parse(paymentMethods);
        } catch {
          paymentMethods = ["Cash"];
        }
      }

      return {
        ...terminal,
        payment_methods: Array.isArray(paymentMethods)
          ? paymentMethods
          : ["Cash"],
        full_name:
          employeeMap.get(String(terminal.user_id))?.full_name ?? null,
        username:
          employeeMap.get(String(terminal.user_id))?.username ?? null,
      };
    });

    return NextResponse.json({ success: true, terminals });
  } catch (error) {
    console.error("POS TERMINALS GET ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load POS terminals." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const access = await checkAccess(request, "create");

    if (!access.allowed) {
      return NextResponse.json(
        { success: false, message: access.message },
        { status: access.status }
      );
    }

    const user = access.user;
    const companyId = Number(user.companyId ?? user.company_id);

    if (!Number.isSafeInteger(companyId) || companyId <= 0) {
      return NextResponse.json(
        { success: false, message: "Company could not be verified." },
        { status: 403 }
      );
    }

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

    const terminalName = String(name ?? "").trim();
    const employeeId = Number(userId);
    const selectedWarehouseId = Number(warehouseId);
    const selectedAccountId =
      accountId === null || accountId === undefined || accountId === ""
        ? null
        : Number(accountId);

    const selectedCustomerId =
      defaultCustomerId === null ||
      defaultCustomerId === undefined ||
      defaultCustomerId === ""
        ? null
        : Number(defaultCustomerId);

    if (
      !terminalName ||
      !Number.isSafeInteger(employeeId) ||
      employeeId <= 0 ||
      !Number.isSafeInteger(selectedWarehouseId) ||
      selectedWarehouseId <= 0
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Name, employee and warehouse are required.",
        },
        { status: 400 }
      );
    }

    if (
      !Array.isArray(paymentMethods) ||
      paymentMethods.length === 0 ||
      paymentMethods.some((method) => typeof method !== "string" || !method.trim())
    ) {
      return NextResponse.json(
        { success: false, message: "Select a valid payment method." },
        { status: 400 }
      );
    }

    if (
      selectedAccountId !== null &&
      (!Number.isSafeInteger(selectedAccountId) || selectedAccountId <= 0)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid account selected." },
        { status: 400 }
      );
    }

    if (
      selectedCustomerId !== null &&
      (!Number.isSafeInteger(selectedCustomerId) || selectedCustomerId <= 0)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid customer selected." },
        { status: 400 }
      );
    }

    const employee = await pool.query(
      `
      SELECT user_id
      FROM users
      WHERE user_id = $1
        AND company_id = $2
        AND is_active = true
      LIMIT 1
      `,
      [employeeId, companyId]
    );

    if (employee.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Selected employee is not available in this company." },
        { status: 400 }
      );
    }

    const db = await getTenantDb(user);

    const warehouse = await db.query(
      `
      SELECT warehouse_id
      FROM warehouses
      WHERE warehouse_id = $1
        AND is_active = true
        AND deleted_at IS NULL
      LIMIT 1
      `,
      [selectedWarehouseId]
    );

    if (warehouse.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "Selected warehouse was not found or is inactive." },
        { status: 400 }
      );
    }

    if (selectedAccountId !== null) {
      const account = await db.query(
        `
        SELECT account_id
        FROM chart_of_accounts
        WHERE account_id = $1
          AND is_active = true
        LIMIT 1
        `,
        [selectedAccountId]
      );

      if (account.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Selected account was not found or is inactive." },
          { status: 400 }
        );
      }
    }

    if (selectedCustomerId !== null) {
      const customer = await db.query(
        `
        SELECT customer_id
        FROM customers
        WHERE customer_id = $1
          AND is_active = true
        LIMIT 1
        `,
        [selectedCustomerId]
      );

      if (customer.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Selected customer was not found or is inactive." },
          { status: 400 }
        );
      }
    }

    const result = await db.query(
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
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, 0, 'closed')
      RETURNING *
      `,
      [
        code ? String(code).trim() : null,
        terminalName,
        employeeId,
        selectedWarehouseId,
        selectedAccountId,
        JSON.stringify(paymentMethods),
        priceType || "Retail",
        selectedCustomerId,
        Boolean(isActive),
      ]
    );

    return NextResponse.json(
      { success: true, terminal: result.rows[0] },
      { status: 201 }
    );
  } catch (error) {
    console.error("POS TERMINALS POST ERROR:", error);

    if (error.code === "23505") {
      return NextResponse.json(
        { success: false, message: "POS terminal code already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to create POS terminal." },
      { status: 500 }
    );
  }
}
