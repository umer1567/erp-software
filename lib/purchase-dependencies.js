// lib/purchase-dependencies.js
//
// One place for the "parent form cannot be deleted while dependent forms
// exist" rules of the Purchase workflow.
//
// Each rule lists SQL checks. $1 is always the id of the form being deleted.
// A dependent that is already in the Recycle Bin (deleted_at IS NOT NULL) does
// not block the delete. Table and column names are fixed constants, never
// user input.

const DEPENDENT_MESSAGE_END =
  "Please delete or resolve the dependent forms first.";

export const PURCHASE_DELETE_RULES = {
  // Purchase Requisition -> RFQ, Procurement Requisition
  // rfqs and procurement_requisitions have no deleted_at column, so any
  // existing row counts. The link is stored on the item tables.
  purchase_requisition: {
    message: `This Purchase Requisition cannot be deleted because related RFQs or Procurement Requisitions already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM rfq_items ri
       JOIN rfqs r ON r.rfq_id = ri.rfq_id
       WHERE ri.source_requisition_id = $1`,
      `SELECT 1 FROM procurement_requisition_items pi
       JOIN procurement_requisitions p
         ON p.procurement_requisition_id = pi.procurement_requisition_id
       WHERE pi.source_requisition_id = $1`,
    ],
  },

  // Procurement Requisition -> RFQ
  procurement_requisition: {
    message: `This Procurement Requisition cannot be deleted because related RFQs already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM rfq_items ri
       JOIN rfqs r ON r.rfq_id = ri.rfq_id
       WHERE ri.procurement_requisition_id = $1`,
    ],
  },

  // Purchase Quotation -> Purchase Order
  purchase_quotation: {
    message: `This Purchase Quotation cannot be deleted because related Purchase Orders already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM purchase_orders
       WHERE purchase_quotation_id = $1 AND deleted_at IS NULL`,
    ],
  },

  // RFQ -> Purchase Quotation
  rfq: {
    message: `This RFQ cannot be deleted because related Purchase Quotations already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM purchase_quotations
       WHERE rfq_id = $1 AND deleted_at IS NULL`,
    ],
  },

  // Purchase Order -> Pending Item Receipt, Item Receipt, Purchase Invoice
  purchase_order: {
    message: `This Purchase Order cannot be deleted because related Item Receipts, Pending Item Receipts or Purchase Invoices already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM item_receipts
       WHERE purchase_order_id = $1 AND deleted_at IS NULL`,
      `SELECT 1 FROM pending_item_receipts
       WHERE purchase_order_id = $1 AND deleted_at IS NULL`,
      // An invoice created from one of this order's receipts also blocks.
      `SELECT 1 FROM purchases p
 JOIN item_receipts r ON r.item_receipt_id = p.item_receipt_id
 WHERE r.purchase_order_id = $1
   AND r.deleted_at IS NULL`,
    ],
  },

  // Pending Item Receipt -> Item Receipt, Purchase Invoice
  pending_item_receipt: {
    message: `This Pending Item Receipt cannot be deleted because related Item Receipts or Purchase Invoices already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM item_receipts
       WHERE pending_item_receipt_id = $1 AND deleted_at IS NULL`,
      `SELECT 1 FROM purchases p
       JOIN item_receipts r ON r.item_receipt_id = p.item_receipt_id
       WHERE r.pending_item_receipt_id = $1`,
    ],
  },

  // Item Receipt -> Purchase Invoice
  item_receipt: {
    message: `This Item Receipt cannot be deleted because related Purchase Invoices already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [`SELECT 1 FROM purchases WHERE item_receipt_id = $1`],
  },

  // Purchase Invoice -> Purchase Payment, Purchase Return
  purchase_invoice: {
    message: `This Purchase Invoice cannot be deleted because related Purchase Payments or Purchase Returns already exist. ${DEPENDENT_MESSAGE_END}`,
    checks: [
      `SELECT 1 FROM purchase_payments WHERE purchase_id = $1`,
      `SELECT 1 FROM purchase_returns WHERE purchase_id = $1`,
    ],
  },
};

/**
 * Returns the error message when the record has dependent forms,
 * or null when it can be deleted.
 *
 * db       - the same object your route uses (db.query(sql, params))
 * formKey  - one of the keys of PURCHASE_DELETE_RULES
 * recordId - the numeric id of the form being deleted
 */
export async function getPurchaseDeleteBlock(db, formKey, recordId) {
  const rule = PURCHASE_DELETE_RULES[formKey];

  if (!rule) {
    throw new Error(`No purchase delete rule is defined for "${formKey}".`);
  }

  const sql = `SELECT (${rule.checks
    .map((check) => `EXISTS (${check})`)
    .join(" OR ")}) AS blocked`;

  const result = await db.query(sql, [recordId]);

  return result.rows[0]?.blocked === true ? rule.message : null;
}
