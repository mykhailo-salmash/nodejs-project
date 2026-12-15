import type { FastifyInstance } from "fastify";
import { log } from "../../../shared/logger/index.js";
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
    const category = await createCategoryService(request.body);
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
    return (await listCategoriesService()).map((category) => ({
      id: category.id,
      name: category.name,
      createdAt: category.createdAt,
    }));
  });
}
