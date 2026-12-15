import type { FastifyInstance } from "fastify";
import { log } from "../../../shared/logger/index.js";
import { putBudgetService } from "../service/index.js";

export function budgetRoutes(app: FastifyInstance) {
  app.put("/categories/:id/budget", async (request, reply) => {
    const params = request.params as { id: string };
    log("route", "put budget", { method: request.method, path: request.url });
    const budget = await putBudgetService(params.id, request.body);
    return reply.send({
      id: budget.id,
      categoryId: budget.categoryId,
      month: budget.month,
      limitMinor: budget.limitMinor,
      createdAt: budget.createdAt,
    });
  });
}
