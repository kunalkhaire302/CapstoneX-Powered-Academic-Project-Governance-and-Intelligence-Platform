'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Bot, Database, Globe, Layers, Server, ShieldCheck, Users } from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

const PRODUCT_LAYERS = [
  {
    code: 'Layer 01',
    title: 'Role Workspaces',
    subtitle: 'Student · Mentor · Admin interfaces',
    items: ['Isolated role dashboards & routes', 'Simulated & live evaluation tracking', 'NotificationInbox across every role'],
    icon: Globe,
    tone: 'border-indigo-300 bg-white',
    explodeY: -22,
  },
  {
    code: 'Layer 02',
    title: 'Governance Lifecycle Engine',
    subtitle: 'State rules & RBAC API boundaries',
    items: ['Group formation & 2-member lock gate', '1–3 topic batch & sibling closure', 'Weekly logbook & verified marks'],
    icon: Server,
    tone: 'border-slate-300 bg-[#F8FAFC]',
    explodeY: -8,
  },
  {
    code: 'Layer 03',
    title: 'Governed AI & Risk Layer',
    subtitle: 'Advisory reasoning with human sign-off',
    items: ['9-Agent Team + Quality Auditor (0.72)', '7-Dim Scoring & FAISS similarity', 'Stored low/medium/high risk signals'],
    icon: Bot,
    tone: 'border-emerald-300 bg-white',
    explodeY: 8,
  },
  {
    code: 'Layer 04',
    title: 'Audit, Recovery & Reporting',
    subtitle: 'Institutional persistence & exports',
    items: ['PostgreSQL relational lifecycle & audit_logs', '10 MB magic-checked uploads & ExcelJS .xlsx', 'One-time SHA-256 password recovery'],
    icon: Database,
    tone: 'border-slate-300 bg-[#F8FAFC]',
    explodeY: 22,
  },
];

export default function Chapter09Ecosystem() {
  const sectionRef = useRef<HTMLElement>(null);
  const [exploded, setExploded] = useState(true);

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
        const layers = gsap.utils.toArray<HTMLElement>('[data-eco-layer]', root);
        const conduits = gsap.utils.toArray<SVGPathElement>('[data-eco-conduit]', root);

        if (desktop) {
          // Scroll-driven Exploded View -> Assembled Ecosystem
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: root,
              start: 'top 68%',
              end: 'bottom 75%',
              scrub: MOTION_TOKENS.scrub.tight,
            },
          });

          layers.forEach((layer, idx) => {
            const spread = PRODUCT_LAYERS[idx]?.explodeY ?? 0;
            tl.fromTo(
              layer,
              { y: spread * 1.4, rotateX: 6, scale: 0.96 },
              { y: 0, rotateX: 0, scale: 1, ease: 'none' },
              0
            );
          });

          conduits.forEach((conduit) => {
            const len = conduit.getTotalLength();
            gsap.set(conduit, { strokeDasharray: `6 6`, strokeDashoffset: len });
            tl.to(conduit, { strokeDashoffset: 0, ease: 'none' }, 0.15);
          });
        } else {
          gsap.fromTo(
            layers,
            { y: 16, opacity: 0.3 },
            {
              y: 0,
              opacity: 1,
              stagger: 0.06,
              duration: 0.42,
              scrollTrigger: { trigger: root, start: 'top 88%', once: true },
            }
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
      id="chapter-ecosystem"
      aria-labelledby="ecosystem-heading"
      className="relative overflow-hidden border-t border-slate-200 bg-[#F8FAFC] py-24 text-[#0F172A] sm:py-32"
    >
      <div className="landing-grid-light pointer-events-none absolute inset-0 opacity-60" aria-hidden="true" />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
              <Layers className="h-3.5 w-3.5" />
              Chapter 09 · Exploded Product Architecture
            </p>
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1 font-mono text-[11px] font-semibold text-slate-700 shadow-xs hover:border-indigo-400"
            >
              {exploded ? 'Collapse Layers' : 'Explode Layers'}
            </button>
          </div>

          <h2 id="ecosystem-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
            Four distinct layers, assembled into one accountable platform.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-600">
            Scroll as the exploded product layers lock together—connecting user interfaces,
            governance rules, governed AI services, and durable reporting.
          </p>
        </div>

        {/* Perspective Exploded / Assembled Layer Grid */}
        <div className="perspective-stage relative mt-14">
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
            />
          </svg>

          <div
            className={`relative z-10 grid transition-all duration-500 md:grid-cols-2 lg:grid-cols-4 ${
              exploded ? 'gap-6 lg:gap-7' : 'gap-2.5 lg:gap-3'
            }`}
          >
            {PRODUCT_LAYERS.map((layer) => {
              const Icon = layer.icon;
              return (
                <article
                  key={layer.code}
                  data-eco-layer
                  className={`flex flex-col justify-between rounded-2xl border p-6 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.16)] transition-all duration-500 ${layer.tone}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                        {layer.code}
                      </span>
                      <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-50 text-indigo-700">
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>

                    <h3 className="mt-4 font-display text-xl text-slate-900">{layer.title}</h3>
                    <p className="mt-1 text-xs font-medium text-slate-500">{layer.subtitle}</p>

                    <ul className="mt-4 space-y-2 border-t border-slate-200/80 pt-4 text-xs text-slate-700">
                      {layer.items.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Final Role Convergence Bar */}
        <div className="mt-10 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 shrink-0 text-blue-600" />
            <div>
              <p className="text-xs font-bold text-slate-900">Students execute</p>
              <p className="text-[11px] text-slate-500">Teams, topics, weekly logs, AI drafts</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-xs font-bold text-slate-900">Mentors decide</p>
              <p className="text-[11px] text-slate-500">Approvals, feedback, grades, AI sign-off</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Layers className="h-5 w-5 shrink-0 text-indigo-600" />
            <div>
              <p className="text-xs font-bold text-slate-900">Admins oversee</p>
              <p className="text-[11px] text-slate-500">Cohorts, analytics, audits, exports</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
