import Link from "next/link";
import { PageHeader, StatusBadge } from "@/components/operator/primitives";
import { ChannelMark } from "@/components/operator/channel-mark";
import { channelPortals } from "@/lib/channels/catalog";
import { loadChannels, findSetup } from "@/lib/channels/service";
import { currentVersion } from "@/lib/execution/contracts";
import { AgentConnections } from "@/components/operator/channels/agent-connections";
import { loadAgentConnectionView } from "@/lib/agent-connections/server";

export const metadata = { title: "Channels" };
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const model = await loadChannels(businessId);
  const scope = { tenantId: model.actor.tenantId, actorId: model.actor.id };
  const [chatgpt, claude] = await Promise.all([
    loadAgentConnectionView(scope, "chatgpt"),
    loadAgentConnectionView(scope, "claude"),
  ]);
  const base = `/app/businesses/${businessId}`;
  const started = channelPortals.filter((channel) => findSetup(model.records, channel.id)).length;
  const drafts = model.records.filter((record) =>
    currentVersion(record).plan.decisionId.startsWith("channel-workflow:"),
  ).length;
  return (
    <div className="ch-page">
      <PageHeader
        title="Channels"
        description={`Accounts, tools and preparation workflows for ${model.business.name}.`}
        action={
          <Link className="op-button op-button-secondary" href={`${base}/execution`}>
            Open Execution →
          </Link>
        }
      />
      <AgentConnections
        businessId={businessId}
        readOnly={model.readOnly}
        accounts={{ chatgpt, claude }}
      />
      <section className="ch-intro">
        <div>
          <span className="ch-eyebrow">Your publishing workspace</span>
          <h2>
            Set up the channel.
            <br />
            <span>Build the first workflow.</span>
          </h2>
          <p>
            Start with one real product demonstration. Prepare the account, check the evidence and
            rights, then send a draft through review.
          </p>
          <Link href={`${base}/channels/tiktok`} className="op-button">
            Start with TikTok →
          </Link>
        </div>
        <div className="ch-status-summary">
          <StatusBadge>Preparation mode</StatusBadge>
          <dl>
            <div>
              <dt>Portals available</dt>
              <dd>{channelPortals.length}</dd>
            </div>
            <div>
              <dt>Saved setups</dt>
              <dd>{started}</dd>
            </div>
            <div>
              <dt>Prepared work items</dt>
              <dd>{drafts}</dd>
            </div>
          </dl>
          <p>
            Live publishing and ad accounts are unconnected. No activity or performance is assumed.
          </p>
        </div>
      </section>
      {!model.canSave && (
        <p role="status" className="ch-notice">
          Guides are available. Saving setup and preparing drafts need the app’s private database
          server setting.
        </p>
      )}
      {model.readOnly && (
        <p role="status" className="ch-notice">
          This business is read only. You can inspect saved setup and open the official tools.
        </p>
      )}
      {(["organic", "paid"] as const).map((lane) => (
        <section className="ch-group" key={lane} aria-labelledby={`ch-${lane}`}>
          <div className="ch-group-heading">
            <div>
              <h2 id={`ch-${lane}`}>
                {lane === "organic" ? "Organic channels" : "Advertising channels"}
              </h2>
              <p>
                {lane === "organic"
                  ? "Product demonstrations first; teacher-facing channels as a separate hypothesis."
                  : "Prepare accounts and measurement. An approved budget and verified access are still required."}
              </p>
            </div>
            <span>{lane === "organic" ? "5 portals" : "3 portals · spend disabled"}</span>
          </div>
          <div className="ch-grid">
            {channelPortals
              .filter((channel) => channel.lane === lane)
              .map((channel) => {
                const record = findSetup(model.records, channel.id);
                const plan = record && currentVersion(record).plan;
                const completed = plan?.channelSetup?.completedSteps.length ?? 0;
                return (
                  <Link
                    className="ch-card"
                    href={`${base}/channels/${channel.id}`}
                    key={channel.id}
                  >
                    <div className="ch-card-top">
                      <span className="ch-mark">
                        <ChannelMark id={channel.id} />
                      </span>
                      <span className="ch-card-state">Not connected</span>
                    </div>
                    <h3>{channel.name}</h3>
                    <p>{channel.focus}</p>
                    <div className="ch-card-footer">
                      <span>
                        {record
                          ? `${completed}/${channel.steps.length} setup steps recorded`
                          : "Setup not started"}
                      </span>
                      <span aria-hidden="true">↗</span>
                    </div>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
      <footer className="ch-page-note">
        <strong>Why these channels?</strong>
        <p>
          Short video suits a demonstrable learning product; Facebook and LinkedIn let you explore
          teacher-facing explanations. These are starting hypotheses drawn from the product profile,
          not proven growth channels. <Link href={`${base}/brief`}>Review business evidence →</Link>
        </p>
      </footer>
    </div>
  );
}
