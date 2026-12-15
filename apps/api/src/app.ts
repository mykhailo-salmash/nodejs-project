import Fastify from "fastify";
import { accountRoutes } from "./modules/accounts/routes/index.js";
import { budgetRoutes } from "./modules/budgets/routes/index.js";
import { categoryRoutes } from "./modules/categories/routes/index.js";
import { reportRoutes } from "./modules/reports/routes/index.js";
import { transactionRoutes } from "./modules/transactions/routes/index.js";
import { runWithContext } from "./shared/context/index.js";
import { AppError, validation } from "./shared/errors/index.js";
import { log } from "./shared/logger/index.js";
import { isXUser } from "./shared/validation.js";

export function buildApp() {
  const app = Fastify({ logger: false });

  app.addHook("onRequest", (request, reply, done) => {
    const allowedOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
    if (request.headers.origin === allowedOrigin)
      reply.header("Access-Control-Allow-Origin", allowedOrigin);
    reply.header(
      "Access-Control-Allow-Headers",
      "Content-Type, X-User, Idempotency-Key",
    );
    reply.header("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");
    if (request.method === "OPTIONS") {
      reply.code(204).send();
      return;
    }

    if (request.url === "/health") {
      runWithContext({ userId: "system", businessProcessId: request.id }, done);
      return;
    }

    const userId = request.headers["x-user"];
    if (!isXUser(userId)) {
      done(
        validation(
          "X-User header is required and must contain 1–64 URL-safe characters",
          { field: "X-User" },
        ),
      );
      return;
    }
    runWithContext({ userId, businessProcessId: request.id }, done);
  });

  app.addHook("onRoute", (routeOptions) => {
    const handler = routeOptions.handler;
    routeOptions.handler = async (request, reply) => {
      const headerUser = request.headers["x-user"];
      const userId =
        routeOptions.url === "/health"
          ? "system"
          : typeof headerUser === "string"
            ? headerUser
            : "";
      return await runWithContext(
        { userId, businessProcessId: request.id },
        () => handler.call(app, request, reply),
      );
    };
  });

  app.setErrorHandler((error, request, reply) => {
    let appError: AppError;
    if (error instanceof AppError) {
      appError = error;
    } else if (
      typeof error === "object" &&
      error !== null &&
      "statusCode" in error &&
      (error as { statusCode: number }).statusCode === 400
    ) {
      appError = validation("Invalid request", null);
    } else {
      appError = new AppError(
        "SERVICE_UNAVAILABLE",
        503,
        "Service unavailable",
      );
    }

    log("error handler", appError.message, {
      method: request.method,
      path: request.url,
      status: appError.statusCode,
      errorCode: appError.code,
    });
    reply.code(appError.statusCode).send({
      code: appError.code,
      message: appError.message,
      details: appError.details,
    });
  });

  app.get("/health", async () => ({ status: "ok" }));
  accountRoutes(app);
  categoryRoutes(app);
  budgetRoutes(app);
  transactionRoutes(app);
  reportRoutes(app);

  return app;
}
