import { notFound } from "next/navigation";

import { ProjectStatusBadge } from "@/components/domain/status-badge";
import { ProjectNav } from "@/components/shell/project-nav";
import { isAccessError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/session";
import { getProject } from "@/lib/projects/service";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ projectId: string }>;
}) {
  const user = await requireUser();
  const { projectId } = await params;

  let project;

  try {
    project = await getProject(user.id, projectId);
  } catch (error) {
    // A project in another workspace is reported as missing, not forbidden.
    if (isAccessError(error)) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-10">
      <div className="lg:w-52 lg:shrink-0">
        <div className="mb-4 hidden lg:block">
          <p className="text-[0.9375rem] leading-snug font-semibold text-ink">
            {project.name}
          </p>
          <div className="mt-1.5">
            <ProjectStatusBadge status={project.status} />
          </div>
        </div>
        <ProjectNav projectId={project.id} />
      </div>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
