"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import {
  Badge,
  EmptyState,
  Field,
  Panel,
  SkeletonText,
  StatusCallout,
  TextInput,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import type { FacultyAssignment, ProjectList } from "@/lib/types";

export default function FacultyCandidatesPage() {
  const assignments = useApiResource<FacultyAssignment[]>(
    (id, signal) => api.facultyAssignments(id.personaId, id, signal),
    [],
  );
  const projects = useApiResource<ProjectList>(
    (id, signal) => api.projects(id, undefined, signal),
    [],
  );
  const [filterText, setFilterText] = useState("");

  const titleById = useMemo(() => {
    const map = new Map<string, string>();
    projects.data?.items.forEach((p) => map.set(p.id, p.title));
    return map;
  }, [projects.data]);

  const filtered = useMemo(() => {
    const needle = filterText.trim().toLowerCase();
    const all = assignments.data ?? [];
    if (!needle) return all;
    return all.filter(
      (a) =>
        a.student_display_name.toLowerCase().includes(needle) ||
        a.student_id.toLowerCase().includes(needle) ||
        a.project_id.toLowerCase().includes(needle) ||
        (titleById.get(a.project_id) ?? "").toLowerCase().includes(needle),
    );
  }, [assignments.data, filterText, titleById]);

  const grouped = new Map<string, FacultyAssignment[]>();
  filtered.forEach((a) => {
    const list = grouped.get(a.project_id) ?? [];
    list.push(a);
    grouped.set(a.project_id, list);
  });

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Faculty workspace"
        title="Assigned candidates"
        description="Candidates appear only after an EUReCA administrator approves a cohort batch run."
      />

      <StatusCallout tone="info">
        Synthetic candidates from the latest approved run. No email is sent and no unplaced
        learner records are exposed.
      </StatusCallout>

      {(assignments.data ?? []).length > 0 ? (
        <div className="max-w-md">
          <Field label="Filter candidates or projects" htmlFor="cand-filter">
            <TextInput
              id="cand-filter"
              placeholder="Candidate name, student id, or project…"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
          </Field>
        </div>
      ) : null}

      {assignments.error ? (
        <LoadError error={assignments.error} onRetry={assignments.refetch} />
      ) : assignments.loading && !assignments.data ? (
        <Panel>
          <SkeletonText lines={4} />
        </Panel>
      ) : (assignments.data ?? []).length === 0 ? (
        <EmptyState title="No assigned candidates yet">
          Either no batch has been approved yet, or none of your projects received assignments in
          the latest approved run.
        </EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState title="No candidates match your filter">
          Clear the search field to inspect all assigned candidates.
        </EmptyState>
      ) : (
        Array.from(grouped.entries()).map(([projectId, items]) => (
          <Panel
            key={projectId}
            title={
              titleById.get(projectId)
                ? `${titleById.get(projectId)} (${projectId})`
                : projectId
            }
            description={`${items.length} assigned candidate${items.length === 1 ? "" : "s"}`}
          >
            <ul className="divide-y divide-divider border-y border-divider">
              {items.map((candidate) => (
                <li key={candidate.student_id} className="space-y-2 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-3">
                    <div>
                      <span className="text-[15px] font-medium text-ink">
                        {candidate.student_display_name}
                      </span>
                      <span className="ml-2 font-mono text-xs text-ink-muted">
                        {candidate.student_id}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone="success">Approved match</Badge>
                      <span className="tnum text-sm text-ink-secondary">
                        Index {candidate.compatibility_index}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-secondary">
                    {candidate.explanation}
                  </p>
                  <p className="text-xs text-ink-muted">{candidate.synthetic_label}</p>
                </li>
              ))}
            </ul>
          </Panel>
        ))
      )}
    </div>
  );
}
