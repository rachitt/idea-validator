import type { Metadata } from "next";

import { PageHeader } from "@/components/shell/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { listWorkspacesForUser } from "@/lib/auth/access";
import { capabilitiesForRole } from "@/lib/auth/capabilities";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Settings" };

const ROLE_SUMMARY: Record<string, string> = {
  owner: "Full control, including members, billing, and deletion.",
  admin: "Manages projects and members, but cannot transfer ownership.",
  editor: "Edits projects, adds evidence, runs experiments, records results.",
  viewer: "Reads projects and exports. Cannot change scores or evidence.",
};

export default async function SettingsPage() {
  const user = await requireUser();
  const workspaces = await listWorkspacesForUser(user.id);

  return (
    <>
      <PageHeader
        title="Settings"
        description="Your account and the workspaces you belong to."
      />

      <div className="flex flex-col gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardBody>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <div>
                <dt className="text-[0.8125rem] font-medium text-ink-faint">
                  Name
                </dt>
                <dd className="text-[0.9375rem] text-ink">
                  {user.name ?? "Not set"}
                </dd>
              </div>
              <div>
                <dt className="text-[0.8125rem] font-medium text-ink-faint">
                  Email
                </dt>
                <dd className="font-mono text-[0.9375rem] text-ink">
                  {user.email}
                </dd>
              </div>
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Workspaces</CardTitle>
            <p className="text-[0.875rem] text-ink-muted">
              Projects live inside a workspace. Nothing is shared between them.
            </p>
          </CardHeader>
          <CardBody>
            <ul className="flex flex-col gap-3">
              {workspaces.map((workspace) => (
                <li
                  key={workspace.id}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-border-subtle pb-3 last:border-b-0 last:pb-0"
                >
                  <span className="font-medium text-ink">{workspace.name}</span>
                  <Badge tone="neutral">{workspace.role}</Badge>
                  <span className="font-mono text-[0.8125rem] text-ink-faint">
                    {capabilitiesForRole(workspace.role).size} permissions
                  </span>
                  <span className="w-full text-[0.875rem] text-ink-muted">
                    {ROLE_SUMMARY[workspace.role]}
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
