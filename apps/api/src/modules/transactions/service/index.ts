import { withTransaction } from "../../../shared/db/in-memory.js";
import {
  AppError,
  notFound,
  validation,
} from "../../../shared/errors/index.js";
import { requestHash } from "../../../shared/hash.js";
import { log } from "../../../shared/logger/index.js";
import {
  requireIntInRange,
  requireIsoDate,
  requireMonth,
  requireUuid,
} from "../../../shared/validation.js";
import {
  changeAccountBalance,
  findAccountById,
} from "../../accounts/repository/index.js";
import { effectiveLimit, lazyBudget } from "../../budgets/repository/index.js";
import { requireCategory } from "../../categories/service/index.js";
import { findReplay, saveReplay } from "../../idempotency/service/index.js";
import {
  createTransaction,
  listTransactions,
  spentInMonth,
} from "../repository/index.js";

export async function createTransactionService(key: unknown, body: unknown) {
  if (typeof key !== "string" || !requireUuid(key, "Idempotency-Key"))
    throw validation("Idempotency-Key must be a UUID");
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw validation("Request body must be a JSON object");
  const record = body as Record<string, unknown>;
  const allowed = [
    "accountId",
    "type",
    "amountMinor",
    "categoryId",
    "occurredAt",
  ];
  const extra = Object.keys(record).filter((field) => !allowed.includes(field));
  if (extra.length)
    throw validation("Extra fields are not allowed", { fields: extra });

  const accountId = requireUuid(record.accountId, "accountId");
  const type = record.type;
  if (type !== "income" && type !== "expense")
    throw validation("Type must be income or expense", { field: "type" });
  const amountMinor = requireIntInRange(
    record.amountMinor,
    "amountMinor",
    1,
    1e11,
  );

  let categoryId: string | null = null;
  if (type === "income") {
    if ("categoryId" in record)
      throw validation("Income must not include categoryId", {
        field: "categoryId",
      });
  } else {
    categoryId = requireUuid(record.categoryId, "categoryId");
  }

  const occurredAt =
    record.occurredAt === undefined
      ? new Date().toISOString()
      : requireIsoDate(record.occurredAt, "occurredAt");
  if (Date.parse(occurredAt) > Date.now())
    throw new AppError(
      "FUTURE_OCCURRED_AT",
      422,
      "occurredAt cannot be in the future",
    );

  const hash = requestHash(body);
  return withTransaction(() => {
    const replay = findReplay(key, hash);
    if (replay !== undefined) return replay;

    const account = findAccountById(accountId);
    if (!account) throw notFound("Account");

    if (type === "expense") {
      requireCategory(categoryId as string);
      if (account.balanceMinor < amountMinor)
        throw new AppError("INSUFFICIENT_FUNDS", 422, "Insufficient funds");
      const month = occurredAt.slice(0, 7);
      requireMonth(month);
      const budget = effectiveLimit(categoryId as string, month);
      if (budget) {
        lazyBudget(categoryId as string, month, budget.limitMinor);
        const spentMinor = spentInMonth(categoryId as string, month);
        if (spentMinor + amountMinor > budget.limitMinor)
          throw new AppError(
            "BUDGET_LIMIT_EXCEEDED",
            422,
            "Budget limit exceeded",
          );
      }
      changeAccountBalance(accountId, -amountMinor);
    } else {
      changeAccountBalance(accountId, amountMinor);
    }

    const transaction = createTransaction({
      accountId,
      categoryId,
      type,
      amountMinor,
      occurredAt,
    });
    const response = {
      id: transaction.id,
      accountId: transaction.accountId,
      categoryId: transaction.categoryId,
      type: transaction.type,
      amountMinor: transaction.amountMinor,
      occurredAt: transaction.occurredAt,
      createdAt: transaction.createdAt,
    };
    saveReplay(key, hash, response, transaction.id);
    log("service", "transaction created", {
      operation: "createTransaction",
      rowCount: 1,
    });
    return response;
  });
}

export function listTransactionsService(query: Record<string, unknown>) {
  const allowed = ["accountId", "categoryId", "from", "to", "month"];
  const extra = Object.keys(query).filter((field) => !allowed.includes(field));
  if (extra.length)
    throw validation("Extra query parameters are not allowed", {
      fields: extra,
    });
  const hasMonth = query.month !== undefined;
  const hasRange = query.from !== undefined || query.to !== undefined;
  if (hasMonth && hasRange)
    throw validation("month cannot be combined with from/to");

  let accountId: string | undefined;
  if (query.accountId !== undefined)
    accountId = requireUuid(query.accountId, "accountId");
  let categoryId: string | undefined;
  if (query.categoryId !== undefined)
    categoryId = requireUuid(query.categoryId, "categoryId");
  let month: string | undefined;
  if (hasMonth) month = requireMonth(query.month);

  let from: string | undefined;
  let to: string | undefined;
  if (query.from !== undefined) from = requireIsoDate(query.from, "from");
  if (query.to !== undefined) to = requireIsoDate(query.to, "to");
  if (from && to && Date.parse(from) >= Date.parse(to))
    throw validation("from must be earlier than to", {
      fields: ["from", "to"],
    });

  const transactions = listTransactions({
    accountId,
    categoryId,
    from,
    to,
    month,
  });
  log("service", "transactions listed", {
    operation: "listTransactions",
    rowCount: transactions.length,
  });
  return transactions.map((transaction) => ({
    id: transaction.id,
    accountId: transaction.accountId,
    categoryId: transaction.categoryId,
    type: transaction.type,
    amountMinor: transaction.amountMinor,
    occurredAt: transaction.occurredAt,
    createdAt: transaction.createdAt,
  }));
}
