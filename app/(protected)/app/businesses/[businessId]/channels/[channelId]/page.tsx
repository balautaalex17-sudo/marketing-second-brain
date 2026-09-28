import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, StatusBadge } from "@/components/operator/primitives";
import { ChannelMark } from "@/components/operator/channel-mark";
import { ChannelSetupForm, ChannelWorkflows } from "@/components/operator/channels/channel-portal";
import {
  channelPortals,
  findChannel,
  platformGuidesCheckedAt,
  recipesFor,
} from "@/lib/channels/catalog";
import { loadChannels, findSetup } from "@/lib/channels/service";
import { currentVersion } from "@/lib/execution/contracts";
import { workflowDecisionId } from "@/lib/channels/plans";
import { prepareWorkflow, saveSetup } from "../actions";

export const metadata = { title: "Channel setup" };
export default async function Page({
  params,
}: {
  params: Promise<{ businessId: string; channelId: string }>;
}) {
  const { businessId, channelId } = await params;
  const channel = findChannel(channelId);
  if (!channel) notFound();
  const model = await loadChannels(businessId);
  const base = `/app/businesses/${businessId}`;
  const record = findSetup(model.records, channel.id);
  const plan = record && currentVersion(record).plan;
  const existing = Object.fromEntries(
    recipesFor(channel).flatMap((recipe) => {
      const match = model.records.find(
        (item) =>
          currentVersion(item).plan.decisionId === workflowDecisionId(channel.id, recipe.id),
      );
      return match ? [[recipe.id, match.id]] : [];
    }),
  );
  return (
    <div className="ch-page">
      <Link className="ch-back" href={`${base}/channels`}>
        ← All channels
      </Link>
      <PageHeader
        title={channel.name}
        description={`${model.business.name} · ${channel.focus}`}
        meta={
          <span className="ch-detail-mark">
            <ChannelMark id={channel.id} />
            <StatusBadge>Not connected</StatusBadge>
          </span>
        }
      />
      <nav className="ch-channel-nav" aria-label="Channel portals">
        {channelPortals.map((item) => (
          <Link
            key={item.id}
            href={`${base}/channels/${item.id}`}
            aria-current={item.id === channel.id ? "page" : undefined}
          >
            {item.name}
          </Link>
        ))}
      </nav>
      {!model.canSave && (
        <p role="status" className="ch-notice">
          Setup guides are available. Saving needs the app’s private database server setting;
          nothing entered here is saved until that is configured.
        </p>
      )}
      {model.readOnly && (
        <p role="status" className="ch-notice">
          This business is read only.
        </p>
      )}
      <section className="ch-tools" aria-labelledby="ch-tools-title">
        <div>
          <h2 id="ch-tools-title">Open the official tools</h2>
          <p>
            Create or manage accounts on the platform. Links open in a new tab; this app does not
            create accounts or accept terms for you.
          </p>
        </div>
        <div className="ch-tools-grid">
          {channel.tools.map((tool) => (
            <a href={tool.url} key={tool.name} target="_blank" rel="noopener noreferrer">
              <strong>
                {tool.name}
                <span aria-hidden="true">↗</span>
              </strong>
              <span>{tool.purpose}</span>
            </a>
          ))}
        </div>
      </section>
      <div className="ch-detail-grid">
        <ChannelSetupForm
          key={`${channel.id}:${record?.revision ?? 0}`}
          channel={channel}
          initial={
            plan?.channelSetup ?? {
              channelId: channel.id,
              profileUrl: "",
              completedSteps: [],
              notes: "",
            }
          }
          account={plan?.account ?? ""}
          revision={record?.revision ?? 0}
          recordId={record?.id}
          base={base}
          readOnly={model.readOnly}
          canSave={model.canSave}
          save={saveSetup.bind(null, businessId)}
        />
        <ChannelWorkflows
          key={channel.id}
          channel={channel}
          base={base}
          existing={existing}
          readOnly={model.readOnly}
          canSave={model.canSave}
          prepare={prepareWorkflow.bind(null, businessId, channel.id)}
        />
      </div>
      <footer className="ch-page-note">
        <strong>Platform requirements</strong>
        <p>
          Guide checked {platformGuidesCheckedAt}. Platform rules can change.{" "}
          <a href={channel.source.url} target="_blank" rel="noopener noreferrer">
            {channel.source.title} ↗
          </a>
        </p>
      </footer>
    </div>
  );
}
