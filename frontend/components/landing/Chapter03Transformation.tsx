'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Layers,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Flip, gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const CONSOLIDATED_MODULES = [
  {
    code: '01',
    id: 'groups',
    fromChannel: 'groups_final_v3_OLD.xlsx',
    title: 'Validated Team Record',
    after: 'Invite codes reconciled, 3/4 accepted, locked cleanly with Mentor Dr. M. Nair assigned.',
    statePill: 'LOCKED',
    icon: Users,
    scatter: { x: -46, y: -38, rotate: -4.5 },
  },
  {
    code: '02',
    id: 'topics',
    fromChannel: 'Topic_Proposal_Draft2.pdf',
    title: 'Screened Topic Batch',
    after: '1–3 structured proposals checked against historical vectors; Topic #1 approved.',
    statePill: 'APPROVED',
    icon: Layers,
    scatter: { x: 24, y: 42, rotate: 3.5 },
  },
  {
    code: '03',
    id: 'logbooks',
    fromChannel: 'Re: Fwd: Week_04_Log.docx',
    title: 'Weekly Evidence Spine',
    after: 'Dated week entries with magic-checked 10 MB uploads & direct mentor grading notes.',
    statePill: 'GRADED',
    icon: FileCheck2,
    scatter: { x: -22, y: 46, rotate: -3 },
  },
  {
    code: '04',
    id: 'governance',
    fromChannel: 'AI_Notes + Viva_Risk',
    title: 'Governed AI & Risk Gate',
    after: 'Quality Auditor (0.84) + early risk score + explicit faculty approval history.',
    statePill: 'AUDITED',
    icon: ShieldCheck,
    scatter: { x: 44, y: -34, rotate: 4 },
  },
];

export default function Chapter03Transformation() {
  const sectionRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [viewMode, setViewMode] = useState<'unified' | 'scattered'>('unified');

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
        const banner = root.querySelector('[data-transform-clarity]');
        const wordLeft = root.querySelector('[data-kinetic-left]');
        const wordRight = root.querySelector('[data-kinetic-right]');

        if (desktop) {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: '+=135%',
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
              wordLeft,
              { x: -36, opacity: 0.65 },
              { x: 0, opacity: 1, duration: 0.35, ease: 'none' },
              0.04
            )
            .fromTo(
              wordRight,
              { x: 36, opacity: 0.65 },
              { x: 0, opacity: 1, duration: 0.35, ease: 'none' },
              0.04
            )
            .fromTo(
              cards,
              {
                x: (i: number) => CONSOLIDATED_MODULES[i]?.scatter.x ?? 0,
                y: (i: number) => CONSOLIDATED_MODULES[i]?.scatter.y ?? 0,
                rotate: (i: number) => CONSOLIDATED_MODULES[i]?.scatter.rotate ?? 0,
                scale: 0.92,
                opacity: 0.85,
              },
              {
                x: 0,
                y: 0,
                rotate: 0,
                scale: 1,
                opacity: 1,
                stagger: 0.04,
                duration: 0.5,
                ease: MOTION_TOKENS.ease.smooth,
              },
              0.08
            )
            .fromTo(
              spine,
              { scaleX: 0, transformOrigin: 'left center' },
              { scaleX: 1, duration: 0.4, ease: 'none' },
              0.38
            )
            .fromTo(
              banner,
              { y: 20, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.32, ease: MOTION_TOKENS.ease.editorial },
              0.56
            );
        } else {
          gsap.fromTo(
            cards,
            { y: 18, opacity: 0.25 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.06,
              duration: 0.42,
              scrollTrigger: { trigger: root, start: 'top 84%', once: true },
            }
          );
        }
      },
      root
    );

    return () => mm.revert();
  }, []);

  // Interactive Flip toggle so users can inspect the consolidation with GSAP Flip directly
  const toggleFlipPreview = (next: 'unified' | 'scattered') => {
    const grid = gridRef.current;
    if (!grid) {
      setViewMode(next);
      return;
    }
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('[data-transform-card]'));
    const state = Flip.getState(cards);
    setViewMode(next);
    window.requestAnimationFrame(() => {
      Flip.from(state, {
        duration: 0.55,
        ease: 'power3.inOut',
        stagger: 0.04,
        simple: true,
      });
    });
  };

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
          <div className="flex flex-wrap items-center justify-center gap-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" />
              Chapter 03 · Shared-Element Consolidation
            </p>
            <div className="inline-flex rounded-xl border border-slate-300/80 bg-white/90 p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => toggleFlipPreview('scattered')}
                className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                  viewMode === 'scattered' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Fragmented
              </button>
              <button
                type="button"
                onClick={() => toggleFlipPreview('unified')}
                className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                  viewMode === 'unified' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Unified Record
              </button>
            </div>
          </div>

          <h2 id="transformation-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            <span data-kinetic-left className="inline-block">
              Scattered artifacts,
            </span>{' '}
            <span data-kinetic-right className="inline-block text-indigo-700">
              snapped into one record.
            </span>
          </h2>
          <p className="mt-4 text-base leading-7 opacity-85">
            Every chaotic channel for <strong>Team Atlas · CAP-4821</strong> converges along a
            single governance spine—eliminating duplicate spreadsheets and invisible status gaps.
          </p>
        </div>

        {/* Continuous Governance Spine & Flip Grid */}
        <div className="relative mt-12">
          <div
            data-transform-spine
            aria-hidden="true"
            className="absolute left-6 right-6 top-1/2 hidden h-[2px] -translate-y-1/2 bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500 lg:block"
          />

          <div
            ref={gridRef}
            className={`relative z-10 grid gap-5 ${
              viewMode === 'scattered'
                ? 'md:grid-cols-2 lg:grid-cols-2 lg:gap-8'
                : 'md:grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {CONSOLIDATED_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <article
                  key={mod.code}
                  data-transform-card
                  className={`rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.18)] ${
                    viewMode === 'scattered' ? 'border-amber-300 bg-amber-50/40' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-600">{mod.code}</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                        {mod.statePill}
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                  </div>

                  <p className="mt-3 truncate font-mono text-[10px] text-slate-400 line-through">
                    {mod.fromChannel}
                  </p>
                  <h3 className="mt-1 font-display text-xl text-slate-900">{mod.title}</h3>
                  <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-600">
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <span>{mod.after}</span>
                  </p>
                </article>
              );
            })}
          </div>
        </div>

        <div
          data-transform-clarity
          className="mx-auto mt-10 flex max-w-2xl items-center justify-center gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-50/95 px-5 py-3.5 text-center text-xs font-medium text-emerald-950 shadow-sm sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Team Atlas · CAP-4821 is now assembled inside the live CapstoneX workspace—scroll to
            watch it run step by step.
          </span>
        </div>
      </div>
    </section>
  );
}
