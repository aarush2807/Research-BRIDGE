"use client";

import { api } from "@/lib/api";
import { useDemo } from "@/lib/demo-context";
import { useApiResource } from "@/lib/use-api";
import {
  Badge,
  LinkButton,
  MetricStrip,
  Panel,
  ProgressSeal,
  SkeletonText,
  TextLink,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import type { FacultyAssignment, ProjectList } from "@/lib/types";

export default function FacultyOverview() {
  const { identity, personaLabel } = useDemo();
  const projects = useApiResource<ProjectList>(
    (id, signal) => api.projects(id, undefined, signal),
    [],
  );
  const assignments = useApiResource<FacultyAssignment[]>(
    (id, signal) => api.facultyAssignments(id.personaId, id, signal),
    [],
  );

  const mine =
    projects.data?.items.filter((p) => p.faculty_id === identity?.personaId) ?? [];
  const activeCount = mine.filter((p) => p.active).length;
  const totalCapacity = mine.reduce((sum, p) => sum + p.capacity, 0);
  const assignedList = assignments.data ?? [];

  const countByProject = new Map<string, number>();
  assignedList.forEach((a) => {
    countByProject.set(a.project_id, (countByProject.get(a.project_id) ?? 0) + 1);
  });

  if (projects.error) {
    return <LoadError error={projects.error} onRetry={projects.refetch} />;
  }

  if (projects.loading && !projects.data) {
    return (
      <Panel>
        <SkeletonText lines={5} />
      </Panel>
    );
  }

  return (
    <div className="space-y-12">
      <section aria-labelledby="faculty-overview-heading">
        <div className="grid gap-8 lg:grid-cols-[1fr_296px] lg:items-start lg:gap-12">
          <div>
            <p className="mb-2 text-xs text-ink-muted">Faculty workspace</p>
            <h1
              id="faculty-overview-heading"
              className="text-[2.5rem] leading-[1.1] font-normal tracking-[-0.025em] text-ink sm:text-[2.85rem]"
            >
              {assignedList.length > 0
                ? `${assignedList.length} approved candidate${assignedList.length === 1 ? "" : "s"} assigned`
                : `${activeCount} active project opening${activeCount === 1 ? "" : "s"}`}
            </h1>
            <p className="mt-4 max-w-2xl text-[16px] leading-[1.65] text-ink-secondary">
              Publish hypothetical openings with explicit mandatory and trainable skills. Candidate
              matches appear once an administrator approves a cohort batch run.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <LinkButton href="/faculty/projects" variant="primary">
                Manage projects
              </LinkButton>
              <TextLink href="/faculty/candidates">View assigned candidates</TextLink>
            </div>
          </div>

          <aside
            aria-label="Faculty identity summary"
            className="border-t border-divider pt-6 lg:border-t-0 lg:border-l lg:pt-1 lg:pl-8"
          >
            <p className="text-[16px] font-semibold text-ink">{personaLabel(identity)}</p>
            <dl className="mt-3 space-y-2 text-[15px]">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Active projects</dt>
                <dd className="tnum text-ink">{activeCount}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Configured seats</dt>
                <dd className="tnum text-ink">{totalCapacity}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Approved matches</dt>
                <dd className="tnum text-ink">{assignedList.length}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-ink-muted">
              Fictional faculty persona for the synthetic prototype.
            </p>
          </aside>
        </div>
      </section>

      <MetricStrip
        items={[
          { label: "Total openings", value: mine.length, sublabel: "Hypothetical records" },
          {
            label: "Active projects",
            value: activeCount,
            sublabel: `${mine.length - activeCount} inactive`,
          },
          { label: "Total seats", value: totalCapacity, sublabel: "Configured capacity" },
          {
            label: "Approved matches",
            value: assignedList.length,
            sublabel: totalCapacity > 0 ? `of ${totalCapacity} seats` : "Pending run",
          },
        ]}
      />

      <Panel
        title="Your project openings"
        description="Seat utilization reflects the latest administrator-approved run."
        action={<TextLink href="/faculty/projects">Edit projects</TextLink>}
      >
        {mine.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            No projects published yet. Create a hypothetical opening on the Projects page.
          </p>
        ) : (
          <ul className="divide-y divide-divider border-y border-divider">
            {mine.map((p) => {
              const filled = countByProject.get(p.id) ?? 0;
              return (
                <li key={p.id} className="space-y-3 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <p className="text-[15px] font-medium text-ink">{p.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {p.department} · {p.capacity} seat{p.capacity === 1 ? "" : "s"} ·{" "}
                        {p.commitment_hours} hrs/wk · {p.modality}
                      </p>
                    </div>
                    <Badge tone={p.active ? "success" : "neutral"}>
                      {p.active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  {p.capacity > 0 ? (
                    <ProgressSeal
                      label={`Seat utilization (${p.id})`}
                      value={filled}
                      max={p.capacity}
                      detail={`${filled}/${p.capacity} filled`}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
