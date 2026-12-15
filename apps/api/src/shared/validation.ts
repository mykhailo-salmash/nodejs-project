import { validation } from "./errors/index.js";

export function requireObject(value: unknown, allowed: string[]) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw validation("Request body must be a JSON object");
  const record = value as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => !allowed.includes(key));
  if (extra.length)
    throw validation("Extra fields are not allowed", { fields: extra });
  return record;
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function requireUuid(value: unknown, field: string) {
  if (!isUuid(value)) throw validation(`Invalid ${field}`, { field });
  return value;
}

export function requireName(value: unknown) {
  if (typeof value !== "string")
    throw validation("Name must be a string", { field: "name" });
  const name = value.trim();
  if (name.length < 1 || name.length > 100)
    throw validation("Name must contain 1–100 characters", { field: "name" });
  return name;
}

export function requireIntInRange(
  value: unknown,
  field: string,
  min: number,
  max: number,
) {
  if (
    !Number.isSafeInteger(value) ||
    (value as number) < min ||
    (value as number) > max
  ) {
    throw validation(`Invalid ${field}`, { field, min, max });
  }
  return value as number;
}

export function requireIsoDate(value: unknown, field: string) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw validation(`Invalid ${field}`, { field });
  }
  return value;
}

export function requireMonth(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
    throw validation("Invalid month", { field: "month" });
  }
  return value;
}

export function isXUser(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(value);
}
