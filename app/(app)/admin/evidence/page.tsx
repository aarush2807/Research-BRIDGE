"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import { Badge, EmptyState, Panel, Select, SkeletonText, StatusCallout } from "@/components/ui";
import { LoadError } from "@/components/states";
import { percentFromRatio } from "@/lib/format";
import type { MatchRun, RunEvidenceResponse, StrategyMetrics } from "@/lib/types";

const STRATEGY_ORDER = ["global", "greedy", "fcfs"];
const STRATEGY_LABEL: Record<string, string> = {
  global: "Global (cohort-wide)",
  greedy: "Greedy (highest score)",
  fcfs: "FCFS (simulation)",
};

export default function AdminEvidencePage() {
  const runs = useApiResource<MatchRun[]>((id, signal) => api.runs(id, signal), []);
  const [runId, setRunId] = useState<string | null>(null);

  useEffect(() => {
    if (runs.data && runs.data.length > 0 && runId === null) {
      setRunId(runs.data[0]!.id);
    }
  }, [runs.data, runId]);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="EUReCA administration"
        title="Fairness evidence"
        description="Measured comparison of global cohort allocation against greedy and simulated first-come baselines on identical inputs, plus order-invariance proof."
        action={
          runs.data && runs.data.length > 0 ? (
            <Select
              aria-label="Select run"
              value={runId ?? ""}
              onChange={(e) => setRunId(e.target.value)}
            >
              {runs.data.map((run) => (
                <option key={run.id} value={run.id}>
                  {run.id.slice(0, 16)}… ({run.status})
                </option>
              ))}
            </Select>
          ) : undefined
        }
      />

      {runs.error ? (
        <LoadError error={runs.error} onRetry={runs.refetch} />
      ) : runs.loading && !runs.data ? (
        <Panel>
          <SkeletonText lines={5} />
        </Panel>
      ) : !runs.data || runs.data.length === 0 ? (
        <EmptyState title="No runs to evaluate">
          Create a run from Configure &amp; run to generate fairness evidence.
        </EmptyState>
      ) : runId ? (
        <EvidenceForRun runId={runId} />
      ) : null}
    </div>
  );
}

function ratioPct(value: string | null | undefined): number {
  if (!value) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? Number((n * 100).toFixed(1)) : 0;
}

function numScore(value: string | null | undefined): number {
  if (!value) return 0;
  const n = Number(value);
  return Number.isFinite(n) ? Number(n.toFixed(1)) : 0;
}

function EvidenceForRun({ runId }: { runId: string }) {
  const evidence = useApiResource<RunEvidenceResponse>(
    (id, signal) => api.runEvidence(runId, id, signal),
    [runId],
  );

  if (evidence.error) return <LoadError error={evidence.error} onRetry={evidence.refetch} />;
  if (evidence.loading && !evidence.data) {
    return (
      <Panel>
        <SkeletonText lines={6} />
      </Panel>
    );
  }
  if (!evidence.data) return null;

  const benchmark = evidence.data.benchmark;
  const shuffle = evidence.data.shuffle;

  const chartData = benchmark
    ? [
        {
          metric: "Placement %",
          Global: ratioPct(benchmark.strategies.global?.placement_rate_submitted),
          Greedy: ratioPct(benchmark.strategies.greedy?.placement_rate_submitted),
          FCFS: ratioPct(benchmark.strategies.fcfs?.placement_rate_submitted),
        },
        {
          metric: "Mean index",
          Global: numScore(benchmark.strategies.global?.mean_score),
          Greedy: numScore(benchmark.strategies.greedy?.mean_score),
          FCFS: numScore(benchmark.strategies.fcfs?.mean_score),
        },
        {
          metric: "Min index",
          Global: numScore(benchmark.strategies.global?.minimum_score),
          Greedy: numScore(benchmark.strategies.greedy?.minimum_score),
          FCFS: numScore(benchmark.strategies.fcfs?.minimum_score),
        },
        {
          metric: "Top-choice %",
          Global: ratioPct(benchmark.strategies.global?.top_choice_rate),
          Greedy: ratioPct(benchmark.strategies.greedy?.top_choice_rate),
          FCFS: ratioPct(benchmark.strategies.fcfs?.top_choice_rate),
        },
      ]
    : [];

  return (
    <div className="space-y-10">
      <StatusCallout tone="warning" title="Evidence scope">
        {evidence.data.limitation}
      </StatusCallout>

      {benchmark ? (
        <Panel
          title="Strategy comparison"
          description="Identical eligibility rules, compatibility scores, capacities, and threshold."
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse border-y border-divider text-sm">
              <thead>
                <tr className="border-b border-divider text-left text-xs text-ink-muted">
                  <th className="py-2.5 pr-4 font-medium">Metric</th>
                  {STRATEGY_ORDER.map((key) => (
                    <th key={key} className="py-2.5 pr-4 text-right font-medium">
                      {STRATEGY_LABEL[key]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                <MetricRow
                  label="Placements"
                  strategies={benchmark.strategies}
                  render={(m) => m.placement_count}
                />
                <MetricRow
                  label="Placement rate (submitted)"
                  strategies={benchmark.strategies}
                  render={(m) => percentFromRatio(m.placement_rate_submitted)}
                />
                <MetricRow
                  label="Mean score"
                  strategies={benchmark.strategies}
                  render={(m) => m.mean_score ?? "—"}
                />
                <MetricRow
                  label="Median score"
                  strategies={benchmark.strategies}
                  render={(m) => m.median_score ?? "—"}
                />
                <MetricRow
                  label="Bottom-decile score"
                  strategies={benchmark.strategies}
                  render={(m) => m.bottom_decile_score ?? "—"}
                />
                <MetricRow
                  label="Minimum score"
                  strategies={benchmark.strategies}
                  render={(m) => m.minimum_score ?? "—"}
                />
                <MetricRow
                  label="Top-choice rate"
                  strategies={benchmark.strategies}
                  render={(m) => percentFromRatio(m.top_choice_rate)}
                />
                <MetricRow
                  label="First-time placed"
                  strategies={benchmark.strategies}
                  render={(m) => `${m.first_time_placed}/${m.first_time_denominator}`}
                />
                <MetricRow
                  label="Unplaced"
                  strategies={benchmark.strategies}
                  render={(m) => m.unplaced_count}
                />
                <MetricRow
                  label="Constraint violations"
                  strategies={benchmark.strategies}
                  render={(m) => m.constraint_violations.total}
                />
                <MetricRow
                  label="Runtime (ms)"
                  strategies={benchmark.strategies}
                  render={(m) => m.runtime_ms}
                />
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-ink-muted">
            Preference satisfaction and acceptable-placement coverage are mechanical proxies, not
            causal impact estimates.
          </p>
        </Panel>
      ) : null}

      {benchmark ? (
        <Panel
          title="Benchmark chart"
          description="Side-by-side comparison on the 0–100 scale across identical inputs."
        >
          <div
            role="img"
            className="h-64 w-full border border-divider bg-surface p-3"
            aria-label="Strategy benchmark bar chart"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#dfddd7" />
                <XAxis dataKey="metric" tick={{ fill: "#191919", fontSize: 12, fontWeight: 500 }} />
                <YAxis domain={[0, 100]} tick={{ fill: "#666660", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#bdbab2",
                    borderRadius: "0px",
                    fontSize: "12px",
                    color: "#191919",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar dataKey="Global" fill="#191919" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Greedy" fill="#1b3b8b" radius={[0, 0, 0, 0]} />
                <Bar dataKey="FCFS" fill="#9a9890" radius={[0, 0, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      ) : null}

      {benchmark ? (
        <Panel
          title="Minimal counterexample"
          description="Why count-first global allocation can place more learners than greedy selection."
        >
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            {benchmark.counterexample.description}
          </p>
          <div className="mt-4 grid gap-6 border-y border-divider py-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-ink">
                Greedy: {benchmark.counterexample.greedy_placement_count} placed
              </p>
              <ul className="mt-2 space-y-1 font-mono text-xs text-ink-secondary">
                {benchmark.counterexample.greedy_assignments.map(([s, p]) => (
                  <li key={`${s}-${p}`}>
                    {s} → {p}
                  </li>
                ))}
              </ul>
            </div>
            <div className="sm:border-l sm:border-divider sm:pl-6">
              <p className="text-sm font-medium text-ink">
                Global: {benchmark.counterexample.global_placement_count} placed
              </p>
              <ul className="mt-2 space-y-1 font-mono text-xs text-ink">
                {benchmark.counterexample.global_assignments.map(([s, p]) => (
                  <li key={`${s}-${p}`}>
                    {s} → {p}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Panel>
      ) : null}

      <Panel title="Shuffle & order-invariance test">
        {!shuffle ? (
          <p className="text-sm text-ink-secondary">
            Run the shuffle test from Run review to populate permutation evidence.
          </p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Badge tone={shuffle.identical_assignment_pass_count === 20 ? "success" : "error"}>
                {shuffle.identical_assignment_pass_count}/20 identical
              </Badge>
              {shuffle.failing_seeds.length > 0 ? (
                <span className="text-xs text-error">
                  Failing seeds: {shuffle.failing_seeds.join(", ")}
                </span>
              ) : null}
            </div>
            <p className="text-sm text-ink-secondary">{shuffle.statement}</p>
          </div>
        )}
      </Panel>
    </div>
  );
}

function MetricRow({
  label,
  strategies,
  render,
}: {
  label: string;
  strategies: Record<string, StrategyMetrics>;
  render: (metrics: StrategyMetrics) => React.ReactNode;
}) {
  return (
    <tr className="hover:bg-subtle/45">
      <td className="py-2.5 pr-4 text-ink">{label}</td>
      {STRATEGY_ORDER.map((key) => {
        const metrics = strategies[key];
        return (
          <td key={key} className="tnum py-2.5 pr-4 text-right text-ink-secondary">
            {metrics ? render(metrics) : "—"}
          </td>
        );
      })}
    </tr>
  );
}
