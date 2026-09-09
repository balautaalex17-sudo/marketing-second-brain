import Link from "next/link";
import { PageHeader, StatusBadge } from "@/components/operator/primitives";
import { BusinessProfile, ProfileRow } from "@/components/operator/business-profile";
export default function DemoSettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Workspace details and access." />
      <BusinessProfile active="settings">
        <ProfileRow title="Workspace" description="The business you are currently viewing.">
          <dl className="op-setting-values">
            <div>
              <dt>Name</dt>
              <dd>Fieldwork</dd>
            </div>
            <div>
              <dt>Industry</dt>
              <dd>Physical products</dd>
            </div>
            <div>
              <dt>Environment</dt>
              <dd>Fictional business · no account connected</dd>
            </div>
          </dl>
        </ProfileRow>
        <ProfileRow title="Local storage" description="Where your work in this demo is saved.">
          <h3>This browser only</h3>
          <p>
            Experiment drafts and import review state stay on this device. They are not added to
            your real business records.
          </p>
          <Link className="op-text-link" href="/demo/fieldwork/execution?view=experiments">
            View saved drafts →
          </Link>
        </ProfileRow>
        <ProfileRow title="Execution permissions" description="What this workspace can do.">
          <ul className="op-permission-list">
            {["Publish content", "Launch campaigns", "Authorize spending"].map((label) => (
              <li key={label}>
                <span>{label}</span>
                <StatusBadge>Disabled</StatusBadge>
              </li>
            ))}
          </ul>
        </ProfileRow>
        <ProfileRow
          title="Your account"
          description="Membership and account settings are available in your own workspace."
        >
          <p>No account is connected to this simulation.</p>
          <Link className="op-button op-button-secondary" href="/login">
            Open your workspace →
          </Link>
        </ProfileRow>
      </BusinessProfile>
    </>
  );
}
