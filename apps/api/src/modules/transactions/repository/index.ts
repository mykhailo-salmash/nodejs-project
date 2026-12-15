import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { store, type Transaction } from "../../../shared/db/in-memory.js";

export function createTransaction(
  input: Omit<Transaction, "id" | "userId" | "createdAt">,
): Transaction {
  const { userId } = getContext();
  const transaction: Transaction = {
    ...input,
    id: randomUUID(),
    userId,
    createdAt: new Date().toISOString(),
  };
  store.transactions.set(transaction.id, transaction);
  return transaction;
}

export function listTransactions(filter: {
  accountId?: string;
  categoryId?: string;
  from?: string;
  to?: string;
  month?: string;
}): Transaction[] {
  const { userId } = getContext();
  return [...store.transactions.values()]
    .filter((transaction) => {
      if (transaction.userId !== userId) return false;
      if (filter.accountId && transaction.accountId !== filter.accountId)
        return false;
      if (filter.categoryId && transaction.categoryId !== filter.categoryId)
        return false;
      if (filter.month && transaction.occurredAt.slice(0, 7) !== filter.month)
        return false;
      if (filter.from && transaction.occurredAt < filter.from) return false;
      if (filter.to && transaction.occurredAt >= filter.to) return false;
      return true;
    })
    .sort(
      (a, b) =>
        b.occurredAt.localeCompare(a.occurredAt) ||
        b.createdAt.localeCompare(a.createdAt),
    );
}

export function spentInMonth(categoryId: string, month: string): number {
  const { userId } = getContext();
  return [...store.transactions.values()].reduce((sum, transaction) => {
    if (
      transaction.userId === userId &&
      transaction.type === "expense" &&
      transaction.categoryId === categoryId &&
      transaction.occurredAt.slice(0, 7) === month
    )
      return sum + transaction.amountMinor;
    return sum;
  }, 0);
}
