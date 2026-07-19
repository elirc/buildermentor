import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import { ZodError } from "zod";
import { env } from "./env.js";
import { getSessionUser } from "./auth/auth.js";
import { ApiError } from "./lib/errors.js";
import { BudgetExceededError, InvalidJsonError } from "./llm/types.js";
import { authRoutes } from "./routes/auth.js";
import { sourceRoutes } from "./routes/sources.js";
import { taxonomyRoutes } from "./routes/taxonomy.js";
import { studyRoutes } from "./routes/study.js";
import { simulatorRoutes } from "./routes/simulator.js";
import { dashboardRoutes } from "./routes/dashboard.js";
import { itemRoutes } from "./routes/items.js";
import type { users } from "./db/schema.js";

declare module "fastify" {
  interface FastifyRequest {
    user: typeof users.$inferSelect | null;
  }
}

export async function buildServer() {
  const app = Fastify({
    logger: {
      level: "info",
      transport: process.env.NODE_ENV === "production" ? undefined : { target: "pino/file" },
    },
    genReqId: () => crypto.randomUUID(),
  });

  await app.register(cookie, { secret: env.SESSION_SECRET });
  await app.register(cors, {
    origin: [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/],
    credentials: true,
  });
  await app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024 } });

  app.decorateRequest("user", null);
  app.addHook("preHandler", async (req) => {
    req.user = await getSessionUser(req.cookies["shipshape_session"]);
  });

  // CSRF: SameSite=Lax + custom header on mutations (§11.1)
  app.addHook("preHandler", async (req, reply) => {
    if (["POST", "PATCH", "PUT", "DELETE"].includes(req.method) && !req.url.startsWith("/api/auth/")) {
      if (req.headers["x-shipshape-csrf"] !== "1") {
        return reply
          .code(403)
          .send({ error: { code: "csrf", message: "Missing CSRF header" } });
      }
    }
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ApiError) {
      return reply.code(err.statusCode).send({ error: { code: err.code, message: err.message } });
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({
        error: { code: "validation", message: err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
      });
    }
    if (err instanceof BudgetExceededError) {
      return reply.code(402).send({
        error: { code: "over_budget", message: "Daily LLM budget exhausted — generation paused until tomorrow." },
      });
    }
    if (err instanceof InvalidJsonError) {
      return reply.code(502).send({
        error: { code: "llm_invalid", message: "The model returned an invalid response. Retry the action." },
      });
    }
    if ((err as { statusCode?: number }).statusCode === 413) {
      return reply.code(413).send({ error: { code: "too_large", message: "File exceeds the 50 MB limit" } });
    }
    req.log.error(err);
    return reply.code(500).send({ error: { code: "internal", message: "Internal error" } });
  });

  await authRoutes(app);
  await sourceRoutes(app);
  await taxonomyRoutes(app);
  await studyRoutes(app);
  await simulatorRoutes(app);
  await dashboardRoutes(app);
  await itemRoutes(app);

  return app;
}
