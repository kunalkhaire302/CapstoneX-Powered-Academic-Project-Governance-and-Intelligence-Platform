'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  FileSpreadsheet,
  GitBranch,
  Lock,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { gsap, MOTION_BREAKPOINTS, MOTION_TOKENS, registerMotionPlugins } from '@/lib/motion';

export default function Chapter08Features() {
  const sectionRef = useRef<HTMLElement>(null);
  const [cascadeApproved, setCascadeApproved] = useState(true);
  const [unreadDelivered, setUnreadDelivered] = useState(true);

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
        // Feature 1: Automation cascade domino steps
        gsap.fromTo(
          '[data-cascade-step]',
          { x: -16, opacity: 0.35 },
          {
            x: 0,
            opacity: 1,
            stagger: 0.08,
            duration: 0.4,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: { trigger: '[data-feat-automation]', start: 'top 88%', once: true },
          }
        );

        // Feature 2: Analytics raw-to-bar-chart scaleY growth
        gsap.fromTo(
          '[data-analytics-bar]',
          { scaleY: 0.15, transformOrigin: 'bottom center' },
          {
            scaleY: 1,
            stagger: 0.07,
            duration: 0.65,
            ease: MOTION_TOKENS.ease.cinematic,
            scrollTrigger: { trigger: '[data-feat-analytics]', start: 'top 88%', once: true },
          }
        );

        // Feature 3: Notification event packet slide
        gsap.fromTo(
          '[data-notif-packet]',
          { x: -24, opacity: 0.3 },
          {
            x: 0,
            opacity: 1,
            duration: 0.55,
            ease: MOTION_TOKENS.ease.snap,
            scrollTrigger: { trigger: '[data-feat-notif]', start: 'top 88%', once: true },
          }
        );

        // Feature 4: AI recommendation input-to-score bars
        gsap.fromTo(
          '[data-rec-bar]',
          { scaleX: 0.1, transformOrigin: 'left center' },
          {
            scaleX: 1,
            stagger: 0.08,
            duration: 0.6,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: { trigger: '[data-feat-rec]', start: 'top 88%', once: true },
          }
        );

        // Feature 5: Reporting consolidation reveal
        gsap.fromTo(
          '[data-report-row]',
          { y: 12, opacity: 0.35 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.06,
            duration: 0.42,
            ease: MOTION_TOKENS.ease.editorial,
            scrollTrigger: { trigger: '[data-feat-report]', start: 'top 88%', once: true },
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
              Chapter 08 · Intelligent Feature Mechanics
            </p>
            <h2 id="features-heading" className="mt-5 font-display text-3xl leading-tight sm:text-5xl">
              Every capability moves the way it actually operates.
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-600">
            Instead of generic feature cards, inspect the real operational behavior behind topic
            cascades, cohort analytics, notification delivery, recommendations, and exports.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-12">
          {/* 1. Automation Cascade */}
          <article
            data-feat-automation
            className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 lg:col-span-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                  <GitBranch className="h-3.5 w-3.5" /> Automation · Event Cascade
                </span>
                <h3 className="mt-2 font-display text-2xl text-slate-900">
                  One approval updates three system states
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCascadeApproved((v) => !v)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-slate-800 hover:border-indigo-400"
              >
                {cascadeApproved ? 'Simulate Pending' : 'Trigger Approval'}
              </button>
            </div>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              When a mentor approves one candidate topic, CapstoneX activates the group, rejects
              sibling proposals in the batch, and writes an audit record automatically.
            </p>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
              {[
                { label: 'Topic #1', state: cascadeApproved ? 'Approved' : 'Pending', ok: cascadeApproved },
                { label: 'Sibling #2 & #3', state: cascadeApproved ? 'Auto-Rejected' : 'Open', ok: cascadeApproved },
                { label: 'Group CAP-4821', state: cascadeApproved ? 'In Progress' : 'Topics Submitted', ok: cascadeApproved },
              ].map((step) => (
                <div
                  key={step.label}
                  data-cascade-step
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    step.ok ? 'border-emerald-200 bg-white' : 'border-amber-200 bg-amber-50/40'
                  }`}
                >
                  <p className="font-mono text-[10px] text-slate-500">{step.label}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <CheckCircle2 className={`h-3.5 w-3.5 ${step.ok ? 'text-emerald-600' : 'text-amber-500'}`} />
                    {step.state}
                  </p>
                </div>
              ))}
            </div>
          </article>

          {/* 2. Analytics Raw -> Chart */}
          <article
            data-feat-analytics
            className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 lg:col-span-5"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              <BarChart3 className="h-3.5 w-3.5" /> Analytics · Live Aggregation
            </span>
            <h3 className="mt-2 font-display text-2xl text-slate-900">
              Database rows into cohort visibility
            </h3>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              Aggregate group statuses and submission counts from{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">
                /api/analytics/system
              </code>{' '}
              without fabricated placeholder trends.
            </p>

            <div className="mt-5 flex h-32 items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              {[
                { label: 'Forming', height: '38%', color: 'bg-slate-400' },
                { label: 'Submitted', height: '62%', color: 'bg-amber-500' },
                { label: 'Active', height: '88%', color: 'bg-indigo-600' },
                { label: 'Evaluated', height: '74%', color: 'bg-emerald-500' },
              ].map((bar) => (
                <div key={bar.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                  <div
                    data-analytics-bar
                    className={`w-full max-w-[44px] rounded-t-lg ${bar.color}`}
                    style={{ height: bar.height }}
                  />
                  <span className="font-mono text-[10px] text-slate-500">{bar.label}</span>
                </div>
              ))}
            </div>
          </article>

          {/* 3. Notifications Event -> Inbox */}
          <article
            data-feat-notif
            className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                <Bell className="h-3.5 w-3.5" /> Notifications
              </span>
              <button
                type="button"
                onClick={() => setUnreadDelivered((v) => !v)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-slate-700"
              >
                {unreadDelivered ? 'Mark read' : 'Send notice'}
              </button>
            </div>
            <h3 className="mt-2 font-display text-xl text-slate-900">
              Shared inbox & admin broadcasts
            </h3>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Events deliver directly into Student, Mentor, and Admin notification inboxes.
            </p>

            <div
              data-notif-packet
              className="mt-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">Week 06 Feedback Posted</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    unreadDelivered ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {unreadDelivered ? '1 Unread' : 'Read'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                From Dr. M. Nair → Team Atlas (/student/notifications)
              </p>
            </div>
          </article>

          {/* 4. AI Recommendations Pipeline */}
          <article
            data-feat-rec
            className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 lg:col-span-4"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              <Sparkles className="h-3.5 w-3.5" /> Problem Scoring
            </span>
            <h3 className="mt-2 font-display text-xl text-slate-900">
              Inputs → 7-dim feasibility & novelty
            </h3>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Problem statements pass through FAISS similarity and multi-axis scoring before
              submission.
            </p>
            <div className="mt-4 space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5">
              {[
                { label: 'Domain Match', width: '88%' },
                { label: 'Uniqueness', width: '81%' },
                { label: 'Feasibility', width: '86%' },
              ].map((row) => (
                <div key={row.label} className="text-[11px]">
                  <div className="mb-1 flex justify-between font-medium text-slate-700">
                    <span>{row.label}</span>
                    <span className="font-mono">{row.width}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      data-rec-bar
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: row.width }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          {/* 5. Reporting & Validation */}
          <article
            data-feat-report
            className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 lg:col-span-4"
          >
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              <FileSpreadsheet className="h-3.5 w-3.5" /> Security & Exports
            </span>
            <h3 className="mt-2 font-display text-xl text-slate-900">
              Validated uploads & .xlsx workbooks
            </h3>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              Magic-byte checks on 10 MB uploads, SHA-256 reset tokens, and structured ExcelJS
              exports.
            </p>
            <div className="mt-4 space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 font-mono text-[10px]">
              <div data-report-row className="flex items-center justify-between text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <UploadCloud className="h-3.5 w-3.5 text-indigo-600" /> Magic signature check
                </span>
                <span className="text-emerald-700">OK</span>
              </div>
              <div data-report-row className="flex items-center justify-between text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-indigo-600" /> JWT + HttpOnly cookie
                </span>
                <span className="text-emerald-700">RBAC</span>
              </div>
              <div data-report-row className="flex items-center justify-between text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> capstonex_groups.xlsx
                </span>
                <span className="text-indigo-700">Ready</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
