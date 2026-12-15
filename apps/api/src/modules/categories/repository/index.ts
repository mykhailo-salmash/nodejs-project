import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { connection } from "../../../shared/db/index.js";

export type Category = {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
};

function mapCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function listCategories(): Promise<Category[]> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, created_at FROM categories WHERE user_id = $1 ORDER BY created_at ASC",
    [userId],
  );
  return result.rows.map(mapCategory);
}

export async function findCategoryById(
  id: string,
): Promise<Category | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, created_at FROM categories WHERE id = $1 AND user_id = $2",
    [id, userId],
  );
  return result.rows[0] ? mapCategory(result.rows[0]) : undefined;
}

export async function findCategoryByName(
  name: string,
): Promise<Category | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, created_at FROM categories WHERE user_id = $1 AND name = $2",
    [userId, name],
  );
  return result.rows[0] ? mapCategory(result.rows[0]) : undefined;
}

export async function createCategory(name: string): Promise<Category> {
  const { userId } = getContext();
  const id = randomUUID();
  const result = await connection().query(
    "INSERT INTO categories (id, user_id, name) VALUES ($1, $2, $3) RETURNING id, user_id, name, created_at",
    [id, userId, name],
  );
  return mapCategory(result.rows[0]);
}
