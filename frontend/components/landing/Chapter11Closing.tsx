'use client';

import { useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';
import { useLandingMotion } from './MotionProvider';

export default function Chapter11Closing() {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollTo } = useLandingMotion();

  useLayoutEffect(() => {
    registerMotionPlugins();
    const root = sectionRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        animated: MOTION_BREAKPOINTS.noReducedMotion,
      },
      () => {
        gsap.fromTo(
          '[data-closing-reveal]',
          { y: 20, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.08,
            duration: 0.55,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: root,
              start: 'top 90%',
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
    <footer
      ref={sectionRef}
      id="chapter-closing"
      aria-labelledby="closing-heading"
      className="relative overflow-hidden bg-[#070B14] pt-24 text-white sm:pt-32"
    >
      <div className="landing-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            'radial-gradient(58% 55% at 50% 0%, rgba(79, 70, 229, 0.24) 0%, rgba(7, 11, 20, 0) 100%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* Final Story Scene */}
        <div className="mx-auto max-w-3xl pb-20 text-center sm:pb-24">
          <p
            data-closing-reveal
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-indigo-300"
          >
            Chapter 11 · Enter the Platform
          </p>

          <h2
            id="closing-heading"
            data-closing-reveal
            className="mt-6 font-display text-4xl leading-[1.05] tracking-tight text-white sm:text-6xl"
          >
            From first topic proposal to final evaluation—every decision accounted for.
          </h2>

          <p
            data-closing-reveal
            className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-300"
          >
            Launch the interactive Student, Mentor, or Admin demo workspace from the sign-in
            control room, or register a new student account.
          </p>

          <div
            data-closing-reveal
            className="mt-9 flex flex-wrap items-center justify-center gap-4"
          >
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_14px_34px_rgba(79,70,229,0.45)] transition-all hover:-translate-y-0.5 hover:bg-indigo-500"
            >
              Open Workspace & Demo Access
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.1]"
            >
              Create Student Account
            </Link>
          </div>

          {/* Direct Role Entry Points */}
          <div
            data-closing-reveal
            className="mx-auto mt-10 grid max-w-2xl gap-3 text-left sm:grid-cols-3"
          >
            {[
              { title: 'Student Demo', desc: 'Groups, topics, logbooks & AI insights', icon: GraduationCap },
              { title: 'Mentor Demo', desc: 'Reviews, evaluations, risk & AI approval', icon: Users },
              { title: 'Admin Demo', desc: 'Users, audits, analytics & broadcasts', icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  href="/login"
                  className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:border-indigo-400/50 hover:bg-white/[0.08]"
                >
                  <div className="flex items-center justify-between">
                    <Icon className="h-4 w-4 text-indigo-300" />
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white">{item.title}</p>
                  <p className="mt-1 text-xs text-slate-400">{item.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Clean Enterprise Footer */}
        <div className="flex flex-col justify-between gap-6 border-t border-white/10 py-10 text-xs text-slate-400 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/15 bg-white/10">
              <Image src="/logo.png" alt="CapstoneX" width={16} height={16} className="h-4 w-4 brightness-0 invert" />
            </span>
            <div>
              <p className="font-display text-base text-white">CapstoneX</p>
              <p className="text-[11px] text-slate-400">
                Academic Project Governance & Intelligence Platform
              </p>
            </div>
          </div>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a
              href="#chapter-opening"
              onClick={(e) => {
                e.preventDefault();
                scrollTo(0);
              }}
              className="text-slate-300 hover:text-white"
            >
              Back to top
            </a>
            <a
              href="#chapter-walkthrough"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('#chapter-walkthrough');
              }}
              className="text-slate-300 hover:text-white"
            >
              Walkthrough
            </a>
            <a
              href="#chapter-intelligence"
              onClick={(e) => {
                e.preventDefault();
                scrollTo('#chapter-intelligence');
              }}
              className="text-slate-300 hover:text-white"
            >
              AI Governance
            </a>
            <Link href="/login" className="text-slate-300 hover:text-white">
              Sign in
            </Link>
            <Link href="/register" className="text-slate-300 hover:text-white">
              Register
            </Link>
            <Link href="/forgot-password" className="text-slate-300 hover:text-white">
              Password recovery
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
