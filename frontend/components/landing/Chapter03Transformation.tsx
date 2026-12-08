'use client';

import { useLayoutEffect, useRef } from 'react';
import { ArrowRight, CheckCircle2, FileCheck2, Layers, ShieldCheck, Users } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const UNIFIED_PILLARS = [
  {
    code: '01',
    title: 'Validated Team Formation',
    before: 'Scattered spreadsheets',
    after: 'Invite codes, accepted roster & 2-member lock gate',
    icon: Users,
  },
  {
    code: '02',
    title: 'Batch Topic Governance',
    before: 'Blind duplicate PDFs',
    after: '1–3 topic batch + FAISS similarity & mentor sign-off',
    icon: Layers,
  },
  {
    code: '03',
    title: 'Auditable Weekly Logbooks',
    before: 'Lost email threads',
    after: 'Structured week entries, 10 MB uploads & feedback',
    icon: FileCheck2,
  },
  {
    code: '04',
    title: 'Governed AI & Evaluations',
    before: 'Unverified risk & drafts',
    after: 'Quality Auditor gate (0.72) + faculty approval record',
    icon: ShieldCheck,
  },
];

export default function Chapter03Transformation() {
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
        const cards = gsap.utils.toArray<HTMLElement>('[data-transform-card]', root);
        const spine = root.querySelector('[data-transform-spine]');
        const clarityBox = root.querySelector('[data-transform-clarity]');

        if (desktop) {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: '+=130%',
              pin: true,
              scrub: MOTION_TOKENS.scrub.cinematic,
              anticipatePin: 1,
            },
          });

          tl.fromTo(
            root,
            { backgroundColor: '#11192E', color: '#FFFFFF' },
            { backgroundColor: '#F7F6F2', color: '#0F172A', duration: 0.22, ease: 'power2.inOut' },
            0
          )
            .fromTo(
              cards,
              {
                y: (i: number) => (i % 2 === 0 ? -42 : 46),
                rotate: (i: number) => (i % 2 === 0 ? -3.5 : 3.5),
                scale: 0.94,
                opacity: 0.85,
              },
              {
                y: 0,
                rotate: 0,
                scale: 1,
                opacity: 1,
                stagger: 0.05,
                duration: 0.5,
                ease: MOTION_TOKENS.ease.smooth,
              },
              0.08
            )
            .fromTo(
              spine,
              { scaleX: 0, transformOrigin: 'left center' },
              { scaleX: 1, duration: 0.45, ease: 'none' },
              0.35
            )
            .fromTo(
              clarityBox,
              { y: 24, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.35, ease: MOTION_TOKENS.ease.editorial },
              0.55
            );
        } else {
          gsap.from(cards, {
            y: 20,
            opacity: 0,
            stagger: 0.08,
            duration: 0.5,
            scrollTrigger: {
              trigger: root,
              start: 'top 78%',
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
      id="chapter-transformation"
      aria-labelledby="transformation-heading"
      className="relative overflow-hidden bg-[#F7F6F2] py-24 text-[#0F172A] lg:flex lg:min-h-screen lg:items-center lg:py-20"
    >
      <div className="landing-grid-light pointer-events-none absolute inset-0 opacity-65" aria-hidden="true" />

      <div className="relative mx-auto w-full max-w-[1320px] px-5 sm:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
            Chapter 03 · The Transformation
          </p>
          <h2 id="transformation-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            From fragmented artifacts to one structured lifecycle.
          </h2>
          <p className="mt-4 text-base leading-7 opacity-80">
            Every scattered step locks into an interconnected, role-aware state machine—so teams,
            mentors, and admins always see the exact same truth.
          </p>
        </div>

        {/* Continuous Governance Spine */}
        <div className="relative mt-14">
          <div
            data-transform-spine
            aria-hidden="true"
            className="absolute left-6 right-6 top-1/2 hidden h-[2px] -translate-y-1/2 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 lg:block"
          />

          <div className="relative z-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {UNIFIED_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.code}
                  data-transform-card
                  className="rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-indigo-600">{pillar.code}</span>
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-xl text-slate-900">{pillar.title}</h3>
                  <div className="mt-4 space-y-2 text-xs">
                    <p className="flex items-center gap-2 text-slate-400 line-through">
                      <span>{pillar.before}</span>
                    </p>
                    <p className="flex items-start gap-2 font-medium text-slate-700">
                      <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                      <span>{pillar.after}</span>
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div
          data-transform-clarity
          className="mx-auto mt-10 flex max-w-2xl items-center justify-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-50/90 px-5 py-3.5 text-center text-xs font-medium text-emerald-950 shadow-sm sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Unified PostgreSQL schema + Express RBAC boundaries + FastAPI AI reasoning—ready for
            inspection below.
          </span>
        </div>
      </div>
    </section>
  );
}
