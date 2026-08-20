import { canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";

import { createBusinessAction } from "../../actions";

export default async function NewBusinessPage() {
  const tenant = await requireTenantContext();
  if (!canManageKnowledge(tenant.role)) {
    return <p className="notice">Only workspace owners and admins can create a business.</p>;
  }
  return (
    <section className="card stack">
      <div>
        <h1>New business</h1>
        <p className="muted">
          This creates an empty business boundary. It does not load knowledge.
        </p>
      </div>
      <form action={createBusinessAction} className="stack">
        <label className="field">
          Name
          <input name="name" required />
        </label>
        <label className="field">
          URL-safe slug
          <input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
        </label>
        <label className="field">
          Description
          <textarea name="description" />
        </label>
        <label className="field">
          Industry
          <input name="industry" />
        </label>
        <label className="field">
          Website URL
          <input name="websiteUrl" type="url" />
        </label>
        <button className="button" type="submit">
          Create business
        </button>
      </form>
    </section>
  );
}
