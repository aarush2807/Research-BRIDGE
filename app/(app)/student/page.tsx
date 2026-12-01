"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { useApiResource } from "@/lib/use-api";
import { LinkButton, SkeletonText, TextLink } from "@/components/ui";
import { LoadError } from "@/components/states";
import { bpToIndex, reasonLabel } from "@/lib/format";
import type {
  ProjectList,
  Recommendation,
  StudentOutcome,
  StudentProfileResponse,
} from "@/lib/types";

export default function StudentOverviewPage() {
  const { data, loading, error, refetch } = useApiResource<StudentProfileResponse>(
    (identity, signal) => api.studentProfile(identity.personaId, identity, signal),
    [],
  );
  const recs = useApiResource<Recommendation[]>(
    (identity, signal) => api.recommendations(identity.personaId, identity, signal),
    [],
  );
  const projects = useApiResource<ProjectList>(
    (identity, signal) => api.projects(identity, undefined, signal),
    [],
  );
  const outcome = useApiResource<StudentOutcome>(
    (identity, signal) => api.outcome(identity.personaId, identity, signal),
    [],
  );

  if (loading && !data) {
    return (
      <div className="space-y-10">
        <div className="max-w-2xl space-y-3">
          <SkeletonText lines={3} />
        </div>
        <div className="border-t border-divider pt-6">
          <SkeletonText lines={4} />
        </div>
      </div>
    );
  }

  if (error) {
    return <LoadError error={error} onRetry={refetch} />;
  }

  if (!data) return null;

  return (
    <StudentOverviewBody
      data={data}
      recommendations={recs.data ?? []}
      projects={projects.data}
      outcome={outcome.data}
    />
  );
}

function StudentOverviewBody({
  data,
  recommendations,
  projects,
  outcome,
}: {
  data: StudentProfileResponse;
  recommendations: Recommendation[];
  projects: ProjectList | null;
  outcome: StudentOutcome | null;
}) {
  const student = data.student;
  const complete = data.missing_required_fields.length === 0;
  const preferences = [...student.preferences].sort((a, b) => a.rank - b.rank);
  const rankedCount = preferences.length;
  const eligibleCount = recommendations.length;
  const hasBallot = rankedCount > 0 || student.accepts_suggestions;
  const awaitingApproval = data.batch_status === "submitted" && Boolean(data.has_proposed_run);

  const titleById = new Map<string, string>();
  (projects?.items ?? []).forEach((p) => titleById.set(p.id, p.title));
  recommendations.forEach((r) => titleById.set(r.project.id, r.project.title));

  const topChoiceId = preferences[0]?.project_id;
  const topChoiceTitle = topChoiceId ? (titleById.get(topChoiceId) ?? topChoiceId) : null;

  const assignedProjectId = outcome?.assignment?.project_id ?? null;
  const assignedProjectTitle = assignedProjectId
    ? (titleById.get(assignedProjectId) ?? assignedProjectId)
    : null;
  const assignedIndex = outcome?.assignment
    ? bpToIndex(outcome.assignment.score_bp)
    : null;

  const unplacedSummary =
    outcome?.reasons && outcome.reasons.length > 0
      ? outcome.reasons.map(reasonLabel).join("; ")
      : "limited cohort capacity";

  const missingSummary = data.missing_required_fields.map(reasonLabel).join(", ");

  // Determine lead heading, explanation, and single next action
  let leadHeading = "Ballot submitted";
  let leadBody = "Your ranked projects are queued for the next matching round.";
  let leadDetail = "";
  let actionNode: React.ReactNode = null;

  if (data.batch_status === "approved_placement") {
    leadHeading = "Placement approved";
    leadBody = assignedProjectTitle
      ? `You have been matched with ${assignedProjectTitle}${assignedIndex ? ` (compatibility index ${assignedIndex})` : ""}.`
      : "Your placement has been approved by the program administrator.";
    leadDetail =
      "Review the factor breakdown, preparation roadmap, and editable faculty outreach draft.";
    actionNode = (
      <LinkButton href="/student/outcome" variant="primary">
        View placement &amp; roadmap
      </LinkButton>
    );
  } else if (data.batch_status === "approved_unplaced") {
    leadHeading = "Not placed in this matching round";
    leadBody = `The approved cohort batch completed without an assignment (${unplacedSummary}).`;
    leadDetail =
      "Inspect the specific constraint or capacity reason and use the preparation roadmap for future rounds.";
    actionNode = <TextLink href="/student/outcome">Review outcome &amp; roadmap</TextLink>;
  } else if (data.batch_status === "draft") {
    if (!complete) {
      leadHeading = "Complete your profile";
      leadBody = `Required profile fields are still missing: ${missingSummary}.`;
      leadDetail =
        "Complete your profile and rank acceptable projects before submitting to the next matching round.";
      actionNode = (
        <LinkButton href="/student/profile" variant="primary">
          Complete profile
        </LinkButton>
      );
    } else if (!hasBallot) {
      leadHeading = "Rank projects for your ballot";
      leadBody = `Your profile is complete with ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}, but no projects are ranked yet.`;
      leadDetail =
        "Rank the openings you would accept, or opt in to unranked suggestions on your profile, then submit.";
      actionNode = (
        <LinkButton href="/student/projects" variant="primary">
          Rank projects
        </LinkButton>
      );
    } else {
      leadHeading = "Ready to submit ballot";
      leadBody = `You have ${rankedCount} ranked project${rankedCount === 1 ? "" : "s"} and ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}, but your ballot is still in draft.`;
      leadDetail =
        "Submit your ballot from your profile so your rankings enter the next cohort matching round.";
      actionNode = (
        <LinkButton href="/student/profile" variant="primary">
          Review &amp; submit ballot
        </LinkButton>
      );
    }
  } else if (awaitingApproval) {
    leadHeading = "Awaiting placement approval";
    leadBody =
      "A cohort matching run has been generated and is awaiting administrator review and approval.";
    leadDetail =
      rankedCount > 0
        ? `Submitted ballot: ${rankedCount} ranked project${rankedCount === 1 ? "" : "s"} (${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}). Results become visible once approved.`
        : `Submitted with suggestion consent (${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}). Results become visible once approved.`;
    actionNode = <TextLink href="/student/outcome">Check placement status</TextLink>;
  } else {
    leadHeading = "Ballot submitted";
    leadBody = "Your ranked projects are queued for the next matching round.";
    leadDetail =
      rankedCount > 0
        ? `You ranked ${rankedCount} project${rankedCount === 1 ? "" : "s"}${topChoiceTitle ? `, led by ${topChoiceTitle}` : ""}, with ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"} in the catalog. Allocation runs across the whole cohort at once and requires administrator approval.`
        : `You opted in to feasible project suggestions with ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"} in the catalog. Allocation runs across the whole cohort at once and requires administrator approval.`;
    actionNode = <TextLink href="/student/projects">Review ranked projects</TextLink>;
  }

  const progressRows: Array<{
    label: string;
    state: string;
    detail: string;
    actionLabel?: string;
    href?: string;
  }> = [
    {
      label: "Profile",
      state: complete ? "Complete" : "Incomplete",
      detail: complete
        ? `${student.interests.length} research interest${student.interests.length === 1 ? "" : "s"}, ${student.skills.length} skill${student.skills.length === 1 ? "" : "s"} recorded`
        : `Missing: ${missingSummary}`,
      actionLabel: "Edit",
      href: "/student/profile",
    },
    {
      label: "Project rankings",
      state:
        rankedCount > 0
          ? `${rankedCount} ranked · ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}`
          : student.accepts_suggestions
            ? `Open to suggestions · ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}`
            : `0 ranked · ${eligibleCount} eligible match${eligibleCount === 1 ? "" : "es"}`,
      detail: topChoiceTitle
        ? `First choice: ${topChoiceTitle}`
        : student.accepts_suggestions
          ? "Consented to unranked eligible openings"
          : "No projects ranked yet",
      actionLabel: "Manage rankings",
      href: "/student/projects",
    },
    {
      label: "Ballot",
      state: student.submitted ? "Submitted to cohort pool" : "Draft — not submitted",
      detail: student.submitted
        ? "Included in the batch optimization pool; submission order does not affect priority"
        : "Save and submit your profile to enter the next matching round",
      ...(student.submitted
        ? {}
        : { actionLabel: "Submit ballot", href: "/student/profile" }),
    },
    {
      label: "Placement",
      state:
        data.batch_status === "approved_placement"
          ? `Approved — ${assignedProjectTitle ?? "Matched"}`
          : data.batch_status === "approved_unplaced"
            ? "Round complete — not placed"
            : awaitingApproval
              ? "Awaiting placement approval"
              : student.submitted
                ? "Queued for next matching round"
                : "Waiting on ballot submission",
      detail:
        data.batch_status === "approved_placement"
          ? `Compatibility index ${assignedIndex ?? "—"} · roadmap and outreach draft ready`
          : data.batch_status === "approved_unplaced"
            ? unplacedSummary
            : awaitingApproval
              ? "Proposed batch run awaits administrator approval"
              : "Administrator runs batch optimization and approves placements",
      actionLabel: "Placement details",
      href: "/student/outcome",
    },
  ];

  const topMatches = recommendations.slice(0, 4);
  const rankMap = new Map(preferences.map((p) => [p.project_id, p.rank]));

  return (
    <div className="space-y-12">
      {/* Top Status Lead + Right-Hand Compact Profile Summary */}
      <section aria-labelledby="student-status-heading">
        <div className="grid gap-8 lg:grid-cols-[1fr_296px] lg:items-start lg:gap-12">
          <div>
            <p className="mb-2 text-xs text-ink-muted">Student placement overview</p>
            <h1
              id="student-status-heading"
              className="text-[2.5rem] leading-[1.1] font-normal tracking-[-0.025em] text-ink sm:text-[2.85rem]"
            >
              {leadHeading}
            </h1>
            <p className="mt-4 max-w-2xl text-[17px] leading-[1.6] text-ink">
              {leadBody}
            </p>
            {leadDetail ? (
              <p className="mt-2.5 max-w-2xl text-[15px] leading-[1.65] text-ink-secondary">
                {leadDetail}
              </p>
            ) : null}
            <div className="mt-6">{actionNode}</div>
          </div>

          <aside
            aria-label="Profile summary"
            className="border-t border-divider pt-6 lg:border-t-0 lg:border-l lg:pt-1 lg:pl-8"
          >
            <p className="text-[16px] font-semibold text-ink">{student.display_name}</p>
            <dl className="mt-3 space-y-2.5 text-[15px]">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Major</dt>
                <dd className="text-right text-ink">{student.major}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Year</dt>
                <dd className="text-right text-ink">{student.academic_year}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">Weekly availability</dt>
                <dd className="text-right text-ink">
                  {student.hours_per_week ? `${student.hours_per_week} hrs/wk` : "Not set"}
                  <span className="block text-xs text-ink-muted">
                    {student.availability.length} window
                    {student.availability.length === 1 ? "" : "s"}
                  </span>
                </dd>
              </div>
            </dl>
            <div className="mt-4 pt-1">
              <TextLink href="/student/profile" className="text-sm">
                Edit profile
              </TextLink>
            </div>
          </aside>
        </div>
      </section>

      {/* Four Hairline Progress Rows */}
      <section aria-labelledby="placement-progress-heading">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="placement-progress-heading" className="text-[1.25rem] text-ink">
            Placement progress
          </h2>
          <span className="text-xs text-ink-muted">{student.synthetic_label}</span>
        </div>

        <div className="divide-y divide-divider border-y border-divider">
          {progressRows.map((row) => (
            <div
              key={row.label}
              className="grid gap-1.5 py-4 sm:grid-cols-[180px_1fr_auto] sm:items-baseline sm:gap-6"
            >
              <div className="text-[15px] font-medium text-ink">{row.label}</div>
              <div>
                <p className="text-[15px] text-ink">{row.state}</p>
                <p className="mt-0.5 text-sm text-ink-secondary">{row.detail}</p>
              </div>
              <div className="sm:text-right">
                {row.href && row.actionLabel ? (
                  <TextLink href={row.href} className="text-sm">
                    {row.actionLabel}
                  </TextLink>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quiet Eligible Matches List */}
      <section aria-labelledby="eligible-openings-heading">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 id="eligible-openings-heading" className="text-[1.25rem] text-ink">
              Eligible project matches
            </h2>
            <p className="mt-0.5 text-sm text-ink-secondary">
              Independent compatibility preview based on your current profile and rankings.
            </p>
          </div>
          <TextLink href="/student/projects" className="text-sm">
            Browse all projects
          </TextLink>
        </div>

        {topMatches.length === 0 ? (
          <div className="border-y border-divider py-6 text-[15px] text-ink-secondary">
            No eligible project matches yet. Complete required profile fields and rank openings or
            opt in to suggestions.
          </div>
        ) : (
          <ul className="divide-y divide-divider border-y border-divider">
            {topMatches.map((rec) => {
              const rank = rankMap.get(rec.project.id);
              return (
                <li
                  key={rec.project.id}
                  className="grid gap-1 py-3.5 sm:grid-cols-[1fr_auto] sm:items-baseline sm:gap-6"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/student/projects?project=${rec.project.id}`}
                      className="rb-link text-[15px] font-medium"
                    >
                      {rec.project.title}
                    </Link>
                    <p className="mt-0.5 text-sm text-ink-secondary">
                      {rec.project.department} · {rec.project.commitment_hours} hrs/wk ·{" "}
                      {rec.project.capacity} seat{rec.project.capacity === 1 ? "" : "s"}
                      {rank !== undefined ? ` · Ranked #${rank}` : ""}
                    </p>
                  </div>
                  <div className="tnum text-sm text-ink-secondary sm:text-right">
                    Index {bpToIndex(rec.pair_score.total_bp)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
