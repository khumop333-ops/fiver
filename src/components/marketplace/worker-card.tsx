import { MapPin, Star } from "lucide-react";
import { VerificationBadge } from "@/components/ui/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatRating } from "@/lib/money";
import type { PublicWorker } from "@/lib/queries";

export function WorkerCard({ worker, action }: { worker: PublicWorker; action?: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-ink">{worker.displayName}</div>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted">
              <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
              {[worker.suburb, worker.city].filter(Boolean).join(", ") || "South Africa"}
            </div>
          </div>
          <VerificationBadge status={worker.verificationStatus} />
        </div>
        {worker.bio ? <p className="line-clamp-2 text-sm text-muted">{worker.bio}</p> : null}
        <div className="flex flex-wrap gap-1">
          {worker.categories.map((category) => (
            <span key={category} className="rounded border border-line bg-surface px-2 py-0.5 text-xs text-muted">
              {category}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3.5 w-3.5" strokeWidth={1.5} />
            {formatRating(worker.avgRatingCents)} · {worker.completedGigsCount} completed
          </span>
          {action}
        </div>
      </CardContent>
    </Card>
  );
}
