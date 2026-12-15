import type { FastifyInstance } from "fastify";
import { log } from "../../../shared/logger/index.js";
import { putBudgetService } from "../../budgets/service/index.js";
import {
  createCategoryService,
  listCategoriesService,
} from "../service/index.js";

export function categoryRoutes(app: FastifyInstance) {
  app.post("/categories", async (request, reply) => {
    log("route", "create category", {
      method: request.method,
      path: request.url,
    });
    const category = createCategoryService(request.body);
    return reply.code(201).send({
      id: category.id,
      name: category.name,
      createdAt: category.createdAt,
    });
  });

  app.get("/categories", async (request) => {
    log("route", "list categories", {
      method: request.method,
      path: request.url,
    });
    return listCategoriesService().map((category) => ({
      id: category.id,
      name: category.name,
      createdAt: category.createdAt,
    }));
  });

  app.put("/categories/:id/budget", async (request, reply) => {
    const params = request.params as { id: string };
    log("route", "put budget", { method: request.method, path: request.url });
    const budget = putBudgetService(params.id, request.body);
    return reply.send({
      id: budget.id,
      categoryId: budget.categoryId,
      month: budget.month,
      limitMinor: budget.limitMinor,
      createdAt: budget.createdAt,
    });
  });
}
