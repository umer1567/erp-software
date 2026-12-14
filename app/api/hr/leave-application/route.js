
import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
// GET: Load employees, leave types and applications
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    const [types, apps, employees] = await Promise.all([
      db.query(
        'SELECT id, name FROM hr_leave_types ORDER BY name'
      ),
      db.query(`
        SELECT id, employee_id, leave_type_id,
               start_date, end_date, days, reason, photo_path
        FROM hr_leave_applications
        ORDER BY id DESC
      `),
      db.query(`
        SELECT id, name FROM employees ORDER BY name
      `),
    ]);

    return NextResponse.json({
      leaveTypes: types.rows,
      applications: apps.rows,
      employees: employees.rows,
    });
  } catch (err) {
    console.error('Leave GET Error:', err);

    return NextResponse.json(
      { message: err.message },
      { status: 500 }
    );
  }
}

// POST: Save leave application
export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    const data = await request.formData();

    const employeeId = data.get('employeeId');
    const leaveTypeId = data.get('leaveTypeId');
    const startDate = data.get('startDate');
    const endDate = data.get('endDate');
    const reason = data.get('reason') || '';

    if (!employeeId || !leaveTypeId || !startDate || !endDate) {
      return NextResponse.json(
        { message: 'Please fill all required fields.' },
        { status: 400 }
      );
    }

    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T00:00:00`);

    if (
      isNaN(start.getTime()) ||
      isNaN(end.getTime()) ||
      end < start
    ) {
      return NextResponse.json(
        { message: 'Invalid leave dates.' },
        { status: 400 }
      );
    }

    const days = Math.round(
      (end - start) / 86400000
    ) + 1;

    let photoPath = null;
    const photo = data.get('photo');

    if (photo && typeof photo.arrayBuffer === 'function' && photo.size > 0) {
      if (!photo.type.startsWith('image/')) {
        return NextResponse.json(
          { message: 'Please upload a valid image.' },
          { status: 400 }
        );
      }

      const uploadDir = path.join(
        process.cwd(),
        'public',
        'uploads',
        'leaves'
      );

      await mkdir(uploadDir, { recursive: true });

      const extension = path.extname(photo.name || '') || '.png';
      const fileName = `${randomUUID()}${extension}`;
      const filePath = path.join(uploadDir, fileName);

      const buffer = Buffer.from(await photo.arrayBuffer());

      await writeFile(filePath, buffer);

      photoPath = `/uploads/leaves/${fileName}`;
    }

    const result = await db.query(
      `INSERT INTO hr_leave_applications
       (employee_id, leave_type_id, start_date, end_date, days, reason, photo_path)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        employeeId,
        leaveTypeId,
        startDate,
        endDate,
        days,
        reason,
        photoPath,
      ]
    );

    return NextResponse.json({
      message: 'Leave Application saved successfully!',
      application: result.rows[0],
    }, { status: 201 });

  } catch (err) {
    console.error('Leave POST Error:', err);

    return NextResponse.json(
      { message: err.message || 'Unable to save application.' },
      { status: 500 }
    );
  }
}

// DELETE: Delete leave application
export async function DELETE(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
    const db = await getTenantDb(user);
    const id = request.nextUrl.searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { message: 'Application ID is required.' },
        { status: 400 }
      );
    }

    const result = await db.query(
      'DELETE FROM hr_leave_applications WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { message: 'Application not found.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Application deleted successfully.',
    });

  } catch (err) {
    console.error('Leave DELETE Error:', err);

    return NextResponse.json(
      { message: err.message || 'Delete failed.' },
      { status: 500 }
    );
  }
}


