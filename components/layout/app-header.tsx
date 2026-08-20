import Link from "next/link";

interface AppHeaderProps {
  tenantName: string;
  role: string;
  signOutAction: () => Promise<void>;
}

export function AppHeader({ tenantName, role, signOutAction }: AppHeaderProps) {
  return (
    <header className="row spread">
      <div>
        <Link href="/dashboard">Marketing Second Brain</Link>
        <p className="muted">
          {tenantName} · {role}
        </p>
      </div>
      <form action={signOutAction}>
        <button className="button" type="submit">
          Sign out
        </button>
      </form>
    </header>
  );
}
