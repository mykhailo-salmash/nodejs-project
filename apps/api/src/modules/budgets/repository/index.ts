import { randomUUID } from "node:crypto";
import { getContext } from "../../../shared/context/index.js";
import { type Budget, store } from "../../../shared/db/in-memory.js";

export function getBudget(
  categoryId: string,
  month: string,
): Budget | undefined {
  const { userId } = getContext();
  return [...store.budgets.values()].find(
    (budget) =>
      budget.userId === userId &&
      budget.categoryId === categoryId &&
      budget.month === month,
  );
}

export function effectiveLimit(
  categoryId: string,
  month: string,
): Budget | undefined {
  const { userId } = getContext();
  const candidates = [...store.budgets.values()].filter(
    (budget) =>
      budget.userId === userId &&
      budget.categoryId === categoryId &&
      budget.month <= month,
  );
  candidates.sort((a, b) => b.month.localeCompare(a.month));
  return candidates[0];
}

export function upsertBudget(
  categoryId: string,
  month: string,
  limitMinor: number,
): Budget {
  const { userId } = getContext();
  const existing = getBudget(categoryId, month);
  if (existing) {
    existing.limitMinor = limitMinor;
    return existing;
  }
  const budget: Budget = {
    id: randomUUID(),
    userId,
    categoryId,
    month,
    limitMinor,
    createdAt: new Date().toISOString(),
  };
  store.budgets.set(budget.id, budget);
  return budget;
}

export function lazyBudget(
  categoryId: string,
  month: string,
  limitMinor: number,
): Budget {
  return (
    getBudget(categoryId, month) ?? upsertBudget(categoryId, month, limitMinor)
  );
}
