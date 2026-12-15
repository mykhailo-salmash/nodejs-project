import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { connection } from "../../../shared/db/index.js";

export type Budget = {
  id: string;
  userId: string;
  categoryId: string;
  month: string;
  limitMinor: number;
  createdAt: string;
};

function mapBudget(row: Record<string, unknown>): Budget {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    categoryId: String(row.category_id),
    month: String(row.month),
    limitMinor: Number(row.limit_minor),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function getBudget(
  categoryId: string,
  month: string,
): Promise<Budget | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, category_id, month, limit_minor, created_at FROM budgets WHERE user_id = $1 AND category_id = $2 AND month = $3",
    [userId, categoryId, month],
  );
  return result.rows[0] ? mapBudget(result.rows[0]) : undefined;
}

export async function effectiveLimit(
  categoryId: string,
  month: string,
): Promise<Budget | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, category_id, month, limit_minor, created_at FROM budgets WHERE user_id = $1 AND category_id = $2 AND month <= $3 ORDER BY month DESC LIMIT 1",
    [userId, categoryId, month],
  );
  return result.rows[0] ? mapBudget(result.rows[0]) : undefined;
}

export async function upsertBudget(
  categoryId: string,
  month: string,
  limitMinor: number,
): Promise<Budget> {
  const { userId } = getContext();
  const id = randomUUID();
  const result = await connection().query(
    "INSERT INTO budgets (id, user_id, category_id, month, limit_minor) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, category_id, month) DO UPDATE SET limit_minor = EXCLUDED.limit_minor RETURNING id, user_id, category_id, month, limit_minor, created_at",
    [id, userId, categoryId, month, limitMinor],
  );
  return mapBudget(result.rows[0]);
}

export async function lazyBudget(
  categoryId: string,
  month: string,
  limitMinor: number,
): Promise<Budget> {
  const existing = await getBudget(categoryId, month);
  if (existing) return existing;
  const { userId } = getContext();
  const id = randomUUID();
  await connection().query(
    "INSERT INTO budgets (id, user_id, category_id, month, limit_minor) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, category_id, month) DO NOTHING",
    [id, userId, categoryId, month, limitMinor],
  );
  const locked = await connection().query(
    "SELECT id, user_id, category_id, month, limit_minor, created_at FROM budgets WHERE user_id = $1 AND category_id = $2 AND month = $3 FOR UPDATE",
    [userId, categoryId, month],
  );
  return mapBudget(locked.rows[0]);
}
