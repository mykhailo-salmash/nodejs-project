import type { FastifyInstance } from "fastify";
import { validation } from "../../../shared/errors/index.js";
import { log } from "../../../shared/logger/index.js";
import { isUuid } from "../../../shared/validation.js";
import {
  createTransactionService,
  listTransactionsService,
} from "../service/index.js";

export function transactionRoutes(app: FastifyInstance) {
  app.post("/transactions", async (request, reply) => {
    const key = request.headers["idempotency-key"];
    if (typeof key !== "string" || !isUuid(key))
      throw validation("Idempotency-Key must be a UUID", {
        field: "Idempotency-Key",
      });
    log("route", "create transaction", {
      method: request.method,
      path: request.url,
    });
    const response = await createTransactionService(key, request.body);
    return reply.code(201).send(response);
  });

  app.get("/transactions", async (request) => {
    log("route", "list transactions", {
      method: request.method,
      path: request.url,
    });
    return await listTransactionsService(
      request.query as Record<string, unknown>,
    );
  });
}
