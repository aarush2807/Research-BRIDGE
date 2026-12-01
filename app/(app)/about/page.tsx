"use client";

import { PageHeader } from "@/components/app-shell";
import { MetricStrip, StatusCallout } from "@/components/ui";

const SECTIONS: Array<{ title: string; body: string }> = [
  {
    title: "Batch allocation instead of first-come assignment",
    body: "Students complete a profile, rank acceptable openings, and submit to a cohort pool. An administrator then runs a single cohort-wide optimization that evaluates all eligible pairs at once, subject to project seat capacity and a minimum compatibility floor. Submitting earlier never grants priority.",
  },
  {
    title: "Explainable five-factor compatibility index",
    body: "Each eligible student–project pair receives a 0–100 compatibility index computed from five normalized factors: research interest alignment, technical skill overlap, schedule availability beyond hard minimums, ranked ballot preference, and learning-goal alignment with mentoring. Names, demographics, GPA, institutional prestige, prior research experience, and submission order never enter the score.",
  },
  {
    title: "Human approval and stale-draft protection",
    body: "The solver produces a proposed run; an administrator inspects assignments, capacity utilization, and benchmark comparisons before approving it. Editing a student profile or faculty project marks unapproved runs stale so outdated snapshots cannot be approved silently. Every action is recorded in an append-only audit log.",
  },
  {
    title: "Demo role switching is not authentication",
    body: "The header role and persona controls select seeded synthetic identities so reviewers can inspect student, faculty, and administrator workflows end to end. Server routes enforce role boundaries for the prototype, but institutional single sign-on is intentionally out of scope.",
  },
  {
    title: "Scope and evidence boundaries",
    body: "The fairness evidence view compares global cohort optimization against greedy and simulated first-come baselines on identical inputs, alongside a 20-permutation shuffle test proving input-order invariance. Because all records are synthetic, these checks verify algorithmic mechanics rather than real-world retention or demographic outcomes.",
  },
];

export default function AboutPage() {
  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Methodology & safeguards"
        title="How ResearchBridge works"
        description="An independent synthetic-data prototype for transparent undergraduate research placement. Not an official university service."
      />

      <StatusCallout tone="warning" title="Synthetic data boundary">
        Every learner profile is synthetic, every faculty identity is fictional, and every project
        opening is hypothetical. No real student records or credentials are stored or transmitted.
      </StatusCallout>

      <MetricStrip
        items={[
          { label: "Compatibility model", value: "5 factors", sublabel: "Normalized 0–100 index" },
          { label: "Solver hierarchy", value: "4 stages", sublabel: "Count, quality, floor, ties" },
          { label: "Release gate", value: "Admin approval", sublabel: "No automatic allocation" },
          { label: "Order invariance", value: "20 shuffles", sublabel: "Canonical tie-breaking" },
        ]}
      />

      <div className="max-w-[720px] divide-y divide-divider border-y border-divider">
        {SECTIONS.map((section) => (
          <section key={section.title} className="py-6">
            <h2 className="text-[1.3rem] leading-snug text-ink">{section.title}</h2>
            <p className="mt-2.5 text-[16px] leading-[1.65] text-ink-secondary">{section.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
