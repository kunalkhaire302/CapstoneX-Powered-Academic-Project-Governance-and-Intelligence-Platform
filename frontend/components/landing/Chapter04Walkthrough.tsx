'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Award, BookOpen, Check, FileText, Users } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';
import ControlRoomPreview, { PreviewScreen } from './ControlRoomPreview';

interface WalkthroughStep {
  id: PreviewScreen;
  code: string;
  tabLabel: string;
  title: string;
  route: string;
  summary: string;
  details: string[];
  icon: typeof Users;
}

const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: 'groups',
    code: 'Step 01',
    tabLabel: 'Form Team',
    title: 'Form and lock project groups',
    route: '/student/groups',
    summary:
      'Students create a team or join via invite code. Leaders lock forming teams only after at least two members accept and no pending invites remain.',
    details: [
      'Supports both canonical and legacy join codes',
      'Enforces max_members capacity and zero pending invites on lock',
      'Prepares the group for mentor allocation',
    ],
    icon: Users,
  },
  {
    id: 'topics',
    code: 'Step 02',
    tabLabel: 'Batch Topics',
    title: 'Submit a 1–3 topic batch for approval',
    route: '/student/topics',
    summary:
      'Locked teams propose up to three candidate topics with abstracts, domain tags, and technology tags in one validated batch.',
    details: [
      'AI uniqueness and similarity context displayed alongside proposals',
      'Mentor approval activates the group and closes sibling topics',
      'Replaces static PDF attachments with structured records',
    ],
    icon: FileText,
  },
  {
    id: 'logbook',
    code: 'Step 03',
    tabLabel: 'Weekly Logbook',
    title: 'Track weekly logbooks and mentor feedback',
    route: '/student/logbook',
    summary:
      'Teams submit weekly progress entries with validated file uploads up to 10 MB, and assigned mentors respond directly on each entry.',
    details: [
      'Extension, MIME, and magic-signature validation on uploaded files',
      'Mentor feedback transitions the entry to graded status',
      'Late submission classification tracked consistently',
    ],
    icon: BookOpen,
  },
  {
    id: 'evaluations',
    code: 'Step 04',
    tabLabel: 'Verified Marks',
    title: 'Publish server-verified marks and records',
    route: '/student/marks',
    summary:
      'Mentors record mid-term, final, viva, presentation, and report evaluations. Students see only verified, submitted scores.',
    details: [
      'Weighted score calculation across recorded assessment types',
      'Role-filtered read access enforced at Express API boundaries',
      'Zero fabricated projections or placeholder grades',
    ],
    icon: Award,
  },
];

export default function Chapter04Walkthrough() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeScreen, setActiveScreen] = useState<PreviewScreen>('groups');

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
        const stepEls = gsap.utils.toArray<HTMLElement>('[data-walkthrough-step]', root);

        stepEls.forEach((stepEl) => {
          const screenId = stepEl.dataset.screen as PreviewScreen | undefined;
          if (!screenId) return;

          if (desktop) {
            gsap.timeline({
              scrollTrigger: {
                trigger: stepEl,
                start: 'top 55%',
                end: 'bottom 45%',
                onEnter: () => setActiveScreen(screenId),
                onEnterBack: () => setActiveScreen(screenId),
              },
            });
          } else {
            gsap.from(stepEl, {
              y: 22,
              opacity: 0,
              duration: 0.5,
              ease: MOTION_TOKENS.ease.editorial,
              scrollTrigger: {
                trigger: stepEl,
                start: 'top 82%',
                once: true,
              },
            });
          }
        });
      },
      root
    );

    return () => mm.revert();
  }, []);

  const handleSelect = (screen: PreviewScreen) => {
    setActiveScreen(screen);
    if (stageRef.current) {
      gsap.fromTo(
        stageRef.current,
        { scale: 0.985, opacity: 0.85 },
        { scale: 1, opacity: 1, duration: 0.3, ease: MOTION_TOKENS.ease.editorial }
      );
    }
  };

  return (
    <section
      ref={sectionRef}
      id="chapter-walkthrough"
      aria-labelledby="walkthrough-heading"
      className="relative bg-[#F7F6F2] py-24 text-[#0F172A] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
            Chapter 04 · Product Walkthrough
          </p>
          <h2 id="walkthrough-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            Inspect the actual capstone workflow, before signing in.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Scroll through the four core stages—or select any stage directly—to see how CapstoneX
            handles team formation, topic batches, weekly logbooks, and verified marks.
          </p>
        </div>

        {/* Accessible Screen Switcher Bar */}
        <div
          role="tablist"
          aria-label="Product walkthrough screens"
          className="mt-8 flex flex-wrap gap-2"
        >
          {WALKTHROUGH_STEPS.map((step) => {
            const Icon = step.icon;
            const isActive = activeScreen === step.id;
            return (
              <button
                key={step.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelect(step.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-600 text-white shadow-[0_8px_20px_rgba(79,70,229,0.25)]'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{step.code}</span>
                <span className="hidden sm:inline">· {step.tabLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Split Pinned Stage */}
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12">
          {/* Scrolling Narrative Beats */}
          <div className="space-y-6 lg:space-y-12">
            {WALKTHROUGH_STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = activeScreen === step.id;
              return (
                <article
                  key={step.id}
                  data-walkthrough-step
                  data-screen={step.id}
                  onClick={() => handleSelect(step.id)}
                  className={`cursor-pointer rounded-2xl border p-6 transition-all duration-300 lg:min-h-[270px] ${
                    isActive
                      ? 'border-indigo-500/50 bg-white shadow-[0_24px_60px_-28px_rgba(79,70,229,0.28)]'
                      : 'border-slate-200/90 bg-white/75 opacity-90 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-indigo-600">
                      <Icon className="h-4 w-4" />
                      {step.code}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                      {step.route}
                    </span>
                  </div>

                  <h3 className="mt-4 font-display text-2xl text-slate-900">{step.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{step.summary}</p>

                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                    {step.details.map((detail) => (
                      <li key={detail} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{detail}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          {/* Sticky Live Interface Stage */}
          <div className="lg:sticky lg:top-24">
            <div ref={stageRef}>
              <ControlRoomPreview
                activeScreen={activeScreen}
                onSelectScreen={(screen) => {
                  if (screen !== 'overview') handleSelect(screen);
                }}
              />
            </div>
            <p className="mt-3 flex items-center justify-between px-1 font-mono text-[11px] text-slate-500">
              <span>Illustrative sanitized workspace · No private data exposed</span>
              <span className="text-indigo-700">Active view: {activeScreen}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
