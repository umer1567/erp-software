import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const db = await getTenantDb(user);
    const { rows } = await db.query(
      "SELECT * FROM hr_departments ORDER BY id DESC"
    );

    return NextResponse.json(rows);
  } catch (error) {
    console.error("HR departments GET error:", error);
    return NextResponse.json(
      { error: "Failed to fetch departments" },
      { status: 500 }
    );
  }
}

export async function POST(req) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { name, description } = await req.json();

    if (!name?.trim()) {
      return NextResponse.json({ error: "Name required" }, { status: 400 });
    }

    const db = await getTenantDb(user);
    const { rows } = await db.query(
      "INSERT INTO hr_departments (name, description) VALUES ($1, $2) RETURNING *",
      [name.trim(), description || null]
    );

    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error("HR departments POST error:", error);
    return NextResponse.json(
      { error: "Department already exists or could not be created" },
      { status: 400 }
    );
  }
}

export async function PUT(req) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, name, description } = await req.json();

    if (!id || !name?.trim()) {
      return NextResponse.json(
        { error: "ID and name are required" },
        { status: 400 }
      );
    }

    const db = await getTenantDb(user);
    const { rows } = await db.query(
      "UPDATE hr_departments SET name=$1, description=$2 WHERE id=$3 RETURNING *",
      [name.trim(), description || null, id]
    );

    if (!rows.length) {
      return NextResponse.json({ error: "Department not found" }, { status: 404 });
    }

    return NextResponse.json(rows[0]);
  } catch (error) {
    console.error("HR departments PUT error:", error);
    return NextResponse.json(
      { error: "Failed to update department" },
      { status: 500 }
    );
  }
}

export async function DELETE(req) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await req.json();
    if (!id) {
      return NextResponse.json({ error: "ID required" }, { status: 400 });
    }

    const db = await getTenantDb(user);
    await db.query("DELETE FROM hr_departments WHERE id=$1", [id]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("HR departments DELETE error:", error);
    return NextResponse.json(
      { error: "Failed to delete department" },
      { status: 500 }
    );
  }
}
