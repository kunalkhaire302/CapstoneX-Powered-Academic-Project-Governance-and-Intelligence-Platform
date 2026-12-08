'use client';

import { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Database, RefreshCw, ShieldAlert } from 'lucide-react';
import type { ProjectContextSnapshot } from './types';

interface Props {
  snapshot: ProjectContextSnapshot | null;
  loading: boolean;
  onRefresh: () => void;
  extraNotes: string;
  onExtraNotesChange: (v: string) => void;
  extraSources: string;
  onExtraSourcesChange: (v: string) => void;
}

export function ProjectContextPanel({
  snapshot,
  loading,
  onRefresh,
  extraNotes,
  onExtraNotesChange,
  extraSources,
  onExtraSourcesChange,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  if (!snapshot) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="flex items-center gap-2 font-medium">
            <Database className="h-4 w-4 text-slate-400" />
            {loading ? 'Loading verified project records...' : 'Select a project group to load verified context.'}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>
    );
  }

  const db = snapshot.verified_db;
  const approvedTopic = db.topics.find((t) => t.status === 'approved');
  const overdue = db.deadlines.overdue_weeks;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <Database className="h-4 w-4 text-indigo-600" />
            Verified Project Context
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
            {db.group.name} · {db.group.member_count} member{db.group.member_count === 1 ? '' : 's'}
          </span>
          <span className="text-slate-500">
            Mentor: <strong className="text-slate-700">{db.group.mentor?.name || 'Unassigned'}</strong>
          </span>
          <span className="text-slate-500">
            Topic:{' '}
            {approvedTopic ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {approvedTopic.title}
              </span>
            ) : (
              <span className="font-medium text-amber-700">{db.topics.length} submitted (none approved)</span>
            )}
          </span>
          <span className="text-slate-500">
            Logbooks: <strong className="text-slate-700">{db.logbooks_summary.total_submitted}</strong>
          </span>
          {overdue.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 font-semibold text-red-700">
              <ShieldAlert className="h-3 w-3" />
              {overdue.length} overdue week{overdue.length === 1 ? '' : 's'}
            </span>
          )}
          <span className="font-mono text-[10px] text-slate-400">v:{snapshot.context_version}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync DB
          </button>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            {expanded ? 'Hide details & notes' : 'Details & optional notes'}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 p-4 md:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Missing / Unverified Evidence ({snapshot.missing_information.length})
            </p>
            {snapshot.missing_information.length === 0 ? (
              <p className="text-xs text-emerald-700">Core topic, mentor, and weekly progress signals exist in DB.</p>
            ) : (
              <ul className="space-y-1">
                {snapshot.missing_information.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5 text-xs text-amber-800">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="pt-2 text-xs text-slate-500">
              Evidence records indexed: <strong>{snapshot.evidence_manifest.length}</strong> (topics, logbooks, deadlines, evaluations, risk scores, meetings).
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Optional supplementary notes (labeled user-supplied in reports)
              </label>
              <textarea
                rows={2}
                value={extraNotes}
                onChange={(e) => onExtraNotesChange(e.target.value)}
                placeholder="Paste proposal abstract, architecture assumptions, or meeting context not yet saved in DB..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Optional reference links (one title | url per line)
              </label>
              <input
                type="text"
                value={extraSources}
                onChange={(e) => onExtraSourcesChange(e.target.value)}
                placeholder="e.g. IEEE Paper | https://doi.org/..."
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
