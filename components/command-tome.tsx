"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { useDemo } from "@/lib/demo-context";
import { cn } from "@/lib/format";
import type { DemoRole } from "@/lib/types";
import { TextInput } from "./ui";

interface RouteEntry {
  href: string;
  label: string;
  role: DemoRole | "all";
  description: string;
}

const ALL_ROUTES: RouteEntry[] = [
  { href: "/student", label: "Student overview", role: "student", description: "Current ballot status, profile summary, and placement progress" },
  { href: "/student/profile", label: "Student profile", role: "student", description: "Interests, skill proficiencies, and weekly availability" },
  { href: "/student/projects", label: "Project catalog", role: "student", description: "Search openings, compare skills, and rank projects" },
  { href: "/student/outcome", label: "Placement & roadmap", role: "student", description: "Approved outcome, factor breakdown, and outreach draft" },
  { href: "/faculty", label: "Faculty overview", role: "faculty", description: "Seat capacity and active project openings" },
  { href: "/faculty/projects", label: "Faculty projects", role: "faculty", description: "Create and edit hypothetical openings" },
  { href: "/faculty/candidates", label: "Assigned candidates", role: "faculty", description: "Inspect candidates from approved runs" },
  { href: "/admin", label: "Admin overview", role: "admin", description: "Cohort readiness, capacity, and run ledger" },
  { href: "/admin/data", label: "Data & import", role: "admin", description: "Validate snapshots and reset demo data" },
  { href: "/admin/run", label: "Configure & run", role: "admin", description: "Policy weights, batch solver, and run approval" },
  { href: "/admin/evidence", label: "Fairness evidence", role: "admin", description: "Global vs. greedy vs. FCFS benchmarks" },
  { href: "/admin/audit", label: "Audit timeline", role: "admin", description: "Append-only record of system actions" },
  { href: "/about", label: "About & methodology", role: "all", description: "Synthetic data safeguards and algorithm overview" },
];

const ROLE_HOME: Record<DemoRole, string> = {
  student: "/student",
  faculty: "/faculty",
  admin: "/admin",
};

export function CommandTome({ fullWidth = false }: { fullWidth?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { personas, identity, setIdentity } = useDemo();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const needle = query.trim().toLowerCase();

  const filteredRoutes = useMemo(() => {
    if (!needle) return ALL_ROUTES;
    return ALL_ROUTES.filter(
      (r) =>
        r.label.toLowerCase().includes(needle) ||
        r.description.toLowerCase().includes(needle) ||
        r.role.toLowerCase().includes(needle),
    );
  }, [needle]);

  const filteredPersonas = useMemo(() => {
    if (!needle) return personas;
    return personas.filter(
      (p) =>
        p.label.toLowerCase().includes(needle) ||
        p.persona_id.toLowerCase().includes(needle) ||
        p.role.toLowerCase().includes(needle),
    );
  }, [needle, personas]);

  function goToRoute(entry: RouteEntry) {
    if (entry.role !== "all" && identity?.role !== entry.role) {
      const targetPersona = personas.find((p) => p.role === entry.role);
      if (targetPersona) {
        setIdentity({ role: entry.role, personaId: targetPersona.persona_id });
      }
    }
    setOpen(false);
    setQuery("");
    router.push(entry.href);
  }

  function switchPersona(role: DemoRole, personaId: string) {
    setIdentity({ role, personaId });
    setOpen(false);
    setQuery("");
    router.push(ROLE_HOME[role]);
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex min-h-8 cursor-pointer items-center justify-between gap-2.5 border border-[#bdbab2] bg-surface px-2.5 py-1 text-xs text-ink-secondary transition-colors hover:border-ink hover:text-ink",
            fullWidth ? "w-full" : "",
          )}
        >
          <span className="inline-flex items-center gap-1.5">
            <Search size={13} aria-hidden="true" />
            <span>Search</span>
          </span>
          <kbd aria-hidden="true" className="font-mono text-[11px] text-ink-muted">
            ⌘K
          </kbd>
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/35" />
        <Dialog.Content className="fixed top-[10%] left-1/2 z-50 max-h-[80vh] w-[min(640px,calc(100%-24px))] -translate-x-1/2 overflow-hidden border border-ink bg-canvas p-0">
          <div className="flex items-center justify-between border-b border-divider px-5 py-3.5">
            <div>
              <Dialog.Title className="font-sans text-sm font-semibold text-ink">
                Search ResearchBridge
              </Dialog.Title>
              <Dialog.Description className="text-xs text-ink-muted">
                Jump to a page or switch synthetic persona.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close search"
                className="grid h-8 w-8 cursor-pointer place-items-center border border-divider bg-surface text-ink-secondary hover:border-ink hover:text-ink"
              >
                <X size={15} />
              </button>
            </Dialog.Close>
          </div>

          <div className="border-b border-divider px-5 py-3">
            <TextInput
              autoFocus
              aria-label="Filter pages and personas"
              placeholder="Search pages, roles, or learner personas…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="max-h-[54vh] space-y-6 overflow-y-auto px-5 py-4">
            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">Pages</p>
              {filteredRoutes.length === 0 ? (
                <p className="text-xs text-ink-muted">No matching pages.</p>
              ) : (
                <ul className="divide-y divide-divider border-y border-divider">
                  {filteredRoutes.map((route) => (
                    <li key={route.href}>
                      <button
                        type="button"
                        onClick={() => goToRoute(route)}
                        className="flex w-full cursor-pointer items-baseline justify-between gap-4 py-2.5 text-left transition-colors hover:bg-subtle/70"
                      >
                        <span>
                          <span className="text-sm font-medium text-accent underline underline-offset-[3px]">
                            {route.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-ink-secondary">
                            {route.description}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                          {route.role}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">Synthetic personas</p>
              {filteredPersonas.length === 0 ? (
                <p className="text-xs text-ink-muted">No matching personas.</p>
              ) : (
                <ul className="divide-y divide-divider border-y border-divider">
                  {filteredPersonas.map((p) => {
                    const current =
                      identity?.role === p.role && identity?.personaId === p.persona_id;
                    return (
                      <li key={`${p.role}-${p.persona_id}`}>
                        <button
                          type="button"
                          onClick={() => switchPersona(p.role, p.persona_id)}
                          className={cn(
                            "flex w-full cursor-pointer items-baseline justify-between gap-3 py-2 text-left transition-colors",
                            current ? "bg-accent-soft px-2" : "hover:bg-subtle/70",
                          )}
                        >
                          <span className="text-sm font-medium text-ink">{p.label}</span>
                          <span className="font-mono text-xs text-ink-muted">
                            {p.role} · {p.persona_id}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
