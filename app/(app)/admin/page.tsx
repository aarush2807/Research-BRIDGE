"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import {
  Badge,
  KeyValue,
  LinkButton,
  MetricStrip,
  Panel,
  SkeletonText,
  TextLink,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import { bpToIndex, formatDateTime } from "@/lib/format";
import type { MatchRun, ProjectList } from "@/lib/types";

const STATUS_TONE: Record<string, "neutral" | "info" | "success" | "warning" | "error"> = {
  proposed: "info",
  approved: "success",
  failed: "error",
  feasible_not_proven: "warning",
};

export default function AdminOverview() {
  const projects = useApiResource<ProjectList>(
    (id, signal) => api.projects(id, undefined, signal),
    [],
  );
  const runs = useApiResource<MatchRun[]>((id, signal) => api.runs(id, signal), []);

  const items = projects.data?.items ?? [];
  const activeProjects = items.filter((p) => p.active && p.capacity > 0);
  const totalCapacity = activeProjects.reduce((sum, p) => sum + p.capacity, 0);
  const latest = runs.data?.[0];
  const approvedRuns = (runs.data ?? []).filter((r) => r.status === "approved");

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="EUReCA administration"
        title="Overview"
        description="Cohort seat capacity, data readiness, and batch optimization runs. Placements release only after explicit approval."
        action={
          <div className="flex flex-wrap items-center gap-3">
            <LinkButton href="/admin/evidence" variant="secondary">
              Fairness evidence
            </LinkButton>
            <LinkButton href="/admin/run" variant="primary">
              Configure &amp; run
            </LinkButton>
          </div>
        }
      />

      <MetricStrip
        items={[
          {
            label: "Active openings",
            value: activeProjects.length,
            sublabel: `of ${items.length} total projects`,
          },
          {
            label: "Cohort seats",
            value: totalCapacity,
            sublabel: "Active seat capacity",
          },
          {
            label: "Recorded runs",
            value: runs.data?.length ?? 0,
            sublabel: `${approvedRuns.length} approved`,
          },
          {
            label: "Latest placements",
            value: latest ? latest.placement_count : "—",
            sublabel:
              latest?.minimum_score_bp !== null && latest?.minimum_score_bp !== undefined
                ? `Floor ${bpToIndex(latest.minimum_score_bp)}`
                : "No run yet",
          },
        ]}
      />

      <div className="grid gap-10 lg:grid-cols-2">
        <Panel
          title="Data readiness"
          action={<TextLink href="/admin/data" className="text-sm">Manage data</TextLink>}
        >
          {projects.error ? (
            <LoadError error={projects.error} onRetry={projects.refetch} />
          ) : projects.loading && !projects.data ? (
            <SkeletonText lines={3} />
          ) : (
            <dl className="grid grid-cols-2 gap-y-4 border-y border-divider py-4">
              <KeyValue label="Total projects" value={items.length} />
              <KeyValue label="Active with capacity" value={activeProjects.length} />
              <KeyValue label="Total active seats" value={totalCapacity} />
              <KeyValue
                label="Zero-capacity or inactive"
                value={items.length - activeProjects.length}
              />
            </dl>
          )}
        </Panel>

        <Panel title="Latest run">
          {runs.error ? (
            <LoadError error={runs.error} onRetry={runs.refetch} />
          ) : runs.loading && !runs.data ? (
            <SkeletonText lines={3} />
          ) : !latest ? (
            <p className="text-sm text-ink-secondary">
              No runs recorded yet. Start a batch from{" "}
              <TextLink href="/admin/run" className="text-sm">
                Configure &amp; run
              </TextLink>
              .
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge tone={STATUS_TONE[latest.status] ?? "neutral"}>{latest.status}</Badge>
                {latest.stale ? <Badge tone="warning">Stale</Badge> : null}
              </div>
              <dl className="grid grid-cols-2 gap-4 border-y border-divider py-4">
                <KeyValue label="Placements" value={latest.placement_count} />
                <KeyValue label="Created" value={formatDateTime(latest.created_at)} />
              </dl>
              <div>
                <LinkButton href={`/admin/run?run=${latest.id}`} variant="secondary">
                  Review this run
                </LinkButton>
              </div>
            </div>
          )}
        </Panel>
      </div>

      <Panel title="Recent runs">
        {runs.data && runs.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border-y border-divider text-sm">
              <thead>
                <tr className="border-b border-divider text-left text-xs text-ink-muted">
                  <th className="py-2.5 pr-4 font-medium">Run</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Placements</th>
                  <th className="py-2.5 pr-4 text-right font-medium">Min index</th>
                  <th className="py-2.5 pr-4 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {runs.data.map((run) => (
                  <tr key={run.id} className="hover:bg-subtle/50">
                    <td className="py-3 pr-4">
                      <Link
                        className="rb-link font-mono text-xs"
                        href={`/admin/run?run=${run.id}`}
                      >
                        {run.id.slice(0, 16)}…
                      </Link>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={STATUS_TONE[run.status] ?? "neutral"}>{run.status}</Badge>
                        {run.stale ? <Badge tone="warning">Stale</Badge> : null}
                      </div>
                    </td>
                    <td className="tnum py-3 pr-4 text-right text-ink">
                      {run.placement_count}
                    </td>
                    <td className="tnum py-3 pr-4 text-right text-ink-secondary">
                      {run.minimum_score_bp !== null ? bpToIndex(run.minimum_score_bp) : "—"}
                    </td>
                    <td className="py-3 pr-4 text-ink-secondary">
                      {formatDateTime(run.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-ink-secondary">No runs recorded yet.</p>
        )}
      </Panel>
    </div>
  );
}
