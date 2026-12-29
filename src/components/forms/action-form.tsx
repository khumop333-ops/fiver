"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface FormActionResult {
  error?: string;
  success?: string;
}

type Action = (formData: FormData) => Promise<FormActionResult | void>;

interface ActionFormProps {
  action: Action;
  children: React.ReactNode;
  submitLabel?: string;
  pendingLabel?: string;
  className?: string;
  submitClassName?: string;
  variant?: "default" | "secondary" | "outline" | "teal" | "amber" | "destructive" | "ghost";
  resetOnSuccess?: boolean;
  hideSubmit?: boolean;
}

/** Small client wrapper that keeps server-action errors visible and refreshes data. */
export function ActionForm({
  action,
  children,
  submitLabel = "Submit",
  pendingLabel = "Working…",
  className,
  submitClassName,
  variant = "default",
  resetOnSuccess = false,
  hideSubmit = false,
}: ActionFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setError(null);
    setSuccess(null);
    setPending(true);
    try {
      const result = await action(formData);
      if (result?.error) {
        setError(result.error);
      } else {
        if (result?.success) setSuccess(result.success);
        if (resetOnSuccess) form.reset();
        router.refresh();
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className={cn("flex flex-col gap-3", className)}>
      {error ? (
        <div role="alert" className="rounded-md border border-crimson/20 bg-crimson-soft px-3 py-2 text-sm text-crimson">
          {error}
        </div>
      ) : null}
      {success ? (
        <div role="status" className="rounded-md border border-teal/20 bg-teal-soft px-3 py-2 text-sm text-teal">
          {success}
        </div>
      ) : null}
      {children}
      {!hideSubmit ? (
        <Button type="submit" variant={variant} className={submitClassName} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      ) : null}
    </form>
  );
}
