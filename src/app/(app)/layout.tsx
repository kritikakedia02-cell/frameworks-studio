import { Sidebar } from "@/components/sidebar";
import { StoreProvider } from "@/lib/store";

/** The signed-in app: studio data and the sidebar shell. Route groups do not change URLs. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <div className="shell">
        <Sidebar />
        <main className="content">{children}</main>
      </div>
    </StoreProvider>
  );
}
