import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage({
  searchParams,
}: {
  searchParams?: { role?: string };
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Create your account
        </h1>
        <p className="mt-1 text-sm text-muted">
          One account for buyers and ID-verified workers.
        </p>
      </div>
      <div className="rounded-lg border border-line bg-white px-5 py-5">
        <SignupForm initialRole={searchParams?.role} />
      </div>
    </div>
  );
}
