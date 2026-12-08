'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import {
  Bell,
  FileSpreadsheet,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

interface FeatureBento {
  id: string;
  tag: string;
  title: string;
  benefit: string;
  detail: string;
  spec: string;
  icon: typeof Lock;
  span: string;
  visualType: 'auth' | 'export' | 'teams' | 'notifications' | 'recovery';
}

const FEATURES: FeatureBento[] = [
  {
    id: 'security',
    tag: 'Security & RBAC',
    title: 'Authoritative API isolation & audit logging',
    benefit: 'Every mutation is authenticated, role-checked, and logged.',
    detail:
      'Short-lived JWT access tokens, HttpOnly refresh cookies, optional Firebase ID-token verification, and controller-level ownership checks.',
    spec: 'Express RBAC · audit_logs · Helmet + Rate Limit',
    icon: Lock,
    span: 'lg:col-span-7',
    visualType: 'auth',
  },
  {
    id: 'exports',
    tag: 'Uploads & Reporting',
    title: 'Magic-checked uploads & ExcelJS exports',
    benefit: 'Keep deliverables safe and export cohort workbooks cleanly.',
    detail:
      '10 MB logbook attachments validated by extension, MIME, and magic bytes; mentors and admins export structured .xlsx group workbooks.',
    spec: 'Multer + file-type · ExcelJS .xlsx',
    icon: FileSpreadsheet,
    span: 'lg:col-span-5',
    visualType: 'export',
  },
  {
    id: 'teams',
    tag: 'Admin Operations',
    title: 'CSV/XLSX bulk onboarding & AI team balancing',
    benefit: 'Form balanced cohorts without manual spreadsheet matching.',
    detail:
      'Import institutional rosters via validated spreadsheets and assemble complementary teams scored for diversity and skill coverage.',
    spec: '/admin/users · /admin/teams',
    icon: Users,
    span: 'lg:col-span-4',
    visualType: 'teams',
  },
  {
    id: 'notifications',
    tag: 'Communication',
    title: 'Unified notification inbox & admin broadcasts',
    benefit: 'Ensure policy updates and mentor feedback are never missed.',
    detail:
      'Shared NotificationInbox across Student, Mentor, and Admin workspaces with read/unread tracking and institution-wide broadcasts.',
    spec: '/notifications · /broadcast',
    icon: Bell,
    span: 'lg:col-span-4',
    visualType: 'notifications',
  },
  {
    id: 'recovery',
    tag: 'Accountability & MLOps',
    title: 'One-time recovery tokens & model registry',
    benefit: 'Safe account recovery and transparent ML model tracking.',
    detail:
      '32-byte SHA-256 hashed reset tokens with 15-minute expiry alongside Admin visibility into model registry and retraining state.',
    spec: '/reset-password · /admin/models',
    icon: KeyRound,
    span: 'lg:col-span-4',
    visualType: 'recovery',
  },
];

export default function Chapter08Features() {
  const sectionRef = useRef<HTMLElement>(null);
  const [focusedId, setFocusedId] = useState<string>('security');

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
        const cards = gsap.utils.toArray<HTMLElement>('[data-feature-tile]', root);
        gsap.fromTo(
          cards,
          { y: 14, opacity: 0.35 },
          {
            y: 0,
            opacity: 1,
            duration: 0.36,
            stagger: 0.035,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: {
              trigger: root,
              start: 'top 92%',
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
      id="chapter-features"
      aria-labelledby="features-heading"
      className="relative bg-white py-24 text-[#0F172A] sm:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-700">
              Chapter 08 · Platform Capabilities
            </p>
            <h2 id="features-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
              Built for institutional rigor, down to every route.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-600">
            Select any capability tile to inspect the underlying safeguards, file checks, and
            administrative tooling shipped across the platform.
          </p>
        </div>

        {/* Expanding Asymmetric Bento Composition */}
        <div className="mt-12 grid gap-5 lg:grid-cols-12">
          {FEATURES.map((feat) => {
            const Icon = feat.icon;
            const isFocused = focusedId === feat.id;
            return (
              <article
                key={feat.id}
                data-feature-tile
                onMouseEnter={() => setFocusedId(feat.id)}
                onFocus={() => setFocusedId(feat.id)}
                onClick={() => setFocusedId(feat.id)}
                tabIndex={0}
                className={`group cursor-pointer rounded-3xl border p-6 transition-all duration-300 focus-visible:outline-indigo-600 sm:p-7 ${feat.span} ${
                  isFocused
                    ? 'border-indigo-400 bg-[#F8FAFC] shadow-[0_24px_60px_-28px_rgba(79,70,229,0.22)]'
                    : 'border-slate-200 bg-[#F8FAFC]/60 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">
                    {feat.tag}
                  </span>
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-xl border transition-colors ${
                      isFocused
                        ? 'border-indigo-200 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>

                <h3 className="mt-4 font-display text-2xl leading-snug text-slate-900">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm font-medium text-slate-800">{feat.benefit}</p>
                <p className="mt-2 text-xs leading-6 text-slate-600">{feat.detail}</p>

                {/* Contextual Interface Mini-Visual */}
                <div className="mt-5 rounded-2xl border border-slate-200/90 bg-white p-3.5">
                  {feat.visualType === 'auth' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="inline-flex items-center gap-1.5 text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" /> Bearer JWT + HttpOnly Cookie
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                        authorizeRoles(&apos;mentor&apos;, &apos;admin&apos;)
                      </span>
                    </div>
                  )}
                  {feat.visualType === 'export' && (
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="inline-flex items-center gap-1.5 text-slate-700">
                        <UploadCloud className="h-3.5 w-3.5 text-indigo-600" /> Magic bytes verified (&le; 10 MB)
                      </span>
                      <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                        groups_report.xlsx
                      </span>
                    </div>
                  )}
                  {feat.visualType === 'teams' && (
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="inline-flex items-center gap-1.5 text-indigo-700">
                        <Sparkles className="h-3.5 w-3.5" /> Diversity & Skill Ring
                      </span>
                      <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                        CSV / XLSX Bulk
                      </span>
                    </div>
                  )}
                  {feat.visualType === 'notifications' && (
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-slate-700">Inbox · Unread state synced</span>
                      <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                        Admin Broadcast
                      </span>
                    </div>
                  )}
                  {feat.visualType === 'recovery' && (
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-slate-700">SHA-256 One-Time Token</span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                        15m TTL · Model Registry
                      </span>
                    </div>
                  )}
                </div>

                <p className="mt-3 font-mono text-[10px] text-slate-400">{feat.spec}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
