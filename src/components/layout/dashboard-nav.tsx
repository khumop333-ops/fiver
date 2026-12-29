import Link from "next/link";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/config";

const links: Record<Role, { href: string; label: string }[]> = {
  BUYER: [
    { href: "/buyer", label: "My gigs" },
    { href: "/buyer/gigs/new", label: "Post a gig" },
    { href: "/buyer/workers", label: "Workers" },
  ],
  WORKER: [
    { href: "/worker", label: "Dashboard" },
    { href: "/worker/gigs", label: "Browse gigs" },
    { href: "/worker/profile", label: "Profile & bank" },
  ],
  ADMIN: [
    { href: "/admin", label: "Overview" },
    { href: "/admin/verifications", label: "Verifications" },
    { href: "/admin/disputes", label: "Disputes" },
    { href: "/admin/payouts", label: "Payouts" },
    { href: "/admin/ledger", label: "Ledger" },
  ],
};

export function DashboardNav({ role }: { role: Role }) {
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line bg-white" aria-label="Dashboard navigation">
      <div className="mx-auto flex max-w-5xl gap-1 px-4">
        {links[role].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "whitespace-nowrap border-b-2 border-transparent px-3 py-3 text-sm font-medium text-muted transition-colors duration-150 hover:text-ink",
            )}
          >
            {link.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
