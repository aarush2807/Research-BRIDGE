"use client";

import { useRouter } from "next/navigation";
import { useDemo, personasForRole } from "@/lib/demo-context";
import { cn } from "@/lib/format";
import type { DemoRole } from "@/lib/types";

const ROLE_ORDER: { role: DemoRole; label: string; home: string }[] = [
  { role: "student", label: "Student", home: "/student" },
  { role: "faculty", label: "Faculty", home: "/faculty" },
  { role: "admin", label: "Admin", home: "/admin" },
];

export function RoleSwitcher({ stacked = false }: { stacked?: boolean }) {
  const { identity, personas, setIdentity } = useDemo();
  const router = useRouter();

  const role = identity?.role ?? "student";
  const rolePersonas = personasForRole(personas, role);

  function selectRole(nextRole: DemoRole) {
    const first = personasForRole(personas, nextRole)[0];
    if (!first) return;
    setIdentity({ role: nextRole, personaId: first.persona_id });
    const home = ROLE_ORDER.find((entry) => entry.role === nextRole)?.home ?? "/";
    router.push(home);
  }

  return (
    <div
      className={cn(
        "flex gap-2",
        stacked ? "flex-col items-stretch" : "items-center",
      )}
    >
      <div
        role="group"
        aria-label="Demo role"
        className="inline-flex items-center border border-[#bdbab2] bg-surface"
      >
        {ROLE_ORDER.map((entry, idx) => {
          const active = role === entry.role;
          return (
            <button
              key={entry.role}
              type="button"
              aria-pressed={active}
              onClick={() => selectRole(entry.role)}
              className={cn(
                "min-h-8 cursor-pointer px-2.5 py-1 text-xs transition-colors",
                idx > 0 ? "border-l border-divider" : "",
                active
                  ? "bg-ink font-medium text-canvas"
                  : "bg-transparent text-ink-secondary hover:bg-subtle hover:text-ink",
              )}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      {rolePersonas.length > 1 ? (
        <select
          aria-label="Demo persona"
          value={identity?.personaId ?? ""}
          onChange={(event) => setIdentity({ role, personaId: event.target.value })}
          className={cn(
            "min-h-8 rounded-none border border-[#bdbab2] bg-surface px-2.5 py-1 text-xs text-ink focus-visible:border-accent",
            stacked ? "w-full" : "max-w-[196px]",
          )}
        >
          {rolePersonas.map((persona) => (
            <option key={persona.persona_id} value={persona.persona_id}>
              {persona.label}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}
