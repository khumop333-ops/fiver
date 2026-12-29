import { Badge } from "@/components/ui/badge";
import type { GigStatus, VerificationStatus } from "@/lib/config";

const GIG_STATUS: Record<
  GigStatus,
  { label: string; variant: "default" | "teal" | "amber" | "crimson" | "outline" | "surface" }
> = {
  OPEN: { label: "Open", variant: "surface" },
  PENDING_PAYMENT: { label: "Awaiting payment", variant: "amber" },
  FUNDED_ESCROW: { label: "Funded · in escrow", variant: "teal" },
  IN_PROGRESS: { label: "In progress", variant: "teal" },
  COMPLETED: { label: "Completed", variant: "default" },
  DISPUTED: { label: "Disputed", variant: "crimson" },
  CANCELLED: { label: "Cancelled", variant: "outline" },
};

export function GigStatusBadge({ status }: { status: GigStatus }) {
  const config = GIG_STATUS[status] ?? { label: status, variant: "outline" as const };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}

const VERIFICATION: Record<VerificationStatus, { label: string; variant: "teal" | "amber" | "crimson" }> = {
  VERIFIED: { label: "ID verified", variant: "teal" },
  PENDING: { label: "Pending ID review", variant: "amber" },
  REJECTED: { label: "ID rejected", variant: "crimson" },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const config = VERIFICATION[status] ?? VERIFICATION.PENDING;
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
