import { RoleGate } from "@/components/role-gate";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleGate needs="ops.write">{children}</RoleGate>;
}
