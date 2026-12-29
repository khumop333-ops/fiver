import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { logoutAction } from "@/app/actions/auth";
import { APP_NAME } from "@/lib/config";
import { Button } from "@/components/ui/button";

export async function SiteHeader() {
  const user = await getSession();

  const dashboardHref =
    user?.role === "ADMIN"
      ? "/admin"
      : user?.role === "WORKER"
        ? "/worker"
        : "/buyer";

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 text-ink">
          <ShieldCheck className="h-5 w-5 text-teal" strokeWidth={1.5} />
          <span className="text-sm font-semibold tracking-tight">{APP_NAME}</span>
          <span className="hidden rounded border border-line px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted sm:inline">
            Escrow protected
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          {user ? (
            <>
              <Link
                href={dashboardHref}
                className="rounded px-2 py-1.5 text-sm text-muted transition-colors duration-150 hover:text-ink"
              >
                {user.role === "ADMIN"
                  ? "Admin console"
                  : user.role === "WORKER"
                    ? "Worker dashboard"
                    : "My gigs"}
              </Link>
              {user.role === "WORKER" ? (
                <Link
                  href="/worker#available"
                  className="hidden rounded px-2 py-1.5 text-sm text-muted transition-colors duration-150 hover:text-ink sm:block"
                >
                  Browse gigs
                </Link>
              ) : null}
              <span className="hidden text-sm text-muted md:inline">
                {user.name}
              </span>
              <form action={logoutAction}>
                <Button variant="secondary" size="sm" type="submit">
                  Sign out
                </Button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded px-2 py-1.5 text-sm text-muted transition-colors duration-150 hover:text-ink"
              >
                Sign in
              </Link>
              <Link href="/signup">
                <Button size="sm">Get started</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
