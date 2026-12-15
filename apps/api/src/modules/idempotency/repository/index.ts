import { getContext } from "../../../shared/context/index.js";
import { type IdempotencyRecord, store } from "../../../shared/db/in-memory.js";

export function idempotencyKey(userId: string, key: string) {
  return `${userId}:${key}`;
}

export function findIdempotency(key: string): IdempotencyRecord | undefined {
  const { userId } = getContext();
  return store.idempotency.get(idempotencyKey(userId, key));
}

export function saveIdempotency(
  key: string,
  requestHash: string,
  responseBody: unknown,
  transactionId: string,
) {
  const { userId } = getContext();
  const record: IdempotencyRecord = {
    userId,
    key,
    requestHash,
    statusCode: 201,
    responseBody,
    transactionId,
    createdAt: new Date().toISOString(),
  };
  store.idempotency.set(idempotencyKey(userId, key), record);
  return record;
}
