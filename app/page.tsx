"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { personasForRole, useDemo } from "@/lib/demo-context";
import type { DemoRole } from "@/lib/types";
import { LinkButton, TextLink } from "@/components/ui";

const WORKSPACES: Array<{
  role: DemoRole;
  title: string;
  href: string;
  actionLabel: string;
  summary: string;
}> = [
  {
    role: "student",
    title: "Student",
    href: "/student",
    actionLabel: "Enter student workspace",
    summary: "Record skills and weekly availability, rank openings, submit a ballot, and inspect approved placements.",
  },
  {
    role: "faculty",
    title: "Faculty",
    href: "/faculty",
    actionLabel: "Enter faculty workspace",
    summary: "Publish hypothetical openings, separate mandatory from trainable skills, and review approved candidates.",
  },
  {
    role: "admin",
    title: "EUReCA Admin",
    href: "/admin",
    actionLabel: "Enter admin workspace",
    summary: "Configure scoring weights, run cohort-wide batch optimization, verify order invariance, and approve results.",
  },
];

const STAGES: Array<{ label: string; detail: string }> = [
  {
    label: "Profile & ranked ballot",
    detail:
      "Students submit research interests, skill proficiencies, weekly schedule windows, and ranked project preferences.",
  },
  {
    label: "Cohort-wide optimization",
    detail:
      "An order-invariant staged solver maximizes total eligible placements first, then aggregate compatibility and minimum score floor.",
  },
  {
    label: "Administrator approval",
    detail:
      "Program staff inspect baseline comparisons and permutation proofs before explicitly approving placements for release.",
  },
];

export default function HomePage() {
  const { personas, setIdentity } = useDemo();
  const router = useRouter();

  function enterRole(role: DemoRole, href: string) {
    const first = personasForRole(personas, role)[0];
    if (first) {
      setIdentity({ role, personaId: first.persona_id });
    }
    router.push(href);
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <header className="border-b border-divider">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between px-5 py-3.5 sm:px-8">
          <span className="font-display text-[19px] font-medium tracking-[-0.02em] text-ink">
            ResearchBridge
          </span>
          <nav aria-label="Launch links" className="flex items-center gap-5 text-[15px]">
            <Link href="/student" className="text-ink no-underline hover:text-accent">
              Student
            </Link>
            <Link href="/faculty" className="text-ink no-underline hover:text-accent">
              Faculty
            </Link>
            <Link href="/admin" className="text-ink no-underline hover:text-accent">
              Admin
            </Link>
            <TextLink href="/about" className="text-[15px]">
              Methodology
            </TextLink>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-[1120px] flex-1 px-5 py-14 sm:px-8 lg:py-20"
      >
        <div className="max-w-3xl">
          <p className="mb-2 text-xs text-ink-muted">
            Independent EUReCA research placement prototype
          </p>
          <h1 className="text-[2.65rem] leading-[1.08] font-normal tracking-[-0.025em] text-ink sm:text-[3.1rem]">
            ResearchBridge
          </h1>
          <p className="mt-5 text-[18px] leading-[1.6] text-ink">
            Transparent, order-invariant batch placement for undergraduate research opportunities.
            Students submit a profile and ranked ballot; placements are optimized across the entire
            cohort at once and released only after human review.
          </p>
          <p className="mt-3 text-[15px] leading-[1.65] text-ink-secondary">
            Every student profile in this environment is synthetic, every faculty persona is
            fictional, and every project opening is hypothetical.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <LinkButton href="/student" variant="primary">
              Open synthetic demo
            </LinkButton>
            <LinkButton href="/about" variant="secondary">
              Methodology &amp; safeguards
            </LinkButton>
          </div>
        </div>

        <section aria-labelledby="workflow-heading" className="mt-16">
          <h2 id="workflow-heading" className="mb-3 text-[1.25rem] text-ink">
            Placement workflow
          </h2>
          <div className="divide-y divide-divider border-y border-divider">
            {STAGES.map((stage) => (
              <div
                key={stage.label}
                className="grid gap-1.5 py-4 sm:grid-cols-[220px_1fr] sm:items-baseline sm:gap-8"
              >
                <p className="text-[15px] font-medium text-ink">{stage.label}</p>
                <p className="text-[15px] leading-relaxed text-ink-secondary">{stage.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="workspaces-heading" className="mt-12">
          <h2 id="workspaces-heading" className="mb-3 text-[1.25rem] text-ink">
            Demo workspaces
          </h2>
          <div className="divide-y divide-divider border-y border-divider">
            {WORKSPACES.map((item) => (
              <div
                key={item.role}
                className="grid gap-2 py-4 sm:grid-cols-[220px_1fr_auto] sm:items-baseline sm:gap-8"
              >
                <p className="text-[15px] font-medium text-ink">{item.title}</p>
                <p className="text-[15px] leading-relaxed text-ink-secondary">{item.summary}</p>
                <div className="sm:text-right">
                  <button
                    type="button"
                    onClick={() => enterRole(item.role, item.href)}
                    className="rb-link cursor-pointer bg-transparent p-0 text-sm"
                  >
                    {item.actionLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-divider">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-ink-muted sm:px-8">
          <p className="m-0">
            Demo role switching is not authentication. No email is sent and no university system is
            connected.
          </p>
          <TextLink href="/about" className="text-xs">
            About &amp; methodology
          </TextLink>
        </div>
      </footer>
    </div>
  );
}
