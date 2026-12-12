import { RoleGuard } from "@/components/role-guard";
import { Sidebar } from "@/components/sidebar";
import { StoreProvider } from "@/lib/store";

/** The signed-in app: studio data and the shell. Sidebar column on desktop, top bar below 1024px. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <div className="grid min-h-screen bg-base-100 lg:grid-cols-[232px_minmax(0,1fr)] 2xl:grid-cols-[256px_minmax(0,1fr)]">
        <Sidebar />
        <main className="min-w-0 px-4 pb-16 pt-6 lg:px-8 lg:pt-10 2xl:px-12"><RoleGuard>{children}</RoleGuard></main>
      </div>
    </StoreProvider>
  );
}
