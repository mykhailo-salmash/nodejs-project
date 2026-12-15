export type ErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND"
  | "IDEMPOTENCY_KEY_REUSED"
  | "IDEMPOTENCY_IN_PROGRESS"
  | "INSUFFICIENT_FUNDS"
  | "BUDGET_LIMIT_EXCEEDED"
  | "FUTURE_OCCURRED_AT"
  | "SERVICE_UNAVAILABLE";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly details: unknown = null,
  ) {
    super(message);
  }
}

export function validation(message: string, details: unknown = null) {
  return new AppError("VALIDATION_ERROR", 400, message, details);
}

export function notFound(resource = "Resource") {
  return new AppError("NOT_FOUND", 404, `${resource} not found`);
}
