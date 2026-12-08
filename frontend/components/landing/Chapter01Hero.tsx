'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  gsap,
  MOTION_BREAKPOINTS,
  MOTION_TOKENS,
  registerMotionPlugins,
} from '@/lib/motion';
import { useLandingMotion } from './MotionProvider';
import ControlRoomPreview from './ControlRoomPreview';

const HEADLINE_WORDS_TOP = ['Every', 'capstone', 'milestone,'];
const HEADLINE_WORDS_BOTTOM = ['governed', 'in', 'one', 'calm', 'control', 'room.'];

const SATELLITE_CHIPS = [
  { label: 'CAP-4821 · 3/4 Accepted', icon: Users, pos: '-left-4 top-14 lg:-left-10' },
  { label: '1–3 Candidate Topics', icon: FileText, pos: '-right-3 top-20 lg:-right-10' },
  { label: 'Week 06 Logbook · Graded', icon: BookOpen, pos: '-left-3 bottom-16 lg:-left-8' },
  { label: 'Auditor 0.84 · Gate Passed', icon: ShieldCheck, pos: '-right-4 bottom-10 lg:-right-9' },
];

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

        // Immediate editorial kinetic reveal (non-blocking)
        const introTl = gsap.timeline({ defaults: { ease: MOTION_TOKENS.ease.editorial } });
        introTl
          .from('[data-hero-eyebrow]', { y: 10, opacity: 0, duration: 0.42 })
          .from(
            '[data-hero-word]',
            {
              yPercent: 105,
              opacity: 0,
              duration: 0.58,
              stagger: 0.045,
            },
            '-=0.28'
          )
          .from('[data-hero-copy]', { y: 14, opacity: 0, duration: 0.48 }, '-=0.35')
          .from('[data-hero-actions]', { y: 12, opacity: 0, duration: 0.44 }, '-=0.32')
          .from('[data-hero-stage]', { y: 24, opacity: 0, duration: 0.65 }, '-=0.38');

        if (desktop) {
          // Scroll-driven Camera System: level perspective -> pan/zoom -> reveal satellite chips
          const camTl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top top',
              end: 'bottom top',
              scrub: MOTION_TOKENS.scrub.cinematic,
            },
          });

          camTl
            .to('[data-hero-copy-block]', { y: -58, opacity: 0.12, ease: 'none' }, 0)
            .to(
              '[data-hero-highlight]',
              { color: '#A5B4FC', textShadow: '0 0 28px rgba(129,140,248,0.45)', ease: 'none' },
              0
            )
            .fromTo(
              '[data-hero-preview]',
              CAMERA_PRESETS.heroEnter,
              {
                rotateX: 0,
                scale: 1.03,
                y: -26,
                ease: 'none',
              },
              0
            )
            .fromTo(
              '[data-hero-chip]',
              { y: 24, opacity: 0, scale: 0.9 },
              {
                y: (i: number) => (i % 2 === 0 ? -18 : 16),
                opacity: 1,
                scale: 1,
                stagger: 0.05,
                ease: 'none',
              },
              0.18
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
      className="relative overflow-hidden bg-[#070B14] pb-20 pt-28 text-white sm:pb-28 sm:pt-32 lg:pb-36 lg:pt-36"
    >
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
            className="mb-6 inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 text-xs font-medium text-slate-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
            <span>Chapter 01 · Product Documentary</span>
            <span className="text-white/25">|</span>
            <span className="font-mono text-[11px] text-emerald-300">
              Tracing: Team Atlas · CAP-4821
            </span>
          </div>

          <h1
            id="hero-heading"
            className="font-display text-4xl leading-[1.03] tracking-tight text-white sm:text-6xl lg:text-[4.35rem]"
          >
            <span className="editorial-mask">
              <span className="inline-flex flex-wrap justify-center gap-x-[0.26em]">
                {HEADLINE_WORDS_TOP.map((word) => (
                  <span key={word} data-hero-word className="inline-block">
                    {word}
                  </span>
                ))}
              </span>
            </span>
            <span className="editorial-mask mt-1">
              <span className="inline-flex flex-wrap justify-center gap-x-[0.26em] text-indigo-300">
                {HEADLINE_WORDS_BOTTOM.map((word) => (
                  <span
                    key={word}
                    data-hero-word
                    data-hero-highlight={word === 'governed' || word === 'control' ? 'true' : undefined}
                    className="inline-block"
                  >
                    {word}
                  </span>
                ))}
              </span>
            </span>
          </h1>

          <p
            data-hero-copy
            className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8"
          >
            Follow one capstone project—<strong className="font-semibold text-white">Team Atlas</strong>—from
            scattered spreadsheets into a unified, accountable workspace for students, mentors, and
            administrators.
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
              onClick={() => scrollTo('#chapter-walkthrough')}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3 text-xs font-mono uppercase tracking-wider text-slate-300 transition-colors hover:text-white"
            >
              Skip to live demo
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mx-auto mt-9 flex max-w-2xl flex-wrap items-center justify-center gap-x-8 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-300">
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

        {/* 3D Perspective Camera Stage + Floating Narrative Satellites */}
        <div data-hero-stage className="perspective-stage relative mx-auto mt-14 max-w-5xl lg:mt-16">
          <div
            data-hero-preview
            className="relative rounded-3xl border border-white/15 bg-white/[0.04] p-2 shadow-[0_40px_120px_-20px_rgba(0,0,0,0.75)] backdrop-blur-sm sm:p-3"
          >
            <ControlRoomPreview activeScreen="overview" />
          </div>

          {/* Desktop Camera Satellites that bridge into Chapter 02 Problem Simulation */}
          {SATELLITE_CHIPS.map((chip) => {
            const Icon = chip.icon;
            return (
              <div
                key={chip.label}
                data-hero-chip
                aria-hidden="true"
                className={`pointer-events-none absolute z-20 hidden items-center gap-2 rounded-xl border border-indigo-400/35 bg-[#0B101D]/92 px-3.5 py-2 font-mono text-[11px] font-medium text-white shadow-[0_18px_40px_rgba(0,0,0,0.5)] backdrop-blur-md xl:flex ${chip.pos}`}
              >
                <Icon className="h-3.5 w-3.5 text-indigo-300" />
                <span>{chip.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
