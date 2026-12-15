import { getContext } from "../../../shared/context/index.js";
import { connection } from "../../../shared/db/index.js";

export type IdempotencyRecord = {
  userId: string;
  key: string;
  requestHash: string;
  statusCode: number;
  responseBody: unknown;
  transactionId: string;
  createdAt: string;
};

export async function findIdempotency(
  key: string,
): Promise<IdempotencyRecord | undefined> {
  const { userId } = getContext();
  const result = await connection().query(
    "SELECT user_id, idempotency_key, request_hash, status_code, response_body, transaction_id, created_at FROM idempotency_keys WHERE user_id = $1 AND idempotency_key = $2",
    [userId, key],
  );
  const row = result.rows[0];
  return row
    ? {
        userId: String(row.user_id),
        key: String(row.idempotency_key),
        requestHash: String(row.request_hash),
        statusCode: Number(row.status_code),
        responseBody: row.response_body,
        transactionId: String(row.transaction_id),
        createdAt: new Date(String(row.created_at)).toISOString(),
      }
    : undefined;
}

export async function saveIdempotency(
  key: string,
  requestHash: string,
  responseBody: unknown,
  transactionId: string,
): Promise<IdempotencyRecord> {
  const { userId } = getContext();
  const result = await connection().query(
    "INSERT INTO idempotency_keys (user_id, idempotency_key, request_hash, status_code, response_body, transaction_id) VALUES ($1, $2, $3, 201, $4::jsonb, $5) RETURNING user_id, idempotency_key, request_hash, status_code, response_body, transaction_id, created_at",
    [userId, key, requestHash, JSON.stringify(responseBody), transactionId],
  );
  const row = result.rows[0];
  return {
    userId: String(row.user_id),
    key: String(row.idempotency_key),
    requestHash: String(row.request_hash),
    statusCode: Number(row.status_code),
    responseBody: row.response_body,
    transactionId: String(row.transaction_id),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}
