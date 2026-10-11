"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import {
  connectionSchema,
  loginSchema,
  type AgentConnection,
  type AgentLogin,
  type AgentProvider,
  type AgentConnectionView,
} from "@/lib/agent-connections/contracts";

function AccountCard({
  provider,
  businessId,
  readOnly,
  initial,
}: {
  provider: AgentProvider;
  businessId: string;
  readOnly: boolean;
  initial: AgentConnectionView;
}) {
  const router = useRouter();
  const [connection, setConnection] = useState<AgentConnection | null>(initial.connection);
  const [login, setLogin] = useState<AgentLogin | null>(null);
  const [configured, setConfigured] = useState(initial.configured);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initial.error);
  const name = provider === "chatgpt" ? "ChatGPT" : "Claude";
  const request = useCallback(
    async (action: "status" | "login" | "logout") => {
      setBusy(true);
      setError("");
      try {
        const response = await fetch(`/api/businesses/${businessId}/agent-connections`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ provider, action }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Connection unavailable. Try again.");
        setConfigured(result.configured === true);
        if (result.login) setLogin(loginSchema.parse(result.login));
        if (result.connection) {
          const next = connectionSchema.parse(result.connection);
          setConnection(next);
          if (next.connected || action === "logout") setLogin(null);
        }
        if (action !== "login") router.refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Connection unavailable. Try again.");
      } finally {
        setBusy(false);
      }
    },
    [businessId, provider, router],
  );
  return (
    <article className="ch-card ch-agent-card" aria-labelledby={`agent-${provider}`}>
      <div className="ch-card-top">
        <span className="ch-eyebrow">Agent account</span>
        <span className="ch-card-state">
          {connection?.connected
            ? "Connected"
            : login
              ? "Sign-in pending"
              : configured === null
                ? "Checking connection"
                : "Not connected"}
        </span>
      </div>
      <h3 id={`agent-${provider}`}>{name}</h3>
      <p>
        {provider === "chatgpt"
          ? "Run reasoning agents through Codex using your ChatGPT account and its available allowance."
          : "Run reasoning agents through Claude Code with your own Claude account. Sign-in is handled by Anthropic."}
      </p>
      {connection?.connected && (
        <p>
          {connection.email ?? "Account connected"}
          {connection.plan ? ` · ${connection.plan}` : ""}
        </p>
      )}
      {configured === false && (
        <p role="status">Account connections need administrator setup before you can sign in.</p>
      )}
      {login && (
        <div className="ch-notice">
          {login.code && (
            <p>
              Enter this code on the sign-in page: <strong>{login.code}</strong>
            </p>
          )}
          <a className="op-button" href={login.url} target="_blank" rel="noopener noreferrer">
            Continue to {name} ↗
          </a>
          <p>
            {provider === "claude"
              ? "Complete sign-in on the computer running your agent service, then check the connection."
              : "Complete sign-in with OpenAI, then check the connection."}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="ch-notice">
          {error}
        </p>
      )}
      <div className="ch-agent-actions">
        {!connection?.connected && !login && (
          <button
            className="op-button"
            disabled={busy || readOnly || configured !== true}
            onClick={() => void request("login")}
          >
            Connect {name}
          </button>
        )}
        <button
          className="op-button op-button-secondary"
          disabled={busy}
          onClick={() => void request("status")}
        >
          {busy ? "Checking…" : "Check connection"}
        </button>
        {(connection?.connected || login) && (
          <button
            className="op-button op-button-secondary"
            disabled={busy || readOnly}
            onClick={() => void request("logout")}
          >
            {login ? "Cancel sign-in" : "Disconnect"}
          </button>
        )}
      </div>
      <p className="ch-agent-note">
        Your connection is personal to your account in this workspace. Provider limits still apply.
      </p>
    </article>
  );
}

export function AgentConnections({
  businessId,
  readOnly,
  accounts,
}: {
  businessId: string;
  readOnly: boolean;
  accounts: Record<AgentProvider, AgentConnectionView>;
}) {
  return (
    <section className="ch-group" aria-labelledby="ch-agents">
      <div className="ch-group-heading">
        <div>
          <h2 id="ch-agents">AI accounts</h2>
          <p>
            Connect the account your agents use. Business consent and review requirements still
            apply.
          </p>
        </div>
      </div>
      <div className="ch-grid">
        {(["chatgpt", "claude"] as const).map((provider) => (
          <AccountCard
            key={provider}
            provider={provider}
            businessId={businessId}
            readOnly={readOnly}
            initial={accounts[provider]}
          />
        ))}
      </div>
    </section>
  );
}
