import Link from "next/link";
import {
  Camera,
  CreditCard,
  MapPin,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { APP_NAME, CATEGORIES, DEFAULT_VERTICAL } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const STEPS = [
  {
    title: "Post or browse a gig",
    body: "Flat-rate local jobs with a clear suburb, date and budget. Workers apply with a one-line note.",
  },
  {
    title: "Buyer pays into escrow",
    body: "Payment is collected by Paystack and held in a segregated ledger. The worker sees the job is funded.",
  },
  {
    title: "Work happens, proof is uploaded",
    body: "The worker starts the gig on arrival and can attach a timestamped photo as completion proof.",
  },
  {
    title: "PIN releases the funds",
    body: "The buyer shares a 4-digit PIN. Submitting it releases escrow to the worker wallet instantly.",
  },
];

export default function HomePage() {
  return (
    <div className="bg-canvas">
      {/* Hero */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-teal" strokeWidth={1.5} />
            Escrow-protected payments · ZAR only
          </div>
          <h1 className="mt-5 max-w-2xl text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
            Hire vetted local help, with payment held safely until the job is
            done.
          </h1>
          <p className="mt-3 max-w-xl text-base text-muted">
            {APP_NAME} is a two-sided micro-gig marketplace for South Africa.
            Built for {DEFAULT_VERTICAL.toLowerCase()} and other short, flat-rate
            local jobs — where trust and payment protection matter.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/signup?role=BUYER">
              <Button size="lg">Post a gig</Button>
            </Link>
            <Link href="/signup?role=WORKER">
              <Button size="lg" variant="outline">
                Find work
              </Button>
            </Link>
            <Link
              href="/login"
              className="text-sm font-medium text-muted transition-colors duration-150 hover:text-ink"
            >
              Sign in →
            </Link>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-px bg-line sm:grid-cols-3">
          {[
            {
              icon: CreditCard,
              title: "Paystack escrow",
              body: "Funds are collected upfront and held in an internal ledger.",
            },
            {
              icon: UserCheck,
              title: "ID-verified workers",
              body: "Every worker passes an admin ID review before taking jobs.",
            },
            {
              icon: Camera,
              title: "PIN + photo proof",
              body: "Money moves only when the buyer confirms completion.",
            },
          ].map((item) => (
            <div key={item.title} className="bg-white px-5 py-5">
              <item.icon className="h-5 w-5 text-teal" strokeWidth={1.5} />
              <div className="mt-2 text-sm font-semibold text-ink">{item.title}</div>
              <div className="mt-1 text-sm text-muted">{item.body}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-5xl px-4 py-10">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          Browse by category
        </h2>
        <p className="mt-1 text-sm text-muted">
          Fixed-price service categories. Swap these labels to target any
          vertical.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {CATEGORIES.map((category) => (
            <Card key={category}>
              <CardContent className="flex items-center gap-2 px-4 py-3">
                <MapPin className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} />
                <span className="text-sm font-medium text-ink">{category}</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-5xl px-4 py-10">
          <h2 className="text-lg font-semibold tracking-tight text-ink">
            How escrow protects both sides
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {STEPS.map((step, index) => (
              <Card key={step.title}>
                <CardContent className="flex gap-3 px-4 py-4">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-white text-xs font-semibold text-ink tnum">
                    {index + 1}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-ink">{step.title}</div>
                    <div className="mt-1 text-sm text-muted">{step.body}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-5xl px-4 py-12">
        <div className="rounded-lg border border-line bg-white px-6 py-8 text-center">
          <h2 className="text-xl font-semibold tracking-tight text-ink">
            Ready to get the job done?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Create an account, post your first gig, and pay only when a verified
            worker is ready to start.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link href="/signup?role=BUYER">
              <Button>Post a gig</Button>
            </Link>
            <Link href="/signup?role=WORKER">
              <Button variant="outline">Join as a worker</Button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
