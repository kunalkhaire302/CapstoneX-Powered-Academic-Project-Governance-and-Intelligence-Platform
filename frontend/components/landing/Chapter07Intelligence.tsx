'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import {
  Activity,
  Bot,
  BrainCircuit,
  FileCheck2,
  Gauge,
  MessageSquareText,
  Network,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const AI_WORKFLOWS = {
  proposal_review: {
    label: 'Proposal Review',
    agents: ['head_agent', 'project_analyst', 'technical_reviewer', 'research_agent', 'recommendation_agent', 'quality_auditor'],
    summary: 'Evaluates scope, feasibility, technical readiness, novelty evidence, and prioritized next steps.',
    auditorScore: '0.84',
  },
  progress_review: {
    label: 'Progress Review',
    agents: ['head_agent', 'project_analyst', 'progress_monitor', 'documentation_agent', 'recommendation_agent', 'quality_auditor'],
    summary: 'Inspects milestone cadence, documentation readiness, blockers, and immediate next actions.',
    auditorScore: '0.79',
  },
  technical_review: {
    label: 'Technical Delivery',
    agents: ['head_agent', 'technical_reviewer', 'documentation_agent', 'progress_monitor', 'quality_auditor'],
    summary: 'Checks architecture, security boundaries, reliability risks, and submission artifacts.',
    auditorScore: '0.82',
  },
} as const;

const AGENTS = [
  { key: 'head_agent', name: 'Head Agent', role: 'Plans & reconciles', icon: BrainCircuit },
  { key: 'project_analyst', name: 'Project Analyst', role: 'Scope & feasibility', icon: Target },
  { key: 'technical_reviewer', name: 'Technical Reviewer', role: 'Architecture & risk', icon: Network },
  { key: 'research_agent', name: 'Research Agent', role: 'Novelty & evidence', icon: Search },
  { key: 'documentation_agent', name: 'Documentation Agent', role: 'Artifact readiness', icon: FileCheck2 },
  { key: 'progress_monitor', name: 'Progress Monitor', role: 'Milestones & blockers', icon: Activity },
  { key: 'recommendation_agent', name: 'Recommendation Agent', role: 'Prioritized actions', icon: Sparkles },
  { key: 'communication_agent', name: 'Communication Agent', role: 'Review questions', icon: MessageSquareText },
  { key: 'quality_auditor', name: 'Quality Auditor', role: '0.72 evidence gate', icon: ShieldCheck },
] as const;

const RADAR_AXES = [
  { label: 'Domain', score: 88 },
  { label: 'Uniqueness', score: 81 },
  { label: 'Innovation', score: 79 },
  { label: 'Impact', score: 85 },
  { label: 'Feasibility', score: 86 },
  { label: 'Skills', score: 84 },
  { label: 'Commercial', score: 74 },
];

function computeRadarPoints(radiusMax: number, cx: number, cy: number, scale = 1) {
  return RADAR_AXES.map((axis, idx) => {
    const angle = (Math.PI * 2 * idx) / RADAR_AXES.length - Math.PI / 2;
    const r = (axis.score / 100) * radiusMax * scale;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
}

export default function Chapter07Intelligence() {
  const sectionRef = useRef<HTMLElement>(null);
  const [workflow, setWorkflow] = useState<keyof typeof AI_WORKFLOWS>('proposal_review');
  const [decisionPreview, setDecisionPreview] = useState<'awaiting_approval' | 'approved' | 'revision_requested'>('awaiting_approval');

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
          '[data-intel-card]',
          { y: 20, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            duration: 0.5,
            stagger: 0.08,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: root,
              start: 'top 90%',
              once: true,
            },
          }
        );

        const poly = root.querySelector<SVGPolygonElement>('[data-radar-shape]');
        if (poly) {
          gsap.fromTo(
            poly,
            { scale: 0.35, opacity: 0.2, transformOrigin: '50% 50%' },
            {
              scale: 1,
              opacity: 1,
              duration: 0.9,
              ease: MOTION_TOKENS.ease.cinematic,
              scrollTrigger: {
                trigger: '[data-radar-box]',
                start: 'top 78%',
                once: true,
              },
            }
          );
        }
      },
      root
    );

    return () => mm.revert();
  }, []);

  const currentWorkflow = AI_WORKFLOWS[workflow];

  return (
    <section
      ref={sectionRef}
      id="chapter-intelligence"
      aria-labelledby="intelligence-heading"
      className="relative overflow-hidden bg-[#0B101D] py-24 text-white sm:py-32"
    >
      <div className="landing-grid-dark pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-300">
              <Bot className="h-3.5 w-3.5" />
              Chapter 07 · Governed Intelligence
            </p>
            <h2 id="intelligence-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
              Evidence-led AI assistance, gated by human approval.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-300">
            CapstoneX pairs a FastAPI ML/AI service with deterministic fallbacks and explicit
            faculty checkpoints. AI produces structured findings; mentors and admins make official
            decisions.
          </p>
        </div>

        {/* 1. 9-Agent Governed AI Team Workspace */}
        <div
          data-intel-card
          className="mt-12 rounded-3xl border border-white/10 bg-[#111829] p-6 shadow-[0_30px_90px_-24px_rgba(0,0,0,0.7)] sm:p-8"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-center">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-indigo-300">
                AgentTeamWorkspace · Team Atlas (CAP-4821)
              </span>
              <h3 className="mt-1.5 font-display text-2xl text-white">
                9-Agent Orchestration & Quality Auditor Gate
              </h3>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="AI Team Workflows">
              {(Object.keys(AI_WORKFLOWS) as Array<keyof typeof AI_WORKFLOWS>).map((key) => {
                const active = workflow === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setWorkflow(key)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                      active
                        ? 'border-indigo-400 bg-indigo-600 text-white'
                        : 'border-white/15 bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                    }`}
                  >
                    {AI_WORKFLOWS[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 9 Agents Grid */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              const activeInWorkflow = (currentWorkflow.agents as readonly string[]).includes(agent.key);
              return (
                <div
                  key={agent.key}
                  className={`rounded-2xl border p-3.5 transition-all ${
                    activeInWorkflow
                      ? 'border-indigo-400/40 bg-white/[0.07]'
                      : 'border-white/[0.07] bg-white/[0.02] opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`grid h-8 w-8 place-items-center rounded-xl ${
                        activeInWorkflow
                          ? 'bg-emerald-400/15 text-emerald-300'
                          : 'bg-white/[0.06] text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {activeInWorkflow ? 'Active' : 'Standby'}
                    </span>
                  </div>
                  <p className="mt-3 text-xs font-bold text-white">{agent.name}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{agent.role}</p>
                </div>
              );
            })}

            {/* Human Approval Checkpoint Card */}
            <div className="col-span-2 rounded-2xl border border-amber-400/35 bg-amber-400/10 p-4 sm:col-span-3 lg:col-span-1">
              <div className="flex items-center justify-between">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-400/20 text-amber-300">
                  <Users className="h-4 w-4" />
                </span>
                <span className="font-mono text-[10px] font-bold uppercase text-amber-300">
                  Human Gate
                </span>
              </div>
              <p className="mt-3 text-xs font-bold text-white">Faculty Sign-off</p>
              <p className="mt-0.5 text-[11px] text-amber-100/80">
                Mentor or Admin approves, revises, or rejects.
              </p>
            </div>
          </div>

          {/* Pipeline Footer & Interactive Governance Checkpoint */}
          <div className="mt-6 grid gap-4 rounded-2xl border border-white/10 bg-[#070B14]/80 p-4 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  <Gauge className="h-3 w-3" /> Quality Auditor: {currentWorkflow.auditorScore} (&ge; 0.72 gate)
                </span>
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
                  Status: {decisionPreview}
                </span>
              </div>
              <p className="text-xs leading-6 text-slate-300">{currentWorkflow.summary}</p>
            </div>

            <div className="flex flex-wrap items-center justify-start gap-2 lg:justify-end">
              <span className="mr-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Simulate decision:
              </span>
              <button
                type="button"
                onClick={() => setDecisionPreview('approved')}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  decisionPreview === 'approved'
                    ? 'bg-emerald-500 text-white'
                    : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => setDecisionPreview('revision_requested')}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  decisionPreview === 'revision_requested'
                    ? 'bg-amber-500 text-slate-950'
                    : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                Revise
              </button>
              <button
                type="button"
                onClick={() => setDecisionPreview('awaiting_approval')}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-white/10"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* 2. Bottom Row: 7-Dimension Radar + Risk & Plagiarism Signals */}
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* 7-Dimension Problem & Similarity Radar */}
          <article
            data-intel-card
            data-radar-box
            className="rounded-3xl border border-white/10 bg-[#111829] p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-indigo-300">
                  /student/recommendations · FAISS + Scoring
                </span>
                <h3 className="mt-1.5 font-display text-2xl text-white">
                  7-Dimension Problem & Similarity Engine
                </h3>
                <p className="mt-2 text-xs leading-6 text-slate-300">
                  Evaluates candidate topics across Domain Match, Uniqueness, Innovation, Impact,
                  Feasibility, Skill Match, and Commercial Viability alongside historical FAISS
                  project comparisons.
                </p>
              </div>
            </div>

            <div className="mt-6 grid items-center gap-6 sm:grid-cols-[220px_1fr]">
              <svg
                viewBox="0 0 220 220"
                className="mx-auto h-52 w-52"
                role="img"
                aria-label="7-dimension project recommendation radar visualization"
              >
                {[0.33, 0.66, 1].map((ring) => (
                  <polygon
                    key={ring}
                    points={RADAR_AXES.map((_, idx) => {
                      const angle = (Math.PI * 2 * idx) / RADAR_AXES.length - Math.PI / 2;
                      const r = 74 * ring;
                      return `${(110 + Math.cos(angle) * r).toFixed(1)},${(110 + Math.sin(angle) * r).toFixed(1)}`;
                    }).join(' ')}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="1"
                  />
                ))}
                {RADAR_AXES.map((axis, idx) => {
                  const angle = (Math.PI * 2 * idx) / RADAR_AXES.length - Math.PI / 2;
                  const x2 = 110 + Math.cos(angle) * 74;
                  const y2 = 110 + Math.sin(angle) * 74;
                  const lx = 110 + Math.cos(angle) * 94;
                  const ly = 110 + Math.sin(angle) * 94;
                  return (
                    <g key={axis.label}>
                      <line x1="110" y1="110" x2={x2} y2={y2} stroke="rgba(255,255,255,0.1)" />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill="#CBD5E1"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {axis.label}
                      </text>
                    </g>
                  );
                })}
                <polygon
                  data-radar-shape
                  points={computeRadarPoints(74, 110, 110)}
                  fill="rgba(99, 102, 241, 0.28)"
                  stroke="#818CF8"
                  strokeWidth="2"
                />
              </svg>

              <div className="space-y-2.5">
                {RADAR_AXES.map((axis) => (
                  <div key={axis.label} className="flex items-center gap-3 text-xs">
                    <span className="w-24 text-slate-300">{axis.label}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full bg-indigo-400"
                        style={{ width: `${axis.score}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-mono text-slate-200">{axis.score}</span>
                  </div>
                ))}
              </div>
            </div>
          </article>

          {/* Risk Prediction & Plagiarism Evidence */}
          <article
            data-intel-card
            className="flex flex-col justify-between rounded-3xl border border-white/10 bg-[#111829] p-6 sm:p-8"
          >
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-amber-300">
                /mentor/risk · /admin/risk
              </span>
              <h3 className="mt-1.5 font-display text-2xl text-white">
                Stored Risk & Plagiarism Evidence Signals
              </h3>
              <p className="mt-2 text-xs leading-6 text-slate-300">
                Mentors and administrators inspect stored ML risk scores (low, medium, high) and
                similarity evidence—without inventing predictions when no scoring run has been
                executed.
              </p>

              <div className="mt-6 space-y-3">
                {[
                  {
                    group: 'Team Atlas · Grid Telemetry',
                    meta: 'Regular Friday logbooks · Topic approved',
                    score: '18%',
                    label: 'low risk',
                    tone: 'bg-emerald-400/15 text-emerald-300 border-emerald-400/25',
                  },
                  {
                    group: 'Team Vega · Clinical Triage NLP',
                    meta: 'Missed Week 04 logbook · Pending review',
                    score: '54%',
                    label: 'medium risk',
                    tone: 'bg-amber-400/15 text-amber-300 border-amber-400/25',
                  },
                  {
                    group: 'Team Orion · Campus Logistics',
                    meta: 'Late submissions + low mentor touchpoints',
                    score: '79%',
                    label: 'high risk',
                    tone: 'bg-red-400/15 text-red-300 border-red-400/25',
                  },
                ].map((item) => (
                  <div
                    key={item.group}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#070B14]/75 px-4 py-3.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">{item.group}</p>
                      <p className="text-[11px] text-slate-400">{item.meta}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-display text-xl text-white">{item.score}</span>
                      <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${item.tone}`}>
                        {item.label}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-slate-300">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                <strong className="text-white">No black-box grading:</strong> Official evaluations
                and academic standing always require explicit human mentor or admin action.
              </span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
