"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signupAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface SignupFormProps {
  initialRole?: string;
}

export function SignupForm({ initialRole = "BUYER" }: SignupFormProps) {
  const [role, setRole] = useState<"BUYER" | "WORKER">(
    initialRole === "WORKER" ? "WORKER" : "BUYER",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    formData.set("role", role);
    startTransition(async () => {
      const result = await signupAction(formData);
      if (result?.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            { value: "BUYER", label: "I need help", hint: "Post gigs & pay into escrow" },
            { value: "WORKER", label: "I want work", hint: "Apply & get paid" },
          ] as const
        ).map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setRole(option.value)}
            className={cn(
              "rounded-md border px-3 py-3 text-left transition-colors duration-150",
              role === option.value
                ? "border-ink bg-surface"
                : "border-line bg-white hover:bg-surface",
            )}
          >
            <div className="text-sm font-semibold text-ink">{option.label}</div>
            <div className="mt-0.5 text-xs text-muted">{option.hint}</div>
          </button>
        ))}
      </div>

      {error ? (
        <div className="rounded-md border border-crimson/20 bg-crimson-soft px-3 py-2 text-sm text-crimson">
          {error}
        </div>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="fullName">Full name</Label>
        <Input id="fullName" name="fullName" required autoComplete="name" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="phone">Mobile (optional)</Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          placeholder="082 123 4567"
          autoComplete="tel"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
        />
        <p className="text-xs text-muted">At least 8 characters.</p>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-ink hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
