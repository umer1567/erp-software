import { NextResponse } from "next/server";
import pool, { getTenantDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function response(message, status = 400) {
  return NextResponse.json(
    { success: false, message },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

function success(data, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

async function authorize(permissionKey, action) {
  const user = await getCurrentUser();

  if (!user) {
    return {
      user: null,
      error: response("Authentication required. Please log in.", 401),
    };
  }

  const roleId = Number(user.roleId ?? user.role_id);

  if (!Number.isInteger(roleId) || roleId <= 0) {
    return {
      user: null,
      error: response("Your account does not have a valid role.", 403),
    };
  }

  const allowed = await hasPermission(roleId, permissionKey, action);

  if (!allowed) {
    return {
      user: null,
      error: response(
        `Permission denied. You do not have ${action} access.`,
        403,
      ),
    };
  }

  return { user };
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function getCompanyId(user) {
  const companyId = Number(
    user?.companyId ??
      user?.company_id ??
      user?.company?.company_id ??
      user?.company?.companyId,
  );

  if (!Number.isInteger(companyId) || companyId <= 0) {
    throw new Error("INVALID_COMPANY_ID");
  }

  return companyId;
}

async function getNextVoucherNumber(type, companyId, tenantClient) {
  const prefix = type === "PAYMENT" ? "PAY" : "REC";

  const sequenceName = `${type === "PAYMENT" ? "make_payment" : "make_receipt"}_company_${companyId}_seq`;

  await pool.query(`
    CREATE SEQUENCE IF NOT EXISTS public."${sequenceName}"
    START WITH 1
    INCREMENT BY 1
    MINVALUE 1
    NO CYCLE
  `);

  const existingResult = await tenantClient.query(
    `
      SELECT COALESCE(
        MAX(SUBSTRING(journal_number FROM 5)::BIGINT),
        0
      ) AS last_number
      FROM journal_entries
      WHERE journal_number ~ $1
    `,
    [`^${prefix}-[0-9]+$`],
  );

  const existingNumber = Number(existingResult.rows[0]?.last_number || 0);

  const sequenceResult = await pool.query(
    `
      SELECT last_value, is_called
      FROM public."${sequenceName}"
    `,
  );

  const sequenceRow = sequenceResult.rows[0];

  const sequenceNumber = sequenceRow.is_called
    ? Number(sequenceRow.last_value)
    : 0;

  const nextNumber = Math.max(existingNumber, sequenceNumber) + 1;

  if (!Number.isSafeInteger(nextNumber)) {
    throw new Error("VOUCHER_NUMBER_LIMIT_REACHED");
  }

  await pool.query(
    `
      SELECT setval(
        $1::regclass,
        $2,
        TRUE
      )
    `,
    [`public."${sequenceName}"`, nextNumber],
  );

  return `${prefix}-${String(nextNumber).padStart(6, "0")}`;
}

// ---------------------------------------------------------
// SHARED HELPERS (used by POST and PUT)
// ---------------------------------------------------------

function parseVoucherBody(body) {
  return {
    cashAccountId: Number(body.cashAccountId),
    counterpartAccountId: Number(body.counterpartAccountId),
    amount: Number(body.amount),
    voucherDate: String(body.date ?? "").trim(),
    referenceNumber: String(body.referenceNumber ?? "").trim(),
    description: String(body.description ?? "").trim(),
  };
}

function validateVoucherFields(fields) {
  const {
    cashAccountId,
    counterpartAccountId,
    amount,
    voucherDate,
    referenceNumber,
    description,
  } = fields;

  if (
    !Number.isInteger(cashAccountId) ||
    cashAccountId <= 0 ||
    !Number.isInteger(counterpartAccountId) ||
    counterpartAccountId <= 0
  ) {
    return "Please select valid accounts.";
  }

  if (cashAccountId === counterpartAccountId) {
    return "Cash/Bank and posting accounts must be different.";
  }

  if (!Number.isFinite(amount) || amount <= 0) {
    return "Amount must be greater than zero.";
  }

  if (amount > 999999999999) {
    return "Amount exceeds the permitted limit.";
  }

  if (!validDate(voucherDate)) {
    return "Please provide a valid voucher date.";
  }

  if (!description) {
    return "Description is required.";
  }

  if (referenceNumber.length > 100) {
    return "Reference number cannot exceed 100 characters.";
  }

  if (description.length > 1000) {
    return "Description cannot exceed 1000 characters.";
  }

  return null;
}

function checkAccounts(rows, cashAccountId, counterpartAccountId) {
  const cashAccount = rows.find(
    (account) => Number(account.account_id) === cashAccountId,
  );

  const counterpartAccount = rows.find(
    (account) => Number(account.account_id) === counterpartAccountId,
  );

  if (!cashAccount || !counterpartAccount) {
    return { message: "One or both selected accounts do not exist.", status: 404 };
  }

  if (
    !cashAccount.is_active ||
    !counterpartAccount.is_active ||
    cashAccount.is_group ||
    counterpartAccount.is_group
  ) {
    return {
      message: "Both selected accounts must be active posting accounts.",
      status: 400,
    };
  }

  if (cashAccount.is_cash_bank !== true) {
    return { message: "Select a valid Cash/Bank account.", status: 400 };
  }

  if (counterpartAccount.is_cash_bank === true) {
    return { message: "Select a non-Cash/Bank posting account.", status: 400 };
  }

  return { cashAccount, counterpartAccount };
}

async function resolveParty(client, type, body) {
  if (type !== "PAYMENT") return { partyType: null, partyId: null };

  const customerId = body.customerId ? Number(body.customerId) : null;
  const supplierId = body.supplierId ? Number(body.supplierId) : null;

  if (customerId && supplierId) {
    return { message: "Select either a customer or a supplier, not both." };
  }

  if (customerId) {
    if (!Number.isInteger(customerId) || customerId <= 0) {
      return { message: "Please select a valid customer." };
    }

    const found = await client.query(
      `SELECT 1 FROM customers
       WHERE customer_id = $1 AND is_active = TRUE AND deleted_at IS NULL`,
      [customerId],
    );

    if (!found.rowCount) {
      return { message: "Selected customer was not found." };
    }

    return { partyType: "CUSTOMER", partyId: customerId };
  }

  if (supplierId) {
    if (!Number.isInteger(supplierId) || supplierId <= 0) {
      return { message: "Please select a valid supplier." };
    }

    const found = await client.query(
      `SELECT 1 FROM suppliers
       WHERE supplier_id = $1 AND is_active = TRUE AND deleted_at IS NULL`,
      [supplierId],
    );

    if (!found.rowCount) {
      return { message: "Selected supplier was not found." };
    }

    return { partyType: "SUPPLIER", partyId: supplierId };
  }

  return { partyType: null, partyId: null };
}

async function insertVoucherLines(
  client,
  type,
  journalId,
  cashAccountId,
  counterpartAccountId,
  description,
  amount,
  referenceNumber,
  party,
) {
  // PAYMENT: debit counterpart, credit Cash/Bank.
  // RECEIPT: debit Cash/Bank, credit counterpart.
  const debitAccountId =
    type === "PAYMENT" ? counterpartAccountId : cashAccountId;
  const creditAccountId =
    type === "PAYMENT" ? cashAccountId : counterpartAccountId;

  await client.query(
    `
      INSERT INTO journal_entry_lines (
        journal_id,
        account_id,
        description,
        debit,
        credit,
        entity_name
      )
      VALUES
        ($1, $2, $3, $4, 0, $5),
        ($1, $6, $3, 0, $4, $5)
    `,
    [
      journalId,
      debitAccountId,
      description,
      amount,
      referenceNumber || null,
      creditAccountId,
    ],
  );

  if (party.partyType) {
    await client.query(
      `UPDATE journal_entry_lines
       SET party_type = $1, party_id = $2
       WHERE journal_id = $3 AND account_id = $4`,
      [party.partyType, party.partyId, journalId, counterpartAccountId],
    );
  }
}

async function recalculateBalances(client, accountIds) {
  await client.query(
    `
      UPDATE chart_of_accounts account
      SET current_balance =
        COALESCE(account.opening_balance, 0) +
        COALESCE(
          (
            SELECT SUM(line.debit - line.credit)
            FROM journal_entry_lines line
            INNER JOIN journal_entries entry
              ON entry.journal_id = line.journal_id
            WHERE line.account_id = account.account_id
              AND entry.status = 'POSTED'
          ),
          0
        ),
        updated_at = CURRENT_TIMESTAMP
      WHERE account.account_id = ANY($1::int[])
    `,
    [accountIds],
  );
}

function databaseErrorResponse(error, fallbackMessage) {
  if (error.code === "23505") {
    return response("Voucher number already exists. Please try again.", 409);
  }

  if (error.code === "23503") {
    return response("A selected account or user reference is invalid.", 400);
  }

  if (error.code === "23514") {
    return response("Voucher data violates a database constraint.", 400);
  }

  return response(fallbackMessage, 500);
}

export function createVoucherHandlers(type) {
  const permissionKey = type === "PAYMENT" ? "make_payment" : "make_receipt";

  const voucherLabel = type === "PAYMENT" ? "Payment" : "Receipt";

  const referenceType = type === "PAYMENT" ? "MAKE_PAYMENT" : "MAKE_RECEIPT";

  async function GET() {
    try {
      const authorization = await authorize(permissionKey, "view");

      if (authorization.error) {
        return authorization.error;
      }

      const db = await getTenantDb(authorization.user);

      const roleId = Number(
        authorization.user.roleId ?? authorization.user.role_id,
      );

      const [accountsResult, vouchersResult, createAllowed, updateAllowed] =
        await Promise.all([
          db.query(`
            SELECT
              account_id,
              account_code,
              account_name,
              account_type,
              is_cash_bank
            FROM chart_of_accounts
            WHERE is_active = TRUE
              AND is_group = FALSE
            ORDER BY account_code ASC
          `),

          db.query(
            `
              SELECT
                je.journal_id,
                je.journal_number,
                je.journal_date,
                je.description,
                je.status,
                je.created_at,
                (
                  SELECT COALESCE(c.customer_name, s.supplier_name)
                  FROM journal_entry_lines l
                  LEFT JOIN customers c
                    ON l.party_type = 'CUSTOMER' AND c.customer_id = l.party_id
                  LEFT JOIN suppliers s
                    ON l.party_type = 'SUPPLIER' AND s.supplier_id = l.party_id
                  WHERE l.journal_id = je.journal_id
                    AND l.party_type IN ('CUSTOMER', 'SUPPLIER')
                  LIMIT 1
                ) AS customer_name,
                (
                  SELECT l.party_type
                  FROM journal_entry_lines l
                  WHERE l.journal_id = je.journal_id
                    AND l.party_type IN ('CUSTOMER', 'SUPPLIER')
                  LIMIT 1
                ) AS party_type,
                (
                  SELECT l.party_id
                  FROM journal_entry_lines l
                  WHERE l.journal_id = je.journal_id
                    AND l.party_type IN ('CUSTOMER', 'SUPPLIER')
                  LIMIT 1
                ) AS party_id,
                COALESCE(
                  SUM(jel.debit) FILTER (WHERE jel.debit > 0),
                  0
                ) AS amount,
                MAX(
                  CASE
                    WHEN jel.debit > 0 THEN coa.account_name
                  END
                ) AS debit_account,
                MAX(
                  CASE
                    WHEN jel.credit > 0 THEN coa.account_name
                  END
                ) AS credit_account,
                MAX(
                  CASE
                    WHEN jel.debit > 0 THEN jel.account_id
                  END
                ) AS debit_account_id,
                MAX(
                  CASE
                    WHEN jel.credit > 0 THEN jel.account_id
                  END
                ) AS credit_account_id,
                MAX(jel.entity_name) AS reference_number
              FROM journal_entries je
              INNER JOIN journal_entry_lines jel
                ON jel.journal_id = je.journal_id
              LEFT JOIN chart_of_accounts coa
                ON coa.account_id = jel.account_id
              WHERE je.reference_type = $1
              GROUP BY
                je.journal_id,
                je.journal_number,
                je.journal_date,
                je.description,
                je.status,
                je.created_at
              ORDER BY je.journal_id DESC
              LIMIT 200
            `,
            [referenceType],
          ),

          hasPermission(roleId, permissionKey, "create"),
          hasPermission(roleId, permissionKey, "update"),
        ]);

      const customersResult =
        type === "PAYMENT"
          ? await db.query(`
              SELECT customer_id, customer_code, customer_name, receivable_account_id
              FROM customers
              WHERE is_active = TRUE AND deleted_at IS NULL
              ORDER BY customer_name
            `)
          : { rows: [] };

      const suppliersResult =
        type === "PAYMENT"
          ? await db.query(`
              SELECT supplier_id, supplier_code, supplier_name
              FROM suppliers
              WHERE is_active = TRUE AND deleted_at IS NULL
              ORDER BY supplier_name
            `)
          : { rows: [] };

      const accounts = accountsResult.rows;

      // edit_description = description without the " | Reference: ..." tail.
      const vouchers = vouchersResult.rows.map((voucher) => {
        const reference = voucher.reference_number || "";
        const tail = reference ? ` | Reference: ${reference}` : "";
        const fullText = voucher.description || "";

        return {
          ...voucher,
          edit_description:
            tail && fullText.endsWith(tail)
              ? fullText.slice(0, -tail.length)
              : fullText,
        };
      });

      return success({
        success: true,
        type,
        accounts,
        cashAccounts: accounts.filter(
          (account) => account.is_cash_bank === true,
        ),
        counterpartAccounts: accounts.filter(
          (account) => account.is_cash_bank !== true,
        ),
        vouchers,
        customers: customersResult.rows,
        suppliers: suppliersResult.rows,
        permissions: {
          canView: true,
          canCreate: createAllowed === true,
          canUpdate: updateAllowed === true,
        },
      });
    } catch (error) {
      console.error(`GET ${voucherLabel} vouchers error:`, error);
      return response(
        `Unable to load ${voucherLabel.toLowerCase()} vouchers.`,
        500,
      );
    }
  }

  async function POST(request) {
    let client;

    try {
      const authorization = await authorize(permissionKey, "create");

      if (authorization.error) {
        return authorization.error;
      }

      const db = await getTenantDb(authorization.user);
      const companyId = getCompanyId(authorization.user);
      const body = await request.json();

      const fields = parseVoucherBody(body);
      const fieldError = validateVoucherFields(fields);

      if (fieldError) {
        return response(fieldError);
      }

      const {
        cashAccountId,
        counterpartAccountId,
        amount,
        voucherDate,
        referenceNumber,
        description,
      } = fields;

      const userId = Number(
        authorization.user.userId ?? authorization.user.user_id,
      );

      client = await db.connect();
      await client.query("BEGIN");

      await client.query(
        `
          SELECT pg_advisory_xact_lock(
            $1::integer,
            hashtext('journal_entries')::integer
          )
        `,
        [companyId],
      );

      const accountResult = await client.query(
        `
          SELECT
            account_id,
            account_code,
            account_name,
            account_type,
            is_active,
            is_group,
            is_cash_bank
          FROM chart_of_accounts
          WHERE account_id = ANY($1::int[])
          ORDER BY account_id
          FOR UPDATE
        `,
        [[cashAccountId, counterpartAccountId]],
      );

      const checked = checkAccounts(
        accountResult.rows,
        cashAccountId,
        counterpartAccountId,
      );

      if (checked.message) {
        await client.query("ROLLBACK");
        return response(checked.message, checked.status);
      }

      const party = await resolveParty(client, type, body);

      if (party.message) {
        await client.query("ROLLBACK");
        return response(party.message);
      }

      const voucherNumber = await getNextVoucherNumber(type, companyId, client);

      const fullDescription = referenceNumber
        ? `${description} | Reference: ${referenceNumber}`
        : description;

      const journalResult = await client.query(
        `
          INSERT INTO journal_entries (
            journal_number,
            journal_date,
            reference_type,
            reference_id,
            description,
            status,
            created_by,
            created_at,
            updated_at
          )
          VALUES (
            $1, $2, $3, NULL, $4, 'POSTED', $5,
            CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          )
          RETURNING journal_id, journal_number, journal_date, status
        `,
        [
          voucherNumber,
          voucherDate,
          referenceType,
          fullDescription,
          Number.isInteger(userId) && userId > 0 ? userId : null,
        ],
      );

      const journal = journalResult.rows[0];

      await insertVoucherLines(
        client,
        type,
        journal.journal_id,
        cashAccountId,
        counterpartAccountId,
        fullDescription,
        amount,
        referenceNumber,
        party,
      );

      await recalculateBalances(client, [cashAccountId, counterpartAccountId]);

      await client.query("COMMIT");

      return success(
        {
          success: true,
          message: `${voucherLabel} voucher created successfully.`,
          voucher: {
            ...journal,
            amount,
            description: fullDescription,
            cashAccount: checked.cashAccount.account_name,
            counterpartAccount: checked.counterpartAccount.account_name,
          },
        },
        201,
      );
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Voucher rollback error:", rollbackError);
        }
      }

      console.error(`POST ${voucherLabel} voucher error:`, error);

      return databaseErrorResponse(
        error,
        `Unable to create ${voucherLabel.toLowerCase()} voucher.`,
      );
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  async function PUT(request) {
    let client;

    try {
      const authorization = await authorize(permissionKey, "update");

      if (authorization.error) {
        return authorization.error;
      }

      const db = await getTenantDb(authorization.user);
      const companyId = getCompanyId(authorization.user);
      const body = await request.json();

      const journalId = Number(body.journalId);

      if (!Number.isInteger(journalId) || journalId <= 0) {
        return response("A valid voucher is required.");
      }

      const fields = parseVoucherBody(body);
      const fieldError = validateVoucherFields(fields);

      if (fieldError) {
        return response(fieldError);
      }

      const {
        cashAccountId,
        counterpartAccountId,
        amount,
        voucherDate,
        referenceNumber,
        description,
      } = fields;

      client = await db.connect();
      await client.query("BEGIN");

      await client.query(
        `
          SELECT pg_advisory_xact_lock(
            $1::integer,
            hashtext('journal_entries')::integer
          )
        `,
        [companyId],
      );

      const journalResult = await client.query(
        `
          SELECT journal_id, journal_number, status
          FROM journal_entries
          WHERE journal_id = $1 AND reference_type = $2
          FOR UPDATE
        `,
        [journalId, referenceType],
      );

      if (journalResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return response(`${voucherLabel} voucher not found.`, 404);
      }

      const journal = journalResult.rows[0];

      if (journal.status !== "POSTED") {
        await client.query("ROLLBACK");
        return response("Only posted vouchers can be edited.");
      }

      // Accounts used by the OLD entry also need their balance fixed.
      const oldLines = await client.query(
        `SELECT DISTINCT account_id
         FROM journal_entry_lines
         WHERE journal_id = $1`,
        [journalId],
      );

      const allAccountIds = [
        ...new Set([
          cashAccountId,
          counterpartAccountId,
          ...oldLines.rows.map((row) => Number(row.account_id)),
        ]),
      ];

      const accountResult = await client.query(
        `
          SELECT
            account_id,
            account_code,
            account_name,
            account_type,
            is_active,
            is_group,
            is_cash_bank
          FROM chart_of_accounts
          WHERE account_id = ANY($1::int[])
          ORDER BY account_id
          FOR UPDATE
        `,
        [allAccountIds],
      );

      const checked = checkAccounts(
        accountResult.rows,
        cashAccountId,
        counterpartAccountId,
      );

      if (checked.message) {
        await client.query("ROLLBACK");
        return response(checked.message, checked.status);
      }

      const party = await resolveParty(client, type, body);

      if (party.message) {
        await client.query("ROLLBACK");
        return response(party.message);
      }

      const fullDescription = referenceNumber
        ? `${description} | Reference: ${referenceNumber}`
        : description;

      await client.query(
        `
          UPDATE journal_entries
          SET journal_date = $1,
              description = $2,
              updated_at = CURRENT_TIMESTAMP
          WHERE journal_id = $3
        `,
        [voucherDate, fullDescription, journalId],
      );

      await client.query(
        `DELETE FROM journal_entry_lines WHERE journal_id = $1`,
        [journalId],
      );

      await insertVoucherLines(
        client,
        type,
        journalId,
        cashAccountId,
        counterpartAccountId,
        fullDescription,
        amount,
        referenceNumber,
        party,
      );

      await recalculateBalances(client, allAccountIds);

      await client.query("COMMIT");

      return success({
        success: true,
        message: `${voucherLabel} voucher updated successfully.`,
        voucher: {
          journal_id: journalId,
          journal_number: journal.journal_number,
          journal_date: voucherDate,
          amount,
          description: fullDescription,
        },
      });
    } catch (error) {
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Voucher rollback error:", rollbackError);
        }
      }

      console.error(`PUT ${voucherLabel} voucher error:`, error);

      return databaseErrorResponse(
        error,
        `Unable to update ${voucherLabel.toLowerCase()} voucher.`,
      );
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  return { GET, POST, PUT };
}