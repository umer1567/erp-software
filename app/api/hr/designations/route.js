import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const db = await getTenantDb(user);
    const { rows } = await db.query(
      "SELECT id, name, description FROM hr_designations ORDER BY name"
    );

    return NextResponse.json({ data: rows });
  } catch (err) {
    console.error("HR designations GET error:", err);
    return NextResponse.json({ message: err.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { name, description } = await request.json();

    if (!name || !name.trim()) {
      return NextResponse.json(
        { message: "Designation name is required." },
        { status: 400 }
      );
    }

    const db = await getTenantDb(user);
    const { rows } = await db.query(
      `INSERT INTO hr_designations (name, description)
       VALUES ($1, $2) RETURNING id, name, description`,
      [name.trim(), (description || "").trim() || null]
    );

    return NextResponse.json({ data: rows[0] });
  } catch (err) {
    console.error("HR designations POST error:", err);
    const message =
      err.code === "23505"
        ? "This designation already exists."
        : err.message;

    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id, name, description } = await request.json();

    if (!id || !name || !name.trim()) {
      return NextResponse.json(
        { message: "Designation id and name are required." },
        { status: 400 }
      );
    }

    const db = await getTenantDb(user);
    const { rows } = await db.query(
      `UPDATE hr_designations SET name = $1, description = $2
       WHERE id = $3 RETURNING id, name, description`,
      [name.trim(), (description || "").trim() || null, id]
    );

    if (!rows.length) {
      return NextResponse.json(
        { message: "Designation not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: rows[0] });
  } catch (err) {
    console.error("HR designations PUT error:", err);
    const message =
      err.code === "23505"
        ? "This designation already exists."
        : err.message;

    return NextResponse.json({ message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ message: "Id is required." }, { status: 400 });
    }

    const db = await getTenantDb(user);
    await db.query("DELETE FROM hr_designations WHERE id = $1", [id]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("HR designations DELETE error:", err);
    return NextResponse.json({ message: err.message }, { status: 500 });
  }
}
