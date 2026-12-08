'use client';

import { useLayoutEffect, useRef } from 'react';
import { CheckCircle2, FileCheck2, GitCommitHorizontal, Lock, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const WORKFLOW_STAGES = [
  {
    step: '01',
    title: 'Group Created & Joined',
    endpoint: 'POST /api/groups · /join',
    state: 'forming',
    detail: 'Leader generates a group code; teammates accept invitations within max_members capacity.',
    icon: Users,
  },
  {
    step: '02',
    title: 'Team Locked',
    endpoint: 'POST /api/groups/:id/lock',
    state: 'locked',
    detail: 'Requires at least 2 accepted members and zero pending invitations before topics unlock.',
    icon: Lock,
  },
  {
    step: '03',
    title: '1–3 Topic Batch & AI Check',
    endpoint: 'POST /api/topics · /recommend',
    state: 'topics_submitted',
    detail: 'Students submit candidate proposals scored across 7 dimensions and FAISS historical similarity.',
    icon: Sparkles,
  },
  {
    step: '04',
    title: 'Mentor Allocated & Approved',
    endpoint: 'PUT /api/topics/:id/approve',
    state: 'in_progress',
    detail: 'Assigned mentor or admin approves one topic, rejecting siblings and activating project execution.',
    icon: CheckCircle2,
  },
  {
    step: '05',
    title: 'Weekly Logbooks & AI Team',
    endpoint: 'POST /api/logbooks · /agent-team/runs',
    state: 'awaiting_approval',
    detail: 'Teams log weekly milestones and launch 9-agent reviews gated by Quality Auditor and faculty sign-off.',
    icon: FileCheck2,
  },
  {
    step: '06',
    title: 'Evaluations & Audit Record',
    endpoint: 'POST /api/evaluations · /audit-logs',
    state: 'evaluated',
    detail: 'Mentors publish verified mid-term, viva, and final scores while every mutation stays traceable.',
    icon: ShieldCheck,
  },
];

export default function Chapter05Workflow() {
  const sectionRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    registerMotionPlugins();
    const root = sectionRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        desktop: `${MOTION_BREAKPOINTS.desktop} and ${MOTION_BREAKPOINTS.noReducedMotion}`,
        mobile: `(max-width: 1023px) and ${MOTION_BREAKPOINTS.noReducedMotion}`,
      },
      (context) => {
        const { desktop } = context.conditions as { desktop: boolean };
        const path = root.querySelector<SVGPathElement>('[data-workflow-path]');
        const nodes = gsap.utils.toArray<HTMLElement>('[data-workflow-node]', root);

        if (path && desktop) {
          const length = path.getTotalLength();
          gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });

          gsap.to(path, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              start: 'top 65%',
              end: 'bottom 60%',
              scrub: MOTION_TOKENS.scrub.tight,
            },
          });
        }

        gsap.fromTo(
          nodes,
          { y: 14, opacity: 0.35 },
          {
            y: 0,
            opacity: 1,
            duration: 0.36,
            stagger: desktop ? 0.03 : 0.025,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: '[data-workflow-grid]',
              start: 'top 92%',
              once: true,
            },
          }
        );
      },
      root
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="chapter-workflow"
      aria-labelledby="workflow-heading"
      className="relative overflow-hidden border-y border-slate-200/80 bg-white py-24 text-[#0F172A] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
              <GitCommitHorizontal className="h-3.5 w-3.5" />
              Chapter 05 · End-to-End Lifecycle
            </p>
            <h2 id="workflow-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
              One action triggers a traceable chain of accountability.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-600">
            Business rules enforced at the Express API boundary ensure groups cannot skip states
            between formation, topic approval, weekly logs, and final grading.
          </p>
        </div>

        {/* SVG Animated Path + 6 Stage Nodes */}
        <div className="relative mt-14">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-11 hidden h-16 w-full lg:block"
            viewBox="0 0 1200 64"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M 80 32 L 1120 32"
              stroke="#E2E8F0"
              strokeWidth="2"
            />
            <path
              data-workflow-path
              d="M 80 32 L 1120 32"
              stroke="#4F46E5"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>

          <div data-workflow-grid className="relative z-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {WORKFLOW_STAGES.map((stage) => {
              const Icon = stage.icon;
              return (
                <article
                  key={stage.step}
                  data-workflow-node
                  className="group rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 transition-all duration-300 hover:border-indigo-300 hover:bg-white hover:shadow-[0_18px_40px_-24px_rgba(79,70,229,0.28)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200 bg-white text-indigo-600 shadow-xs transition-transform group-hover:scale-105">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                      {stage.state}
                    </span>
                  </div>

                  <p className="mt-5 font-mono text-[11px] font-bold text-indigo-600">
                    Stage {stage.step}
                  </p>
                  <h3 className="mt-1 font-display text-xl text-slate-900">{stage.title}</h3>
                  <p className="mt-2.5 text-sm leading-6 text-slate-600">{stage.detail}</p>

                  <div className="mt-5 border-t border-slate-200/80 pt-3">
                    <code className="font-mono text-[10px] text-slate-500">{stage.endpoint}</code>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
