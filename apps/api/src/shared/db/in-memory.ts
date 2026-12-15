export type Account = {
  id: string;
  userId: string;
  name: string;
  balanceMinor: number;
  createdAt: string;
};
export type Category = {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
};
export type Budget = {
  id: string;
  userId: string;
  categoryId: string;
  month: string;
  limitMinor: number;
  createdAt: string;
};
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
export type IdempotencyRecord = {
  userId: string;
  key: string;
  requestHash: string;
  statusCode: number;
  responseBody: unknown;
  transactionId: string;
  createdAt: string;
};

export const store = {
  accounts: new Map<string, Account>(),
  categories: new Map<string, Category>(),
  budgets: new Map<string, Budget>(),
  transactions: new Map<string, Transaction>(),
  idempotency: new Map<string, IdempotencyRecord>(),
};

export function resetStore() {
  store.accounts.clear();
  store.categories.clear();
  store.budgets.clear();
  store.transactions.clear();
  store.idempotency.clear();
}

function snapshot() {
  return {
    accounts: new Map(store.accounts),
    categories: new Map(store.categories),
    budgets: new Map(store.budgets),
    transactions: new Map(store.transactions),
    idempotency: new Map(store.idempotency),
  };
}

export async function withTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  const before = snapshot();
  try {
    return await fn();
  } catch (error) {
    store.accounts.clear();
    for (const [key, value] of before.accounts)
      store.accounts.set(key, { ...value });
    store.categories.clear();
    for (const [key, value] of before.categories)
      store.categories.set(key, { ...value });
    store.budgets.clear();
    for (const [key, value] of before.budgets)
      store.budgets.set(key, { ...value });
    store.transactions.clear();
    for (const [key, value] of before.transactions)
      store.transactions.set(key, { ...value });
    store.idempotency.clear();
    for (const [key, value] of before.idempotency)
      store.idempotency.set(key, { ...value });
    throw error;
  }
}
