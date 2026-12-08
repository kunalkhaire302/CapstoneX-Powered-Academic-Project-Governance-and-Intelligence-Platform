'use client';

import { useLayoutEffect, useRef } from 'react';
import {
  AlertTriangle,
  Clock,
  CopyX,
  FileSpreadsheet,
  FileWarning,
  Mail,
  MessageSquareWarning,
  Unlink,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const CHAOS_ARTIFACTS = [
  {
    id: 'chaos-sheet',
    channel: 'groups_final_v3_OLD.xlsx',
    title: 'Team Atlas · CAP-4821 mismatch',
    excerpt: 'Row 42 lists 6-char legacy join code while form issued 8 chars. Kabir Patel invite still pending.',
    delay: 'Mentor: Unassigned',
    severity: 'Broken Link',
    icon: FileSpreadsheet,
    tone: 'border-amber-400/35 bg-[#121B30]',
    badge: 'bg-amber-400/15 text-amber-300',
    pos: 'lg:col-start-1 lg:col-end-5 lg:translate-y-2',
    rot: -2.5,
  },
  {
    id: 'chaos-pdf',
    channel: 'Topic_Proposal_Draft2.pdf',
    title: 'Duplicate topic submitted blindly',
    excerpt: 'No vector comparison against 2025 archive. Two teams independently propose the same grid telemetry scope.',
    delay: 'Overlap: Undetected',
    severity: 'No Screening',
    icon: CopyX,
    tone: 'border-rose-400/35 bg-[#121B30]',
    badge: 'bg-rose-400/15 text-rose-300',
    pos: 'lg:col-start-5 lg:col-end-9 lg:-translate-y-5',
    rot: 2,
  },
  {
    id: 'chaos-email',
    channel: 'Re: Fwd: Week_04_Log.docx',
    title: 'Logbook evidence buried in inbox',
    excerpt: 'Attached to a 19-reply email thread. Mentor never saw the Saturday late upload until mid-term viva.',
    delay: 'Latency: +11 days',
    severity: 'Lost Evidence',
    icon: Mail,
    tone: 'border-sky-400/35 bg-[#121B30]',
    badge: 'bg-sky-400/15 text-sky-300',
    pos: 'lg:col-start-9 lg:col-end-13 lg:translate-y-4',
    rot: -1.8,
  },
  {
    id: 'chaos-ai',
    channel: 'AI_Notes_CopyPaste.txt',
    title: 'Unverified AI summary without citations',
    excerpt: 'Generated notes lack evidence IDs, quality thresholds, or any recorded Mentor/Admin approval trail.',
    delay: 'Audit Trail: None',
    severity: 'Ungoverned AI',
    icon: MessageSquareWarning,
    tone: 'border-violet-400/35 bg-[#121B30]',
    badge: 'bg-violet-400/15 text-violet-300',
    pos: 'lg:col-start-2 lg:col-end-7 lg:-translate-y-2',
    rot: 2.2,
  },
  {
    id: 'chaos-risk',
    channel: 'Viva_Committee_Notes',
    title: 'Project risk discovered too late',
    excerpt: 'Missed logbooks and weak feasibility surface only 48 hours before final evaluation—no early risk signal.',
    delay: 'Detected: Week 12',
    severity: 'Silent Risk',
    icon: FileWarning,
    tone: 'border-red-400/40 bg-[#121B30]',
    badge: 'bg-red-400/15 text-red-300',
    pos: 'lg:col-start-7 lg:col-end-12 lg:translate-y-5',
    rot: -2.2,
  },
];

export default function Chapter02Problem() {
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
        const cards = gsap.utils.toArray<HTMLElement>('[data-problem-card]', root);
        const lines = gsap.utils.toArray<SVGPathElement>('[data-fracture-line]', root);

        gsap.fromTo(
          '[data-problem-head]',
          { y: 20, opacity: 0.2 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: { trigger: root, start: 'top 85%', once: true },
          }
        );

        if (desktop) {
          cards.forEach((card, idx) => {
            const targetRot = CHAOS_ARTIFACTS[idx]?.rot || 0;
            gsap.fromTo(
              card,
              { y: 36, opacity: 0.15, rotate: 0, scale: 0.94 },
              {
                y: idx % 2 === 0 ? -12 : 14,
                opacity: 1,
                rotate: targetRot,
                scale: 1,
                ease: 'none',
                scrollTrigger: {
                  trigger: root,
                  start: 'top 78%',
                  end: 'center center',
                  scrub: MOTION_TOKENS.scrub.tight,
                },
              }
            );
          });

          lines.forEach((line) => {
            const len = line.getTotalLength();
            gsap.set(line, { strokeDasharray: `8 8`, strokeDashoffset: len });
            gsap.to(line, {
              strokeDashoffset: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: root,
                start: 'top 70%',
                end: 'bottom 55%',
                scrub: MOTION_TOKENS.scrub.tight,
              },
            });
          });
        } else {
          gsap.fromTo(
            cards,
            { y: 18, opacity: 0.2 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.06,
              duration: 0.42,
              scrollTrigger: { trigger: root, start: 'top 85%', once: true },
            }
          );
        }
      },
      root
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="chapter-problem"
      aria-labelledby="problem-heading"
      className="relative overflow-hidden bg-gradient-to-b from-[#070B14] via-[#0E1525] to-[#11192E] py-24 text-white sm:py-32"
    >
      <div className="landing-grid-dark pointer-events-none absolute inset-0 opacity-45" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div data-problem-head className="mx-auto max-w-3xl text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-amber-400/25 bg-amber-400/10 px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Chapter 02 · Problem Simulation</span>
            <span className="text-amber-200/40">·</span>
            <span className="text-rose-300">Team Atlas Without Governance</span>
          </div>

          <h2 id="problem-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            Watch one project scatter across five disconnected channels.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-300">
            Before CapstoneX, a single team&apos;s lifecycle breaks apart into spreadsheets, static
            PDFs, buried emails, unverified AI text, and late risk surprises.
          </p>

          {/* Diagnostic Friction Strip */}
          <div className="mx-auto mt-7 inline-flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-rose-400/25 bg-[#090F1D]/85 px-5 py-2.5 font-mono text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <Unlink className="h-3.5 w-3.5" /> 5 Disconnected Tools
            </span>
            <span className="text-white/20">|</span>
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <Clock className="h-3.5 w-3.5" /> Manual Status Chasing
            </span>
            <span className="text-white/20">|</span>
            <span className="text-slate-300">0 Shared Audit Trail</span>
          </div>
        </div>

        {/* Simulated Fragmented Workspace */}
        <div className="relative mt-14 lg:mt-18">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
            viewBox="0 0 1200 520"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              data-fracture-line
              d="M 200 120 C 380 40, 440 240, 600 110 C 760 20, 860 240, 1020 140"
              stroke="rgba(245, 158, 11, 0.36)"
              strokeWidth="1.8"
            />
            <path
              data-fracture-line
              d="M 210 150 C 260 310, 390 290, 430 390 C 560 460, 740 240, 860 390"
              stroke="rgba(244, 63, 94, 0.34)"
              strokeWidth="1.8"
            />
            <path
              data-fracture-line
              d="M 600 130 C 620 260, 480 340, 430 385"
              stroke="rgba(56, 189, 248, 0.3)"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative z-10 grid gap-5 md:grid-cols-2 lg:grid-cols-12 lg:gap-6">
            {CHAOS_ARTIFACTS.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.id}
                  data-problem-card
                  className={`rounded-2xl border p-5 shadow-[0_26px_60px_-24px_rgba(0,0,0,0.75)] ${item.tone} ${item.pos}`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <code className="truncate font-mono text-[11px] text-slate-300">
                      {item.channel}
                    </code>
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${item.badge}`}>
                      <Icon className="h-3 w-3" />
                      {item.severity}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-xl leading-snug text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-6 text-slate-300">{item.excerpt}</p>

                  <div className="mt-4 flex items-center justify-between pt-2 font-mono text-[10px] text-amber-300/90">
                    <span>TEAM ATLAS · CAP-4821</span>
                    <span>{item.delay}</span>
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
