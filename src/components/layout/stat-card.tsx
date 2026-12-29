import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "teal" | "amber" | "crimson";
}

export function StatCard({ label, value, hint, tone = "default" }: StatCardProps) {
  return (
    <Card>
      <CardContent className="px-4 py-3">
        <div className="text-xs font-medium uppercase tracking-wide text-muted">
          {label}
        </div>
        <div
          className={cn(
            "mt-1 text-xl font-semibold tnum",
            tone === "teal" && "text-teal",
            tone === "amber" && "text-amber",
            tone === "crimson" && "text-crimson",
          )}
        >
          {value}
        </div>
        {hint ? <div className="mt-0.5 text-xs text-muted">{hint}</div> : null}
      </CardContent>
    </Card>
  );
}
