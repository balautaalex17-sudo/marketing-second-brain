"use client";
import type { EngineView } from "@/lib/research-engine/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ResearchConfiguration({
  view,
  actorId,
  sample,
  pending,
  error,
  send,
  onError,
}: {
  view: EngineView;
  actorId: string;
  sample: boolean;
  pending: boolean;
  error: string;
  send: (body: Record<string, unknown>) => Promise<void>;
  onError: (message: string) => void;
}) {
  const policy = view.policy ?? (sample ? view.runs[0]?.policy : null);
  return (
    <form
      className="rd-configuration"
      onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        const urls = [
          ...new Set(
            String(values.get("publicSources") ?? "")
              .split(/\r?\n/)
              .map((url) => url.trim())
              .filter(Boolean),
          ),
        ];
        if (urls.length && values.get("sourcePermission") !== "on") {
          onError("Confirm permission to retrieve the listed public pages before saving.");
          return;
        }
        if (
          urls.length > 30 ||
          urls.some((url) => {
            try {
              const source = new URL(url);
              return source.protocol !== "https:" || !!source.username || !!source.password;
            } catch {
              return true;
            }
          })
        ) {
          onError("Use up to 30 HTTPS page addresses, one per line, without account credentials.");
          return;
        }
        void send({
          action: "configure",
          policy: {
            version: (view.policy?.version ?? 0) + 1,
            enabled: values.get("enabled") === "on",
            consentVersion: view.policy?.consentVersion ?? "research-settings.v1",
            ownerId: actorId,
            objective: String(values.get("objective")),
            horizon: String(values.get("horizon")),
            approvedModels: view.models ?? [],
            maxRunMicrousd: Math.round(Number(values.get("missionBudget")) * 1_000_000),
            dailyMicrousd: Math.round(Number(values.get("dailyBudget")) * 1_000_000),
            maxCalls: Number(values.get("maxCalls")),
            maxTasks: Number(values.get("tasks")),
            concurrency: Number(values.get("concurrency")),
            maxRefinements: Number(values.get("refinements")),
            deadlineSeconds: Number(values.get("deadline")) * 60,
            refreshHours: Number(values.get("refresh")),
            publicSources: urls.map((url) => ({
              url,
              originKey:
                view.policy?.publicSources.find((s) => s.url === url)?.originKey ??
                new URL(url).hostname,
              geography:
                view.policy?.publicSources.find((s) => s.url === url)?.geography ??
                "Not established",
              segment:
                view.policy?.publicSources.find((s) => s.url === url)?.segment ?? "Not established",
              robotsAllowed: true,
              termsAcknowledged: true,
              checkedAt: new Date().toISOString(),
              validUntil: new Date(Date.now() + 30 * 86400000).toISOString(),
            })),
          },
        });
      }}
    >
      {sample && (
        <p className="rd-notice">
          Illustrative settings. Connect a business and approved models before enabling real
          research.
        </p>
      )}
      <fieldset disabled={sample || view.readOnly || pending}>
        <label className="rd-wide">
          Business goal
          <textarea
            name="objective"
            required
            maxLength={3000}
            defaultValue={policy?.objective ?? ""}
            placeholder="Which commercial decision should research inform?"
          />
        </label>
        <label className="rd-wide">
          Decision horizon
          <Input
            name="horizon"
            required
            maxLength={200}
            defaultValue={policy?.horizon ?? "Next 90 days"}
          />
        </label>
        <label>
          Maximum per mission (USD)
          <Input
            name="missionBudget"
            type="number"
            min="0.01"
            max="100"
            step="0.01"
            required
            defaultValue={(policy?.maxRunMicrousd ?? 1000000) / 1000000}
          />
        </label>
        <label>
          Maximum in 24 hours (USD)
          <Input
            name="dailyBudget"
            type="number"
            min="0.01"
            max="1000"
            step="0.01"
            required
            defaultValue={(policy?.dailyMicrousd ?? 5000000) / 1000000}
          />
        </label>
        <label>
          Maximum investigation tasks
          <Input
            name="tasks"
            type="number"
            min="2"
            max="20"
            required
            defaultValue={policy?.maxTasks ?? 12}
          />
        </label>
        <label>
          Refresh after (hours)
          <Input
            name="refresh"
            type="number"
            min="1"
            max="720"
            required
            defaultValue={policy?.refreshHours ?? 24}
          />
        </label>
        <label className="rd-wide">
          Permitted public pages
          <textarea
            name="publicSources"
            rows={3}
            placeholder="https://example.com/pricing"
            defaultValue={policy?.publicSources.map((s) => s.url).join("\n") ?? ""}
          />
        </label>
        <details className="ri-configuration-advanced rd-wide">
          <summary>Model strategy and stopping limits</summary>
          <div className="ri-configuration-grid">
            <label>
              Maximum model calls
              <Input
                name="maxCalls"
                type="number"
                min="8"
                max="80"
                required
                defaultValue={policy?.maxCalls ?? 40}
              />
            </label>
            <label>
              Parallel assignments
              <Input
                name="concurrency"
                type="number"
                min="1"
                max="4"
                required
                defaultValue={policy?.concurrency ?? 3}
              />
            </label>
            <label>
              Refinement rounds
              <Input
                name="refinements"
                type="number"
                min="0"
                max="2"
                required
                defaultValue={policy?.maxRefinements ?? 1}
              />
            </label>
            <label>
              Stop after (minutes)
              <Input
                name="deadline"
                type="number"
                min="2"
                max="120"
                step="any"
                required
                defaultValue={(policy?.deadlineSeconds ?? 3600) / 60}
              />
            </label>
            <div className="rd-wide">
              <span>Approved models</span>
              <p className="ri-meta">
                {(view.models?.length ? view.models : policy?.approvedModels)?.join(", ") ||
                  "No models connected"}
              </p>
              <p className="ri-meta">Model permissions are managed through business connections.</p>
            </div>
          </div>
        </details>
        <label className="rd-check rd-wide">
          <input type="checkbox" name="sourcePermission" />I have checked that these pages permit
          automated retrieval and this research use for the next 30 days.
        </label>
        <label className="rd-check rd-wide">
          <input type="checkbox" name="enabled" defaultChecked={policy?.enabled ?? false} />
          Enable automatic research within this allowance
        </label>
      </fieldset>
      <p className="rd-meta">
        Permitted sources, model-call limits, concurrency and stopping rules still apply to
        subscription accounts.
      </p>
      {error && (
        <p role="alert" className="rd-error">
          {error}
        </p>
      )}
      {!sample && (
        <Button type="submit" disabled={pending || view.readOnly || !view.models?.length}>
          {pending ? "Saving settings…" : "Save research settings"}
        </Button>
      )}
    </form>
  );
}
