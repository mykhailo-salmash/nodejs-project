import assert from "node:assert/strict";
import test from "node:test";

const base = process.env.API_URL ?? "http://127.0.0.1:3000";
const user = `test-${crypto.randomUUID()}`;

async function request(path, init = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-User": user,
      ...(init.headers ?? {}),
    },
  });
  const body = await response.json();
  return { status: response.status, body };
}

test("PostgreSQL persists data and enforces balance, budget and idempotency", async () => {
  let response = await request("/accounts", {
    method: "POST",
    body: JSON.stringify({ name: "Integration Card" }),
  });
  assert.equal(response.status, 201);
  const accountId = response.body.id;

  response = await request("/categories", {
    method: "POST",
    body: JSON.stringify({ name: "Integration Food" }),
  });
  assert.equal(response.status, 201);
  const categoryId = response.body.id;

  response = await request(`/categories/${categoryId}/budget`, {
    method: "PUT",
    body: JSON.stringify({ limitMinor: 1000 }),
  });
  assert.equal(response.status, 200);

  response = await request("/transactions", {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ accountId, type: "income", amountMinor: 1000 }),
  });
  assert.equal(response.status, 201);

  const month = new Date().toISOString().slice(0, 7);
  const parallelExpenses = await Promise.all(
    Array.from({ length: 6 }, () =>
      request("/transactions", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({
          accountId,
          type: "expense",
          amountMinor: 200,
          categoryId,
        }),
      }),
    ),
  );
  assert.equal(
    parallelExpenses.filter((item) => item.status === 201).length,
    5,
  );
  assert.ok(
    parallelExpenses.every(
      (item) => item.status === 201 || item.status === 422,
    ),
  );

  const key = crypto.randomUUID();
  const replayBody = { accountId, type: "income", amountMinor: 100 };
  response = await request("/transactions", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify(replayBody),
  });
  assert.equal(response.status, 201);
  const transactionId = response.body.id;

  response = await request("/transactions", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify(replayBody),
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.id, transactionId);

  response = await request("/transactions", {
    method: "POST",
    headers: { "Idempotency-Key": key },
    body: JSON.stringify({ ...replayBody, amountMinor: 101 }),
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.code, "IDEMPOTENCY_KEY_REUSED");

  response = await request(`/transactions?month=${month}`);
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));

  response = await request(`/reports/budgets?month=${month}`);
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));

  const combined = await request(
    `/transactions?month=${month}&from=${encodeURIComponent(new Date(Date.now() - 86400000).toISOString())}&to=${encodeURIComponent(new Date().toISOString())}`,
  );
  assert.equal(combined.status, 400);
  assert.equal(combined.body.code, "VALIDATION_ERROR");
});
