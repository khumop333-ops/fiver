import { APP_NAME } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
        <div>
          © {new Date().getFullYear()} {APP_NAME}. Escrow-protected local gigs.
        </div>
        <div className="flex items-center gap-4">
          <span>Payments by Paystack</span>
          <span>·</span>
          <span>ZAR only</span>
        </div>
      </div>
    </footer>
  );
}
