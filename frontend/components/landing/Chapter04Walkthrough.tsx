'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  FileText,
  Lock,
  MousePointer2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';
import { PreviewScreen } from './ControlRoomPreview';

interface WalkthroughStep {
  id: Exclude<PreviewScreen, 'overview'>;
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
    tabLabel: 'Form & Lock Team',
    title: 'Form and lock Team Atlas (CAP-4821)',
    route: '/student/groups',
    summary:
      'Students create a team or join via invite code. Leaders lock forming teams only after at least two members accept and zero pending invites remain.',
    details: [
      'Canonical & legacy invite codes supported safely',
      'Minimum 2 accepted members + 0 pending invites enforced on lock',
      'Prepares group for mentor allocation',
    ],
    icon: Users,
  },
  {
    id: 'topics',
    code: 'Step 02',
    tabLabel: 'Topic Batch',
    title: 'Submit 1–3 topics & screen uniqueness',
    route: '/student/topics',
    summary:
      'Locked teams submit up to three structured proposals. AI uniqueness checks appear alongside proposals while mentor approval closes siblings automatically.',
    details: [
      'Batch schema: title, abstract, domain tags, tech tags',
      'FAISS prior-project similarity comparison (86/100 uniqueness)',
      'Mentor approving Topic #1 activates the project',
    ],
    icon: FileText,
  },
  {
    id: 'logbook',
    code: 'Step 03',
    tabLabel: 'Weekly Logbook',
    title: 'Upload Week 06 evidence & receive feedback',
    route: '/student/logbook',
    summary:
      'Students attach weekly progress files up to 10 MB validated by extension, MIME, and magic bytes. Mentors grade and comment directly on the entry.',
    details: [
      'Magic-signature file verification (max 10 MB)',
      'Status moves draft → submitted → graded',
      'Triggers instant inbox notification for the team',
    ],
    icon: BookOpen,
  },
  {
    id: 'evaluations',
    code: 'Step 04',
    tabLabel: 'Verified Marks',
    title: 'Publish server-verified evaluation marks',
    route: '/student/marks',
    summary:
      'Mentors record mid-term, presentation, and report evaluations. Students view only server-verified scores with weighted totals—never fabricated estimates.',
    details: [
      'Mid-term, final, viva, presentation & report records',
      'Role-scoped read access at Express API boundary',
      'Weighted aggregate updates cleanly upon submission',
    ],
    icon: Award,
  },
];

function SimulatedConsole({
  activeScreen,
  simTick,
  onSelectScreen,
}: {
  activeScreen: Exclude<PreviewScreen, 'overview'>;
  simTick: number;
  onSelectScreen: (screen: Exclude<PreviewScreen, 'overview'>) => void;
}) {
  // Deterministic phase inside each screen (0 = initial, 1 = cursor moves/fills, 2 = action committed)
  const phase = simTick;

  const cursorPos: Record<Exclude<PreviewScreen, 'overview'>, { top: string; left: string }> = {
    groups: phase === 0 ? { top: '62%', left: '34%' } : phase === 1 ? { top: '20%', left: '78%' } : { top: '22%', left: '80%' },
    topics: phase === 0 ? { top: '56%', left: '40%' } : phase === 1 ? { top: '42%', left: '78%' } : { top: '44%', left: '80%' },
    logbook: phase === 0 ? { top: '54%', left: '32%' } : phase === 1 ? { top: '21%', left: '78%' } : { top: '23%', left: '80%' },
    evaluations: phase === 0 ? { top: '45%', left: '38%' } : phase === 1 ? { top: '21%', left: '77%' } : { top: '23%', left: '79%' },
  };

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-[0_32px_90px_-24px_rgba(7,11,20,0.42)]"
      aria-label="Isolated read-only CapstoneX product simulation"
    >
      {/* Top Window Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <code className="ml-2 rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600">
            capstonex.app/student/{activeScreen}
          </code>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
          Simulated Journey · Read-Only
        </span>
      </div>

      {/* App Shell */}
      <div className="relative grid min-h-[410px] md:grid-cols-[175px_minmax(0,1fr)]">
        {/* Sidebar */}
        <aside className="hidden flex-col justify-between bg-[#0B101D] p-3.5 text-white md:flex">
          <div>
            <p className="mb-4 px-2 font-display text-base text-white">CapstoneX</p>
            <div className="space-y-1">
              {WALKTHROUGH_STEPS.map((st) => {
                const Icon = st.icon;
                const active = activeScreen === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectScreen(st.id)}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                      active ? 'bg-white/10 text-white' : 'text-white/55 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{st.tabLabel.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.05] p-2.5 font-mono text-[10px]">
            <p className="text-white/45">PROJECT</p>
            <p className="mt-0.5 font-semibold text-white">Team Atlas</p>
            <p className="text-emerald-300">CAP-4821</p>
          </div>
        </aside>

        {/* Simulated Workspace Canvas */}
        <div className="relative bg-[#F8FAFC] p-5 sm:p-6">
          {/* Simulated Cursor Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-30 hidden transition-all duration-500 ease-out sm:block"
            style={cursorPos[activeScreen]}
          >
            <div className={`relative transition-transform duration-200 ${phase === 2 ? 'scale-90' : 'scale-100'}`}>
              <MousePointer2 className="h-5 w-5 fill-slate-900 text-white drop-shadow-md" />
              {phase === 2 && (
                <span className="absolute -left-1.5 -top-1.5 h-6 w-6 animate-ping rounded-full bg-indigo-500/40" />
              )}
            </div>
          </div>

          {activeScreen === 'groups' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">
                    Group Lifecycle · /api/groups
                  </p>
                  <h4 className="font-display text-xl text-slate-900">Team Atlas · CAP-4821</h4>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition-all duration-300 ${
                      phase >= 2
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'border border-indigo-300 bg-indigo-600 text-white'
                    }`}
                  >
                    <Lock className="h-3 w-3" />
                    {phase >= 2 ? 'Status: LOCKED' : phase === 1 ? 'Locking Team…' : 'Lock Forming Group'}
                  </span>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  { name: 'Aarav Rao', role: 'Leader', status: 'Accepted' },
                  { name: 'Sneha Iyer', role: 'Backend', status: 'Accepted' },
                  { name: 'Kabir Patel', role: 'Telemetry', status: phase >= 1 ? 'Accepted' : 'Pending Invite' },
                ].map((m) => (
                  <div key={m.name} className="rounded-xl border border-slate-200 bg-white p-3.5 transition-all">
                    <div className="flex items-center justify-between">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-indigo-50 text-[11px] font-bold text-indigo-700">
                        {m.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          m.status === 'Accepted'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-slate-900">{m.name}</p>
                    <p className="text-[11px] text-slate-500">{m.role}</p>
                  </div>
                ))}
              </div>

              {phase >= 2 && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Group locked with 3 accepted members & 0 pending invites. Topic batch unlocked.
                  </span>
                </div>
              )}
            </div>
          )}

          {activeScreen === 'topics' && (
            <div className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">
                    1–3 Topic Batch · FAISS Screening
                  </p>
                  <h4 className="font-display text-xl text-slate-900">Candidate Proposals</h4>
                </div>
                <span className="rounded-md bg-slate-900 px-2.5 py-1 font-mono text-[10px] font-semibold text-white">
                  {phase >= 2 ? 'Topic #1 Approved' : phase === 1 ? 'Batch Submitted' : 'Drafting Batch'}
                </span>
              </div>

              {[
                {
                  title: '1. Adaptive Microgrid Fault Telemetry & Isolation',
                  tags: 'IoT · Time-Series · FastAPI',
                  uniqueness: '86/100 Uniqueness',
                  status: phase >= 2 ? 'Approved' : phase === 1 ? 'Submitted' : 'Ready',
                  tone: phase >= 2 ? 'border-emerald-300 bg-emerald-50/70' : 'border-indigo-200 bg-white',
                },
                {
                  title: '2. Campus Transit Demand Forecast Engine',
                  tags: 'Forecasting · PostgreSQL',
                  uniqueness: '61/100 Uniqueness',
                  status: phase >= 2 ? 'Rejected (Sibling)' : phase === 1 ? 'Submitted' : 'Draft #2',
                  tone: phase >= 2 ? 'border-slate-200 bg-slate-50 opacity-65' : 'border-slate-200 bg-white',
                },
                {
                  title: '3. Automated Lab Equipment Scheduling Portal',
                  tags: 'Next.js · RBAC',
                  uniqueness: '54/100 Uniqueness',
                  status: phase >= 2 ? 'Rejected (Sibling)' : phase === 1 ? 'Submitted' : 'Draft #3',
                  tone: phase >= 2 ? 'border-slate-200 bg-slate-50 opacity-65' : 'border-slate-200 bg-white',
                },
              ].map((t) => (
                <div key={t.title} className={`rounded-xl border p-3 transition-all ${t.tone}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 sm:text-sm">{t.title}</p>
                    <span className="shrink-0 rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700 shadow-xs">
                      {t.status}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
                    <span>{t.tags}</span>
                    <span className="text-indigo-700">{t.uniqueness}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeScreen === 'logbook' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">
                    Weekly Evidence · /api/logbooks
                  </p>
                  <h4 className="font-display text-xl text-slate-900">Week 06 Submission</h4>
                </div>
                <span
                  className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition-all ${
                    phase >= 2
                      ? 'bg-emerald-600 text-white'
                      : phase === 1
                        ? 'bg-blue-600 text-white'
                        : 'bg-indigo-600 text-white'
                  }`}
                >
                  {phase >= 2 ? 'Status: GRADED' : phase === 1 ? 'Submitted to Mentor' : 'Submit Week 06'}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    Edge MQTT Ingestion & Classifier Benchmark
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">Friday · On Time</span>
                </div>
                <div className="mt-3 flex items-center justify-between rounded-lg border border-dashed border-indigo-200 bg-indigo-50/60 px-3 py-2 font-mono text-[11px] text-indigo-900">
                  <span className="inline-flex items-center gap-2">
                    <UploadCloud className="h-3.5 w-3.5 text-indigo-600" />
                    telemetry_bench_w6.pdf (2.1 MB)
                  </span>
                  <span className="text-emerald-700">Magic bytes verified</span>
                </div>
              </div>

              {phase >= 2 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                  <div className="flex items-center justify-between font-semibold">
                    <span>Mentor Feedback · Dr. M. Nair</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-700">
                      <Bell className="h-3 w-3" /> Team Notified
                    </span>
                  </div>
                  <p className="mt-1 text-emerald-900/90">
                    &ldquo;Latency plots are reproducible. Add packet-loss recovery steps before mid-term.&rdquo;
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
                  {phase === 1
                    ? 'Entry queued in Mentor Review Desk (/mentor/logbook-review)…'
                    : 'Ready to upload verified attachment (max 10 MB).'}
                </div>
              )}
            </div>
          )}

          {activeScreen === 'evaluations' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">
                    Verified Assessment · /api/evaluations
                  </p>
                  <h4 className="font-display text-xl text-slate-900">Published Marks</h4>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-mono text-[11px] font-bold text-white">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {phase >= 2 ? 'Weighted: 86%' : phase === 1 ? 'Publishing Mid-Term…' : 'Server-Verified'}
                </span>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
                {[
                  { label: 'Proposal Presentation', score: 22, max: 25, pct: 88 },
                  { label: 'Mid-Term Evaluation', score: phase >= 1 ? 42 : 0, max: 50, pct: phase >= 1 ? 84 : 0 },
                  { label: 'Report Draft Review', score: phase >= 2 ? 18 : 0, max: 20, pct: phase >= 2 ? 90 : 0 },
                ].map((row) => (
                  <div key={row.label} className="grid items-center gap-3 py-3 sm:grid-cols-[1.2fr_1.5fr_auto]">
                    <span className="text-xs font-semibold text-slate-900">{row.label}</span>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-900">
                      {row.score}/{row.max}
                    </span>
                  </div>
                ))}
              </div>

              {phase >= 2 && (
                <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs font-medium text-indigo-950">
                  <span className="inline-flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Record persisted to student marks & institutional audit log.
                  </span>
                  <span className="font-mono text-[10px] font-bold text-indigo-700">82/95</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Chapter04Walkthrough() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeScreen, setActiveScreen] = useState<Exclude<PreviewScreen, 'overview'>>('groups');
  const [simTick, setSimTick] = useState<number>(2);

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
          const screenId = stepEl.dataset.screen as Exclude<PreviewScreen, 'overview'> | undefined;
          if (!screenId) return;

          if (desktop) {
            gsap.timeline({
              scrollTrigger: {
                trigger: stepEl,
                start: 'top 58%',
                end: 'bottom 42%',
                onEnter: () => setActiveScreen(screenId),
                onEnterBack: () => setActiveScreen(screenId),
                onUpdate: (self) => {
                  const p = self.progress;
                  setSimTick(p < 0.28 ? 0 : p < 0.65 ? 1 : 2);
                },
              },
            });
          } else {
            gsap.fromTo(
              stepEl,
              { y: 18, opacity: 0.25 },
              {
                y: 0,
                opacity: 1,
                duration: 0.42,
                ease: MOTION_TOKENS.ease.editorial,
                scrollTrigger: { trigger: stepEl, start: 'top 86%', once: true },
              }
            );
          }
        });
      },
      root
    );

    return () => mm.revert();
  }, []);

  // Auto-run short deterministic replay when user clicks Replay button
  const [replaying, setReplaying] = useState(false);
  useEffect(() => {
    if (!replaying) return;
    const t1 = window.setTimeout(() => setSimTick(1), 450);
    const t2 = window.setTimeout(() => {
      setSimTick(2);
      setReplaying(false);
    }, 1050);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [replaying]);

  const handleSelect = (screen: Exclude<PreviewScreen, 'overview'>) => {
    setActiveScreen(screen);
    setSimTick(0);
    setReplaying(true);
    if (stageRef.current) {
      gsap.fromTo(
        stageRef.current,
        { scale: 0.985, opacity: 0.88 },
        { scale: 1, opacity: 1, duration: 0.28, ease: MOTION_TOKENS.ease.editorial }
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
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
              Chapter 04 · Live Product Simulation
            </p>
            <h2 id="walkthrough-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
              Watch Team Atlas move through the real application.
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-600">
              Scroll to drive each live step—or click any stage tab to replay the simulated cursor,
              status transitions, and notifications in an isolated read-only sandbox.
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleSelect(activeScreen)}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-indigo-400 hover:text-indigo-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Replay stage simulation
          </button>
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
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:gap-12">
          <div className="space-y-6 lg:space-y-10">
            {WALKTHROUGH_STEPS.map((step) => {
              const Icon = step.icon;
              const isActive = activeScreen === step.id;
              return (
                <article
                  key={step.id}
                  data-walkthrough-step
                  data-screen={step.id}
                  onClick={() => handleSelect(step.id)}
                  className={`cursor-pointer rounded-2xl border p-6 transition-all duration-300 lg:min-h-[265px] ${
                    isActive
                      ? 'border-indigo-500/60 bg-white opacity-100 shadow-[0_24px_60px_-28px_rgba(79,70,229,0.28)]'
                      : 'border-slate-200/90 bg-white/80 opacity-90 hover:opacity-100'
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

          <div className="lg:sticky lg:top-24">
            <div ref={stageRef}>
              <SimulatedConsole
                activeScreen={activeScreen}
                simTick={simTick}
                onSelectScreen={handleSelect}
              />
            </div>
            <p className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 font-mono text-[11px] text-slate-500">
              <span>Deterministic UI simulation · Zero live API mutations</span>
              <span className="text-indigo-700">
                Active view: {activeScreen} · Phase {simTick + 1}/3
              </span>
            </p>
          </div>
        </div>
      </div>
    <div className="mx-auto mt-6 max-w-6xl px-6"><a href="/demo" className="font-semibold underline underline-offset-4">Try Interactive Demo</a></div>
    </section>
  );
}
