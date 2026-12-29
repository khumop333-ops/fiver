import type { Metadata } from "next";
import { ActionForm } from "@/components/forms/action-form";
import { createGigAction } from "@/app/actions/gigs";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, PLATFORM_FEE_BPS } from "@/lib/config";

export const metadata: Metadata = { title: "Post a gig" };

export default function NewGigPage() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <PageHeader title="Post a gig" description="Set a fixed price and exact work location. Your address stays private until escrow is funded." />
      <Card>
        <CardContent className="px-5 py-5">
          <ActionForm action={createGigAction} submitLabel="Create gig" className="gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="title">Gig title</Label>
              <Input id="title" name="title" required minLength={4} maxLength={90} placeholder="e.g. Set up chairs for 40 guests" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="category">Category</Label>
              <select id="category" name="category" required className="h-10 rounded-md border border-line bg-white px-3 text-sm text-ink">
                {CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" name="description" required minLength={10} maxLength={2000} rows={4} placeholder="What needs to be done, and what should the worker bring?" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="suburb">Suburb / area</Label>
                <Input id="suburb" name="suburb" required placeholder="e.g. Menlo Park" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="budget">Budget (ZAR)</Label>
                <Input id="budget" name="budget" required inputMode="decimal" placeholder="250.00" />
                <p className="text-xs text-muted">Worker payout. A {PLATFORM_FEE_BPS / 100}% platform fee is itemised at checkout.</p>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="address">Exact work address</Label>
              <Input id="address" name="address" required placeholder="Street address, building, access notes" />
              <p className="text-xs text-muted">Only the assigned worker can see this after payment is confirmed.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="scheduledAt">Date and time</Label>
                <Input id="scheduledAt" name="scheduledAt" type="datetime-local" required />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="durationHours">Duration (hours)</Label>
                <Input id="durationHours" name="durationHours" type="number" min={1} max={120} step={1} defaultValue={4} required />
              </div>
            </div>
          </ActionForm>
        </CardContent>
      </Card>
    </div>
  );
}
