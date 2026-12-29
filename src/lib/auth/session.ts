import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import type { Role } from "@/lib/config";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export const SESSION_COOKIE = "shiftsa_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: string;
  email: string;
  role: Role;
  name: string;
}

function getSecret(): Uint8Array {
  const secret =
    process.env.SESSION_SECRET ??
    "shiftsa-insecure-dev-secret-change-me-please-32chars";
  if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET must be configured in production");
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(user: SessionUser): Promise<void> {
  const token = await new SignJWT({
    email: user.email,
    role: user.role,
    name: user.name,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getSecret());

  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure:
      process.env.NODE_ENV === "production" &&
      (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Verify the signed cookie without trusting role claims for authorization. */
export async function getSession(): Promise<SessionUser | null> {
  const store = cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (!payload.sub) return null;
    const user = db.select().from(users).where(eq(users.id, payload.sub)).get();
    if (!user) return null;
    return { id: user.id, email: user.email, role: user.role, name: user.fullName };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  cookies().delete(SESSION_COOKIE);
}

export async function requireUser(): Promise<SessionUser | null> {
  return getSession();
}

export async function requireRole(...roles: Role[]): Promise<SessionUser | null> {
  const user = await getSession();
  if (!user) return null;
  if (roles.length > 0 && !roles.includes(user.role)) return null;
  return user;
}

/** Guard a page before it renders; layouts alone can render in parallel. */
export async function requirePageRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireRole(...roles);
  if (!user) redirect("/login");
  return user;
}
