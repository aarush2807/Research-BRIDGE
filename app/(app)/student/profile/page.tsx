"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useDemo } from "@/lib/demo-context";
import { useApiResource } from "@/lib/use-api";
import { PageHeader } from "@/components/app-shell";
import {
  Badge,
  Button,
  Field,
  Panel,
  PipMeter,
  Select,
  SkeletonText,
  StatusCallout,
  TextArea,
  TextInput,
  TextLink,
} from "@/components/ui";
import { LoadError } from "@/components/states";
import { dayLabel, newIdempotencyKey, windowLabel } from "@/lib/format";
import { CANONICAL_SKILLS, PROFICIENCY_TITLES, skillCategory, skillLabel } from "@/lib/taxonomy";
import type { Student, StudentProfileResponse, StudentSkill, TimeWindow } from "@/lib/types";

interface FormState {
  interests: string;
  learning_goals: string;
  hours_per_week: string;
  first_time_researcher: boolean;
  accepts_suggestions: boolean;
  skills: StudentSkill[];
  availability: TimeWindow[];
}

const SLOTS: Array<{ label: string; sub: string; start: number; end: number }> = [
  { label: "Morning", sub: "09:00–12:00", start: 540, end: 720 },
  { label: "Midday", sub: "12:00–15:00", start: 720, end: 900 },
  { label: "Afternoon", sub: "15:00–18:00", start: 900, end: 1080 },
];

const WEEKDAYS = [0, 1, 2, 3, 4];

function toForm(student: Student): FormState {
  return {
    interests: student.interests.join(", "),
    learning_goals: student.learning_goals.join("\n"),
    hours_per_week: student.hours_per_week ?? "",
    first_time_researcher: student.first_time_researcher,
    accepts_suggestions: student.accepts_suggestions,
    skills: student.skills.map((item) => ({ ...item })),
    availability: student.availability.map((w) => ({ ...w })),
  };
}

export default function StudentProfilePage() {
  const { identity } = useDemo();
  const { data, loading, error, refetch } = useApiResource<StudentProfileResponse>(
    (id, signal) => api.studentProfile(id.personaId, id, signal),
    [],
  );
  const [form, setForm] = useState<FormState | null>(null);
  const [newInterest, setNewInterest] = useState("");
  const [skillToAdd, setSkillToAdd] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (data) setForm(toForm(data.student));
  }, [data]);

  if (loading && !data) {
    return (
      <Panel>
        <SkeletonText lines={6} />
      </Panel>
    );
  }
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data || !form || !identity) return null;

  const currentForm = form;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const parsedInterests = currentForm.interests
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  function addInterestChip() {
    const trimmed = newInterest.trim();
    if (!trimmed) return;
    if (!parsedInterests.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      update("interests", [...parsedInterests, trimmed].join(", "));
    }
    setNewInterest("");
  }

  function removeInterestChip(target: string) {
    update(
      "interests",
      parsedInterests.filter((item) => item !== target).join(", "),
    );
  }

  const existingSkillIds = new Set(currentForm.skills.map((s) => s.skill_id));
  const availableSkills = CANONICAL_SKILLS.filter((s) => !existingSkillIds.has(s.id));

  function addCanonicalSkill() {
    const targetId = skillToAdd || availableSkills[0]?.id;
    if (!targetId || existingSkillIds.has(targetId)) return;
    update("skills", [...currentForm.skills, { skill_id: targetId, proficiency: 2 }]);
    setSkillToAdd("");
  }

  function removeSkill(skillId: string) {
    update(
      "skills",
      currentForm.skills.filter((s) => s.skill_id !== skillId),
    );
  }

  function hasSlot(day: number, start: number, end: number): boolean {
    return currentForm.availability.some(
      (w) => w.day === day && w.start_minute <= start && w.end_minute >= end,
    );
  }

  function toggleSlot(day: number, start: number, end: number) {
    const exactIndex = currentForm.availability.findIndex(
      (w) => w.day === day && w.start_minute === start && w.end_minute === end,
    );
    if (exactIndex >= 0) {
      update(
        "availability",
        currentForm.availability.filter((_, i) => i !== exactIndex),
      );
      return;
    }
    const coveringIndex = currentForm.availability.findIndex(
      (w) => w.day === day && w.start_minute <= start && w.end_minute >= end,
    );
    if (coveringIndex >= 0) {
      const covering = currentForm.availability[coveringIndex]!;
      const next = currentForm.availability.filter((_, i) => i !== coveringIndex);
      if (covering.start_minute < start) {
        next.push({
          day,
          start_minute: covering.start_minute,
          end_minute: start,
          fixed: false,
          purpose: "availability",
        });
      }
      if (covering.end_minute > end) {
        next.push({
          day,
          start_minute: end,
          end_minute: covering.end_minute,
          fixed: false,
          purpose: "availability",
        });
      }
      update("availability", next);
      return;
    }
    update("availability", [
      ...currentForm.availability,
      {
        day,
        start_minute: start,
        end_minute: end,
        fixed: false,
        purpose: "availability",
      },
    ]);
  }

  const buildPatch = () => ({
    interests: parsedInterests,
    learning_goals: form.learning_goals
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean),
    hours_per_week: form.hours_per_week === "" ? null : form.hours_per_week,
    first_time_researcher: form.first_time_researcher,
    accepts_suggestions: form.accepts_suggestions,
    skills: form.skills,
    availability: form.availability.map((w) => ({
      day: w.day,
      start_minute: w.start_minute,
      end_minute: w.end_minute,
      fixed: w.fixed,
      purpose: w.purpose,
    })),
  });

  async function save() {
    if (!identity) return;
    setSaving(true);
    setMessage(null);
    setFieldErrors({});
    try {
      await api.patchStudent(identity.personaId, identity, buildPatch());
      setMessage({
        tone: "success",
        text: "Profile saved. Any proposed run using your data is now stale.",
      });
      refetch();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors ?? {});
        setMessage({ tone: "error", text: err.message });
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitToBatch() {
    if (!identity) return;
    setSubmitting(true);
    setMessage(null);
    try {
      await api.patchStudent(identity.personaId, identity, buildPatch());
      await api.submitStudent(identity.personaId, identity, newIdempotencyKey("submit"));
      setMessage({
        tone: "success",
        text: "Ballot submitted. Your ranked projects are queued for the next matching round.",
      });
      refetch();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors ?? {});
        setMessage({ tone: "error", text: err.message });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={`${data.student.display_name} · ${data.student.major}`}
        title="Edit profile"
        description="Interests, skills, availability, and goals feed the compatibility score. Names and submission order never affect priority."
        action={
          <Badge tone={data.student.submitted ? "info" : "neutral"}>
            {data.student.submitted ? "Ballot submitted" : "Draft"}
          </Badge>
        }
      />

      {message ? <StatusCallout tone={message.tone}>{message.text}</StatusCallout> : null}

      <Panel title="Interests & learning goals">
        <div className="grid gap-6">
          <Field
            label="Research interests"
            htmlFor="interests"
            required
            hint="Comma-separated topics matched against project themes (35% default weight)."
            error={fieldErrors.interests?.join(" ")}
          >
            <TextInput
              id="interests"
              value={form.interests}
              onChange={(e) => update("interests", e.target.value)}
            />
          </Field>

          <div className="space-y-3 border-y border-divider py-3.5">
            {parsedInterests.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {parsedInterests.map((chip) => (
                  <span
                    key={chip}
                    className="inline-flex items-center gap-1.5 border border-divider bg-surface px-2.5 py-1 text-xs text-ink"
                  >
                    {chip}
                    <button
                      type="button"
                      onClick={() => removeInterestChip(chip)}
                      aria-label={`Remove interest ${chip}`}
                      className="cursor-pointer text-ink-muted hover:text-ink"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-ink-muted">No interest tags added yet.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <TextInput
                aria-label="Quick add interest tag"
                placeholder="Add interest tag (e.g. genomics, sustainability)…"
                value={newInterest}
                onChange={(e) => setNewInterest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addInterestChip();
                  }
                }}
                className="max-w-xs"
              />
              <Button type="button" variant="secondary" onClick={addInterestChip}>
                <Plus size={14} aria-hidden="true" />
                Add tag
              </Button>
            </div>
          </div>

          <Field
            label="Learning goals"
            htmlFor="goals"
            hint="One per line. Matched against trainable skills and mentoring (10% default weight)."
          >
            <TextArea
              id="goals"
              value={form.learning_goals}
              onChange={(e) => update("learning_goals", e.target.value)}
            />
          </Field>
        </div>
      </Panel>

      <Panel title="Availability & ballot scope">
        <div className="grid gap-6 sm:grid-cols-3">
          <Field
            label="Hours per week"
            htmlFor="hours"
            required
            hint="0–40. Must meet a project's commitment to be eligible."
            error={fieldErrors.hours_per_week?.join(" ")}
          >
            <TextInput
              id="hours"
              type="number"
              min={0}
              max={40}
              value={form.hours_per_week}
              onChange={(e) => update("hours_per_week", e.target.value)}
            />
          </Field>
          <Field label="First-time researcher" htmlFor="firsttime" hint="Used in aggregate fairness reporting only.">
            <Select
              id="firsttime"
              value={form.first_time_researcher ? "yes" : "no"}
              onChange={(e) => update("first_time_researcher", e.target.value === "yes")}
            >
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </Select>
          </Field>
          <Field
            label="Accept suggestions outside ranked projects"
            htmlFor="suggest"
            hint="Allow consideration for eligible projects you did not explicitly rank."
          >
            <Select
              id="suggest"
              value={form.accepts_suggestions ? "yes" : "no"}
              onChange={(e) => update("accepts_suggestions", e.target.value === "yes")}
            >
              <option value="no">No, only my ranked projects</option>
              <option value="yes">Yes, consider suggestions</option>
            </Select>
          </Field>
        </div>

        <div className="mt-8 border-t border-divider pt-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-ink">Weekly availability windows</h3>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Select weekday research blocks to check overlap with required lab or mentoring times.
              </p>
            </div>
            <span className="tnum text-xs text-ink-muted">
              {form.availability.length} window{form.availability.length === 1 ? "" : "s"} selected
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] border-collapse border-y border-divider text-xs">
              <thead>
                <tr className="border-b border-divider text-left text-ink-muted">
                  <th className="py-2.5 pr-3 font-medium">Time block</th>
                  {WEEKDAYS.map((day) => (
                    <th key={day} className="px-1.5 py-2.5 text-center font-medium text-ink">
                      {dayLabel(day)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {SLOTS.map((slot) => (
                  <tr key={slot.label}>
                    <td className="py-2.5 pr-3">
                      <span className="block font-medium text-ink">{slot.label}</span>
                      <span className="tnum text-[11px] text-ink-muted">{slot.sub}</span>
                    </td>
                    {WEEKDAYS.map((day) => {
                      const active = hasSlot(day, slot.start, slot.end);
                      return (
                        <td key={day} className="p-1 text-center">
                          <button
                            type="button"
                            aria-pressed={active}
                            aria-label={
                              active
                                ? `Available — ${dayLabel(day)} ${slot.label} (${slot.sub})`
                                : `Unavailable — ${dayLabel(day)} ${slot.label} (${slot.sub})`
                            }
                            onClick={() => toggleSlot(day, slot.start, slot.end)}
                            className={
                              active
                                ? "w-full cursor-pointer border border-ink bg-ink px-2 py-2 text-xs font-medium text-canvas transition-colors"
                                : "w-full cursor-pointer border border-divider bg-surface px-2 py-2 text-xs text-ink-muted transition-colors hover:border-ink hover:text-ink"
                            }
                          >
                            {active ? "Available" : <span aria-hidden="true">—</span>}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {form.availability.length > 0 ? (
            <p className="mt-2.5 text-xs text-ink-muted">
              Active windows:{" "}
              {form.availability
                .map((w) => windowLabel(w.day, w.start_minute, w.end_minute))
                .join(" · ")}
            </p>
          ) : null}
        </div>

        <p className="mt-5 text-[15px] text-ink-secondary">
          Rank acceptable projects in the{" "}
          <TextLink href="/student/projects">project catalog</TextLink>. Currently{" "}
          {data.student.preferences.length} project
          {data.student.preferences.length === 1 ? " is" : "s are"} ranked on your ballot.
        </p>
      </Panel>

      <Panel
        title="Skill proficiency"
        description="0 = none, 4 = advanced. Missing proficiency counts as a gap, not an exclusion for trainable skills."
      >
        {availableSkills.length > 0 ? (
          <div className="mb-5 flex flex-wrap items-end gap-3 border-b border-divider pb-5">
            <div className="min-w-60 flex-1">
              <label
                htmlFor="add-taxonomy-skill"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Add taxonomy skill
              </label>
              <Select
                id="add-taxonomy-skill"
                value={skillToAdd || availableSkills[0]?.id || ""}
                onChange={(e) => setSkillToAdd(e.target.value)}
              >
                {availableSkills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({s.id}) — {s.category}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="button" variant="secondary" onClick={addCanonicalSkill}>
              <Plus size={14} aria-hidden="true" />
              Add skill
            </Button>
          </div>
        ) : null}

        {form.skills.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            No skills recorded yet. Add skills relevant to the projects you plan to rank.
          </p>
        ) : (
          <ul className="divide-y divide-divider border-y border-divider">
            {form.skills.map((skill, index) => (
              <li
                key={skill.skill_id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5"
              >
                <div>
                  <span className="text-[15px] font-medium text-ink">
                    {skillLabel(skill.skill_id)}
                  </span>
                  <span className="ml-2 font-mono text-xs text-ink-muted">
                    {skill.skill_id} · {skillCategory(skill.skill_id)}
                  </span>
                  <span className="ml-2 text-xs text-ink-secondary">
                    ({PROFICIENCY_TITLES[skill.proficiency] ?? `Level ${skill.proficiency}`})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <PipMeter
                    value={skill.proficiency}
                    onSelect={(level) => {
                      const next = [...form.skills];
                      next[index] = { ...skill, proficiency: level };
                      update("skills", next);
                    }}
                  />
                  <Select
                    aria-label={`Proficiency for ${skill.skill_id}`}
                    className="w-20"
                    value={String(skill.proficiency)}
                    onChange={(e) => {
                      const next = [...form.skills];
                      next[index] = { ...skill, proficiency: Number(e.target.value) };
                      update("skills", next);
                    }}
                  >
                    {[0, 1, 2, 3, 4].map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </Select>
                  <button
                    type="button"
                    onClick={() => removeSkill(skill.skill_id)}
                    aria-label={`Remove ${skill.skill_id}`}
                    className="grid h-8 w-8 cursor-pointer place-items-center border border-transparent text-ink-muted hover:border-divider hover:text-error"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <div className="flex flex-wrap gap-3 border-t border-divider pt-6">
        <Button variant="secondary" loading={saving} onClick={save}>
          Save changes
        </Button>
        <Button variant="primary" loading={submitting} onClick={submitToBatch}>
          Save &amp; submit to batch
        </Button>
      </div>
    </div>
  );
}
