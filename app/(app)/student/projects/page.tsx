"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUp, X } from "lucide-react";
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
  PipMeter,
  Select,
  Skeleton,
  SkeletonText,
  StatusCallout,
  TextInput,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import { bpToIndex, cn, dayLabel } from "@/lib/format";
import { CANONICAL_SKILLS, skillLabel } from "@/lib/taxonomy";
import type {
  Project,
  ProjectList,
  Recommendation,
  StudentPreference,
  StudentProfileResponse,
  StudentSkill,
} from "@/lib/types";

export default function StudentProjectsPage() {
  return (
    <Suspense fallback={<SkeletonText lines={6} />}>
      <ProjectCatalog />
    </Suspense>
  );
}

function ProjectCatalog() {
  const { identity } = useDemo();
  const router = useRouter();
  const params = useSearchParams();

  const q = params.get("q") ?? "";
  const department = params.get("department") ?? "";
  const skill = params.get("skill") ?? "";
  const maxHours = params.get("max_hours") ?? "";
  const selectedId = params.get("project") ?? "";

  const [queryDraft, setQueryDraft] = useState(q);
  const [ballotError, setBallotError] = useState<string | null>(null);
  useEffect(() => setQueryDraft(q), [q]);

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      router.replace(`/student/projects?${next.toString()}`);
    },
    [params, router],
  );

  const profile = useApiResource<StudentProfileResponse>(
    (id, signal) => api.studentProfile(id.personaId, id, signal),
    [],
  );

  const recommendations = useApiResource<Recommendation[]>(
    (id, signal) => api.recommendations(id.personaId, id, signal),
    [],
  );

  const allProjects = useApiResource<ProjectList>(
    (id, signal) => api.projects(id, undefined, signal),
    [],
  );

  const list = useApiResource<ProjectList>(
    (id, signal) =>
      api.projects(
        id,
        {
          q: q || undefined,
          department: department || undefined,
          skill: skill || undefined,
          max_hours: maxHours || undefined,
        },
        signal,
      ),
    [q, department, skill, maxHours],
  );

  const departments = useMemo(() => {
    const set = new Set<string>();
    (allProjects.data?.items ?? list.data?.items ?? []).forEach((p) => set.add(p.department));
    return Array.from(set).sort();
  }, [allProjects.data, list.data]);

  const projectTitleById = useMemo(() => {
    const map = new Map<string, string>();
    (allProjects.data?.items ?? list.data?.items ?? []).forEach((p) => map.set(p.id, p.title));
    return map;
  }, [allProjects.data, list.data]);

  const scoreByProjectId = useMemo(() => {
    const map = new Map<string, Recommendation>();
    (recommendations.data ?? []).forEach((r) => map.set(r.project.id, r));
    return map;
  }, [recommendations.data]);

  const items = list.data?.items ?? [];
  const selected = items.find((p) => p.id === selectedId) ?? items[0] ?? null;

  const activeFilters = [
    q ? { key: "q", label: `Search: ${q}` } : null,
    department ? { key: "department", label: department } : null,
    skill ? { key: "skill", label: `Skill: ${skill}` } : null,
    maxHours ? { key: "max_hours", label: `≤ ${maxHours}h` } : null,
  ].filter((entry): entry is { key: string; label: string } => entry !== null);

  const preferences = useMemo(
    () =>
      [...(profile.data?.student.preferences ?? [])].sort((a, b) => a.rank - b.rank),
    [profile.data],
  );
  const rankedIds = new Set(preferences.map((p) => p.project_id));
  const rankMap = new Map(preferences.map((p) => [p.project_id, p.rank]));

  async function savePreferences(nextList: StudentPreference[]) {
    if (!identity) return;
    setBallotError(null);
    const normalized = nextList.map((p, idx) => ({
      project_id: p.project_id,
      rank: idx + 1,
    }));
    try {
      await api.patchStudent(identity.personaId, identity, { preferences: normalized });
      profile.refetch();
      recommendations.refetch();
    } catch (err) {
      if (err instanceof ApiError) {
        setBallotError(err.message);
      }
    }
  }

  async function toggleRank(projectId: string) {
    if (!profile.data) return;
    const exists = preferences.some((p) => p.project_id === projectId);
    const next = exists
      ? preferences.filter((p) => p.project_id !== projectId)
      : [...preferences, { project_id: projectId, rank: preferences.length + 1 }];
    await savePreferences(next);
  }

  async function moveRank(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= preferences.length) return;
    const next = [...preferences];
    const temp = next[index]!;
    next[index] = next[target]!;
    next[target] = temp;
    await savePreferences(next);
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Student projects & ballot"
        title="Project catalog"
        description="Search and filter hypothetical research openings, inspect required skills, and rank the projects you would accept."
      />

      {ballotError ? <StatusCallout tone="error">{ballotError}</StatusCallout> : null}

      {/* Filter Bar */}
      <section aria-label="Filter projects">
        <form
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            setParam("q", queryDraft.trim());
          }}
        >
          <Field label="Search" htmlFor="q">
            <TextInput
              id="q"
              placeholder="Title, skill, interest…"
              value={queryDraft}
              onChange={(e) => setQueryDraft(e.target.value)}
            />
          </Field>
          <Field label="Department" htmlFor="department">
            <Select
              id="department"
              value={department}
              onChange={(e) => setParam("department", e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((dep) => (
                <option key={dep} value={dep}>
                  {dep}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Skill" htmlFor="skill">
            <Select
              id="skill"
              value={skill}
              onChange={(e) => setParam("skill", e.target.value)}
            >
              <option value="">All skills</option>
              {CANONICAL_SKILLS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label} ({s.id})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Max hours / week" htmlFor="maxhours">
            <TextInput
              id="maxhours"
              type="number"
              min={0}
              max={40}
              value={maxHours}
              onChange={(e) => setParam("max_hours", e.target.value)}
            />
          </Field>
        </form>

        {activeFilters.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs text-ink-muted">Active filters:</span>
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => setParam(filter.key, "")}
                className="inline-flex cursor-pointer items-center gap-1.5 border border-divider bg-surface px-2.5 py-0.5 text-xs text-ink-secondary hover:border-ink hover:text-ink"
              >
                {filter.label}
                <span aria-hidden="true">×</span>
                <span className="sr-only">Remove filter</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => router.replace("/student/projects")}
              className="rb-link ml-1 cursor-pointer text-xs"
            >
              Reset all
            </button>
          </div>
        ) : null}
      </section>

      {/* Ranked Preference Ballot */}
      {preferences.length > 0 ? (
        <Panel
          title="Ranked ballot"
          description="Preference order contributes 15% of the default compatibility index."
        >
          <ol className="divide-y divide-divider border-y border-divider">
            {preferences.map((pref, index) => (
              <li
                key={pref.project_id}
                className="flex items-center justify-between gap-4 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => setParam("project", pref.project_id)}
                  className="flex min-w-0 cursor-pointer items-baseline gap-3 text-left"
                >
                  <span className="tnum w-6 shrink-0 text-xs text-ink-muted">
                    #{pref.rank}
                  </span>
                  <span className="truncate text-[15px] text-accent underline underline-offset-[3px] hover:text-accent-hover">
                    {projectTitleById.get(pref.project_id) ?? pref.project_id}
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveRank(index, -1)}
                    aria-label={`Move ${pref.project_id} up`}
                    className="grid h-7 w-7 cursor-pointer place-items-center border border-divider bg-surface text-ink-secondary hover:border-ink hover:text-ink disabled:opacity-35"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    type="button"
                    disabled={index === preferences.length - 1}
                    onClick={() => moveRank(index, 1)}
                    aria-label={`Move ${pref.project_id} down`}
                    className="grid h-7 w-7 cursor-pointer place-items-center border border-divider bg-surface text-ink-secondary hover:border-ink hover:text-ink disabled:opacity-35"
                  >
                    <ArrowDown size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleRank(pref.project_id)}
                    aria-label={`Remove ${pref.project_id} from ballot`}
                    className="grid h-7 w-7 cursor-pointer place-items-center border border-divider bg-surface text-ink-muted hover:border-error hover:text-error"
                  >
                    <X size={13} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </Panel>
      ) : null}

      {list.error ? (
        <LoadError error={list.error} onRetry={list.refetch} />
      ) : (
        <div className="grid gap-10 border-t border-divider pt-6 lg:grid-cols-[1fr_1.45fr]">
          <section aria-labelledby="openings-list-heading">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h2 id="openings-list-heading" className="text-[1.25rem] text-ink">
                Openings
              </h2>
              {list.data ? (
                <span className="tnum text-xs text-ink-muted">
                  {list.data.count} opening{list.data.count === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>

            {list.loading && !list.data ? (
              <div className="space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-14" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <EmptyState title="No projects match the current filters">
                Adjust or clear your filters to inspect hypothetical openings.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-divider border-y border-divider">
                {items.map((project) => {
                  const rec = scoreByProjectId.get(project.id);
                  const rank = rankMap.get(project.id);
                  const isSelected = selected?.id === project.id;
                  return (
                    <li key={project.id}>
                      <button
                        type="button"
                        onClick={() => setParam("project", project.id)}
                        aria-current={isSelected ? "true" : undefined}
                        className={cn(
                          "w-full cursor-pointer border-l-2 py-3.5 pr-3 pl-3.5 text-left transition-colors",
                          isSelected
                            ? "border-accent bg-accent-soft/60"
                            : "border-transparent hover:bg-subtle/60",
                        )}
                      >
                        <span className="flex items-baseline justify-between gap-3">
                          <span
                            className={cn(
                              "text-[15px] font-medium",
                              isSelected ? "text-accent" : "text-ink",
                            )}
                          >
                            {project.title}
                          </span>
                          <span className="tnum shrink-0 text-xs text-ink-secondary">
                            {rec ? `Index ${bpToIndex(rec.pair_score.total_bp)}` : ""}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs text-ink-secondary">
                          {project.department} · {project.capacity} seat
                          {project.capacity === 1 ? "" : "s"} · {project.commitment_hours} hrs/wk
                          {rank !== undefined ? ` · Ranked #${rank}` : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {selected ? (
            <ProjectDetail
              project={selected}
              ranked={rankedIds.has(selected.id)}
              rankNumber={rankMap.get(selected.id)}
              studentSkills={profile.data?.student.skills ?? []}
              recommendation={scoreByProjectId.get(selected.id)}
              onToggleRank={() => toggleRank(selected.id)}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function ProjectDetail({
  project,
  ranked,
  rankNumber,
  studentSkills,
  recommendation,
  onToggleRank,
}: {
  project: Project;
  ranked: boolean;
  rankNumber?: number | undefined;
  studentSkills: StudentSkill[];
  recommendation?: Recommendation | undefined;
  onToggleRank: () => void;
}) {
  const mandatory = project.skills.filter((s) => s.kind === "mandatory");
  const trainable = project.skills.filter((s) => s.kind === "trainable");
  const studentSkillMap = new Map(studentSkills.map((s) => [s.skill_id, s.proficiency]));

  return (
    <section
      aria-label="Selected project details"
      className="border-t border-divider pt-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="text-xs text-ink-muted">{project.provenance_label}</p>
          <h2 className="mt-1 text-[1.6rem] leading-tight text-ink">{project.title}</h2>
        </div>
        <Button variant={ranked ? "secondary" : "primary"} onClick={onToggleRank}>
          {ranked ? "Remove from ranked" : "Rank this project"}
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {rankNumber !== undefined ? <Badge tone="accent">Ranked #{rankNumber}</Badge> : null}
        {recommendation ? (
          <Badge tone="success">
            Eligible · Index {bpToIndex(recommendation.pair_score.total_bp)}
          </Badge>
        ) : (
          <Badge tone="neutral">Not currently eligible</Badge>
        )}
      </div>

      <p className="mt-4 text-[15px] leading-relaxed text-ink-secondary">{project.description}</p>

      {project.interests.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {project.interests.map((tag) => (
            <span
              key={tag}
              className="border border-divider bg-surface px-2 py-0.5 text-xs text-ink-secondary"
            >
              {tag}
            </span>
          ))}
        </div>
      ) : null}

      <dl className="mt-6 grid grid-cols-2 gap-y-4 border-y border-divider py-4 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-ink-muted">Department</dt>
          <dd className="mt-0.5 text-ink">{project.department}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Capacity</dt>
          <dd className="mt-0.5 text-ink">
            {project.capacity} seat{project.capacity === 1 ? "" : "s"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Commitment</dt>
          <dd className="mt-0.5 text-ink">{project.commitment_hours} hours / week</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Modality</dt>
          <dd className="mt-0.5 text-ink">{project.modality}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Term</dt>
          <dd className="mt-0.5 text-ink">{project.term}</dd>
        </div>
        <div>
          <dt className="text-xs text-ink-muted">Mentoring</dt>
          <dd className="mt-0.5 text-ink">
            {project.mentoring_available ? "Available" : "Standard"}
          </dd>
        </div>
      </dl>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold text-ink">Mandatory skills</h3>
          {mandatory.length === 0 ? (
            <p className="mt-1.5 text-sm text-ink-muted">None required.</p>
          ) : (
            <ul className="mt-2 divide-y divide-divider border-y border-divider text-sm">
              {mandatory.map((s) => {
                const yours = studentSkillMap.get(s.skill_id) ?? 0;
                const met = yours >= s.required_proficiency;
                return (
                  <li
                    key={s.skill_id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="block text-sm font-medium text-ink">
                        {skillLabel(s.skill_id)}
                      </span>
                      <span className="text-xs text-ink-muted">
                        min {s.required_proficiency} · yours {yours}
                        {met ? " · met" : " · unmet"}
                      </span>
                    </div>
                    <PipMeter value={yours} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-xs font-semibold text-ink">Trainable skills</h3>
          {trainable.length === 0 ? (
            <p className="mt-1.5 text-sm text-ink-muted">None listed.</p>
          ) : (
            <ul className="mt-2 divide-y divide-divider border-y border-divider text-sm">
              {trainable.map((s) => {
                const yours = studentSkillMap.get(s.skill_id) ?? 0;
                return (
                  <li
                    key={s.skill_id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="block text-sm font-medium text-ink">
                        {skillLabel(s.skill_id)}
                      </span>
                      <span className="text-xs text-ink-muted">
                        target {s.required_proficiency} · yours {yours}
                      </span>
                    </div>
                    <PipMeter value={yours} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {project.required_windows.length > 0 ? (
        <div className="mt-6">
          <h3 className="text-xs font-semibold text-ink">Fixed required windows</h3>
          <ul className="mt-2 flex flex-wrap gap-2 text-xs text-ink-secondary">
            {project.required_windows.map((w, i) => (
              <li key={i} className="border border-divider bg-surface px-2.5 py-1 font-mono">
                {dayLabel(w.day)} {Math.floor(w.start_minute / 60)}:00–
                {Math.floor(w.end_minute / 60)}:00
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 pt-2">
        {project.source_url ? (
          <a
            className="rb-link text-sm"
            href={project.source_url}
            target="_blank"
            rel="noreferrer"
          >
            Source link
          </a>
        ) : (
          <p className="text-xs text-ink-muted">{project.source_note}</p>
        )}
      </div>
    </section>
  );
}
