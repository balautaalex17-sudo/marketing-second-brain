"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ExecutionRecord } from "@/lib/execution/contracts";
export function OutcomeImport({ record }: { record: ExecutionRecord }) {
  const router = useRouter(),
    [input, setInput] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [imports, setImports] = useState<{ id: string; event: string; status: string }[]>([]);
  async function send(action: string) {
    setBusy(true);
    try {
      const payload = JSON.parse(input);
      const response = await fetch(`/api/businesses/${record.businessId}/pilot`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          recordId: record.id,
          revision: record.revision,
          action,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessage(result.summary);
      setImports(result.imports);
      if (action === "record") router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Observation import failed.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="ex-card">
      <summary>Import outcomes and economic evidence</summary>
      <p>
        Load a narrow JSON export containing sourceIdentity, asOf, events and optional economics.
        Events use pseudonymous keys and exact work/variant/version attribution. Leave unknown costs
        missing.
      </p>
      <label>
        Observation export{" "}
        <input
          type="file"
          accept="application/json,.json"
          disabled={busy || record.mode === "demo"}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (file && file.size <= 1_000_000) setInput(await file.text());
            else setMessage("Choose a JSON export under 1 MB.");
          }}
        />
      </label>
      <textarea
        aria-label="Observation export JSON"
        value={input}
        onChange={(event) => setInput(event.target.value)}
        rows={5}
        style={{ width: "100%" }}
      />
      <div className="ex-toolbar">
        {[
          ["preview", "Preview calculations"],
          ["stage", "Stage Measurement review"],
          ["record", "Record committed outcome"],
        ].map(([action, label]) => (
          <button
            key={action}
            disabled={busy || !input || record.mode === "demo"}
            onClick={() => void send(action)}
          >
            {label}
          </button>
        ))}
      </div>
      <p>
        Staging does not commit data. Review each import in Measurement, then record the outcome
        after actual delivery. Existing result review and learning review remain required.
      </p>
      {imports.map((item) => (
        <p key={item.id}>
          <a href={`/app/businesses/${record.businessId}/measurement?import=${item.id}`}>
            {item.event}: {item.status}
          </a>
        </p>
      ))}
      {message && (
        <pre
          role="status"
          style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 12 }}
        >
          {message}
        </pre>
      )}
    </details>
  );
}
