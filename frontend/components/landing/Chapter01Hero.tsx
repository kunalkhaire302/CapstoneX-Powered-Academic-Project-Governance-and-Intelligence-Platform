'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, CheckCircle2, ShieldCheck, Sparkles } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';
import { useLandingMotion } from './MotionProvider';
import ControlRoomPreview from './ControlRoomPreview';

export default function Chapter01Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollTo } = useLandingMotion();

  useLayoutEffect(() => {
    registerMotionPlugins();
    const root = sectionRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        desktop: `${MOTION_BREAKPOINTS.desktop} and ${MOTION_BREAKPOINTS.noReducedMotion}`,
        tablet: `${MOTION_BREAKPOINTS.tablet} and ${MOTION_BREAKPOINTS.noReducedMotion}`,
        mobile: `${MOTION_BREAKPOINTS.mobile} and ${MOTION_BREAKPOINTS.noReducedMotion}`,
      },
      (context) => {
        const { desktop } = context.conditions as { desktop: boolean };

        // Fast, crisp initial reveal without blocking the first paint
        const introTl = gsap.timeline({ defaults: { ease: MOTION_TOKENS.ease.editorial } });
        introTl
          .from('[data-hero-eyebrow]', { y: 12, opacity: 0, duration: 0.5 })
          .from('[data-hero-line]', { yPercent: 100, opacity: 0, duration: 0.72, stagger: 0.08 }, '-=0.35')
          .from('[data-hero-copy]', { y: 16, opacity: 0, duration: 0.55 }, '-=0.45')
          .from('[data-hero-actions]', { y: 14, opacity: 0, duration: 0.5 }, '-=0.38')
          .from('[data-hero-stage]', { y: 28, opacity: 0, duration: 0.75 }, '-=0.42');

        if (desktop) {
          // Scroll-scrubbed transition from Hero into the Problem chapter
          gsap
            .timeline({
              scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: 'bottom top',
                scrub: MOTION_TOKENS.scrub.cinematic,
              },
            })
            .to('[data-hero-copy-block]', { y: -64, opacity: 0.15, ease: 'none' }, 0)
            .fromTo(
              '[data-hero-preview]',
              { rotateX: 11, scale: 0.92, y: 12 },
              { rotateX: 0, scale: 1.02, y: -28, ease: 'none' },
              0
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
      id="chapter-opening"
      aria-labelledby="hero-heading"
      className="relative overflow-hidden bg-[#070B14] pb-20 pt-28 text-white sm:pb-28 sm:pt-32 lg:pb-32 lg:pt-36"
    >
      {/* Subtle architectural coordinate grid & calibrated zenith light */}
      <div className="landing-grid-dark pointer-events-none absolute inset-0 opacity-75" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px]"
        style={{
          background:
            'radial-gradient(62% 52% at 50% 0%, rgba(79, 70, 229, 0.22) 0%, rgba(15, 23, 42, 0) 100%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* Editorial Opening Block */}
        <div data-hero-copy-block className="mx-auto max-w-4xl text-center">
          <div
            data-hero-eyebrow
            className="mb-6 inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-slate-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Chapter 01 · Academic Project Governance Platform</span>
          </div>

          <h1
            id="hero-heading"
            className="font-display text-4xl leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-[4.25rem]"
          >
            <span className="editorial-mask">
              <span data-hero-line className="block">
                Every capstone milestone,
              </span>
            </span>
            <span className="editorial-mask">
              <span data-hero-line className="block text-indigo-300">
                governed in one calm control room.
              </span>
            </span>
          </h1>

          <p
            data-hero-copy
            className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8"
          >
            CapstoneX unifies student teams, candidate topics, weekly logbooks, evaluations, risk
            signals, and faculty-approved AI reviews in one traceable institutional system.
          </p>

          {/* Primary & Secondary CTAs */}
          <div
            data-hero-actions
            className="mt-9 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(79,70,229,0.42)] transition-all hover:-translate-y-0.5 hover:bg-indigo-500"
            >
              Explore demo workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.09]"
            >
              Create student account
            </Link>
            <button
              type="button"
              onClick={() => scrollTo('#chapter-problem')}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-xs font-mono uppercase tracking-wider text-slate-300 transition-colors hover:text-white"
            >
              Begin the story
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Grounded Platform Pillars */}
          <div className="mx-auto mt-10 flex max-w-2xl flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              3 Role Workspaces (Student, Mentor, Admin)
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-400" />
              9-Agent AI Team with Human Approval
            </span>
          </div>
        </div>

        {/* 3D Perspective Product Stage — Bridges Directly Into Chapters 02–04 */}
        <div data-hero-stage className="perspective-stage mx-auto mt-14 max-w-5xl lg:mt-16">
          <div
            data-hero-preview
            className="rounded-3xl border border-white/15 bg-white/[0.04] p-2 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.75)] backdrop-blur-sm sm:p-3"
          >
            <ControlRoomPreview activeScreen="overview" />
          </div>
        </div>
      </div>
    </section>
  );
}
