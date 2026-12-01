"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useDemo } from "@/lib/demo-context";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Panel,
  ProgressSeal,
  SkeletonText,
  StatusCallout,
  TextArea,
  TextInput,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import { ScoreBreakdown } from "@/components/score-breakdown";
import { bpToIndex, cn, reasonLabel } from "@/lib/format";
import { skillLabel } from "@/lib/taxonomy";
import type {
  OutreachDraft,
  Recommendation,
  Roadmap,
  RoadmapTask,
  StudentOutcome,
} from "@/lib/types";

export default function StudentOutcomePage() {
  const outcome = useApiResource<StudentOutcome>(
    (id, signal) => api.outcome(id.personaId, id, signal),
    [],
  );
  const recommendations = useApiResource<Recommendation[]>(
    (id, signal) => api.recommendations(id.personaId, id, signal),
    [],
  );

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Student placement"
        title="Placement & roadmap"
        description="Administrator-approved placements are separate from independent compatibility previews. Nothing here sends email."
      />

      {outcome.error ? (
        <LoadError error={outcome.error} onRetry={outcome.refetch} />
      ) : outcome.loading && !outcome.data ? (
        <Panel>
          <SkeletonText lines={4} />
        </Panel>
      ) : outcome.data ? (
        <OutcomePanel outcome={outcome.data} recommendations={recommendations.data ?? []} />
      ) : null}

      {outcome.data?.status === "placed" ? <FollowThrough /> : null}

      <Panel
        title="Independent recommendations"
        description="Ranked by compatibility index. These previews are not an allocation result."
      >
        {recommendations.error ? (
          <LoadError error={recommendations.error} onRetry={recommendations.refetch} />
        ) : recommendations.loading && !recommendations.data ? (
          <SkeletonText lines={4} />
        ) : !recommendations.data || recommendations.data.length === 0 ? (
          <EmptyState title="No eligible recommendations yet">
            Complete required profile fields and rank projects, or accept suggestions, to view
            eligible matches.
          </EmptyState>
        ) : (
          <Recommendations items={recommendations.data} />
        )}
      </Panel>
    </div>
  );
}

function OutcomePanel({
  outcome,
  recommendations,
}: {
  outcome: StudentOutcome;
  recommendations: Recommendation[];
}) {
  if (outcome.status === "pending") {
    return (
      <StatusCallout tone="info" title="No approved placement yet">
        {outcome.notice}
      </StatusCallout>
    );
  }
  if (outcome.status === "placed" && outcome.assignment) {
    const matchedRec = recommendations.find(
      (r) => r.project.id === outcome.assignment?.project_id,
    );
    return (
      <Panel title="Approved placement" action={<Badge tone="success">Placed</Badge>}>
        <div className="space-y-5">
          <div className="border-b border-divider pb-4">
            <p className="text-[17px] text-ink">
              Assigned to{" "}
              <span className="font-semibold">
                {matchedRec
                  ? `${matchedRec.project.title} (${outcome.assignment.project_id})`
                  : outcome.assignment.project_id}
              </span>{" "}
              with compatibility index{" "}
              <span className="tnum font-medium text-ink">
                {bpToIndex(outcome.assignment.score_bp)}
              </span>
              .
            </p>
            {matchedRec ? (
              <p className="mt-1 text-sm text-ink-secondary">
                {matchedRec.project.department} · {matchedRec.project.commitment_hours} hrs/wk ·{" "}
                {matchedRec.project.modality}
              </p>
            ) : null}
          </div>

          <StatusCallout tone="info" title="Cohort rationale">
            {outcome.assignment.global_rationale}
          </StatusCallout>

          {matchedRec ? (
            <div className="pt-2">
              <ScoreBreakdown pair={matchedRec.pair_score} />
            </div>
          ) : null}

          <p className="text-xs text-ink-muted">{outcome.notice}</p>
        </div>
      </Panel>
    );
  }
  return (
    <Panel title="Batch outcome" action={<Badge tone="warning">Unplaced</Badge>}>
      <p className="text-[15px] text-ink">This cohort run did not place your ballot. Recorded reasons:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
        {outcome.reasons.length === 0 ? (
          <li>No specific reason recorded.</li>
        ) : (
          outcome.reasons.map((reason) => <li key={reason}>{reasonLabel(reason)}</li>)
        )}
      </ul>
      <p className="mt-3 text-xs text-ink-muted">{outcome.notice}</p>
    </Panel>
  );
}

function Recommendations({ items }: { items: Recommendation[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.project.id ?? null);
  return (
    <div className="divide-y divide-divider border-y border-divider">
      {items.map((rec, idx) => {
        const open = openId === rec.project.id;
        return (
          <div key={rec.project.id}>
            <button
              type="button"
              className="flex w-full cursor-pointer items-baseline justify-between gap-4 py-3.5 text-left transition-colors hover:bg-subtle/60"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : rec.project.id)}
            >
              <span className="flex items-baseline gap-3">
                <span className="tnum w-6 shrink-0 text-xs text-ink-muted">{idx + 1}.</span>
                <span>
                  <span className="block text-[15px] font-medium text-ink">
                    {rec.project.title}
                  </span>
                  <span className="text-xs text-ink-secondary">
                    {rec.project.department} · {rec.project.commitment_hours} hrs/wk
                  </span>
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="tnum text-sm text-ink-secondary">
                  Index {bpToIndex(rec.pair_score.total_bp)}
                </span>
                {open ? (
                  <ChevronUp size={15} className="text-ink-muted" aria-hidden="true" />
                ) : (
                  <ChevronDown size={15} className="text-ink-muted" aria-hidden="true" />
                )}
              </span>
            </button>
            {open ? (
              <div className="border-t border-divider bg-surface/65 px-4 py-5">
                <ScoreBreakdown pair={rec.pair_score} />
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function FollowThrough() {
  const { identity } = useDemo();
  const roadmap = useApiResource<Roadmap>(
    (id, signal) => api.roadmap(id.personaId, id, signal),
    [],
  );
  const outreach = useApiResource<OutreachDraft>(
    (id, signal) => api.outreach(id.personaId, id, signal),
    [],
  );

  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <Panel
        title="Skill roadmap"
        description="Checklist items record preparation progress only; they do not verify mastery."
      >
        {roadmap.error ? (
          <LoadError error={roadmap.error} onRetry={roadmap.refetch} />
        ) : roadmap.loading && !roadmap.data ? (
          <SkeletonText lines={5} />
        ) : roadmap.data ? (
          <RoadmapView
            roadmap={roadmap.data}
            onChange={roadmap.refetch}
            identityOk={!!identity}
          />
        ) : null}
      </Panel>

      <Panel title="Outreach draft" description="Local draft only. ResearchBridge never sends email.">
        {outreach.error ? (
          <LoadError error={outreach.error} onRetry={outreach.refetch} />
        ) : outreach.loading && !outreach.data ? (
          <SkeletonText lines={6} />
        ) : outreach.data ? (
          <OutreachEditor draft={outreach.data} onSaved={outreach.refetch} />
        ) : null}
      </Panel>
    </div>
  );
}

function RoadmapView({
  roadmap,
  onChange,
  identityOk,
}: {
  roadmap: Roadmap;
  onChange: () => void;
  identityOk: boolean;
}) {
  const { identity } = useDemo();
  const [filter, setFilter] = useState<"all" | "mandatory" | "trainable">("all");
  const weeks = Array.from({ length: roadmap.weeks }, (_, i) => i + 1);

  const completedCount = roadmap.tasks.filter((t) => t.complete).length;
  const totalHours = roadmap.tasks.reduce((sum, t) => sum + Number(t.estimated_hours || 0), 0);

  async function toggle(task: RoadmapTask) {
    if (!identity) return;
    try {
      await api.patchRoadmapTask(roadmap.id, task.id, identity, !task.complete);
      onChange();
    } catch (err) {
      if (err instanceof ApiError) alert(err.message);
    }
  }

  return (
    <div className="space-y-5">
      {roadmap.relationship === "not_a_placement" ? (
        <StatusCallout tone="warning">
          This roadmap targets a preferred or aspirational project. It is not a placement.
        </StatusCallout>
      ) : null}

      <div className="space-y-3 border-b border-divider pb-4">
        <ProgressSeal
          label="Preparation progress"
          value={completedCount}
          max={roadmap.tasks.length}
          detail={`${completedCount}/${roadmap.tasks.length} tasks · ~${totalHours}h total`}
        />
        <div className="flex flex-wrap gap-1.5">
          {(["all", "mandatory", "trainable"] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                "cursor-pointer border px-2.5 py-1 text-xs transition-colors",
                filter === key
                  ? "border-ink bg-ink font-medium text-canvas"
                  : "border-divider bg-surface text-ink-secondary hover:border-ink hover:text-ink",
              )}
            >
              {key === "all" ? "All tasks" : key.charAt(0).toUpperCase() + key.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {weeks.map((week) => {
        const tasks = roadmap.tasks.filter(
          (t) => t.week === week && (filter === "all" || t.priority === filter),
        );
        if (tasks.length === 0) return null;
        return (
          <div key={week}>
            <h3 className="text-xs font-semibold text-ink-muted">Week {week}</h3>
            <ul className="mt-2 divide-y divide-divider border-y border-divider">
              {tasks.map((task) => (
                <li key={task.id} className="py-3">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={task.complete}
                      disabled={!identityOk}
                      onChange={() => toggle(task)}
                      className="mt-1 h-4 w-4 accent-[#191919]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">
                        {task.concrete_task}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-muted">
                        {skillLabel(task.skill_id)} ({task.skill_id}) · {task.priority} ·{" "}
                        {task.estimated_hours}h · level {task.current_proficiency}→
                        {task.target_proficiency}
                      </span>
                      <span className="mt-1 block text-xs text-ink-secondary">
                        Deliverable: {task.deliverable}. Success check: {task.success_check}.
                      </span>
                      {task.resource_url ? (
                        <a
                          className="rb-link mt-1 inline-block text-xs"
                          href={task.resource_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {task.resource_label}
                        </a>
                      ) : (
                        <span className="mt-1 block text-xs text-ink-muted">
                          {task.resource_label}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function OutreachEditor({ draft, onSaved }: { draft: OutreachDraft; onSaved: () => void }) {
  const { identity } = useDemo();
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.edited_body || draft.body);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSubject(draft.subject);
    setBody(draft.edited_body || draft.body);
  }, [draft]);

  async function save() {
    if (!identity) return;
    setSaving(true);
    setStatus(null);
    try {
      await api.patchOutreach(identity.personaId, identity, {
        subject,
        edited_body: body,
      });
      setStatus("Saved locally.");
      onSaved();
    } catch (err) {
      if (err instanceof ApiError) setStatus(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      setStatus("Copied to clipboard.");
    } catch {
      setStatus("Copy is unavailable in this browser.");
    }
  }

  async function download() {
    if (!identity) return;
    try {
      const text = await api.outreachText(identity.personaId, identity);
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `outreach-${identity.personaId}.txt`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatus("Downloaded draft.");
    } catch (err) {
      if (err instanceof ApiError) setStatus(err.message);
    }
  }

  return (
    <div className="space-y-4">
      <Field label="Subject" htmlFor="subject">
        <TextInput id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
      </Field>
      <Field label="Message" htmlFor="body">
        <TextArea
          id="body"
          className="min-h-48"
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
      </Field>
      <p className="text-xs text-ink-muted">{draft.notice}</p>
      {status ? (
        <p role="status" className="text-xs font-medium text-success">
          {status}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" loading={saving} onClick={save}>
          Save
        </Button>
        <Button variant="secondary" onClick={copy}>
          Copy
        </Button>
        <Button variant="secondary" onClick={download}>
          Download .txt
        </Button>
      </div>
    </div>
  );
}
