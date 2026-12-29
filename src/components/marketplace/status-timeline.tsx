import { Check } from "lucide-react";
import type { GigStatus } from "@/lib/config";
import { cn } from "@/lib/utils";

const steps: { status: GigStatus; label: string }[] = [
  { status: "OPEN", label: "Open" },
  { status: "PENDING_PAYMENT", label: "Payment" },
  { status: "FUNDED_ESCROW", label: "Funded" },
  { status: "IN_PROGRESS", label: "In progress" },
  { status: "COMPLETED", label: "Completed" },
];

export function StatusTimeline({ status }: { status: GigStatus }) {
  if (status === "CANCELLED" || status === "DISPUTED") {
    return (
      <div className={cn("rounded-md border px-3 py-2 text-sm", status === "DISPUTED" ? "border-crimson/20 bg-crimson-soft text-crimson" : "border-line bg-surface text-muted")}>
        {status === "DISPUTED" ? "Disputed — an administrator will review the proof and messages." : "This gig was cancelled."}
      </div>
    );
  }
  const current = steps.findIndex((step) => step.status === status);
  return (
    <ol className="flex flex-wrap gap-2">
      {steps.map((step, index) => (
        <li key={step.status} className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs", index < current ? "border-teal/20 bg-teal-soft text-teal" : index === current ? "border-ink bg-ink text-white" : "border-line bg-white text-muted")}>
          {index < current ? <Check className="h-3 w-3" strokeWidth={2} /> : null}
          {step.label}
        </li>
      ))}
    </ol>
  );
}
