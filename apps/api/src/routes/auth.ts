import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { LoginRequest, RegisterRequest, UserSettings } from "@shipshape/shared";
import { eq } from "drizzle-orm";
import {
  createSession,
  destroySession,
  login,
  mintInvite,
  register,
  toPublicUser,
} from "../auth/auth.js";
import { db } from "../db/client.js";
import { users, invites } from "../db/schema.js";
import { forbidden, unauthorized } from "../lib/errors.js";

const COOKIE = "shipshape_session";

export function cookieOpts() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  };
}

export async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", async (req, reply) => {
    const body = RegisterRequest.parse(req.body);
    const user = await register(body);
    const token = await createSession(user.id);
    reply.setCookie(COOKIE, token, cookieOpts());
    return { user: toPublicUser(user) };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const body = LoginRequest.parse(req.body);
    const user = await login(body.email, body.password);
    const token = await createSession(user.id);
    reply.setCookie(COOKIE, token, cookieOpts());
    return { user: toPublicUser(user) };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    await destroySession(req.cookies[COOKIE]);
    reply.clearCookie(COOKIE, { path: "/" });
    return reply.code(204).send();
  });

  app.get("/api/auth/me", async (req) => {
    if (!req.user) throw unauthorized();
    return { user: toPublicUser(req.user) };
  });

  app.post("/api/invites", async (req) => {
    if (!req.user) throw unauthorized();
    if (!req.user.isOwner) throw forbidden("Only the owner can mint invites");
    const code = await mintInvite(req.user.id);
    return { code };
  });

  app.get("/api/invites", async (req) => {
    if (!req.user) throw unauthorized();
    if (!req.user.isOwner) throw forbidden("Only the owner can list invites");
    const rows = await db.select().from(invites);
    return { invites: rows.map((i) => ({ code: i.code, used: !!i.usedBy })) };
  });

  app.patch("/api/settings", async (req) => {
    if (!req.user) throw unauthorized();
    const patch = UserSettings.partial().parse(req.body);
    const merged = UserSettings.parse({
      ...UserSettings.parse(req.user.settings ?? {}),
      ...patch,
    });
    await db.update(users).set({ settings: merged }).where(eq(users.id, req.user.id));
    return { settings: merged };
  });
}
