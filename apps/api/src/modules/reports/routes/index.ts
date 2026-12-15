import type { FastifyInstance } from "fastify";
import { log } from "../../../shared/logger/index.js";
import { getBudgetReportService } from "../service/index.js";

export function reportRoutes(app: FastifyInstance) {
  app.get("/reports/budgets", async (request) => {
    log("route", "get budget report", {
      method: request.method,
      path: request.url,
    });
    return await getBudgetReportService(
      request.query as Record<string, unknown>,
    );
  });
}
