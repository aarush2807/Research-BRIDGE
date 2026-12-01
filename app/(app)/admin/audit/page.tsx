"use client";

import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import { Badge, EmptyState, Field, Panel, SkeletonText, TextInput } from "@/components/ui";
import { LoadError } from "@/components/states";
import { cn, formatDateTime, titleCase } from "@/lib/format";
import type { DecisionAudit, DemoRole } from "@/lib/types";

const ROLE_FILTERS: Array<{ key: "all" | DemoRole; label: string }> = [
  { key: "all", label: "All actors" },
  { key: "admin", label: "Admin" },
  { key: "faculty", label: "Faculty" },
  { key: "student", label: "Student" },
];

export default function AdminAuditPage() {
  const audit = useApiResource<DecisionAudit[]>((id, signal) => api.audit(id, signal), []);
  const [roleFilter, setRoleFilter] = useState<"all" | DemoRole>("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const events = audit.data ?? [];
    const needle = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (roleFilter !== "all" && ev.actor_role !== roleFilter) return false;
      if (!needle) return true;
      return (
        ev.event_type.toLowerCase().includes(needle) ||
        ev.entity_type.toLowerCase().includes(needle) ||
        (ev.entity_id ?? "").toLowerCase().includes(needle) ||
        ev.actor_persona_id.toLowerCase().includes(needle) ||
        (ev.reason ?? "").toLowerCase().includes(needle)
      );
    });
  }, [audit.data, roleFilter, search]);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="EUReCA administration"
        title="Audit timeline"
        description="Append-only record of imports, ballot submissions, configuration changes, runs, approvals, and resets."
      />

      {(audit.data ?? []).length > 0 ? (
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-60 flex-1">
            <Field label="Filter audit events" htmlFor="audit-search">
              <TextInput
                id="audit-search"
                placeholder="Search event type, persona, or run id…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </Field>
          </div>
          <div
            className="inline-flex flex-wrap border border-[#bdbab2] bg-surface"
            role="group"
            aria-label="Filter by actor role"
          >
            {ROLE_FILTERS.map((f, idx) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setRoleFilter(f.key)}
                className={cn(
                  "min-h-10 cursor-pointer px-3 py-1.5 text-xs transition-colors",
                  idx > 0 ? "border-l border-divider" : "",
                  roleFilter === f.key
                    ? "bg-ink font-medium text-canvas"
                    : "text-ink-secondary hover:bg-subtle hover:text-ink",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <Panel
        title="Recorded events"
        description={
          audit.data
            ? `Showing ${filtered.length} of ${audit.data.length} recorded event${audit.data.length === 1 ? "" : "s"}`
            : undefined
        }
      >
        {audit.error ? (
          <LoadError error={audit.error} onRetry={audit.refetch} />
        ) : audit.loading && !audit.data ? (
          <SkeletonText lines={6} />
        ) : !audit.data || audit.data.length === 0 ? (
          <EmptyState title="No audit events yet">
            Decision events appear here as actions occur in the prototype.
          </EmptyState>
        ) : filtered.length === 0 ? (
          <EmptyState title="No events match your filter">
            Adjust the search or actor filter to inspect recorded audit events.
          </EmptyState>
        ) : (
          <ol className="divide-y divide-divider border-y border-divider">
            {filtered.map((event) => (
              <li
                key={event.id}
                className="grid gap-1.5 py-3.5 sm:grid-cols-[190px_1fr_auto] sm:items-baseline sm:gap-6"
              >
                <span className="tnum text-xs text-ink-muted">
                  {formatDateTime(event.created_at)}
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-medium text-ink">
                      {titleCase(event.event_type)}
                    </span>
                    <span className="font-mono text-xs text-ink-muted">
                      {event.actor_persona_id}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-ink-secondary">
                    {event.entity_type}
                    {event.entity_id ? `: ${event.entity_id}` : ""}
                    {event.reason ? ` — ${event.reason}` : ""}
                  </p>
                </div>
                <div className="sm:text-right">
                  <Badge
                    tone={
                      event.actor_role === "admin"
                        ? "accent"
                        : event.actor_role === "faculty"
                          ? "info"
                          : "neutral"
                    }
                  >
                    {event.actor_role}
                  </Badge>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}
