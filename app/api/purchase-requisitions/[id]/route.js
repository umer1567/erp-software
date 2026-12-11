import { NextResponse } from "next/server";
import { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { requirePermission } from "@/lib/permissions";
import { archiveAndSoftDelete } from "@/lib/recycle-bin";

export const dynamic = "force-dynamic";

function validationError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function apiError(error) {
  console.error("Procurement Requisition API:", error);

  if (error.message === "UNAUTHORIZED") {
    return NextResponse.json(
      { success: false, message: "Please log in." },
      { status: 401 },
    );
  }

  if (error.message === "FORBIDDEN") {
    return NextResponse.json(
      { success: false, message: "You do not have permission." },
      { status: 403 },
    );
  }

  const status =
    error.status ||
    (error.code === "23505"
      ? 409
      : error.code === "23503"
        ? 400
        : error.code === "23514"
          ? 400
          : 500);

  return NextResponse.json(
    {
      success: false,
      message: error.message || "Procurement Requisition operation failed.",
    },
    { status },
  );
}

/* -------------------------------------------------------------------------- */
/* DELETE: Archive Procurement Requisition while preserving its history       */
/* -------------------------------------------------------------------------- */

export async function DELETE(request, { params }) {
  try {
    const user = await getCurrentUser();

    await requirePermission(user, "procurement_requisitions", "delete");

    if (!user?.companyId) {
      throw validationError("Company information is missing.");
    }

    const { id } = await params;
    const requisitionId = Number(id);

    if (!Number.isSafeInteger(requisitionId) || requisitionId <= 0) {
      throw validationError("Invalid Procurement Requisition ID.");
    }

    const db = await getTenantDb(user);

    const result = await archiveAndSoftDelete(
      {
        db,
        companyId: user.companyId,
        user,
      },
      {
        moduleKey: "procurement_requisitions",
        recordId: requisitionId,
        deletionReason: "Procurement Requisition archived by user",

        validateRecord: async (client, record) => {
          /*
           * Check whether an active RFQ is linked to this
           * Procurement Requisition.
           */
          const linkedResult = await client.query(
            `
            SELECT
                COUNT(DISTINCT rfq.rfq_id)::INTEGER AS linked_count,
                ARRAY_AGG(DISTINCT rfq.transaction_number)
                    FILTER (
                        WHERE rfq.transaction_number IS NOT NULL
                    ) AS rfq_numbers
            FROM rfq_items ri
            INNER JOIN rfqs rfq
                ON rfq.rfq_id = ri.rfq_id
            WHERE ri.procurement_requisition_id = $1
              AND rfq.deleted_at IS NULL
            `,
            [record.procurement_requisition_id],
          );

          const linked = linkedResult.rows[0] || {};
          const linkedCount = Number(linked.linked_count || 0);

          if (linkedCount > 0) {
            const rfqNumbers = (linked.rfq_numbers || []).join(", ");

            return {
              status: 409,
              message: `This Procurement Requisition cannot be archived because it is linked to ${linkedCount} active RFQ(s): ${rfqNumbers || "RFQ records"}. Preserve the procurement history.`,
            };
          }

          return null;
        },
      },
    );

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          message: result.message,
        },
        { status: result.status || 400 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Procurement Requisition moved to the Recycle Bin successfully.",
      archiveId: result.archiveId,
      requisition: result.record,
    });
  } catch (error) {
    return apiError(error);
  }
}
