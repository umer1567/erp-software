import { NextResponse } from "next/server";
import pool, { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

const MODULE = "sales";

export async function GET(request) {
  try {
    const user = await getCurrentUser(request);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Please log in to continue." },
        { status: 401 }
      );
    }

    const roleId = user.roleId ?? user.role_id;
    const roleName = String(
      user.roleName ?? user.role_name ?? ""
    ).toUpperCase();

    if (roleName !== "ADMIN") {
      const allowed = roleId
        ? await hasPermission(roleId, MODULE, "view")
        : false;

      if (!allowed) {
        return NextResponse.json(
          { success: false, message: "You do not have permission to view POS terminals." },
          { status: 403 }
        );
      }
    }

    const companyId = Number(user.companyId ?? user.company_id);

    if (!Number.isSafeInteger(companyId) || companyId <= 0) {
      return NextResponse.json(
        { success: false, message: "Company could not be verified." },
        { status: 403 }
      );
    }

    const db = await getTenantDb(user);

    const [users, warehouses] = await Promise.all([
      pool.query(
        `
        SELECT DISTINCT
          u.user_id,
          u.full_name,
          u.username
        FROM users u
        INNER JOIN user_companies uc
          ON uc.user_id = u.user_id
        WHERE uc.company_id = $1
          AND u.is_active = true
        ORDER BY u.full_name
        `,
        [companyId]
      ),

      db.query(
        `
        SELECT warehouse_id, warehouse_name
        FROM warehouses
        WHERE is_active = true
          AND deleted_at IS NULL
        ORDER BY warehouse_name
        `
      ),
    ]);

    return NextResponse.json({
      success: true,
      users: users.rows,
      warehouses: warehouses.rows,
    });
  } catch (error) {
    console.error("POS TERMINAL OPTIONS ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load POS terminal options." },
      { status: 500 }
    );
  }
}
