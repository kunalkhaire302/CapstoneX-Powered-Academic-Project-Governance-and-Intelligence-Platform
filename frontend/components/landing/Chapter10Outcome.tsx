'use client';

import { useLayoutEffect, useRef } from 'react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const OUTCOMES = [
  {
    code: '01',
    title: 'Traceable academic lifecycle',
    description:
      'Every group lock, topic approval, weekly logbook, mentor note, and evaluation score stays linked inside one persistent institutional record.',
  },
  {
    code: '02',
    title: 'Reduced coordination overhead',
    description:
      'Replace ad-hoc spreadsheets, email attachments, and scattered status checks with structured role workspaces built around academic rules.',
  },
  {
    code: '03',
    title: 'Earlier visibility into project risk',
    description:
      'Weekly progress cadence, risk scoring, and similarity checks give mentors actionable context well before final viva.',
  },
  {
    code: '04',
    title: 'Accountable, human-governed AI',
    description:
      'AI specialists surface structured findings with evidence references and quality gates—while faculty retain explicit final approval.',
  },
];

export default function Chapter10Outcome() {
  const sectionRef = useRef<HTMLElement>(null);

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
          '[data-outcome-headline]',
          { y: 20, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: root,
              start: 'top 90%',
              once: true,
            },
          }
        );

        gsap.fromTo(
          '[data-outcome-row]',
          { y: 18, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.08,
            duration: 0.48,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: '[data-outcome-list]',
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
    <section
      ref={sectionRef}
      id="chapter-outcome"
      aria-labelledby="outcome-heading"
      className="relative bg-[#F7F6F2] py-24 text-[#0F172A] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div data-outcome-headline className="lg:sticky lg:top-28 lg:self-start">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-700">
              Chapter 10 · Institutional Value
            </p>
            <h2
              id="outcome-heading"
              className="mt-4 font-display text-4xl leading-[1.08] tracking-tight text-slate-950 sm:text-5xl"
            >
              Clarity for students. Control for mentors. Auditability for institutions.
            </h2>
            <p className="mt-6 max-w-md text-base leading-7 text-slate-600">
              CapstoneX turns semester-long project supervision from reactive troubleshooting into a
              calm, verifiable workflow.
            </p>
          </div>

          <div data-outcome-list className="divide-y divide-slate-300/80 border-y border-slate-300/80">
            {OUTCOMES.map((item) => (
              <article key={item.code} data-outcome-row className="py-8 first:pt-6 last:pb-6">
                <div className="flex items-baseline gap-5">
                  <span className="font-mono text-xs font-bold text-indigo-600">{item.code}</span>
                  <div>
                    <h3 className="font-display text-2xl text-slate-950">{item.title}</h3>
                    <p className="mt-2.5 text-sm leading-7 text-slate-600 sm:text-base">
                      {item.description}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
