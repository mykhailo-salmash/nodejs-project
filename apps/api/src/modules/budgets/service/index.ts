import { AppError } from "../../../shared/errors/index.js";
import { log } from "../../../shared/logger/index.js";
import {
  requireIntInRange,
  requireMonth,
  requireUuid,
} from "../../../shared/validation.js";
import { requireCategory } from "../../categories/service/index.js";
import {
  effectiveLimit,
  lazyBudget,
  upsertBudget,
} from "../repository/index.js";

export function currentUtcMonth() {
  return new Date().toISOString().slice(0, 7);
}

export async function putBudgetService(
  categoryIdValue: unknown,
  body: unknown,
) {
  const categoryId = requireUuid(categoryIdValue, "categoryId");
  await requireCategory(categoryId);
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new AppError(
      "VALIDATION_ERROR",
      400,
      "Request body must be a JSON object",
    );
  const record = body as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => key !== "limitMinor");
  if (extra.length)
    throw new AppError(
      "VALIDATION_ERROR",
      400,
      "Extra fields are not allowed",
      { fields: extra },
    );
  if (!("limitMinor" in record))
    throw new AppError("VALIDATION_ERROR", 400, "limitMinor is required", {
      field: "limitMinor",
    });
  const limitMinor = requireIntInRange(
    record.limitMinor,
    "limitMinor",
    0,
    1e11,
  );
  const month = currentUtcMonth();
  requireMonth(month);
  const budget = await upsertBudget(categoryId, month, limitMinor);
  log("service", "budget upserted", { operation: "putBudget", rowCount: 1 });
  return budget;
}

export { effectiveLimit, lazyBudget };
