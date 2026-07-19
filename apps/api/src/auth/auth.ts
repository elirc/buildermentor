import crypto from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { and, eq, gt, isNull } from "drizzle-orm";
import { UserSettings, type PublicUser } from "@shipshape/shared";
import { db } from "../db/client.js";
import { invites, sessionsAuth, users } from "../db/schema.js";
import { badRequest, unauthorized } from "../lib/errors.js";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const ARGON_OPTS = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

export async function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON_OPTS);
}

export async function verifyPassword(passwordHash: string, password: string) {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function toPublicUser(u: typeof users.$inferSelect): PublicUser {
  return {
    id: u.id,
    email: u.email,
    displayName: u.displayName,
    isOwner: u.isOwner,
    settings: UserSettings.parse(u.settings ?? {}),
  };
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.insert(sessionsAuth).values({
    id: hashToken(token),
    userId,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  return token;
}

export async function getSessionUser(token: string | undefined) {
  if (!token) return null;
  const rows = await db
    .select({ user: users })
    .from(sessionsAuth)
    .innerJoin(users, eq(sessionsAuth.userId, users.id))
    .where(and(eq(sessionsAuth.id, hashToken(token)), gt(sessionsAuth.expiresAt, new Date())));
  return rows[0]?.user ?? null;
}

export async function destroySession(token: string | undefined) {
  if (!token) return;
  await db.delete(sessionsAuth).where(eq(sessionsAuth.id, hashToken(token)));
}

export async function register(input: {
  email: string;
  password: string;
  displayName: string;
  inviteCode?: string;
}) {
  const existing = await db.select().from(users).where(eq(users.email, input.email));
  if (existing.length > 0) throw badRequest("email_taken", "Email already registered");

  const anyUsers = await db.select({ id: users.id }).from(users).limit(1);
  const isFirst = anyUsers.length === 0;

  let inviteRow: typeof invites.$inferSelect | undefined;
  if (!isFirst) {
    if (!input.inviteCode) throw badRequest("invite_required", "An invite code is required");
    const rows = await db
      .select()
      .from(invites)
      .where(and(eq(invites.code, input.inviteCode), isNull(invites.usedBy)));
    inviteRow = rows[0];
    if (!inviteRow) throw badRequest("invalid_invite", "Invalid or already-used invite code");
  }

  const [user] = await db
    .insert(users)
    .values({
      email: input.email,
      passwordHash: await hashPassword(input.password),
      displayName: input.displayName,
      isOwner: isFirst,
      settings: UserSettings.parse({}),
    })
    .returning();
  if (!user) throw new Error("insert failed");

  if (inviteRow) {
    await db.update(invites).set({ usedBy: user.id }).where(eq(invites.code, inviteRow.code));
  }
  return user;
}

export async function login(email: string, password: string) {
  const rows = await db.select().from(users).where(eq(users.email, email));
  const user = rows[0];
  if (!user || !(await verifyPassword(user.passwordHash, password))) {
    throw unauthorized("Invalid email or password");
  }
  return user;
}

export async function mintInvite(createdBy: string): Promise<string> {
  const code = crypto.randomBytes(9).toString("base64url").slice(0, 12);
  await db.insert(invites).values({ code, createdBy });
  return code;
}
