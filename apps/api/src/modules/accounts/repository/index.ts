import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { type Account, store } from "../../../shared/db/in-memory.js";
import { AppError, notFound } from "../../../shared/errors/index.js";

export function listAccounts(): Account[] {
  const { userId } = getContext();
  return [...store.accounts.values()]
    .filter((account) => account.userId === userId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function findAccountById(id: string): Account | undefined {
  const { userId } = getContext();
  const account = store.accounts.get(id);
  return account?.userId === userId ? account : undefined;
}

export function findAccountByName(name: string): Account | undefined {
  const { userId } = getContext();
  return [...store.accounts.values()].find(
    (account) => account.userId === userId && account.name === name,
  );
}

export function createAccount(name: string): Account {
  const { userId } = getContext();
  const account: Account = {
    id: randomUUID(),
    userId,
    name,
    balanceMinor: 0,
    createdAt: new Date().toISOString(),
  };
  store.accounts.set(account.id, account);
  return account;
}

export function changeAccountBalance(
  accountId: string,
  delta: number,
): Account {
  const account = findAccountById(accountId);
  if (!account) throw notFound("Account");
  const next = account.balanceMinor + delta;
  if (next < 0)
    throw new AppError("INSUFFICIENT_FUNDS", 422, "Insufficient funds");
  account.balanceMinor = next;
  return account;
}
