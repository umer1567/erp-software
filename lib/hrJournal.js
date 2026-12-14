// lib/hrJournal.js

export async function getAccountId(client, name, type = "ASSET") {
  const r = await client.query(
    `SELECT account_id FROM chart_of_accounts
     WHERE LOWER(account_name) = LOWER($1) LIMIT 1`,
    [name]
  );
  if (r.rows[0]) return r.rows[0].account_id;

  const code = "HR-" + Date.now().toString().slice(-8);
  const c = await client.query(
    `INSERT INTO chart_of_accounts
       (account_code, account_name, account_type, opening_balance, current_balance, is_active, is_group, is_cash_bank)
     VALUES ($1, $2, $3, 0, 0, true, false, $4)
     RETURNING account_id`,
    [code, name, type, name.toLowerCase() === "cash"]
  );
  return c.rows[0].account_id;
}

export async function createJournal(client, { date, description, referenceType, referenceNumber, lines }) {
  const dr = lines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const cr = lines.reduce((s, l) => s + Number(l.credit || 0), 0);
  if (Math.abs(dr - cr) > 0.005) {
    throw new Error(`JV balanced nahi hai: Debit ${dr}, Credit ${cr}`);
  }

  const n = await client.query(`SELECT COALESCE(MAX(journal_id), 0) + 1 AS next FROM journal_entries`);
  const journalNumber = "JV-" + String(n.rows[0].next).padStart(6, "0");

  const h = await client.query(
    `INSERT INTO journal_entries
       (journal_number, journal_date, reference_type, description, status, reference_number)
     VALUES ($1, $2, $3, $4, 'POSTED', $5)
     RETURNING journal_id`,
    [journalNumber, date, referenceType || "HR", description, referenceNumber || null]
  );
  const journalId = h.rows[0].journal_id;

  for (const l of lines) {
    await client.query(
      `INSERT INTO journal_entry_lines
         (journal_id, account_id, description, debit, credit, party_type, party_id, employee_id, entity_name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        journalId,
        l.account_id,
        l.description || null,
        l.debit || 0,
        l.credit || 0,
        l.employee_id ? "EMPLOYEE" : null,
        l.employee_id || null,
        l.employee_id || null,
        l.entity_name || null,
      ]
    );
  }
  return journalId;
}