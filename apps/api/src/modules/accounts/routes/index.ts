import type { FastifyInstance } from "fastify";
import { log } from "../../../shared/logger/index.js";
import { createAccountService, listAccountsService } from "../service/index.js";

export function accountRoutes(app: FastifyInstance) {
  app.post("/accounts", async (request, reply) => {
    log("route", "create account", {
      method: request.method,
      path: request.url,
    });
    const account = await createAccountService(request.body);
    return reply.code(201).send({
      id: account.id,
      name: account.name,
      balanceMinor: account.balanceMinor,
      createdAt: account.createdAt,
    });
  });

  app.get("/accounts", async (request) => {
    log("route", "list accounts", {
      method: request.method,
      path: request.url,
    });
    return (await listAccountsService()).map((account) => ({
      id: account.id,
      name: account.name,
      balanceMinor: account.balanceMinor,
      createdAt: account.createdAt,
    }));
  });
}
