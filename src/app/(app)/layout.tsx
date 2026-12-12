import { Sidebar } from "@/components/sidebar";
import { StoreProvider } from "@/lib/store";

/** The signed-in app: studio data and the shell. Sidebar column on desktop, top bar below 1024px. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <div className="grid min-h-screen bg-base-100 lg:grid-cols-[232px_minmax(0,1fr)]">
        <Sidebar />
        <main className="min-w-0 px-4 pb-10 pt-5 lg:px-8 lg:pt-7">{children}</main>
      </div>
    </StoreProvider>
  );
}
