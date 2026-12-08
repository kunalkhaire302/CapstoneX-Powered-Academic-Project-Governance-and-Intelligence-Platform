'use client';

import { useLayoutEffect, useRef } from 'react';
import { Bot, Database, Globe, Layers, Server, ShieldCheck, Users } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const SYSTEM_LAYERS = [
  {
    layer: 'Presentation Layer',
    title: 'Next.js App Router Client',
    items: ['Student Workspace', 'Mentor Review Desk', 'Admin Command Center'],
    meta: 'React 19 · TypeScript · Tailwind CSS',
    icon: Globe,
    tone: 'border-indigo-300 bg-indigo-50/70 text-indigo-950',
  },
  {
    layer: 'Governance & RBAC Boundary',
    title: 'Express REST API',
    items: ['JWT + Refresh / Firebase', 'Group, Topic & Logbook Rules', 'Evaluations, Audit & Exports'],
    meta: 'Node.js · Joi · Sequelize · Helmet',
    icon: Server,
    tone: 'border-slate-300 bg-white text-slate-900',
  },
  {
    layer: 'Intelligence Service (Internal Token)',
    title: 'FastAPI AI / ML Engine',
    items: ['9-Agent Governed AI Team', '7-Dim Scoring & FAISS Search', 'ML Risk & Plagiarism Signals'],
    meta: 'FastAPI · scikit-learn · FAISS · LLM w/ Fallback',
    icon: Bot,
    tone: 'border-emerald-300 bg-emerald-50/70 text-emerald-950',
  },
  {
    layer: 'Durable State & Artifacts',
    title: 'PostgreSQL + Service Integrations',
    items: ['Relational Lifecycle & Audit Tables', 'AgentRun / AgentTask / Approval State', 'Cloudinary Uploads & SMTP Recovery'],
    meta: 'PostgreSQL 15 · Optional Redis 7',
    icon: Database,
    tone: 'border-slate-300 bg-white text-slate-900',
  },
];

export default function Chapter09Ecosystem() {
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
        const layers = gsap.utils.toArray<HTMLElement>('[data-eco-layer]', root);
        gsap.fromTo(
          layers,
          { y: 20, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.08,
            duration: 0.5,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: root,
              start: 'top 90%',
              once: true,
            },
          }
        );

        const conduits = gsap.utils.toArray<SVGPathElement>('[data-eco-conduit]', root);
        conduits.forEach((conduit) => {
          const len = conduit.getTotalLength();
          gsap.set(conduit, { strokeDasharray: len, strokeDashoffset: len });
          gsap.to(conduit, {
            strokeDashoffset: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: root,
              start: 'top 65%',
              end: 'center center',
              scrub: MOTION_TOKENS.scrub.tight,
            },
          });
        });
      },
      root
    );

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="chapter-ecosystem"
      aria-labelledby="ecosystem-heading"
      className="relative overflow-hidden border-t border-slate-200 bg-[#F8FAFC] py-24 text-[#0F172A] sm:py-32"
    >
      <div className="landing-grid-light pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
            <Layers className="h-3.5 w-3.5" />
            Chapter 09 · Complete Ecosystem
          </p>
          <h2 id="ecosystem-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            Every role, workflow, and AI service connected in one architecture.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            The browser communicates strictly with the Express governance API, which enforces role
            isolation and attaches internal tokens before invoking the FastAPI AI engine.
          </p>
        </div>

        {/* Ecosystem Convergence Grid */}
        <div className="relative mt-14">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-1/2 hidden h-10 w-full -translate-y-1/2 lg:block"
            viewBox="0 0 1200 40"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              data-eco-conduit
              d="M 140 20 L 1060 20"
              stroke="#4F46E5"
              strokeWidth="2"
              strokeDasharray="6 6"
            />
          </svg>

          <div className="relative z-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {SYSTEM_LAYERS.map((layer, index) => {
              const Icon = layer.icon;
              return (
                <article
                  key={layer.layer}
                  data-eco-layer
                  className={`flex flex-col justify-between rounded-2xl border p-6 shadow-sm ${layer.tone}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        0{index + 1} · {layer.layer}
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-white/90 text-indigo-700 shadow-xs">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-xl text-slate-900">{layer.title}</h3>

                    <ul className="mt-4 space-y-2 border-t border-slate-900/10 pt-4 text-xs text-slate-700">
                      {layer.items.map((item) => (
                        <li key={item} className="flex items-center gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className="mt-5 font-mono text-[10px] text-slate-500">{layer.meta}</p>
                </article>
              );
            })}
          </div>
        </div>

        {/* Role Convergence Summary Strip */}
        <div className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 shrink-0 text-blue-600" />
            <div>
              <p className="text-xs font-bold text-slate-900">Students build & submit</p>
              <p className="text-[11px] text-slate-500">Teams, topics, logbooks, AI drafts</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-xs font-bold text-slate-900">Mentors review & decide</p>
              <p className="text-[11px] text-slate-500">Approvals, feedback, grades, AI sign-off</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Layers className="h-5 w-5 shrink-0 text-indigo-600" />
            <div>
              <p className="text-xs font-bold text-slate-900">Admins govern & audit</p>
              <p className="text-[11px] text-slate-500">Users, allocations, analytics, exports</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
