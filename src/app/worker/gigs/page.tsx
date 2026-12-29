import Link from "next/link";
import type { Metadata } from "next";
import { requirePageRole } from "@/lib/auth/session";
import { getWorkerProfileForViewer, listOpenGigs } from "@/lib/queries";
import { CATEGORIES } from "@/lib/config";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { GigCard } from "@/components/marketplace/gig-card";
import { VerificationBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/forms/action-form";
import { applyToGigAction } from "@/app/actions/gigs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Browse gigs" };
export const dynamic = "force-dynamic";

export default async function BrowseGigsPage({ searchParams }: { searchParams?: { suburb?: string; category?: string } }) {
  const user = await requirePageRole("WORKER");
  const profile = getWorkerProfileForViewer(user.id, user)?.profile;
  const gigs = listOpenGigs({ suburb: searchParams?.suburb, category: searchParams?.category });
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Browse open gigs" description="Filter by area and category. Applications require an admin-verified worker profile." />
      <div className="flex items-center gap-3"><VerificationBadge status={profile?.verificationStatus ?? "PENDING"} />{profile?.verificationStatus !== "VERIFIED" ? <Link href="/worker/profile" className="text-sm font-medium text-ink hover:underline">Complete your profile →</Link> : null}</div>
      <form className="grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1.5"><Label htmlFor="suburb">Suburb</Label><input id="suburb" name="suburb" defaultValue={searchParams?.suburb ?? ""} className="h-10 rounded-md border border-line bg-white px-3 text-sm" placeholder="e.g. Menlo Park" /></div>
        <div className="flex flex-col gap-1.5"><Label htmlFor="category">Category</Label><select id="category" name="category" defaultValue={searchParams?.category ?? ""} className="h-10 rounded-md border border-line bg-white px-3 text-sm"><option value="">All categories</option>{CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}</select></div>
        <Button type="submit" variant="secondary">Filter</Button>
      </form>
      {gigs.length === 0 ? <EmptyState title="No open gigs match" description="Try a different suburb or category." /> : <div className="flex flex-col gap-4">{gigs.map((gig) => <div key={gig.id} className="flex flex-col gap-3"><GigCard gig={gig} href={`/worker/gigs/${gig.id}`} />{profile?.verificationStatus === "VERIFIED" ? <ActionForm action={applyToGigAction} submitLabel="Apply with a note" variant="outline"><input type="hidden" name="gigId" value={gig.id} /><Label htmlFor={`note-${gig.id}`}>One-line note</Label><Textarea id={`note-${gig.id}`} name="note" rows={2} maxLength={200} placeholder="I can arrive 15 minutes early and bring the right tools." /></ActionForm> : null}</div>)}</div>}
    </div>
  );
}
