import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { DashboardNav } from "@/components/layout/dashboard-nav";

export const dynamic = "force-dynamic";

export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("BUYER");
  if (!user) redirect("/login");
  return (
    <div>
      <DashboardNav role="BUYER" />
      <div className="mx-auto max-w-5xl px-4 py-6">{children}</div>
    </div>
  );
}
