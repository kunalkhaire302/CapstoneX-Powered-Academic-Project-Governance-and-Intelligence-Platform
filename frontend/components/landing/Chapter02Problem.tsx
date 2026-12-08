'use client';

import { useLayoutEffect, useRef } from 'react';
import { AlertTriangle, CopyX, FileWarning, MailQuestion, Unlink } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const FRAGMENTS = [
  {
    id: 'frag-groups',
    tag: 'Team Formation',
    title: 'Disconnected group sheets & unverified invites',
    detail:
      'Legacy join spreadsheets, mismatched invite codes, and half-formed teams without confirmed membership or mentor allocation.',
    meta: 'STATUS: UNTRACKED',
    tilt: '-3deg',
    icon: Unlink,
    tone: 'border-amber-400/30 bg-[#131C31] text-amber-200',
    badge: 'bg-amber-400/15 text-amber-300',
  },
  {
    id: 'frag-topics',
    tag: 'Topic Proposals',
    title: 'Duplicate proposals reviewed in isolation',
    detail:
      'Teams submit static PDFs with no visibility into prior institutional capstones, feasibility gaps, or overlapping problem statements.',
    meta: 'SIMILARITY: UNKNOWN',
    tilt: '2.5deg',
    icon: CopyX,
    tone: 'border-rose-400/30 bg-[#131C31] text-rose-200',
    badge: 'bg-rose-400/15 text-rose-300',
  },
  {
    id: 'frag-logbooks',
    tag: 'Weekly Evidence',
    title: 'Logbooks buried across emails and drive folders',
    detail:
      'Weekly progress notes and artifacts arrive over chat and email—making late submissions and missing mentor feedback impossible to audit.',
    meta: 'EVIDENCE: SCATTERED',
    tilt: '-2deg',
    icon: MailQuestion,
    tone: 'border-sky-400/30 bg-[#131C31] text-sky-200',
    badge: 'bg-sky-400/15 text-sky-300',
  },
  {
    id: 'frag-risk',
    tag: 'Evaluation & AI',
    title: 'Silent project risk & unverified AI output',
    detail:
      'Struggling groups are flagged only at mid-term viva, while un-audited AI text enters reports without evidence links or faculty sign-off.',
    meta: 'APPROVAL: MISSING',
    tilt: '3deg',
    icon: FileWarning,
    tone: 'border-red-400/35 bg-[#131C31] text-red-200',
    badge: 'bg-red-400/15 text-red-300',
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

        gsap.from('[data-problem-head]', {
          y: 28,
          opacity: 0,
          duration: MOTION_TOKENS.duration.base,
          ease: MOTION_TOKENS.ease.editorial,
          scrollTrigger: {
            trigger: root,
            start: 'top 78%',
            once: true,
          },
        });

        const cards = gsap.utils.toArray<HTMLElement>('[data-problem-card]', root);

        if (desktop) {
          cards.forEach((card, idx) => {
            const initialRotate = idx % 2 === 0 ? -3.5 : 3;
            const targetRotate = idx % 2 === 0 ? -1.5 : 1.5;
            const yOffset = idx % 2 === 0 ? -16 : 18;

            gsap.fromTo(
              card,
              { y: 42, opacity: 0, rotate: initialRotate },
              {
                y: yOffset,
                opacity: 1,
                rotate: targetRotate,
                ease: 'none',
                scrollTrigger: {
                  trigger: root,
                  start: 'top 75%',
                  end: 'bottom 45%',
                  scrub: MOTION_TOKENS.scrub.tight,
                },
              }
            );
          });

          gsap.fromTo(
            '[data-fracture-line]',
            { strokeDashoffset: 240 },
            {
              strokeDashoffset: 0,
              ease: 'none',
              scrollTrigger: {
                trigger: root,
                start: 'top 70%',
                end: 'center center',
                scrub: MOTION_TOKENS.scrub.tight,
              },
            }
          );
        } else {
          gsap.from(cards, {
            y: 24,
            opacity: 0,
            duration: 0.55,
            stagger: 0.1,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: root,
              start: 'top 80%',
              once: true,
            },
          });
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
          <p className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-400/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Chapter 02 · The Governance Gap
          </p>
          <h2 id="problem-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            Without one system of record, capstone governance fragments.
          </h2>
          <p className="mt-5 text-base leading-7 text-slate-300">
            Across semesters, teams, mentors, and departments coordinate critical academic
            decisions through disconnected documents, manual emails, and unverified status updates.
          </p>
        </div>

        {/* SVG Broken Connectors (Decorative Desktop Tension) */}
        <div className="relative mt-14 lg:mt-20">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
            viewBox="0 0 1200 420"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              data-fracture-line
              d="M 180 110 C 360 40, 480 280, 620 180 S 900 70, 1040 240"
              stroke="rgba(245, 158, 11, 0.32)"
              strokeWidth="1.5"
              strokeDasharray="8 8"
            />
            <path
              data-fracture-line
              d="M 140 290 C 320 350, 520 120, 740 280 S 960 320, 1080 140"
              stroke="rgba(239, 68, 68, 0.28)"
              strokeWidth="1.5"
              strokeDasharray="6 10"
            />
          </svg>

          <div className="relative z-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {FRAGMENTS.map((frag) => {
              const Icon = frag.icon;
              return (
                <article
                  key={frag.id}
                  data-problem-card
                  className={`rounded-2xl border p-6 shadow-[0_24px_50px_-24px_rgba(0,0,0,0.65)] ${frag.tone}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-400">
                      {frag.tag}
                    </span>
                    <span className={`grid h-8 w-8 place-items-center rounded-lg ${frag.badge}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-xl leading-snug text-white">
                    {frag.title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{frag.detail}</p>
                  <div className="mt-5 border-t border-white/10 pt-3">
                    <span className="font-mono text-[10px] font-semibold tracking-wider text-amber-300/90">
                      {frag.meta}
                    </span>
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
