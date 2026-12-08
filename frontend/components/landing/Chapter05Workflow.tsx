'use client';

import { useLayoutEffect, useRef } from 'react';
import {
  CheckCircle2,
  FileCheck2,
  GitCommitHorizontal,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const WORKFLOW_STAGES = [
  {
    step: '01',
    actor: 'Student Leader',
    title: 'Create & Join Group',
    endpoint: 'POST /api/groups · /join',
    state: 'forming',
    packet: 'Group CAP-4821 created',
    detail: 'Invite code issued; teammates join within max_members limit.',
    icon: Users,
  },
  {
    step: '02',
    actor: 'Group Leader',
    title: 'Lock Forming Team',
    endpoint: 'POST /api/groups/:id/lock',
    state: 'locked',
    packet: '3 accepted · 0 pending',
    detail: 'System verifies >= 2 accepted members before unlocking proposals.',
    icon: Lock,
  },
  {
    step: '03',
    actor: 'Student + AI',
    title: 'Submit 1–3 Topics',
    endpoint: 'POST /api/topics · /recommend',
    state: 'topics_submitted',
    packet: 'Uniqueness 86/100 attached',
    detail: 'Batch proposals scored across 7 dimensions and FAISS similarity.',
    icon: Sparkles,
  },
  {
    step: '04',
    actor: 'Mentor / Admin',
    title: 'Approve & Allocate',
    endpoint: 'PUT /api/topics/:id/approve',
    state: 'in_progress',
    packet: 'Topic #1 active · Siblings closed',
    detail: 'Mentor allocates supervision and activates weekly logbooks.',
    icon: CheckCircle2,
  },
  {
    step: '05',
    actor: 'Student + AI Team',
    title: 'Logbooks & 9-Agent Review',
    endpoint: 'POST /api/logbooks · /agent-team',
    state: 'awaiting_approval',
    packet: 'Auditor 0.84 -> Mentor sign-off',
    detail: 'Weekly evidence uploaded; Quality Auditor gates AI review for faculty.',
    icon: FileCheck2,
  },
  {
    step: '06',
    actor: 'Mentor + Audit Log',
    title: 'Publish Verified Marks',
    endpoint: 'POST /api/evaluations · /audit-logs',
    state: 'evaluated',
    packet: '82/95 verified · Logged',
    detail: 'Published marks stay linked to group, mentor, and audit history.',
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
        const packetDot = root.querySelector<SVGCircleElement>('[data-workflow-packet]');
        const nodes = gsap.utils.toArray<HTMLElement>('[data-workflow-node]', root);

        if (path && desktop) {
          const length = path.getTotalLength();
          gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });

          const flowTl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top 70%',
              end: 'bottom 60%',
              scrub: MOTION_TOKENS.scrub.tight,
            },
          });

          flowTl.to(path, { strokeDashoffset: 0, ease: 'none' }, 0);
          if (packetDot) {
            flowTl.fromTo(
              packetDot,
              { attr: { cx: 80 } },
              { attr: { cx: 1120 }, ease: 'none' },
              0
            );
          }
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
              Follow the CAP-4821 data packet from creation to evaluation.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-600">
            Every state transition advances the project record along validated Express API rules,
            carrying structured outputs into the next stage.
          </p>
        </div>

        {/* SVG Animated Conduit + Moving Packet + 6 Stage Nodes */}
        <div className="relative mt-14">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute left-0 right-0 top-10 hidden h-16 w-full lg:block"
            viewBox="0 0 1200 64"
            fill="none"
            preserveAspectRatio="none"
          >
            <path d="M 80 32 L 1120 32" stroke="#E2E8F0" strokeWidth="2" />
            <path
              data-workflow-path
              d="M 80 32 L 1120 32"
              stroke="#4F46E5"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle data-workflow-packet cx="80" cy="32" r="5" fill="#10B981" />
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-200 bg-white text-indigo-600 shadow-xs transition-transform group-hover:scale-105">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-600">
                      {stage.state}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-indigo-600">Stage {stage.step}</span>
                    <span className="text-slate-500">{stage.actor}</span>
                  </div>

                  <h3 className="mt-1.5 font-display text-xl text-slate-900">{stage.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{stage.detail}</p>

                  <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 font-mono text-[10px] font-semibold text-indigo-800">
                    Payload: {stage.packet}
                  </div>

                  <div className="mt-3 border-t border-slate-200/80 pt-2.5">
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
