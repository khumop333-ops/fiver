import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Sign in</h1>
        <p className="mt-1 text-sm text-muted">
          Access your buyer, worker or admin account.
        </p>
      </div>
      <div className="rounded-lg border border-line bg-white px-5 py-5">
        <LoginForm />
      </div>
    </div>
  );
}
