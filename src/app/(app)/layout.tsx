import { WorkspaceShell } from "@/components/workspace-shell";

/** The signed-in app: session, studio data, agents and the top bar. Route groups do not change URLs. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceShell>{children}</WorkspaceShell>;
}
