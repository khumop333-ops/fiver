import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

interface AppShellProps {
  children: React.ReactNode;
  wide?: boolean;
}

export function AppShell({ children, wide = false }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main
        className={`mx-auto w-full flex-1 px-4 py-6 ${wide ? "max-w-6xl" : "max-w-5xl"}`}
      >
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
