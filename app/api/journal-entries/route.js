import { NextResponse } from "next/server";
import { getTenantContext, unauthorizedResponse } from "@/lib/tenant";

// =====================================================
// GET JOURNAL ENTRIES
//
// GET /api/journal-entries
// GET /api/journal-entries?id=1
// =====================================================

export async function GET(request) {
  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    // ===================================================
    // GET SINGLE JOURNAL
    // ===================================================

    if (id) {
      const journalId = Number(id);

      if (!Number.isInteger(journalId) || journalId <= 0) {
        return NextResponse.json(
          { success: false, message: "Invalid journal ID." },
          { status: 400 }
        );
      }

      const journalResult = await db.query(
        `
        SELECT
          j.journal_id,
          j.journal_number,
          j.journal_date,
          j.description,
          j.reference_type,
          j.reference_id,
          j.status,
          j.created_at,

          COALESCE(SUM(ji.debit), 0) AS total_debit,
          COALESCE(SUM(ji.credit), 0) AS total_credit

        FROM journal_entries j

        LEFT JOIN journal_entry_lines ji
          ON ji.journal_id = j.journal_id

        WHERE j.journal_id = $1

        GROUP BY j.journal_id
        `,
        [journalId]
      );

      if (journalResult.rows.length === 0) {
        return NextResponse.json(
          { success: false, message: "Journal entry not found." },
          { status: 404 }
        );
      }

      // =================================================
      // GET JOURNAL LINES
      // =================================================

      const linesResult = await db.query(
        `
        SELECT
          ji.journal_line_id,
          ji.journal_id,

          ji.entity_name,
          ji.party_type,
          ji.party_id,
          COALESCE(c.customer_name, s.supplier_name, ji.entity_name) AS party_name,

          ji.account_id,
          ji.description,
          ji.debit,
          ji.credit,

          a.account_code,
          a.account_name

        FROM journal_entry_lines ji

        INNER JOIN chart_of_accounts a
          ON a.account_id = ji.account_id

        LEFT JOIN customers c
          ON ji.party_type = 'CUSTOMER' AND c.customer_id = ji.party_id

        LEFT JOIN suppliers s
          ON ji.party_type = 'SUPPLIER' AND s.supplier_id = ji.party_id

        WHERE ji.journal_id = $1

        ORDER BY ji.journal_line_id ASC
        `,
        [journalId]
      );

      return NextResponse.json({
        success: true,
        journal: journalResult.rows[0],
        lines: linesResult.rows,
      });
    }

    // ===================================================
    // GET ALL JOURNALS
    // ===================================================

    const result = await db.query(`
      SELECT
        j.journal_id,
        j.journal_number,
        j.journal_date,
        j.description,
        j.reference_type,
        j.reference_id,
        j.status,
        j.created_at,

        COALESCE(SUM(ji.debit), 0) AS total_debit,
        COALESCE(SUM(ji.credit), 0) AS total_credit

      FROM journal_entries j

      LEFT JOIN journal_entry_lines ji
        ON ji.journal_id = j.journal_id

      GROUP BY j.journal_id

      ORDER BY j.journal_id DESC
    `);

    return NextResponse.json({
      success: true,
      journals: result.rows,
    });
  } catch (error) {
    console.error("JOURNAL GET ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load journal entries.",
        error: error.message,
      },
      { status: 500 }
    );
  }
}

// =====================================================
// CREATE JOURNAL
// POST /api/journal-entries
// =====================================================

export async function POST(request) {
  let client;

  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;
    client = await db.connect();
    const body = await request.json();

    const { journalNumber, journalDate, description, items } = body;

    // ===================================================
    // VALIDATE LINES
    // ===================================================

    if (!items || !Array.isArray(items) || items.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message: "At least two journal lines are required.",
        },
        { status: 400 }
      );
    }

    let totalDebit = 0;
    let totalCredit = 0;

    for (const item of items) {
      const debit = Number(item.debit) || 0;
      const credit = Number(item.credit) || 0;

      if (!item.partyKey && !item.accountId) {
        throw new Error(
          "Every journal line requires a customer, supplier or account."
        );
      }

      if (debit > 0 && credit > 0) {
        throw new Error(
          "A journal line cannot contain both debit and credit."
        );
      }

      if (debit <= 0 && credit <= 0) {
        throw new Error(
          "Every journal line must have a debit or credit amount."
        );
      }

      totalDebit += debit;
      totalCredit += credit;
    }

    // ===================================================
    // CHECK BALANCE
    // ===================================================

    if (Math.abs(totalDebit - totalCredit) > 1) {
      throw new Error(
        `Journal is not balanced. Debit: ${totalDebit.toFixed(
          2
        )}, Credit: ${totalCredit.toFixed(2)}`
      );
    }

    await client.query("BEGIN");

    // Resolve party / account for every line (server decides the account)
    const lines = await resolveLines(client, items);

    // ===================================================
    // JOURNAL NUMBER
    // ===================================================

    let finalJournalNumber = journalNumber?.trim();

    if (!finalJournalNumber) {
      finalJournalNumber = `JV-${Date.now()}`;
    }

    // ===================================================
    // CHECK DUPLICATE NUMBER
    // ===================================================

    const existing = await client.query(
      `
      SELECT journal_id
      FROM journal_entries
      WHERE journal_number = $1
      `,
      [finalJournalNumber]
    );

    if (existing.rows.length > 0) {
      throw new Error("Journal number already exists.");
    }

    // ===================================================
    // CREATE JOURNAL
    // Manual journals always have reference_type = NULL
    // ===================================================

    const journalResult = await client.query(
      `
      INSERT INTO journal_entries (
        journal_number,
        journal_date,
        description,
        reference_type,
        reference_id,
        status
      )
      VALUES (
        $1,
        COALESCE($2::DATE, CURRENT_DATE),
        $3,
        $4,
        $5,
        'POSTED'
      )
      RETURNING *
      `,
      [
        finalJournalNumber,
        journalDate || null,
        description || null,
        null, // reference_type
        null, // reference_id
      ]
    );

    const journal = journalResult.rows[0];

    // ===================================================
    // INSERT JOURNAL LINES
    // ===================================================

    for (const line of lines) {
      await client.query(
        `
        INSERT INTO journal_entry_lines (
          journal_id,
          entity_name,
          account_id,
          description,
          debit,
          credit,
          party_type,
          party_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `,
        [
          journal.journal_id,
          line.entityName,
          line.accountId,
          line.description,
          line.debit,
          line.credit,
          line.partyType,
          line.partyId,
        ]
      );
    }

    // ===================================================
    // RECALCULATE ACCOUNT BALANCES
    // ===================================================

    await client.query(
      `
      UPDATE chart_of_accounts a
      SET
        current_balance =
          a.opening_balance +
          COALESCE(
            (
              SELECT SUM(ji.debit - ji.credit)
              FROM journal_entry_lines ji
              INNER JOIN journal_entries j
                ON j.journal_id = ji.journal_id
              WHERE ji.account_id = a.account_id
                AND j.status = 'POSTED'
            ),
            0
          ),
        updated_at = CURRENT_TIMESTAMP
      `
    );

    await client.query("COMMIT");

    return NextResponse.json(
      {
        success: true,
        message: "Journal entry created successfully.",
        journal,
      },
      { status: 201 }
    );
  } catch (error) {
    try {
      await client?.query("ROLLBACK");
    } catch {}

    console.error("JOURNAL POST ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to create journal entry.",
      },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

// =====================================================
// UPDATE JOURNAL
// PUT /api/journal-entries
// =====================================================

export async function PUT(request) {
  let client;

  try {
    const tenant = await getTenantContext();
    if (!tenant) return unauthorizedResponse();
    const { db } = tenant;
    client = await db.connect();
    const body = await request.json();

    const journalId = Number(body.journalId);

    const { journalNumber, journalDate, description, items } = body;

    // ===================================================
    // VALIDATE JOURNAL ID
    // ===================================================

    if (!Number.isInteger(journalId) || journalId <= 0) {
      return NextResponse.json(
        { success: false, message: "Invalid journal ID." },
        { status: 400 }
      );
    }

    // ===================================================
    // VALIDATE ITEMS
    // ===================================================

    if (!items || !Array.isArray(items) || items.length < 2) {
      return NextResponse.json(
        {
          success: false,
          message: "At least two journal lines are required.",
        },
        { status: 400 }
      );
    }

    let totalDebit = 0;
    let totalCredit = 0;

    for (const item of items) {
      const debit = Number(item.debit) || 0;
      const credit = Number(item.credit) || 0;

      if (!item.partyKey && !item.accountId) {
        throw new Error(
          "Every journal line requires a customer, supplier or account."
        );
      }

      if (debit > 0 && credit > 0) {
        throw new Error(
          "A journal line cannot contain both debit and credit."
        );
      }

      if (debit <= 0 && credit <= 0) {
        throw new Error(
          "Every journal line must have a debit or credit amount."
        );
      }

      totalDebit += debit;
      totalCredit += credit;
    }

    // ===================================================
    // CHECK BALANCE
    // ===================================================

    if (Math.abs(totalDebit - totalCredit) > 1) {
      throw new Error(
        `Journal is not balanced. Debit: ${totalDebit.toFixed(
          2
        )}, Credit: ${totalCredit.toFixed(2)}`
      );
    }

    await client.query("BEGIN");

    // ===================================================
    // CHECK JOURNAL
    // ===================================================

    const existingJournal = await client.query(
      `
      SELECT *
      FROM journal_entries
      WHERE journal_id = $1
      FOR UPDATE
      `,
      [journalId]
    );

    if (existingJournal.rows.length === 0) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        { success: false, message: "Journal entry not found." },
        { status: 404 }
      );
    }

    // Journals created by other modules cannot be edited here
    if (existingJournal.rows[0].reference_type) {
      await client.query("ROLLBACK");

      return NextResponse.json(
        {
          success: false,
          message:
            "This journal was created by another module and cannot be edited here.",
        },
        { status: 403 }
      );
    }

    const lines = await resolveLines(client, items);

    // ===================================================
    // CHECK DUPLICATE JOURNAL NUMBER
    // ===================================================

    const finalJournalNumber =
      journalNumber?.trim() || existingJournal.rows[0].journal_number;

    const duplicate = await client.query(
      `
      SELECT journal_id
      FROM journal_entries
      WHERE journal_number = $1
        AND journal_id <> $2
      LIMIT 1
      `,
      [finalJournalNumber, journalId]
    );

    if (duplicate.rows.length > 0) {
      throw new Error("Journal number already exists.");
    }

    // ===================================================
    // UPDATE JOURNAL HEADER
    // reference_type / reference_id are NOT touched
    // ===================================================

    const journalResult = await client.query(
      `
      UPDATE journal_entries
      SET
        journal_number = $1,
        journal_date = COALESCE($2::DATE, CURRENT_DATE),
        description = $3,
        status = 'POSTED',
        updated_at = CURRENT_TIMESTAMP
      WHERE journal_id = $4
      RETURNING *
      `,
      [finalJournalNumber, journalDate || null, description || null, journalId]
    );

    const journal = journalResult.rows[0];

    // ===================================================
    // DELETE OLD LINES
    // ===================================================

    await client.query(
      `
      DELETE FROM journal_entry_lines
      WHERE journal_id = $1
      `,
      [journalId]
    );

    // ===================================================
    // INSERT UPDATED JOURNAL LINES
    // ===================================================

    for (const line of lines) {
      await client.query(
        `
        INSERT INTO journal_entry_lines (
          journal_id,
          entity_name,
          account_id,
          description,
          debit,
          credit,
          party_type,
          party_id
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `,
        [
          journalId,
          line.entityName,
          line.accountId,
          line.description,
          line.debit,
          line.credit,
          line.partyType,
          line.partyId,
        ]
      );
    }

    // ===================================================
    // RECALCULATE ALL ACCOUNT BALANCES
    // ===================================================

    await client.query(
      `
      UPDATE chart_of_accounts a
      SET
        current_balance =
          a.opening_balance +
          COALESCE(
            (
              SELECT SUM(ji.debit - ji.credit)
              FROM journal_entry_lines ji
              INNER JOIN journal_entries j
                ON j.journal_id = ji.journal_id
              WHERE ji.account_id = a.account_id
                AND j.status = 'POSTED'
            ),
            0
          ),
        updated_at = CURRENT_TIMESTAMP
      `
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message: "Journal entry updated successfully.",
      journal,
    });
  } catch (error) {
    try {
      await client?.query("ROLLBACK");
    } catch {}

    console.error("JOURNAL PUT ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to update journal entry.",
      },
      { status: 500 }
    );
  } finally {
    client?.release();
  }
}

// =====================================================
// VALIDATE POSTING ACCOUNTS
// =====================================================

async function validatePostingAccounts(client, items) {
  const accountIds = [
    ...new Set(items.map((item) => Number(item.accountId))),
  ];

  if (accountIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new Error("One or more account IDs are invalid.");
  }

  const result = await client.query(
    `
      SELECT
        a.account_id,
        a.account_code,
        a.account_name,
        a.account_type,
        a.is_group,
        a.is_active,
        EXISTS (
          SELECT 1
          FROM chart_of_accounts child
          WHERE child.parent_account_id = a.account_id
        ) AS has_children
      FROM chart_of_accounts a
      WHERE a.account_id = ANY($1::int[])
    `,
    [accountIds]
  );

  const accounts = new Map(
    result.rows.map((account) => [Number(account.account_id), account])
  );

  for (const accountId of accountIds) {
    const account = accounts.get(accountId);

    if (!account) {
      throw new Error(`Account ID ${accountId} does not exist.`);
    }

    if (!account.is_active) {
      throw new Error(
        `Account "${account.account_name}" is inactive and cannot receive transactions.`
      );
    }

    if (account.is_group || account.has_children) {
      throw new Error(
        `Account "${account.account_name}" is a summary account. Select its final-level child account instead.`
      );
    }
  }

  return accounts;
}

// =====================================================
// RESOLVE LINES
//
// Client sends only the user's choice (partyKey):
//   C:id = customer, S:id = supplier, A:id = plain account
// The server decides the account and party fields.
// Old page sending only accountId is treated as A:accountId.
// =====================================================

async function resolveLines(client, items) {
  const codeCache = new Map();

  async function accountIdByCode(code) {
    if (codeCache.has(code)) return codeCache.get(code);

    const result = await client.query(
      `SELECT account_id FROM chart_of_accounts WHERE account_code = $1 LIMIT 1`,
      [code]
    );

    if (result.rows.length === 0) {
      throw new Error(`Account ${code} was not found in the Chart of Accounts.`);
    }

    codeCache.set(code, result.rows[0].account_id);
    return result.rows[0].account_id;
  }

  const lines = [];

  for (const item of items) {
    const key = item.partyKey || (item.accountId ? `A:${item.accountId}` : "");

    const [prefix, rawId] = String(key).split(":");
    const id = Number(rawId);

    if (!["C", "S", "A"].includes(prefix) || !Number.isInteger(id) || id <= 0) {
      throw new Error(
        "Every journal line requires a customer, supplier or account."
      );
    }

    let accountId;
    let partyType = null;
    let partyId = null;
    let entityName = null;

    if (prefix === "C") {
      const result = await client.query(
        `SELECT customer_id, customer_name, receivable_account_id
         FROM customers WHERE customer_id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        throw new Error("Selected customer was not found.");
      }

      const customer = result.rows[0];
      accountId =
        customer.receivable_account_id || (await accountIdByCode("1200"));
      partyType = "CUSTOMER";
      partyId = id;
      entityName = customer.customer_name;
    } else if (prefix === "S") {
      const result = await client.query(
        `SELECT supplier_id, supplier_name
         FROM suppliers WHERE supplier_id = $1`,
        [id]
      );

      if (result.rows.length === 0) {
        throw new Error("Selected supplier was not found.");
      }

      accountId = await accountIdByCode("2100");
      partyType = "SUPPLIER";
      partyId = id;
      entityName = result.rows[0].supplier_name;
    } else {
      accountId = id;
      // Old page may still send a typed entity name for plain accounts
      entityName = item.entityName?.trim() || null;
    }

    lines.push({
      accountId,
      partyType,
      partyId,
      entityName,
      description: item.description?.trim() || null,
      debit: Number(item.debit) || 0,
      credit: Number(item.credit) || 0,
    });
  }

  await validatePostingAccounts(client, lines);

  return lines;
}