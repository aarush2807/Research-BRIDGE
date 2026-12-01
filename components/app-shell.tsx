"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ClipboardList, Menu, X } from "lucide-react";
import { api } from "@/lib/api";
import { useDemo } from "@/lib/demo-context";
import type { DemoRole } from "@/lib/types";
import { cn } from "@/lib/format";
import { RoleSwitcher } from "./role-switcher";
import { CommandTome } from "./command-tome";

interface NavItem {
  href: string;
  label: string;
}

const NAV: Record<DemoRole, NavItem[]> = {
  student: [
    { href: "/student", label: "Overview" },
    { href: "/student/profile", label: "Profile" },
    { href: "/student/projects", label: "Projects" },
    { href: "/student/outcome", label: "Placement" },
  ],
  faculty: [
    { href: "/faculty", label: "Overview" },
    { href: "/faculty/projects", label: "Projects" },
    { href: "/faculty/candidates", label: "Candidates" },
  ],
  admin: [
    { href: "/admin", label: "Overview" },
    { href: "/admin/data", label: "Data" },
    { href: "/admin/run", label: "Run" },
    { href: "/admin/evidence", label: "Evidence" },
    { href: "/admin/audit", label: "Audit" },
  ],
};

function ApiStatusText() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">("checking");

  useEffect(() => {
    let cancelled = false;
    api
      .health()
      .then((res) => {
        if (!cancelled) setStatus(res.ok ? "online" : "offline");
      })
      .catch(() => {
        if (!cancelled) setStatus("offline");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "checking") return <span>API checking</span>;
  if (status === "offline") return <span className="text-error">API offline</span>;
  return <span>API online</span>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { identity, notice } = useDemo();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const role: DemoRole = identity?.role ?? "student";
  const items = NAV[role];

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Mobile slim header */}
      <header className="border-b border-divider bg-canvas lg:hidden">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-3 sm:px-8">
          <span className="font-display text-[19px] font-medium tracking-[-0.02em] text-ink">
            ResearchBridge
          </span>
          <button
            type="button"
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-[#bdbab2] bg-surface text-ink"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            <span className="sr-only">Toggle navigation</span>
          </button>
        </div>

        {mobileOpen ? (
          <div
            id="mobile-nav"
            className="space-y-4 border-t border-divider bg-canvas px-5 py-4 sm:px-8"
          >
            <RoleSwitcher stacked />
            <CommandTome fullWidth />
            <nav aria-label="Primary mobile" className="flex flex-col border-t border-divider pt-3">
              {items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "border-l-2 py-2 pl-3 text-[15px] no-underline transition-colors",
                      active
                        ? "border-accent font-medium text-accent"
                        : "border-transparent text-ink hover:text-accent",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/about"
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "border-l-2 py-2 pl-3 text-[15px] no-underline transition-colors",
                  pathname === "/about"
                    ? "border-accent font-medium text-accent"
                    : "border-transparent text-ink-secondary hover:text-accent",
                )}
              >
                About
              </Link>
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="border-l-2 border-transparent py-2 pl-3 text-[15px] text-ink-secondary no-underline hover:text-accent"
              >
                Launch page
              </Link>
            </nav>
          </div>
        ) : null}
      </header>

      {/* Desktop slim horizontal header */}
      <header className="hidden border-b border-divider bg-canvas lg:block">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-6 px-8 py-3.5">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="font-display text-[19px] font-medium tracking-[-0.02em] text-ink no-underline hover:text-accent"
            >
              ResearchBridge
            </Link>
            <span className="h-4 w-px bg-divider" aria-hidden="true" />
            <nav aria-label="Primary" className="flex items-center gap-5">
              {items.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "py-1 text-[15px] no-underline transition-colors",
                      active
                        ? "border-b-[1.5px] border-accent font-medium text-accent"
                        : "text-ink hover:text-accent",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <CommandTome />
            <RoleSwitcher />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-10 sm:px-8 lg:py-14"
      >
        {children}
      </main>

      <footer className="border-t border-divider bg-canvas">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-ink-muted sm:px-8">
          <p className="m-0">
            {notice || "Synthetic data prototype. Demo role switching is not authentication."}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <ApiStatusText />
            <Link href="/about" className="rb-link text-xs">
              About &amp; methodology
            </Link>
            <Link href="/" className="rb-link text-xs">
              Launch
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string | undefined;
  title: string;
  description?: string | undefined;
  action?: React.ReactNode | undefined;
}) {
  return (
    <header className="mb-8 border-b border-divider pb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow ? <p className="mb-1.5 text-xs text-ink-muted">{eyebrow}</p> : null}
          <h1 className="text-[2.25rem] leading-[1.12] font-normal tracking-[-0.02em] sm:text-[2.625rem]">
            {title}
          </h1>
          {description ? (
            <p className="mt-2.5 max-w-2xl text-[16px] leading-relaxed text-ink-secondary">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </div>
    </header>
  );
}

export { ClipboardList };
