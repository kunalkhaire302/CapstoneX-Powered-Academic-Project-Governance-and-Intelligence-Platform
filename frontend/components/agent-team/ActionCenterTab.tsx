'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  ListTodo,
  PlayCircle,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import type { ActionProposal, Role } from './types';

interface Props {
  role: Role;
  actions: ActionProposal[];
  onRefresh: () => void;
}

const PRIORITY_STYLE: Record<string, string> = {
  critical: 'bg-red-50 text-red-700 border-red-200',
  high: 'bg-amber-50 text-amber-700 border-amber-200',
  medium: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function ActionCenterTab({ role, actions, onRefresh }: Props) {
  const [filter, setFilter] = useState<'all' | 'awaiting_approval' | 'open' | 'completed'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editReason, setEditReason] = useState('');

  const canApproveAndExecute = role === 'mentor' || role === 'admin';

  const runTransition = async (
    actionId: string,
    transition: string,
    extra: Record<string, unknown> = {},
  ) => {
    setBusyId(actionId);
    try {
      await api.post(`/agent-team/actions/${actionId}/transition`, {
        action: transition,
        ...extra,
      });
      toast.success(`Action updated (${transition.replaceAll('_', ' ')}).`);
      setEditingId(null);
      onRefresh();
    } catch (err: unknown) {
      const resp = (err as { response?: { status?: number; data?: { error?: string; message?: string; code?: string } } })?.response;
      if (resp?.status === 409 && resp?.data?.code === 'STALE_CONTEXT_APPROVAL') {
        toast.error('Project data changed since this proposal was generated. Re-run analysis before executing.');
      } else {
        toast.error(resp?.data?.error || resp?.data?.message || 'Failed to update action state.');
      }
    } finally {
      setBusyId(null);
    }
  };

  const filtered = actions.filter((act) => {
    if (filter === 'awaiting_approval') return act.status === 'awaiting_approval';
    if (filter === 'open') return ['pending', 'awaiting_approval', 'in_progress'].includes(act.status || '');
    if (filter === 'completed') return ['completed', 'executed', 'dismissed', 'rejected'].includes(act.status || '');
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ListTodo className="h-4 w-4 text-indigo-600" />
            Governed Action Center ({actions.length})
          </h2>
          <p className="text-xs text-slate-500">
            Review, customize, accept, dismiss, or approve AI-proposed workflow actions. Consequential writes require mentor/admin confirmation.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'all', label: 'All' },
            { key: 'awaiting_approval', label: 'Awaiting Approval' },
            { key: 'open', label: 'Open' },
            { key: 'completed', label: 'Completed / Dismissed' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as typeof filter)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                filter === tab.key
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          No action proposals match the selected filter. Run an AI workflow or ask AI Assistant to create structured actions.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((act) => {
            const id = act.id || act.title;
            const isEditing = editingId === id;
            const isBusy = busyId === id;
            const isClosed = ['completed', 'executed', 'dismissed', 'rejected'].includes(act.status || '');

            return (
              <div key={id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                          PRIORITY_STYLE[act.priority] || PRIORITY_STYLE.medium
                        }`}
                      >
                        {act.priority}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {(act.status || 'pending').replaceAll('_', ' ')}
                      </span>
                      <span className="text-[11px] text-slate-500">Owner: {act.responsible_role}</span>
                      {act.requires_approval && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700">
                          <ShieldCheck className="h-3 w-3" />
                          Approval gate
                        </span>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="space-y-2 pt-1">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                        />
                        <textarea
                          rows={2}
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              act.id &&
                              runTransition(act.id, 'edit', { title: editTitle, description: editReason })
                            }
                            className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-700"
                          >
                            Save Edits
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h3 className="text-sm font-semibold text-slate-900">{act.title}</h3>
                        <p className="text-xs text-slate-600">{act.reason}</p>
                        {act.expected_outcome && (
                          <p className="text-[11px] text-slate-500">
                            <strong>Expected outcome:</strong> {act.expected_outcome}
                          </p>
                        )}
                      </>
                    )}
                  </div>

                  {act.id && !isClosed && !isEditing && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEditingId(id);
                          setEditTitle(act.title);
                          setEditReason(act.reason);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>

                      {act.status === 'pending' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runTransition(act.id!, 'accept')}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          Accept
                        </button>
                      )}

                      {canApproveAndExecute && act.requires_approval && act.status === 'awaiting_approval' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runTransition(act.id!, 'approve_and_execute')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Approve & Execute
                        </button>
                      )}

                      {!act.requires_approval && act.status !== 'completed' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runTransition(act.id!, 'complete')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Complete
                        </button>
                      )}

                      {canApproveAndExecute && act.status === 'awaiting_approval' ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runTransition(act.id!, 'reject')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => runTransition(act.id!, 'dismiss')}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          Dismiss
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {act.evidence_ids && act.evidence_ids.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
                    {act.evidence_ids.slice(0, 5).map((evId) => (
                      <span key={evId} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                        {evId}
                      </span>
                    ))}
                  </div>
                )}

                {act.requires_approval && !canApproveAndExecute && act.status === 'awaiting_approval' && (
                  <p className="mt-2 flex items-center gap-1 text-[11px] text-amber-700">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Queued for faculty mentor or admin approval before execution.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
