import Link from "next/link";

interface AppHeaderProps {
  tenantName: string;
  role: string;
  signOutAction: () => Promise<void>;
  showAppNavigation?: boolean;
}

export function AppHeader({
  tenantName,
  role,
  signOutAction,
  showAppNavigation = false,
}: AppHeaderProps) {
  return (
    <header className="row spread">
      <div>
        <Link href="/dashboard">Marketing Second Brain</Link>
        <p className="muted">
          {tenantName} · {role}
        </p>
        {showAppNavigation ? (
          <nav aria-label="Knowledge navigation" className="app-nav">
            <Link href="/app/businesses">Businesses</Link>
            <Link href="/app/knowledge/sources">Sources</Link>
            <Link href="/app/knowledge/claims">Claims</Link>
            <Link href="/app/knowledge/playbooks">Playbooks</Link>
          </nav>
        ) : null}
      </div>
      <form action={signOutAction}>
        <button className="button" type="submit">
          Sign out
        </button>
      </form>
    </header>
  );
}
