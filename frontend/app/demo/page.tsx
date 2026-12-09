'use client';
import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, GraduationCap, Layers3 } from 'lucide-react';
import { demoCommand, DemoRole, demoSession } from '@/lib/demo';

const roles = [
  {
    role: 'admin',
    title: 'Administrator',
    icon: Layers3,
    description: 'Form balanced teams, inspect risk evidence and follow decisions in the audit log.',
    action: 'Open administration',
  },
  {
    role: 'mentor',
    title: 'Mentor',
    icon: BookOpen,
    description: 'Review proposals, respond to weekly logbooks and evaluate the teams you supervise.',
    action: 'Open mentor workspace',
  },
  {
    role: 'student',
    title: 'Student',
    icon: GraduationCap,
    description: 'Explore project ideas, submit work and see feedback from your assigned mentor.',
    action: 'Open student workspace',
  },
] as const;

export default function DemoEntry() {
  const [pending, setPending] = useState<DemoRole | null>(null),
    [error, setError] = useState('');
  async function enter(role: DemoRole) {
    if (pending) return;
    setPending(role);
    setError('');
    try {
      const current = demoSession();
      const target = current && Date.parse(current.expiresAt) > Date.now()
        ? current.people.find((p) => p.role === role)
        : undefined;
      if (target) await demoCommand('role', { personId: target.id });
      else await demoCommand('start', { role });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to open this workspace.');
      setPending(null);
    }
  }
  return (
    <main className="min-h-screen bg-[#f7f6f2] text-[#122331]">
      <header className="border-b border-slate-200">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="flex items-center gap-3 font-semibold">
            <img src="/logo.png" alt="" width="32" height="32" />
            CapstoneX
          </Link>
          <Link href="/login" className="text-sm font-medium underline underline-offset-4">
            Institution sign in
          </Link>
        </nav>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-12 sm:py-20">
        <p className="mb-4 text-sm font-semibold text-brand-700">Interactive product demo</p>
        <h1 className="max-w-3xl font-display text-5xl leading-tight sm:text-6xl">
          Choose your workspace
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
          Explore a fictional university as an administrator, mentor or student. Switch roles to see how
          a decision reaches the rest of the team.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {roles.map(({ role, title, description, action, icon: Icon }) => (
            <section
              key={role}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
            >
              <Icon aria-hidden className="mb-7 h-7 w-7 text-brand-700" />
              <h2 className="font-display text-3xl">{title}</h2>
              <p className="mb-7 mt-3 flex-1 text-sm leading-6 text-slate-600">{description}</p>
              <button
                disabled={!!pending}
                onClick={() => enter(role)}
                className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-thunder px-4 text-left text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending === role ? 'Preparing workspace…' : action}
                <ArrowRight size={16} />
              </button>
            </section>
          ))}
        </div>
        <p className="mt-6 text-sm text-slate-600" role="status">
          {pending
            ? 'Preparing your private academic records. This may take a moment.'
            : 'Your changes stay in your temporary workspace. No registration is required.'}
        </p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
