import { notFound, redirect } from "next/navigation";
import {
  UnconnectedWorkspace,
  workspacePages,
  type WorkspacePage,
} from "@/components/operator/unconnected-workspace";
import { getPublicEnv } from "@/lib/validation/env";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section?: string[] }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const [{ section: segments = [] }, { view }] = await Promise.all([params, searchParams]);
  if (segments.length > 1) notFound();
  const section = segments[0] ?? "overview";
  if (section === "experiments") redirect("/workspace/execution?view=experiments");
  if (section === "canary") redirect("/workspace/execution?view=campaigns");
  if (!Object.hasOwn(workspacePages, section)) notFound();
  let connectionAvailable = false;
  try {
    getPublicEnv();
    connectionAvailable = true;
  } catch {
    // Unknown connection details are not a working account connection.
  }
  return (
    <UnconnectedWorkspace
      section={section as WorkspacePage}
      view={view}
      connectionAvailable={connectionAvailable}
    />
  );
}
