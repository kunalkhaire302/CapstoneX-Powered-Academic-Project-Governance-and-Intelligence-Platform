'use client';

import { useState } from 'react';
import { Archive, Brain, Clock, Cpu, Download, Edit3, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import type { AgentRun, DiagnosticsData, MemoryItem, Role } from './types';

interface Props {
  role: Role;
  runs: AgentRun[];
  memory: MemoryItem[];
  diagnostics: DiagnosticsData | null;
  onSelectRun: (runId: string) => void;
  onRefresh: () => void;
}

export function HistoryAndMemoryTab({
  role,
  runs,
  memory,
  diagnostics,
  onSelectRun,
  onRefresh,
}: Props) {
  const [busyMemId, setBusyMemId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const saveMemoryEdit = async (id: string) => {
    setBusyMemId(id);
    try {
      await api.put(`/agent-team/memory/${id}`, {
        title: editTitle.trim(),
        content: editContent.trim(),
      });
      toast.success('Memory record updated.');
      setEditingId(null);
      onRefresh();
    } catch {
      toast.error('Failed to update memory record.');
    } finally {
      setBusyMemId(null);
    }
  };

  const archiveMemory = async (id: string) => {
    setBusyMemId(id);
    try {
      await api.delete(`/agent-team/memory/${id}`);
      toast.success('Memory item archived.');
      onRefresh();
    } catch {
      toast.error('Failed to archive memory item.');
    } finally {
      setBusyMemId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Run History */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Clock className="h-4 w-4 text-indigo-600" />
          Execution History & Saved Reports ({runs.length})
        </h2>

        {runs.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No workflow runs recorded for this project yet.</p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {runs.map((run) => (
              <div key={run.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectRun(run.id)}
                      className="text-left text-xs font-semibold text-indigo-700 hover:underline"
                    >
                      {run.workflow.replaceAll('_', ' ')}
                    </button>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                      {run.status.replaceAll('_', ' ')}
                    </span>
                    {run.model_mode && (
                      <span className="rounded bg-slate-50 px-2 py-0.5 text-[10px] text-slate-500">
                        {run.model_mode.replaceAll('_', ' ')}
                      </span>
                    )}
                    {run.is_stale && (
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                        Stale Context
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{run.objective}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {new Date(run.created_at).toLocaleString()} · Tokens: {run.token_usage_json?.total_tokens ?? 0}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectRun(run.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Inspect Report
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const md = run.final_report_json?.executive_summary
                        ? `# ${run.workflow}\n\n${run.final_report_json.executive_summary}\n`
                        : '';
                      if (!md) {
                        toast.error('No report available yet.');
                        return;
                      }
                      const blob = new Blob([md], { type: 'text/markdown' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `capstonex-report-${run.id.slice(0, 8)}.md`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Persistent Project Intelligence Memory */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Brain className="h-4 w-4 text-indigo-600" />
          Project Intelligence Memory ({memory.length})
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Persistent assessment notes captured across runs. Never overwrites official governance marks or approvals.
        </p>

        {memory.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">No project memory entries stored yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {memory.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
                >
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        />
                        <textarea
                          rows={2}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyMemId === item.id}
                            onClick={() => saveMemoryEdit(item.id)}
                            className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {item.memory_type || 'insight'}
                          </span>
                          <span className="text-xs font-semibold text-slate-900">{item.title}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">{item.content}</p>
                      </>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={busyMemId === item.id}
                        onClick={() => {
                          setEditingId(item.id);
                          setEditTitle(item.title);
                          setEditContent(item.content);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3 w-3" />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyMemId === item.id}
                        onClick={() => archiveMemory(item.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                      >
                        <Archive className="h-3 w-3" />
                        Archive
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin Operational Diagnostics */}
      {role === 'admin' && diagnostics && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Cpu className="h-4 w-4 text-indigo-600" />
            Admin AI Service Diagnostics
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Provider Mode</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {diagnostics.provider?.mode || (diagnostics.provider?.available ? 'Online' : 'Offline')}
              </p>
              <p className="text-[11px] text-slate-500">
                Circuit: {diagnostics.provider?.circuit_state || 'closed'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Runs Sampled</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">{diagnostics.totals.runs_sampled}</p>
              <p className="text-[11px] text-slate-500">Tool logs: {diagnostics.totals.tool_executions}</p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Average Latency</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {diagnostics.totals.avg_latency_ms !== null ? `${diagnostics.totals.avg_latency_ms} ms` : '—'}
              </p>
            </div>
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] text-slate-500">Tokens / Est. Cost</p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {diagnostics.totals.total_tokens} · ${diagnostics.totals.estimated_cost}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
