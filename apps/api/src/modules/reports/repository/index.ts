import { getContext } from "../../../shared/context/index.js";
import { connection } from "../../../shared/db/index.js";

export async function getBudgetReport(month: string) {
  const { userId } = getContext();
  const result = await connection().query(
    "WITH effective AS (SELECT DISTINCT ON (b.category_id) b.category_id, b.limit_minor FROM budgets b WHERE b.user_id = $1 AND b.month <= $2 ORDER BY b.category_id, b.month DESC), spent AS (SELECT t.category_id, COALESCE(SUM(t.amount_minor), 0)::BIGINT AS spent_minor FROM transactions t WHERE t.user_id = $1 AND t.type = 'expense' AND to_char(t.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM') = $2 GROUP BY t.category_id) SELECT c.id AS category_id, c.name AS category_name, e.limit_minor, COALESCE(s.spent_minor, 0)::BIGINT AS spent_minor FROM categories c LEFT JOIN effective e ON e.category_id = c.id LEFT JOIN spent s ON s.category_id = c.id WHERE c.user_id = $1 ORDER BY c.created_at ASC",
    [userId, month],
  );
  return result.rows.map((row) => {
    const limitMinor = row.limit_minor == null ? null : Number(row.limit_minor);
    const spentMinor = Number(row.spent_minor);
    return {
      categoryId: String(row.category_id),
      categoryName: String(row.category_name),
      limitMinor,
      spentMinor,
      remainingMinor: limitMinor === null ? null : limitMinor - spentMinor,
    };
  });
}
