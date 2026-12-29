"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, workerProfiles } from "@/lib/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, destroySession } from "@/lib/auth/session";
import { loginSchema, signupSchema } from "@/lib/validations";
import { uid } from "@/lib/utils";
import type { Role } from "@/lib/config";

export interface AuthResult {
  error?: string;
}

function homeFor(role: Role): string {
  if (role === "ADMIN") return "/admin";
  if (role === "WORKER") return "/worker";
  return "/buyer";
}

export async function signupAction(formData: FormData): Promise<AuthResult> {
  const parsed = signupSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? "").replace(/[\s-]/g, ""),
    role: String(formData.get("role") ?? "BUYER"),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid details" };
  }

  const email = parsed.data.email.toLowerCase().trim();
  const existing = db.select().from(users).where(eq(users.email, email)).get();
  if (existing) return { error: "An account with this email already exists" };

  const id = uid("usr");
  db.transaction((tx) => {
    tx.insert(users)
      .values({
        id,
        role: parsed.data.role,
        email,
        phone: parsed.data.phone || null,
        fullName: parsed.data.fullName.trim(),
        passwordHash: hashPassword(parsed.data.password),
      })
      .run();

    if (parsed.data.role === "WORKER") {
      tx.insert(workerProfiles)
        .values({ userId: id, verificationStatus: "PENDING" })
        .run();
    }
  });

  await createSession({
    id,
    email,
    role: parsed.data.role,
    name: parsed.data.fullName.trim(),
  });

  redirect(homeFor(parsed.data.role));
}

export async function loginAction(formData: FormData): Promise<AuthResult> {
  const parsed = loginSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (!parsed.success) {
    return { error: "Enter your email and password" };
  }
  const email = parsed.data.email.toLowerCase().trim();
  const user = db.select().from(users).where(eq(users.email, email)).get();
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { error: "Incorrect email or password" };
  }
  await createSession({
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.fullName,
  });
  redirect(homeFor(user.role));
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}
