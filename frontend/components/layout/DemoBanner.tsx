'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { demoCommand, demoSession } from '@/lib/demo';

const guides = [
  {
    title: 'Form a project team',
    steps: [
      [
        '/admin/teams',
        'Select available students, generate a draft, adjust its members and finalize the teams.',
      ],
      ['/admin/audit', 'Find the team formation decision in the audit history.'],
    ],
  },
  {
    title: 'Discover a project idea',
    steps: [
      [
        '/student/recommendations',
        'Explore suggestions, analyse a project idea, then save an improved draft.',
      ],
    ],
  },
  {
    title: 'Review a proposal',
    steps: [
      ['/student/topics', 'Switch to Proposal author and submit your candidate topics.'],
      ['/mentor/review-inbox', 'Switch to Proposal mentor and approve a topic or request a revision.'],
      ['/student/workspace', 'Return to Proposal author and inspect the review decision.'],
    ],
  },
  {
    title: 'Investigate project risk',
    steps: [
      ['/admin/risk', 'Inspect a project, assess its evidence and create an intervention.'],
      ['/admin/audit', 'Find the intervention in the audit history.'],
    ],
  },
  {
    title: 'Ask the AI Team',
    steps: [
      [
        '/student/ai-team',
        'Choose your project, ask about its progress and inspect the evidence and analysis mode.',
      ],
    ],
  },
  {
    title: 'Review a weekly logbook',
    steps: [
      ['/student/logbook', 'Use Active project student to create and submit the next weekly entry.'],
      ['/mentor/logbook-review', 'Switch to Assigned mentor, open the submission and save feedback.'],
      ['/student/logbook', 'Return to Active project student to read the feedback.'],
    ],
  },
];
export default function DemoBanner() {
  const session = demoSession(),
    path = usePathname();
  const [tour, setTour] = useState(() => sessionStorage.getItem('capstonex.demo.guideOpen') === 'yes'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [choice, setChoice] = useState(() => Number(sessionStorage.getItem('capstonex.demo.tour') || 0));
  if (!session) return null;
  const active = session;
  async function act(action: 'exit' | 'role' | 'reset', personId = '') {
    if (
      action === 'reset' &&
      !window.confirm(
        'Reset demo workspace? Your changes will be removed and the original sample data will be restored.'
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await demoCommand(action, { personId });
      if (action === 'exit') window.location.assign('/demo');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Demo operation failed.');
      setBusy(false);
    }
  }
  return (
    <aside
      aria-label="Demo workspace controls"
      className="border-b border-brand-200 bg-brand-50 px-4 py-2 text-xs text-slate-800"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <strong>Demo workspace</strong>
        <span>All records are fictional.</span>
        <label className="flex items-center gap-1">
          Explore as{' '}
          <select
            disabled={busy}
            aria-label="Switch demo identity"
            value={active.personId}
            onChange={(e) => act('role', e.target.value)}
            className="max-w-48 rounded border bg-white px-2 py-1"
          >
            {active.people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} · {p.name}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={() => {
            setTour(!tour);
            sessionStorage.setItem('capstonex.demo.guideOpen', tour ? 'no' : 'yes');
          }}
          aria-expanded={tour}
          className="underline"
        >
          {tour ? 'Pause guide' : 'Guided tours'}
        </button>
        <button disabled={busy} onClick={() => act('reset')} className="underline">
          Reset demo
        </button>
        <button disabled={busy} onClick={() => act('exit')} className="underline">
          Exit demo
        </button>
      </div>
      {busy && <p role="status">Updating your workspace…</p>}
      {error && <p role="alert">{error}</p>}
      {tour && (
        <div className="mt-3 border-t border-brand-200 py-2">
          <label>
            Scenario{' '}
            <select
              value={choice}
              onChange={(e) => {
                setChoice(Number(e.target.value));
                sessionStorage.setItem('capstonex.demo.tour', e.target.value);
              }}
            >
              {guides.map((g, i) => (
                <option key={g.title} value={i}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {guides[choice].steps.map(([href, step]) => (
              <li key={href + step}>
                {step}{' '}
                {href.startsWith('/' + active.role + '/') && href !== path && (
                  <Link href={href} className="font-semibold underline">
                    Open page
                  </Link>
                )}
              </li>
            ))}
          </ol>
          <button
            className="mt-2 underline"
            onClick={() => {
              setTour(false);
              sessionStorage.removeItem('capstonex.demo.guideOpen');
              sessionStorage.removeItem('capstonex.demo.tour');
            }}
          >
            Exit guide
          </button>
        </div>
      )}
    </aside>
  );
}
