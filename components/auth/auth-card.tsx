import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthCard({ title, description, children }: AuthCardProps) {
  return (
    <main className="shell auth-reference">
      <div className="auth-reference-brand">
        <span aria-hidden="true">S</span> Second Brain
      </div>
      <section className="card stack" aria-labelledby="auth-title">
        <div>
          <h1 id="auth-title">{title}</h1>
          <p className="muted">{description}</p>
        </div>
        {children}
      </section>
    </main>
  );
}
