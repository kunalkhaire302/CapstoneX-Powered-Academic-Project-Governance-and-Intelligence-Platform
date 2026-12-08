'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  CheckCircle2,
  FileSpreadsheet,
  GraduationCap,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';
import { useLandingMotion } from './MotionProvider';

interface RoleSlide {
  id: 'student' | 'mentor' | 'admin';
  index: string;
  role: string;
  route: string;
  headline: string;
  actionPerformed: string;
  generatedArtifact: string;
  handoffTarget: string;
  actions: string[];
  icon: typeof GraduationCap;
  accent: string;
  previewTitle: string;
  previewStats: { label: string; value: string }[];
  previewRows: { left: string; right: string; badge: string }[];
}

const ROLE_SLIDES: RoleSlide[] = [
  {
    id: 'student',
    index: '01 / 03',
    role: 'Student',
    route: '/student',
    headline: '1. Student submits topics, weekly logbooks & AI drafts.',
    actionPerformed: 'Team Atlas locks CAP-4821, submits 3 topics, and uploads Week 06 logbook.',
    generatedArtifact: 'Packet #CAP-4821 · Topic Batch + Week 06 PDF + AI Review Run',
    handoffTarget: 'Travels to Mentor Review Desk →',
    actions: [
      'Create/join group & lock once 2+ members accept',
      'Analyze problem statements across 7 AI scoring dimensions',
      'Submit weekly logbooks (10 MB magic-checked) & launch AI Team',
    ],
    icon: GraduationCap,
    accent: 'from-blue-500/20 to-indigo-500/10 border-blue-200',
    previewTitle: 'Student Workspace · Team Atlas',
    previewStats: [
      { label: 'Group Lock', value: '3/4' },
      { label: 'Logbooks', value: '6 Weeks' },
    ],
    previewRows: [
      { left: 'Outgoing Packet → Topic Batch #1–3', right: 'Uniqueness 86/100', badge: 'Sent to Mentor' },
      { left: 'Outgoing Packet → Week 06 Logbook', right: '2.1 MB verified', badge: 'Awaiting Review' },
    ],
  },
  {
    id: 'mentor',
    index: '02 / 03',
    role: 'Mentor',
    route: '/mentor',
    headline: '2. Mentor receives the packet, approves work & governs AI.',
    actionPerformed: 'Dr. M. Nair approves Topic #1, grades Week 06, checks risk (18%), and signs off on AI Team.',
    generatedArtifact: 'Approved Topic + Graded Logbook + Verified Mark + Human AI Decision',
    handoffTarget: 'Syncs to Admin Governance & Audit →',
    actions: [
      'Approve 1 candidate topic (auto-closes sibling drafts)',
      'Grade logbooks & publish verified mid-term/final evaluations',
      'Inspect low/medium/high risk scores & approve/reject AI Team runs',
    ],
    icon: Users,
    accent: 'from-emerald-500/20 to-teal-500/10 border-emerald-200',
    previewTitle: 'Mentor Desk · Incoming From Team Atlas',
    previewStats: [
      { label: 'Assigned Groups', value: '4' },
      { label: 'Avg Score', value: '84%' },
    ],
    previewRows: [
      { left: 'Received: Topic #1 · Adaptive Grid Telemetry', right: 'Sibling drafts closed', badge: 'Approved' },
      { left: 'Received: AI Team Run · Auditor 0.84', right: 'Human decision logged', badge: 'Signed Off' },
    ],
  },
  {
    id: 'admin',
    index: '03 / 03',
    role: 'Admin',
    route: '/admin',
    headline: '3. Admin audits the ecosystem, balances teams & exports.',
    actionPerformed: 'Administrator reviews full audit logs, department analytics, AI team diversity & Excel exports.',
    generatedArtifact: 'Complete Institutional Record · capstonex_groups.xlsx',
    handoffTarget: 'Cycle Complete · Institutional Record Persisted ✓',
    actions: [
      'Bulk import cohorts via validated CSV/XLSX & allocate mentors',
      'Form skill-balanced teams with diversity ring scoring',
      'Inspect audit logs, ML model registry, broadcasts & ExcelJS exports',
    ],
    icon: ShieldCheck,
    accent: 'from-indigo-500/20 to-violet-500/10 border-indigo-200',
    previewTitle: 'Admin Command · Ecosystem Record',
    previewStats: [
      { label: 'Audit Trail', value: 'Verified' },
      { label: 'Cohort Export', value: '.xlsx' },
    ],
    previewRows: [
      { left: 'Audit Event · Topic #1 & AI Approval Logged', right: 'Actor + timestamped', badge: 'Persisted' },
      { left: 'Workbook Export · All Groups & Evaluations', right: 'ExcelJS generated', badge: 'Downloaded' },
    ],
  },
];

export default function Chapter06Roles() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const scrollRangeRef = useRef<{ start: number; end: number } | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const { scrollTo } = useLandingMotion();

  useLayoutEffect(() => {
    registerMotionPlugins();
    const root = sectionRef.current;
    const track = trackRef.current;
    if (!root || !track) return;

    const mm = gsap.matchMedia();

    mm.add(
      {
        desktop: `${MOTION_BREAKPOINTS.desktop} and ${MOTION_BREAKPOINTS.noReducedMotion}`,
      },
      () => {
        const panels = gsap.utils.toArray<HTMLElement>('[data-role-panel]', track);
        if (panels.length < 2) return;

        const tween = gsap.to(panels, {
          xPercent: -100 * (panels.length - 1),
          ease: 'none',
          scrollTrigger: {
            trigger: root,
            pin: true,
            scrub: MOTION_TOKENS.scrub.tight,
            anticipatePin: 1,
            end: () => `+=${track.offsetWidth * 0.72}`,
            invalidateOnRefresh: true,
            onRefresh: (self) => {
              scrollRangeRef.current = { start: self.start, end: self.end };
            },
            onUpdate: (self) => {
              scrollRangeRef.current = { start: self.start, end: self.end };
              const idx = Math.round(self.progress * (panels.length - 1));
              setActiveIndex(idx);
            },
          },
        });

        if (tween.scrollTrigger) {
          scrollRangeRef.current = {
            start: tween.scrollTrigger.start,
            end: tween.scrollTrigger.end,
          };
        }
      },
      root
    );

    return () => {
      scrollRangeRef.current = null;
      mm.revert();
    };
  }, []);

  const handleRoleJump = (idx: number) => {
    setActiveIndex(idx);
    const range = scrollRangeRef.current;
    if (range && window.innerWidth >= 1024) {
      const targetY = range.start + (idx / (ROLE_SLIDES.length - 1)) * (range.end - range.start);
      scrollTo(targetY);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="chapter-roles"
      aria-labelledby="roles-heading"
      className="relative overflow-hidden bg-[#F7F6F2] py-20 text-[#0F172A] lg:flex lg:min-h-screen lg:flex-col lg:justify-center lg:py-14"
    >
      <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
              Chapter 06 · Role-to-Role Handoffs
            </p>
            <h2 id="roles-heading" className="mt-4 font-display text-3xl leading-tight sm:text-5xl">
              Watch one project hand off from Student → Mentor → Admin.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Select platform role handoff"
            className="flex flex-wrap items-center gap-2"
          >
            {ROLE_SLIDES.map((slide, idx) => {
              const Icon = slide.icon;
              const active = activeIndex === idx;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleRoleJump(idx)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition-all ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{slide.role}</span>
                  {idx < 2 && <ArrowRight className="h-3 w-3 opacity-60" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Horizontal Handoff Track */}
      <div className="mt-8 w-full overflow-hidden lg:mt-8">
        <div
          ref={trackRef}
          className="mx-auto flex max-w-[1320px] flex-col gap-6 px-5 sm:px-8 lg:max-w-none lg:flex-row lg:gap-0 lg:px-0"
        >
          {ROLE_SLIDES.map((slide) => {
            const Icon = slide.icon;
            return (
              <div
                key={slide.id}
                data-role-panel
                className="w-full shrink-0 lg:px-[max(2rem,calc((100vw-1320px)/2+2rem))]"
              >
                <article className="grid items-stretch gap-6 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-[0_28px_70px_-32px_rgba(15,23,42,0.18)] sm:p-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
                  <div className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-1 font-mono text-xs font-semibold text-white">
                          <Icon className="h-3.5 w-3.5 text-indigo-300" />
                          {slide.role} · {slide.route}
                        </span>
                        <span className="font-mono text-xs text-slate-400">{slide.index}</span>
                      </div>

                      <h3 className="mt-5 font-display text-2xl leading-snug text-slate-900 sm:text-3xl">
                        {slide.headline}
                      </h3>

                      {/* Action -> Generated Object Box */}
                      <div className="mt-4 space-y-2 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
                        <p className="text-xs font-medium text-slate-800">{slide.actionPerformed}</p>
                        <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-indigo-700">
                          <Send className="h-3.5 w-3.5 shrink-0" />
                          <span>{slide.generatedArtifact}</span>
                        </div>
                      </div>

                      <ul className="mt-5 space-y-2">
                        {slide.actions.map((action) => (
                          <li key={action} className="flex items-start gap-2.5 text-xs text-slate-700 sm:text-sm">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                            <span>{action}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <span className="rounded-md bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-800">
                        {slide.handoffTarget}
                      </span>
                      <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 hover:text-indigo-800"
                      >
                        Try {slide.role} workspace
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  {/* Right Role Interface Preview */}
                  <div className={`flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 ${slide.accent}`}>
                    <div>
                      <div className="flex items-center justify-between border-b border-slate-900/10 pb-3">
                        <p className="font-mono text-xs font-bold text-slate-800">{slide.previewTitle}</p>
                        <span className="rounded bg-white/80 px-2 py-0.5 font-mono text-[10px] text-slate-700">
                          CAP-4821
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        {slide.previewStats.map((st) => (
                          <div key={st.label} className="rounded-xl border border-white/80 bg-white/95 p-3.5 shadow-xs">
                            <p className="text-[11px] font-medium text-slate-500">{st.label}</p>
                            <p className="mt-1 font-display text-2xl text-slate-900">{st.value}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 space-y-2.5">
                      {slide.previewRows.map((row) => (
                        <div
                          key={row.left}
                          className="flex items-center justify-between gap-3 rounded-xl border border-white/80 bg-white/95 px-3.5 py-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">{row.left}</p>
                            <p className="text-[11px] text-slate-500">{row.right}</p>
                          </div>
                          <span className="shrink-0 rounded-md bg-slate-900 px-2 py-1 font-mono text-[10px] font-semibold text-white">
                            {row.badge}
                          </span>
                        </div>
                      ))}

                      <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[10px] text-slate-600">
                        <span className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5">
                          <Bot className="h-3 w-3 text-indigo-600" /> AI Team
                        </span>
                        <span className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5">
                          <Bell className="h-3 w-3 text-indigo-600" /> Inbox
                        </span>
                        {slide.id === 'mentor' && (
                          <span className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5">
                            <ShieldAlert className="h-3 w-3 text-amber-600" /> Risk Signals
                          </span>
                        )}
                        {slide.id === 'admin' && (
                          <span className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5">
                            <FileSpreadsheet className="h-3 w-3 text-emerald-600" /> ExcelJS
                          </span>
                        )}
                        {slide.id === 'student' && (
                          <span className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5">
                            <Sparkles className="h-3 w-3 text-indigo-600" /> 7-Dim AI
                          </span>
                        )}
                        {slide.id === 'student' && (
                          <span className="inline-flex items-center gap-1 rounded bg-white/80 px-2 py-0.5">
                            <BookOpen className="h-3 w-3 text-emerald-600" /> Logbook
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
