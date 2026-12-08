'use client';

import Image from 'next/image';
import {
  Activity,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  FileCheck2,
  FileText,
  LayoutDashboard,
  Lock,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';

export type PreviewScreen = 'overview' | 'groups' | 'topics' | 'logbook' | 'evaluations';

interface ControlRoomPreviewProps {
  activeScreen?: PreviewScreen;
  highlightRegion?: string;
  compact?: boolean;
  onSelectScreen?: (screen: PreviewScreen) => void;
}

const SIDEBAR_ITEMS: { id: PreviewScreen; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'groups', label: 'My Groups', icon: Users },
  { id: 'topics', label: 'Topics', icon: FileText },
  { id: 'logbook', label: 'Logbook', icon: BookOpen },
  { id: 'evaluations', label: 'Marks', icon: Award },
];

export default function ControlRoomPreview({
  activeScreen = 'overview',
  compact = false,
  onSelectScreen,
}: ControlRoomPreviewProps) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white text-slate-900 shadow-[0_32px_90px_-24px_rgba(7,11,20,0.45)]"
      aria-label="Illustrative CapstoneX application interface"
    >
      {/* Window Chrome */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="ml-2 rounded-md border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[10px] text-slate-500">
            capstonex.app/{activeScreen === 'overview' ? 'student' : `student/${activeScreen}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Sample Workspace
          </span>
        </div>
      </div>

      {/* App Shell Grid */}
      <div className="grid min-h-[380px] md:grid-cols-[190px_minmax(0,1fr)]">
        {/* Actual CapstoneX #0B101D Sidebar */}
        <aside className="hidden flex-col justify-between bg-[#0B101D] p-3.5 text-white md:flex">
          <div>
            <div className="mb-5 flex items-center gap-2.5 px-2 pt-1">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10">
                <Image src="/logo.png" alt="" width={16} height={16} className="h-4 w-4 brightness-0 invert" />
              </span>
              <span className="font-display text-base text-white">CapstoneX</span>
            </div>
            <div className="space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                const classes = `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'bg-white/10 text-white'
                    : 'text-white/55 hover:bg-white/[0.06] hover:text-white/85'
                }`;
                return onSelectScreen ? (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectScreen(item.id)}
                    className={classes}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                ) : (
                  <div key={item.id} className={classes}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-white/45">
                <Bot className="h-3.5 w-3.5 shrink-0" />
                <span>AI Team</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-wider text-white/40">Role Scope</p>
            <p className="mt-0.5 text-xs font-semibold text-white">Team Atlas · Student</p>
            <p className="text-[10px] text-emerald-400">Mentor: Dr. M. Nair</p>
          </div>
        </aside>

        {/* Main Workspace Canvas */}
        <div className={`bg-[#F8FAFC] ${compact ? 'p-4' : 'p-5 sm:p-6'}`}>
          {activeScreen === 'overview' && (
            <div className="space-y-4">
              {/* Welcome Banner modeled on StudentDashboard */}
              <div className="rounded-xl bg-gradient-to-b from-[#0F172A] to-[#1E293B] p-4 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-indigo-200">
                      <Sparkles className="h-3 w-3" /> Capstone Journey
                    </span>
                    <h4 className="mt-2 font-display text-xl text-white">
                      Team Atlas · Grid Fault Telemetry
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-300">
                      Topic approved · Week 6 logbook submitted · Mentor review active
                    </p>
                  </div>
                  <span className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300">
                    STATUS: IN_PROGRESS
                  </span>
                </div>
              </div>

              {/* 4 Stat Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Group Status', val: 'Locked', sub: '3 members', icon: Users, tone: 'bg-blue-50 text-blue-600' },
                  { label: 'Logbooks', val: '6', sub: '5 graded', icon: FileCheck2, tone: 'bg-emerald-50 text-emerald-600' },
                  { label: 'AI Team Run', val: '84%', sub: 'Gate passed', icon: ShieldCheck, tone: 'bg-indigo-50 text-indigo-600' },
                  { label: 'Mid-Term', val: '42/50', sub: 'Verified mark', icon: Target, tone: 'bg-amber-50 text-amber-600' },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[11px] font-medium text-slate-500">{stat.label}</p>
                        <span className={`grid h-6 w-6 place-items-center rounded-md ${stat.tone}`}>
                          <Icon className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <p className="mt-1.5 font-display text-xl text-slate-900">{stat.val}</p>
                      <p className="text-[10px] text-slate-400">{stat.sub}</p>
                    </div>
                  );
                })}
              </div>

              {/* Activity & AI Insights Split */}
              <div className="grid gap-3 lg:grid-cols-[1.3fr_1fr]">
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Activity className="h-3.5 w-3.5 text-indigo-600" />
                      Traceable Timeline
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">audit_logs</span>
                  </div>
                  <div className="space-y-2">
                    {[
                      { action: 'Mentor approved Topic #1 (Sibling proposals closed)', time: 'Week 2', dot: 'bg-emerald-500' },
                      { action: 'Quality Auditor passed AI Team proposal gate (0.84)', time: 'Week 3', dot: 'bg-indigo-500' },
                      { action: 'Week 6 logbook attachment verified & graded', time: 'Today', dot: 'bg-blue-500' },
                    ].map((row) => (
                      <div
                        key={row.action}
                        className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px]"
                      >
                        <span className="flex items-center gap-2 truncate text-slate-700">
                          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${row.dot}`} />
                          <span className="truncate">{row.action}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">{row.time}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                      7-Dim Alignment
                    </span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                      Strong
                    </span>
                  </div>
                  <div className="space-y-2">
                    {[
                      { name: 'Domain Match', pct: 88 },
                      { name: 'Uniqueness', pct: 81 },
                      { name: 'Feasibility', pct: 86 },
                    ].map((bar) => (
                      <div key={bar.name}>
                        <div className="mb-1 flex justify-between text-[10px] font-medium text-slate-600">
                          <span>{bar.name}</span>
                          <span className="font-mono text-slate-800">{bar.pct}/100</span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${bar.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeScreen === 'groups' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">Group Lifecycle</p>
                  <h4 className="font-display text-xl text-slate-900">Team Atlas · Join Code CAP-4821</h4>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  <Lock className="h-3 w-3" /> Locked (3/4 accepted)
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {[
                  { name: 'Aarav Rao', role: 'Group Leader', dept: 'CSE · ML Lead', status: 'Accepted' },
                  { name: 'Sneha Iyer', role: 'Member', dept: 'CSE · Backend', status: 'Accepted' },
                  { name: 'Kabir Patel', role: 'Member', dept: 'ECE · Telemetry', status: 'Accepted' },
                ].map((m) => (
                  <div key={m.name} className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                        {m.name.slice(0, 2).toUpperCase()}
                      </span>
                      <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        {m.status}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm font-semibold text-slate-900">{m.name}</p>
                    <p className="text-[11px] text-slate-500">{m.role} · {m.dept}</p>
                  </div>
                ))}
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950">
                <strong>Mentor Allocation Rule:</strong> Group lock requires at least 2 accepted members with zero pending invites. Mentor Dr. M. Nair allocated after topic batch submission.
              </div>
            </div>
          )}

          {activeScreen === 'topics' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">Batch Topic Submission</p>
                  <h4 className="font-display text-xl text-slate-900">1–3 Candidate Proposals</h4>
                </div>
                <span className="font-mono text-[11px] text-slate-500">1 Approved · Siblings Closed</span>
              </div>
              {[
                {
                  title: '1. Adaptive Microgrid Fault Telemetry & Isolation',
                  tags: ['IoT', 'Time-Series', 'FastAPI'],
                  status: 'Approved',
                  style: 'border-emerald-200 bg-emerald-50/50',
                  badge: 'bg-emerald-100 text-emerald-800',
                  score: 'Uniqueness 86/100',
                },
                {
                  title: '2. Campus Transit Demand Forecast Engine',
                  tags: ['Forecasting', 'PostgreSQL'],
                  status: 'Rejected (Sibling)',
                  style: 'border-slate-200 bg-white opacity-70',
                  badge: 'bg-slate-100 text-slate-600',
                  score: 'Uniqueness 61/100',
                },
                {
                  title: '3. Automated Lab Equipment Scheduling Portal',
                  tags: ['Web App', 'RBAC'],
                  status: 'Rejected (Sibling)',
                  style: 'border-slate-200 bg-white opacity-70',
                  badge: 'bg-slate-100 text-slate-600',
                  score: 'Uniqueness 54/100',
                },
              ].map((t) => (
                <div key={t.title} className={`rounded-xl border p-3.5 ${t.style}`}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{t.title}</p>
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${t.badge}`}>{t.status}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {t.tags.map((tag) => (
                        <span key={tag} className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px] text-slate-600">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-indigo-700">{t.score}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeScreen === 'logbook' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">Weekly Evidence</p>
                  <h4 className="font-display text-xl text-slate-900">Logbook & Mentor Feedback</h4>
                </div>
                <span className="rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-white">
                  Max 10 MB · Magic-Checked
                </span>
              </div>
              {[
                {
                  week: 'Week 06',
                  title: 'Edge MQTT Telemetry Ingestion & Fault Classifier Benchmark',
                  status: 'Evaluated',
                  badge: 'bg-emerald-50 text-emerald-700',
                  feedback: 'Mentor Note: Latency benchmarks are reproducible. Document packet-loss recovery before Week 08 review.',
                },
                {
                  week: 'Week 05',
                  title: 'PostgreSQL Schema & Replay Dataset Normalization',
                  status: 'Submitted',
                  badge: 'bg-blue-50 text-blue-700',
                  feedback: 'Attachment: schema_v2_spec.pdf (1.4 MB) · Submitted on Friday',
                },
              ].map((entry) => (
                <div key={entry.week} className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      {entry.week}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${entry.badge}`}>
                      {entry.status}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{entry.title}</p>
                  <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{entry.feedback}</p>
                </div>
              ))}
            </div>
          )}

          {activeScreen === 'evaluations' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-indigo-600">Assessment Record</p>
                  <h4 className="font-display text-xl text-slate-900">Verified Evaluations</h4>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" /> Server-Verified
                </span>
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
                {[
                  { type: 'Proposal Presentation', score: 22, max: 25 },
                  { type: 'Mid-Term Evaluation', score: 42, max: 50 },
                  { type: 'Report Draft Review', score: 18, max: 20 },
                ].map((ev) => {
                  const pct = Math.round((ev.score / ev.max) * 100);
                  return (
                    <div key={ev.type} className="grid items-center gap-3 py-3 sm:grid-cols-[1.2fr_1.5fr_auto]">
                      <div>
                        <p className="text-xs font-semibold text-slate-900">{ev.type}</p>
                        <p className="flex items-center gap-1 text-[10px] text-slate-400">
                          <Clock className="h-2.5 w-2.5" /> Recorded by Mentor
                        </p>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-indigo-600" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {ev.score}/{ev.max}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
