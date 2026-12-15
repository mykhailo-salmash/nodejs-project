import { getContext } from "../../../shared/context/index.js";
import { pool, withTransaction } from "../../../shared/db/index.js";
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
import { changeAccountBalance } from "../../accounts/repository/index.js";
import { effectiveLimit, lazyBudget } from "../../budgets/repository/index.js";
import { findReplay, saveReplay } from "../../idempotency/service/index.js";
import {
  createTransaction,
  listTransactions,
  lockAccount,
  lockCategory,
  spentInMonth,
} from "../repository/index.js";

export async function createTransactionService(key: unknown, body: unknown) {
  if (typeof key !== "string")
    throw validation("Idempotency-Key must be a UUID", {
      field: "Idempotency-Key",
    });
  requireUuid(key, "Idempotency-Key");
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
  try {
    return await withTransaction(async () => {
      const replay = await findReplay(key, hash);
      if (replay !== undefined) return replay;

      const account = await lockAccount(accountId);
      if (!account) throw notFound("Account");

      if (type === "expense") {
        const category = await lockCategory(categoryId as string);
        if (!category) throw notFound("Category");
        if (account.balanceMinor < amountMinor)
          throw new AppError("INSUFFICIENT_FUNDS", 422, "Insufficient funds");

        const month = occurredAt.slice(0, 7);
        requireMonth(month);
        const budget = await effectiveLimit(categoryId as string, month);
        if (budget) {
          await lazyBudget(categoryId as string, month, budget.limitMinor);
          const spentMinor = await spentInMonth(categoryId as string, month);
          if (spentMinor + amountMinor > budget.limitMinor)
            throw new AppError(
              "BUDGET_LIMIT_EXCEEDED",
              422,
              "Budget limit exceeded",
            );
        }
        await changeAccountBalance(accountId, -amountMinor);
      } else {
        await changeAccountBalance(accountId, amountMinor);
      }

      const transaction = await createTransaction({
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
      await saveReplay(key, hash, response, transaction.id);
      log("service", "transaction created", {
        operation: "createTransaction",
        rowCount: 1,
      });
      return response;
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      const { userId } = getContext();
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        const result = await pool.query(
          "SELECT request_hash, response_body FROM idempotency_keys WHERE user_id = $1 AND idempotency_key = $2",
          [userId, key],
        );
        if (result.rows[0]) {
          if (String(result.rows[0].request_hash) !== hash)
            throw new AppError(
              "IDEMPOTENCY_KEY_REUSED",
              409,
              "Idempotency key was used with a different request body",
            );
          return result.rows[0].response_body;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      throw new AppError(
        "IDEMPOTENCY_IN_PROGRESS",
        409,
        "Idempotent request is still in progress",
      );
    }
    throw error;
  }
}

export async function listTransactionsService(query: Record<string, unknown>) {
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

  const accountId =
    query.accountId === undefined
      ? undefined
      : requireUuid(query.accountId, "accountId");
  const categoryId =
    query.categoryId === undefined
      ? undefined
      : requireUuid(query.categoryId, "categoryId");
  const month = hasMonth ? requireMonth(query.month) : undefined;
  const from =
    query.from === undefined ? undefined : requireIsoDate(query.from, "from");
  const to =
    query.to === undefined ? undefined : requireIsoDate(query.to, "to");
  if (from && to && Date.parse(from) >= Date.parse(to))
    throw validation("from must be earlier than to", {
      fields: ["from", "to"],
    });

  const transactions = await listTransactions({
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
