"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useDemo } from "@/lib/demo-context";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  KeyValue,
  Panel,
  ProgressSeal,
  Select,
  SkeletonText,
  StatusCallout,
  TextInput,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import { ScoreBreakdown } from "@/components/score-breakdown";
import { bpToIndex, cn, newIdempotencyKey, reasonLabel } from "@/lib/format";
import type { Assignment, MatchRun, NormalizedConfig, PairScore, RunReview } from "@/lib/types";

const FACTORS: Array<{
  key: keyof NormalizedConfig["config"]["weights"];
  label: string;
  short: string;
  color: string;
}> = [
  { key: "interest", label: "Research interest", short: "Interest", color: "#191919" },
  { key: "technical_skill", label: "Technical skill", short: "Skill", color: "#1b3b8b" },
  { key: "availability", label: "Availability", short: "Schedule", color: "#4a4a46" },
  { key: "preference", label: "Ranked preference", short: "Ballot", color: "#76756e" },
  { key: "learning_goal", label: "Learning goal", short: "Goals", color: "#9c9a92" },
];

const PRESETS: Array<{ name: string; weights: Record<string, string>; threshold: string }> = [
  {
    name: "Balanced default",
    weights: {
      interest: "35",
      technical_skill: "25",
      availability: "15",
      preference: "15",
      learning_goal: "10",
    },
    threshold: "50",
  },
  {
    name: "Skill-focused",
    weights: {
      interest: "25",
      technical_skill: "40",
      availability: "15",
      preference: "10",
      learning_goal: "10",
    },
    threshold: "55",
  },
  {
    name: "Mentoring & growth",
    weights: {
      interest: "35",
      technical_skill: "15",
      availability: "15",
      preference: "15",
      learning_goal: "20",
    },
    threshold: "45",
  },
];

export default function AdminRunPage() {
  return (
    <Suspense fallback={<SkeletonText lines={6} />}>
      <AdminRun />
    </Suspense>
  );
}

function AdminRun() {
  const { identity } = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const selectedRunId = params.get("run");

  const config = useApiResource<NormalizedConfig>(
    (id, signal) => api.config(id, signal),
    [],
  );
  const allRuns = useApiResource<MatchRun[]>((id, signal) => api.runs(id, signal), []);

  const [weights, setWeights] = useState<Record<string, string>>({});
  const [threshold, setThreshold] = useState("60");
  const [preview, setPreview] = useState<NormalizedConfig | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);

  useEffect(() => {
    if (config.data) {
      setWeights({ ...config.data.config.weights });
      setThreshold(config.data.config.threshold);
    }
  }, [config.data]);

  const liveNormalized = useMemo(() => {
    const nums = FACTORS.map((f) => Math.max(0, Number(weights[f.key] ?? 0) || 0));
    const total = nums.reduce((a, b) => a + b, 0);
    return FACTORS.map((f, idx) => ({
      name: f.short,
      share: total > 0 ? Number(((nums[idx]! / total) * 100).toFixed(1)) : 0,
      color: f.color,
    }));
  }, [weights]);

  function buildConfig() {
    return {
      weights: {
        interest: weights.interest ?? "0",
        technical_skill: weights.technical_skill ?? "0",
        availability: weights.availability ?? "0",
        preference: weights.preference ?? "0",
        learning_goal: weights.learning_goal ?? "0",
      },
      threshold,
      score_version: config.data?.config.score_version ?? "rb-score-v1",
      taxonomy_version: config.data?.config.taxonomy_version ?? "rb-taxonomy-v1",
      solver_seed: 731,
      worker_count: 1 as const,
    };
  }

  async function doPreview() {
    if (!identity) return;
    setPreviewError(null);
    try {
      const result = await api.previewConfig(identity, buildConfig());
      setPreview(result);
    } catch (err) {
      if (err instanceof ApiError) {
        setPreview(null);
        setPreviewError(err.message);
      }
    }
  }

  async function runBatch() {
    if (!identity) return;
    setRunning(true);
    setRunError(null);
    try {
      await api.patchConfig(identity, {
        weights: buildConfig().weights,
        threshold,
      });
      const run = await api.createRun(identity, newIdempotencyKey("run"), {});
      allRuns.refetch();
      router.replace(`/admin/run?run=${run.id}`);
    } catch (err) {
      if (err instanceof ApiError) setRunError(err.message);
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="EUReCA administration"
        title="Configure & run"
        description="Adjust nonnegative factor weights, preview normalization, execute a cohort batch, and review assignments before approval."
      />

      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <Panel title="Scoring configuration">
          {config.error ? (
            <LoadError error={config.error} onRetry={config.refetch} />
          ) : config.loading && !config.data ? (
            <SkeletonText lines={5} />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs text-ink-muted">Presets:</span>
                {PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setWeights({ ...preset.weights });
                      setThreshold(preset.threshold);
                    }}
                    className="cursor-pointer border border-divider bg-surface px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:border-ink hover:text-ink"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                {FACTORS.map((factor) => {
                  const val = weights[factor.key] ?? "0";
                  return (
                    <Field key={factor.key} label={factor.label} htmlFor={`w-${factor.key}`}>
                      <div className="space-y-2">
                        <TextInput
                          id={`w-${factor.key}`}
                          type="number"
                          min={0}
                          value={val}
                          onChange={(e) =>
                            setWeights((prev) => ({ ...prev, [factor.key]: e.target.value }))
                          }
                        />
                        <input
                          type="range"
                          aria-label={`${factor.label} slider`}
                          min={0}
                          max={100}
                          value={Math.min(100, Math.max(0, Number(val) || 0))}
                          onChange={(e) =>
                            setWeights((prev) => ({ ...prev, [factor.key]: e.target.value }))
                          }
                          className="rb-range w-full"
                        />
                      </div>
                    </Field>
                  );
                })}
                <Field label="Minimum score (0–100)" htmlFor="threshold">
                  <div className="space-y-2">
                    <TextInput
                      id="threshold"
                      type="number"
                      min={0}
                      max={100}
                      value={threshold}
                      onChange={(e) => setThreshold(e.target.value)}
                    />
                    <input
                      type="range"
                      aria-label="Minimum score slider"
                      min={0}
                      max={100}
                      value={Math.min(100, Math.max(0, Number(threshold) || 0))}
                      onChange={(e) => setThreshold(e.target.value)}
                      className="rb-range w-full"
                    />
                  </div>
                </Field>
              </div>

              {previewError ? <StatusCallout tone="error">{previewError}</StatusCallout> : null}

              {preview ? (
                <StatusCallout tone="info" title="Normalized weights (preview)">
                  <ul className="mt-1 space-y-0.5">
                    {Object.entries(preview.normalized_weights_percent).map(([key, value]) => (
                      <li key={key} className="tnum text-sm">
                        {key}: {Number(value).toFixed(1)}%
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-ink-muted">
                    Preview does not modify stored scores.
                  </p>
                </StatusCallout>
              ) : null}

              <div className="flex flex-wrap gap-3 pt-1">
                <Button variant="secondary" onClick={doPreview}>
                  Preview weights
                </Button>
                <Button variant="primary" loading={running} onClick={runBatch}>
                  Run batch
                </Button>
              </div>
              {runError ? <StatusCallout tone="error">{runError}</StatusCallout> : null}
            </div>
          )}
        </Panel>

        <div className="space-y-8">
          <Panel
            title="Normalized share"
            description="Relative weight balance across the five compatibility factors."
          >
            <div
              role="img"
              className="h-48 w-full border border-divider bg-surface p-2"
              aria-label="Live weight distribution chart"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={liveNormalized} layout="vertical" margin={{ left: 6, right: 16 }}>
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    unit="%"
                    tick={{ fontSize: 11, fill: "#666660" }}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={66}
                    tick={{ fontSize: 11, fill: "#191919", fontWeight: 500 }}
                  />
                  <Tooltip
                    formatter={(val) => [`${val}%`, "Normalized share"]}
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      borderColor: "#bdbab2",
                      borderRadius: "0px",
                      fontSize: "12px",
                      color: "#191919",
                    }}
                  />
                  <Bar dataKey="share" radius={[0, 0, 0, 0]}>
                    {liveNormalized.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Solver stages" description="Deterministic, staged, and human-approved.">
            <ol className="divide-y divide-divider border-y border-divider text-sm text-ink-secondary">
              <li className="py-2.5">1. Validate the entire submitted cohort before optimizing.</li>
              <li className="py-2.5">2. Maximize total acceptable placements.</li>
              <li className="py-2.5">3. Maximize aggregate compatibility within maximum count.</li>
              <li className="py-2.5">4. Raise the minimum assigned score where feasible.</li>
              <li className="py-2.5">5. Break remaining ties via canonical order, independent of submission sequence.</li>
            </ol>
          </Panel>
        </div>
      </div>

      {selectedRunId ? (
        <RunReviewPanel runId={selectedRunId} otherRuns={allRuns.data ?? []} />
      ) : (
        <EmptyState title="No run selected">
          Execute a batch above or select an existing run from the overview to inspect assignments
          and approve placements.
        </EmptyState>
      )}
    </div>
  );
}

interface ComparisonPayload {
  run_id: string;
  other_run_id: string;
  placement_count_difference: number;
  total_score_bp_difference: number;
  changed_outcomes: Array<{
    student_id: string;
    run_project_id: string | null;
    other_run_project_id: string | null;
  }>;
  configuration_differences: Record<string, { run: unknown; other: unknown }>;
}

function RunReviewPanel({ runId, otherRuns }: { runId: string; otherRuns: MatchRun[] }) {
  const { identity } = useDemo();
  const review = useApiResource<RunReview>(
    (id, signal) => api.runReview(runId, id, signal),
    [runId],
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [shuffle, setShuffle] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [inspectedStudentId, setInspectedStudentId] = useState<string | null>(null);
  const [compareId, setCompareId] = useState<string>("");
  const [comparison, setComparison] = useState<ComparisonPayload | null>(null);

  const comparableRuns = otherRuns.filter((r) => r.id !== runId);

  useEffect(() => {
    setInspectedStudentId(null);
    setComparison(null);
    setCompareId("");
  }, [runId]);

  useEffect(() => {
    if (!compareId || !identity) {
      setComparison(null);
      return;
    }
    const controller = new AbortController();
    api
      .compareRuns(runId, compareId, identity, controller.signal)
      .then((res) => setComparison(res as unknown as ComparisonPayload))
      .catch(() => setComparison(null));
    return () => controller.abort();
  }, [compareId, identity, runId]);

  async function approve() {
    if (!identity) return;
    setBusy("approve");
    setMessage(null);
    try {
      await api.approveRun(runId, identity, newIdempotencyKey("approve"));
      setMessage({
        tone: "success",
        text: "Run approved. Students and faculty can now see results.",
      });
      review.refetch();
    } catch (err) {
      if (err instanceof ApiError) setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  async function runShuffle() {
    if (!identity) return;
    setBusy("shuffle");
    try {
      const result = (await api.shuffleTest(runId, identity, newIdempotencyKey("shuffle"))) as {
        identical_assignment_pass_count?: number;
      };
      setShuffle(result.identical_assignment_pass_count ?? null);
    } catch (err) {
      if (err instanceof ApiError) setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  async function downloadExport(format: "json" | "csv") {
    if (!identity) return;
    setBusy(`export-${format}`);
    setMessage(null);
    try {
      const { blob, filename } = await api.downloadRunExport(runId, format, identity);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setMessage({ tone: "success", text: `${format.toUpperCase()} export downloaded.` });
    } catch (err) {
      if (err instanceof ApiError) setMessage({ tone: "error", text: err.message });
    } finally {
      setBusy(null);
    }
  }

  if (review.error) return <LoadError error={review.error} onRetry={review.refetch} />;
  if (review.loading && !review.data) {
    return (
      <Panel title="Run review">
        <SkeletonText lines={6} />
      </Panel>
    );
  }
  if (!review.data) return null;

  const { run, assignments, pair_scores, unplaced, project_utilization } = review.data;
  const unplacedEntries = Object.entries(unplaced);
  const approved = run.status === "approved";

  const inspectedAssignment: Assignment | undefined = assignments.find(
    (a) => a.student_id === inspectedStudentId,
  );
  const inspectedPair: PairScore | undefined = inspectedAssignment
    ? pair_scores.find(
        (p) =>
          p.student_id === inspectedAssignment.student_id &&
          p.project_id === inspectedAssignment.project_id,
      )
    : undefined;

  return (
    <div className="space-y-10">
      <Panel
        title="Run review"
        description={`Run ${run.id.slice(0, 16)}… · seed ${run.solver_seed} · ${run.worker_count} worker`}
        action={
          <div className="flex items-center gap-2">
            {run.stale ? <Badge tone="warning">Stale</Badge> : null}
            <Badge tone={approved ? "success" : "info"}>{run.status}</Badge>
          </div>
        }
      >
        {message ? <StatusCallout tone={message.tone}>{message.text}</StatusCallout> : null}
        {run.stale ? (
          <div className="mt-3">
            <StatusCallout tone="warning" title="This draft is stale">
              Underlying data changed: {run.stale_reasons.join(", ") || "profile or project edits"}.
              Run a fresh batch before approving.
            </StatusCallout>
          </div>
        ) : null}

        <dl className="mt-4 grid grid-cols-2 gap-4 border-y border-divider py-4 sm:grid-cols-4">
          <KeyValue label="Placements" value={run.placement_count} />
          <KeyValue
            label="Minimum score"
            value={run.minimum_score_bp !== null ? bpToIndex(run.minimum_score_bp) : "—"}
          />
          <KeyValue label="Runtime (ms)" value={run.runtime_ms} />
          <KeyValue
            label="Optimality"
            value={run.optimality_limitation ? "Time-limited" : "Proven per stage"}
          />
        </dl>

        <div className="mt-6">
          <h3 className="mb-2 text-xs font-semibold text-ink-secondary">Executed solver stages</h3>
          <ol className="divide-y divide-divider border-y border-divider">
            {run.stage_evidence.map((stage, index) => (
              <li
                key={`${stage.name}-${index}`}
                className="flex flex-wrap items-baseline justify-between gap-3 py-2.5 text-sm"
              >
                <span>
                  <span className="font-medium text-ink">
                    {index + 1}. {stage.name.replaceAll("_", " ")}
                  </span>
                  {stage.detail ? (
                    <span className="ml-2 text-xs text-ink-muted">{stage.detail}</span>
                  ) : null}
                </span>
                <span className="tnum text-xs text-ink-secondary">
                  {stage.status} · {stage.runtime_ms} ms
                  {stage.objective !== null ? ` · obj ${stage.objective}` : ""}
                </span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            variant="primary"
            loading={busy === "approve"}
            onClick={approve}
            disabled={approved || run.stale}
          >
            {approved ? "Approved" : "Approve run"}
          </Button>
          <Button variant="secondary" loading={busy === "shuffle"} onClick={runShuffle}>
            Run shuffle test
          </Button>
          <Button
            variant="secondary"
            loading={busy === "export-json"}
            onClick={() => downloadExport("json")}
          >
            Export JSON
          </Button>
          <Button
            variant="secondary"
            loading={busy === "export-csv"}
            onClick={() => downloadExport("csv")}
          >
            Export CSV
          </Button>
        </div>

        {shuffle !== null ? (
          <p className="mt-3 tnum text-sm font-medium text-success">
            Shuffle test: {shuffle}/20 permutations produced identical assignments.
          </p>
        ) : null}
      </Panel>

      {comparableRuns.length > 0 ? (
        <Panel
          title="Compare runs"
          description="Diff placement counts, total compatibility, and student assignments against another run."
        >
          <div className="max-w-sm">
            <Field label="Baseline run" htmlFor="compare-run-select">
              <Select
                id="compare-run-select"
                value={compareId}
                onChange={(e) => setCompareId(e.target.value)}
              >
                <option value="">Select another run to compare…</option>
                {comparableRuns.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id.slice(0, 16)}… ({r.status} · {r.placement_count} placed)
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {comparison ? (
            <div className="mt-5 space-y-3 border-t border-divider pt-4">
              <div className="flex flex-wrap items-center gap-6 text-sm">
                <span>
                  Placements:{" "}
                  <strong className="tnum">
                    {comparison.placement_count_difference >= 0 ? "+" : ""}
                    {comparison.placement_count_difference}
                  </strong>
                </span>
                <span>
                  Total compatibility delta:{" "}
                  <strong className="tnum">
                    {comparison.total_score_bp_difference >= 0 ? "+" : ""}
                    {bpToIndex(comparison.total_score_bp_difference)}
                  </strong>
                </span>
                <span>
                  Changed outcomes:{" "}
                  <strong className="tnum">{comparison.changed_outcomes.length}</strong>
                </span>
              </div>
              {comparison.changed_outcomes.length > 0 ? (
                <ul className="divide-y divide-divider border-y border-divider text-xs">
                  {comparison.changed_outcomes.map((diff) => (
                    <li
                      key={diff.student_id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 font-mono"
                    >
                      <span className="font-medium text-ink">{diff.student_id}</span>
                      <span className="text-ink-secondary">
                        {diff.other_run_project_id ?? "unplaced"} →{" "}
                        <strong className="text-ink">
                          {diff.run_project_id ?? "unplaced"}
                        </strong>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-ink-secondary">
                  Both runs produced identical student-to-project assignments.
                </p>
              )}
            </div>
          ) : null}
        </Panel>
      ) : null}

      <div className="grid gap-10 lg:grid-cols-[1.35fr_1fr]">
        <Panel
          title="Assignments"
          description={`${assignments.length} placed — select any row to inspect its five-factor breakdown`}
        >
          {assignments.length === 0 ? (
            <p className="text-sm text-ink-secondary">No assignments in this run.</p>
          ) : (
            <div className="space-y-5">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border-y border-divider text-sm">
                  <thead>
                    <tr className="border-b border-divider text-left text-xs text-ink-muted">
                      <th className="py-2.5 pr-4 font-medium">Student</th>
                      <th className="py-2.5 pr-4 font-medium">Project</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Index</th>
                      <th className="py-2.5 text-right font-medium">Breakdown</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-divider">
                    {assignments.map((a) => {
                      const active = inspectedStudentId === a.student_id;
                      return (
                        <tr
                          key={a.student_id}
                          onClick={() =>
                            setInspectedStudentId(active ? null : a.student_id)
                          }
                          className={cn(
                            "cursor-pointer transition-colors",
                            active ? "bg-accent-soft/75" : "hover:bg-subtle/60",
                          )}
                        >
                          <td className="py-2.5 pr-4 font-mono text-xs font-medium text-ink">
                            {a.student_id}
                          </td>
                          <td className="py-2.5 pr-4 font-mono text-xs text-ink-secondary">
                            {a.project_id}
                          </td>
                          <td className="tnum py-2.5 pr-4 text-right text-ink">
                            {bpToIndex(a.score_bp)}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              aria-label={`Inspect ${a.student_id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectedStudentId(active ? null : a.student_id);
                              }}
                              className="rb-link cursor-pointer bg-transparent p-0 text-xs"
                            >
                              {active ? "Hide" : "Inspect"}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {inspectedAssignment && inspectedPair ? (
                <div className="border border-ink bg-surface p-5">
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-divider pb-2.5">
                    <div>
                      <p className="text-xs text-ink-muted">Assignment pair breakdown</p>
                      <p className="font-mono text-xs font-medium text-ink">
                        {inspectedAssignment.student_id} → {inspectedAssignment.project_id}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close pair inspector"
                      onClick={() => setInspectedStudentId(null)}
                      className="grid h-7 w-7 cursor-pointer place-items-center border border-divider text-ink-secondary hover:border-ink hover:text-ink"
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <p className="mb-4 text-xs leading-relaxed text-ink-secondary">
                    {inspectedAssignment.global_rationale}
                  </p>
                  <ScoreBreakdown pair={inspectedPair} />
                </div>
              ) : null}
            </div>
          )}
        </Panel>

        <Panel title="Project capacity utilization">
          <ul className="space-y-3.5 text-sm">
            {Object.entries(project_utilization).map(([projectId, util]) => (
              <li key={projectId}>
                <ProgressSeal
                  label={projectId}
                  value={util.assigned}
                  max={Math.max(1, util.capacity)}
                  detail={`${util.assigned}/${util.capacity}`}
                />
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel
        title="Unmatched queue"
        description={`${unplacedEntries.length} unplaced learner${unplacedEntries.length === 1 ? "" : "s"} with specific reasons`}
      >
        {unplacedEntries.length === 0 ? (
          <p className="text-sm text-ink-secondary">All submitted learners were placed.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border-y border-divider text-sm">
              <thead>
                <tr className="border-b border-divider text-left text-xs text-ink-muted">
                  <th className="py-2.5 pr-4 font-medium">Student</th>
                  <th className="py-2.5 pr-4 font-medium">Recorded reasons</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {unplacedEntries.map(([studentId, reasons]) => (
                  <tr key={studentId}>
                    <td className="py-2.5 pr-4 font-mono text-xs font-medium text-ink">
                      {studentId}
                    </td>
                    <td className="py-2.5 pr-4 text-ink-secondary">
                      {reasons.map(reasonLabel).join("; ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
