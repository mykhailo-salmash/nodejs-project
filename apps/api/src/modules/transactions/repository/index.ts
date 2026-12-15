import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { connection } from "../../../shared/db/index.js";

export type Transaction = {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: "income" | "expense";
  amountMinor: number;
  occurredAt: string;
  createdAt: string;
};

function mapTransaction(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    accountId: String(row.account_id),
    categoryId: row.category_id == null ? null : String(row.category_id),
    type: row.type as "income" | "expense",
    amountMinor: Number(row.amount_minor),
    occurredAt: new Date(String(row.occurred_at)).toISOString(),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function lockAccount(accountId: string) {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, balance_minor, created_at FROM accounts WHERE id = $1 AND user_id = $2 FOR UPDATE",
    [accountId, userId],
  );
  return result.rows[0]
    ? {
        id: String(result.rows[0].id),
        balanceMinor: Number(result.rows[0].balance_minor),
        name: String(result.rows[0].name),
      }
    : undefined;
}

export async function lockCategory(categoryId: string) {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, created_at FROM categories WHERE id = $1 AND user_id = $2 FOR UPDATE",
    [categoryId, userId],
  );
  return result.rows[0]
    ? { id: String(result.rows[0].id), name: String(result.rows[0].name) }
    : undefined;
}

export async function createTransaction(
  input: Omit<Transaction, "id" | "userId" | "createdAt">,
): Promise<Transaction> {
  const { userId } = getContext();
  const id = randomUUID();
  const result = await connection().query(
    "INSERT INTO transactions (id, user_id, account_id, category_id, type, amount_minor, occurred_at) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, user_id, account_id, category_id, type, amount_minor, occurred_at, created_at",
    [
      id,
      userId,
      input.accountId,
      input.categoryId,
      input.type,
      input.amountMinor,
      input.occurredAt,
    ],
  );
  return mapTransaction(result.rows[0]);
}

export async function listTransactions(filter: {
  accountId?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  month?: string;
}): Promise<Transaction[]> {
  const { userId } = getContext();
  const values = [
    userId,
    filter.accountId ?? null,
    filter.categoryId ?? null,
    filter.month ?? null,
    filter.from ?? null,
    filter.to ?? null,
  ];
  const result = await connection().query(
    "SELECT t.id, t.user_id, t.account_id, t.category_id, t.type, t.amount_minor, t.occurred_at, t.created_at FROM transactions t JOIN accounts a ON a.id = t.account_id AND a.user_id = t.user_id LEFT JOIN categories c ON c.id = t.category_id AND c.user_id = t.user_id WHERE t.user_id = $1 AND ($2::uuid IS NULL OR t.account_id = $2) AND ($3::uuid IS NULL OR t.category_id = $3) AND ($4::varchar IS NULL OR to_char(t.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM') = $4) AND ($5::timestamptz IS NULL OR t.occurred_at >= $5) AND ($6::timestamptz IS NULL OR t.occurred_at < $6) ORDER BY t.occurred_at DESC, t.created_at DESC",
    values,
  );
  return result.rows.map(mapTransaction);
}

export async function spentInMonth(
  categoryId: string,
  month: string,
): Promise<number> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT COALESCE(SUM(amount_minor), 0)::BIGINT AS spent FROM transactions WHERE user_id = $1 AND category_id = $2 AND type = 'expense' AND to_char(occurred_at AT TIME ZONE 'UTC', 'YYYY-MM') = $3",
    [userId, categoryId, month],
  );
  return Number(result.rows[0].spent);
}
