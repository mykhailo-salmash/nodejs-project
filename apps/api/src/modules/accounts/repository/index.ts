import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { connection } from "../../../shared/db/index.js";
import { AppError, notFound } from "../../../shared/errors/index.js";

export type Account = {
  id: string;
  userId: string;
  name: string;
  balanceMinor: number;
  createdAt: string;
};

function mapAccount(row: Record<string, unknown>): Account {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    name: String(row.name),
    balanceMinor: Number(row.balance_minor),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function listAccounts(): Promise<Account[]> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, balance_minor, created_at FROM accounts WHERE user_id = $1 ORDER BY created_at ASC",
    [userId],
  );
  return result.rows.map(mapAccount);
}

export async function findAccountById(
  id: string,
): Promise<Account | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, balance_minor, created_at FROM accounts WHERE id = $1 AND user_id = $2",
    [id, userId],
  );
  return result.rows[0] ? mapAccount(result.rows[0]) : undefined;
}

export async function findAccountByName(
  name: string,
): Promise<Account | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT id, user_id, name, balance_minor, created_at FROM accounts WHERE user_id = $1 AND name = $2",
    [userId, name],
  );
  return result.rows[0] ? mapAccount(result.rows[0]) : undefined;
}

export async function createAccount(name: string): Promise<Account> {
  const { userId } = getContext();
  const id = randomUUID();
  const result = await connection().query(
    "INSERT INTO accounts (id, user_id, name, balance_minor) VALUES ($1, $2, $3, 0) RETURNING id, user_id, name, balance_minor, created_at",
    [id, userId, name],
  );
  return mapAccount(result.rows[0]);
}

export async function changeAccountBalance(
  accountId: string,
  delta: number,
): Promise<Account> {
  const account = await findAccountById(accountId);
  if (!account) throw notFound("Account");
  const result = await connection().query(
    "UPDATE accounts SET balance_minor = balance_minor + $1 WHERE id = $2 AND user_id = $3 AND balance_minor + $1 >= 0 RETURNING id, user_id, name, balance_minor, created_at",
    [delta, accountId, getContext().userId],
  );
  if (!result.rows[0])
    throw new AppError("INSUFFICIENT_FUNDS", 422, "Insufficient funds");
  return mapAccount(result.rows[0]);
}
