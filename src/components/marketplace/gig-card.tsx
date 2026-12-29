import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { GigStatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateTime, formatZAR } from "@/lib/money";
import type { GigListItem } from "@/lib/queries";

export function GigCard({ gig, href }: { gig: GigListItem; href: string }) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-3 px-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={href} className="text-sm font-semibold text-ink hover:underline">
              {gig.title}
            </Link>
            <div className="mt-1 text-xs text-muted">{gig.category}</div>
          </div>
          <GigStatusBadge status={gig.status} />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" strokeWidth={1.5} />
            {gig.suburb}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.5} />
            {formatDateTime(gig.scheduledAt)}
          </span>
          <span>{gig.durationHours}h</span>
        </div>
        <div className="flex items-end justify-between border-t border-line pt-3">
          <div>
            <div className="text-xs text-muted">Worker payout</div>
            <div className="text-lg font-semibold tnum">{formatZAR(gig.workerPayoutCents)}</div>
          </div>
          <Link href={href} className="text-sm font-medium text-ink hover:underline">
            View details →
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
