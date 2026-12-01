"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import type { PairScore } from "@/lib/types";
import { bpToIndex, factorLabel, reasonLabel } from "@/lib/format";
import { skillLabel } from "@/lib/taxonomy";
import { Badge, PipMeter, ScoreBar, StatusCallout } from "./ui";

const FACTOR_ORDER = ["interest", "technical_skill", "availability", "preference", "learning_goal"];

const SHORT_FACTOR: Record<string, string> = {
  interest: "Interest",
  technical_skill: "Skills",
  availability: "Schedule",
  preference: "Preference",
  learning_goal: "Goals",
};

export function ScoreBreakdown({ pair }: { pair: PairScore }) {
  const presentKeys = FACTOR_ORDER.filter((key) => key in pair.factor_scores_bp);
  const radarData = presentKeys.map((key) => ({
    factor: SHORT_FACTOR[key] ?? factorLabel(key),
    fullLabel: factorLabel(key),
    score: Number(((pair.factor_scores_bp[key] ?? 0) / 100).toFixed(1)),
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-divider pb-3">
        <div>
          <span className="tnum text-2xl font-normal text-ink">
            {bpToIndex(pair.total_bp)}
          </span>
          <span className="ml-2 text-sm text-ink-secondary">compatibility index (0–100)</span>
          <p className="mt-0.5 text-xs text-ink-muted">
            A compatibility index, not a probability of acceptance. Score version {pair.score_version}.
          </p>
        </div>
        {pair.eligible ? (
          <Badge tone="success">Eligible</Badge>
        ) : (
          <Badge tone="warning">Not eligible</Badge>
        )}
      </div>

      <div className="grid items-center gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3">
          {presentKeys.map((key) => (
            <ScoreBar
              key={key}
              label={factorLabel(key)}
              valueBp={pair.factor_scores_bp[key] ?? 0}
              weightPercent={
                pair.normalized_weights[key] !== undefined
                  ? (Number(pair.normalized_weights[key]) * 100).toFixed(0)
                  : undefined
              }
            />
          ))}
        </div>

        {radarData.length >= 3 ? (
          <div
            role="img"
            className="h-52 w-full border border-divider bg-surface p-2"
            aria-label="Five-factor compatibility radar chart"
          >
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="#dfddd7" />
                <PolarAngleAxis
                  dataKey="factor"
                  tick={{ fill: "#4a4a46", fontSize: 11, fontWeight: 500 }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tickCount={3}
                  tick={{ fill: "#666660", fontSize: 10 }}
                />
                <Radar
                  name="Factor score"
                  dataKey="score"
                  stroke="#191919"
                  strokeWidth={1.5}
                  fill="#1b3b8b"
                  fillOpacity={0.14}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    borderColor: "#bdbab2",
                    borderRadius: "0px",
                    fontSize: "12px",
                    color: "#191919",
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        ) : null}
      </div>

      {pair.eligibility_reasons.length > 0 ? (
        <StatusCallout tone="warning" title="Eligibility notes">
          <ul className="list-disc space-y-1 pl-4">
            {pair.eligibility_reasons.map((reason, index) => (
              <li key={index}>
                {reason.detail}{" "}
                <span className="text-xs text-ink-muted">({reason.resolution})</span>
              </li>
            ))}
          </ul>
        </StatusCallout>
      ) : null}

      {pair.gaps.length > 0 ? (
        <div className="border-t border-divider pt-3">
          <h3 className="text-xs font-semibold text-ink-secondary">Skill gaps</h3>
          <ul className="mt-2 divide-y divide-divider text-sm text-ink-secondary">
            {pair.gaps.map((gap, index) => {
              const skillId = typeof gap.skill_id === "string" ? gap.skill_id : "skill";
              const current = Number(gap.current_proficiency ?? gap.current ?? 0);
              const target = Number(
                gap.target_proficiency ?? gap.required_proficiency ?? gap.target ?? 0,
              );
              const kind = typeof gap.kind === "string" ? gap.kind : undefined;
              return (
                <li
                  key={index}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <strong className="font-medium text-ink">{skillLabel(skillId)}</strong>{" "}
                    <span className="font-mono text-xs text-ink-muted">({skillId})</span>: level{" "}
                    {current} → {target}
                    {kind ? ` (${kind})` : ""}
                  </span>
                  <PipMeter value={current} />
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      {pair.missing_fields.length > 0 ? (
        <p className="text-sm text-ink-secondary">
          Missing fields affecting the score: {pair.missing_fields.map(reasonLabel).join(", ")}.
        </p>
      ) : null}
    </div>
  );
}
