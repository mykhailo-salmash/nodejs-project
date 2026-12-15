import { AppError } from "../../../shared/errors/index.js";
import { log } from "../../../shared/logger/index.js";
import { findIdempotency, saveIdempotency } from "../repository/index.js";

export async function findReplay(key: string, hash: string) {
  const record = await findIdempotency(key);
  if (!record) return undefined;
  if (record.requestHash !== hash)
    throw new AppError(
      "IDEMPOTENCY_KEY_REUSED",
      409,
      "Idempotency key was used with a different request body",
    );
  log("service", "idempotency replay", { operation: "replayTransaction" });
  return record.responseBody;
}

export async function saveReplay(
  key: string,
  hash: string,
  responseBody: unknown,
  transactionId: string,
) {
  const record = await saveIdempotency(key, hash, responseBody, transactionId);
  log("service", "idempotency result saved", {
    operation: "saveTransactionResult",
    rowCount: 1,
  });
  return record;
}
