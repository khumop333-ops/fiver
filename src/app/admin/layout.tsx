import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { DashboardNav } from "@/components/layout/dashboard-nav";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("ADMIN");
  if (!user) redirect("/login");
  return (
    <div>
      <DashboardNav role="ADMIN" />
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
