'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileCheck2,
  Loader2,
  Play,
  Printer,
  RefreshCcw,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { demoApi, demoSession } from '@/lib/demo';
import api, { apiBaseUrl, getAccessToken } from '@/lib/api';
import type { AgentDef, AgentRun, Role, WorkflowDef, WorkspaceTab } from './types';

interface Props {
  role: Role;
  groupId: string;
  workflows: WorkflowDef[];
  agents: AgentDef[];
  selectedWorkflow: string;
  onSelectWorkflow: (key: string) => void;
  activeRun: AgentRun | null;
  onRunUpdated: (run: AgentRun | null) => void;
  extraNotes: string;
  extraSources: string;
  onRefreshAll: () => void;
  onSwitchTab: (tab: WorkspaceTab) => void;
}

const CATEGORIES = ['all', 'planning', 'tracking', 'engineering', 'documentation', 'governance', 'evaluation', 'communication', 'comprehensive'];

function extractApiError(err: unknown, fallback: string) {
  const data = (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data;
  return data?.error || data?.message || fallback;
}

export function WorkflowsTab({
  role,
  groupId,
  workflows,
  agents,
  selectedWorkflow,
  onSelectWorkflow,
  activeRun,
  onRunUpdated,
  extraNotes,
  extraSources,
  onRefreshAll,
  onSwitchTab,
}: Props) {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [objectiveOverride, setObjectiveOverride] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [customAgents, setCustomAgents] = useState<string[]>([]);
  const [launching, setLaunching] = useState(false);
  const [showTeamDetails, setShowTeamDetails] = useState(false);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewing, setReviewing] = useState(false);

  const currentWf = workflows.find((w) => w.key === selectedWorkflow) || workflows[0];
  const visibleWorkflows = workflows.filter((wf) =>
    categoryFilter === 'all' ? true : wf.category === categoryFilter,
  );

  // Authenticated SSE stream + polling fallback while activeRun is queued/running
  useEffect(() => {
    if (!activeRun || !['queued', 'running'].includes(activeRun.status)) return;

    let cancelled = false;
    const controller = new AbortController();

    const startSse = async () => {
      try {
        if (demoSession() && !demoApi) return;
        const token = await getAccessToken();
        if (!token) return;
        const response = await fetch(`${demoSession() ? demoApi : apiBaseUrl}/agent-team/runs/${activeRun.id}/stream`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (!response.ok || !response.body) return;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split('\n\n');
          buffer = frames.pop() || '';
          for (const frame of frames) {
            const dataLine = frame.split('\n').find((l) => l.startsWith('data: '));
            if (!dataLine) continue;
            try {
              const payload = JSON.parse(dataLine.slice(6));
              if (payload.status && !['queued', 'running'].includes(payload.status)) {
                const { data } = await api.get(`/agent-team/runs/${activeRun.id}`);
                if (!cancelled) {
                  onRunUpdated(data.data);
                  onRefreshAll();
                }
                return;
              }
            } catch {
              // ignore malformed SSE heartbeat chunk
            }
          }
        }
      } catch {
        // SSE aborted or unavailable — polling fallback handles updates
      }
    };

    startSse();
    const timer = setInterval(async () => {
      try {
        const { data } = await api.get(`/agent-team/runs/${activeRun.id}`);
        if (!cancelled && data.data) {
          onRunUpdated(data.data);
          if (!['queued', 'running'].includes(data.data.status)) {
            onRefreshAll();
          }
        }
      } catch {
        // ignore transient polling failure
      }
    }, 2500);

    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [activeRun, onRefreshAll, onRunUpdated]);

  const handleLaunch = async () => {
    if (!groupId || launching) return;
    setLaunching(true);
    try {
      const parsedSources = extraSources
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [title, url] = line.split('|').map((s) => s.trim());
          return { title: title || 'Reference', url: url || undefined };
        });

      const context: Record<string, unknown> = {};
      if (extraNotes.trim()) context.proposal = extraNotes.trim();
      if (parsedSources.length) context.sources = parsedSources;

      const { data } = await api.post('/agent-team/runs', {
        group_id: groupId,
        workflow: selectedWorkflow,
        objective: objectiveOverride.trim() || currentWf?.defaultObjective || undefined,
        context,
        selected_agents: customAgents.length ? customAgents : undefined,
        idempotency_key: `${groupId}:${selectedWorkflow}:${Math.floor(Date.now() / 10000)}`,
      });
      onRunUpdated(data.data);
      toast.success(data.deduplicated ? 'Matched active run in progress.' : 'AI Team workflow queued.');
      onRefreshAll();
    } catch (err: unknown) {
      toast.error(extractApiError(err, 'Failed to start workflow.'));
    } finally {
      setLaunching(false);
    }
  };

  const handleRunControl = async (action: 'cancel' | 'retry') => {
    if (!activeRun) return;
    try {
      const { data } = await api.post(`/agent-team/runs/${activeRun.id}/${action}`);
      onRunUpdated(data.data);
      toast.success(action === 'cancel' ? 'Run cancelled.' : 'Retry queued.');
      onRefreshAll();
    } catch (err: unknown) {
      toast.error(extractApiError(err, `Failed to ${action} run.`));
    }
  };

  const handleReview = async (decision: 'approved' | 'revision_requested' | 'rejected') => {
    if (!activeRun || reviewing) return;
    setReviewing(true);
    try {
      const { data } = await api.post(`/agent-team/runs/${activeRun.id}/review`, {
        decision,
        comment: reviewComment.trim() || undefined,
      });
      onRunUpdated(data.data);
      toast.success(`Review decision saved (${decision.replaceAll('_', ' ')}).`);
      setReviewComment('');
      onRefreshAll();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save human review.';
      toast.error(msg);
    } finally {
      setReviewing(false);
    }
  };

  const handleExport = async (format: 'markdown' | 'csv' | 'json') => {
    if (!activeRun) return;
    try {
      const { data } = await api.get(`/agent-team/runs/${activeRun.id}/export?format=${format}`, {
        responseType: format === 'json' ? 'json' : 'text',
      });
      const content = format === 'json' ? JSON.stringify(data, null, 2) : String(data);
      const mime =
        format === 'csv'
          ? 'text/csv'
          : format === 'markdown'
          ? 'text/markdown'
          : 'application/json';
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `capstonex-${activeRun.workflow}-${activeRun.id.slice(0, 8)}.${
        format === 'markdown' ? 'md' : format
      }`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to export report.');
    }
  };

  const canReview = role === 'mentor' || role === 'admin';
  const report = activeRun?.final_report_json;
  const quality = activeRun?.quality_report_json;

  return (
    <div className="space-y-6">
      {/* Workflow Launcher */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">1. Choose Review Goal or Workflow</h2>
            <p className="text-xs text-slate-500">
              Verified project records load automatically from PostgreSQL. Select a goal and run.
            </p>
          </div>
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                  categoryFilter === cat
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleWorkflows.map((wf) => {
            const selected = wf.key === selectedWorkflow;
            return (
              <button
                key={wf.key}
                type="button"
                onClick={() => onSelectWorkflow(wf.key)}
                className={`rounded-xl border p-3.5 text-left transition ${
                  selected
                    ? 'border-indigo-500 bg-indigo-50/60 ring-1 ring-indigo-500'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">{wf.label}</p>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-500">
                    {wf.category}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">{wf.description}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-12">
          <div className="md:col-span-9">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              2. Focus / custom instructions (optional)
            </label>
            <input
              type="text"
              value={objectiveOverride}
              onChange={(e) => setObjectiveOverride(e.target.value)}
              placeholder={currentWf?.defaultObjective || 'Describe what the AI Team should focus on...'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-end gap-2 md:col-span-3">
            <button
              type="button"
              disabled={!groupId || launching}
              onClick={handleLaunch}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {launching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Run Analysis
            </button>
          </div>
        </div>

        <div className="mt-3">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Advanced Options (specialist selection override)
            {showAdvanced ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>

          {showAdvanced && (
            <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-slate-100 bg-slate-50 p-3">
              {agents.map((ag) => {
                const active = customAgents.includes(ag.key);
                return (
                  <button
                    key={ag.key}
                    type="button"
                    onClick={() =>
                      setCustomAgents((prev) =>
                        prev.includes(ag.key) ? prev.filter((k) => k !== ag.key) : [...prev, ag.key],
                      )
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {ag.name}
                  </button>
                );
              })}
              {customAgents.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCustomAgents([])}
                  className="text-xs font-medium text-slate-500 underline"
                >
                  Reset to workflow defaults
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Live Execution + Report */}
      {activeRun && (
        <div className="space-y-5">
          {/* Live Status & Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {activeRun.workflow.replaceAll('_', ' ')}
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                    {activeRun.status.replaceAll('_', ' ')}
                  </span>
                  {activeRun.model_mode && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {activeRun.model_mode.replaceAll('_', ' ')}
                    </span>
                  )}
                  {activeRun.is_stale && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-semibold text-amber-800">
                      Context updated since this run — consider re-running
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{activeRun.objective}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {['queued', 'running'].includes(activeRun.status) && (
                  <button
                    type="button"
                    onClick={() => handleRunControl('cancel')}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                )}
                {['failed', 'cancelled'].includes(activeRun.status) && (
                  <button
                    type="button"
                    onClick={() => handleRunControl('retry')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCcw className="h-3.5 w-3.5" />
                    Retry Run
                  </button>
                )}
                {report?.executive_summary && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleExport('markdown')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      MD
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExport('csv')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Print
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Live Progress Events */}
            {activeRun.events && activeRun.events.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {activeRun.events.map((ev) => (
                  <span
                    key={ev.id}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1 text-[11px] text-slate-600"
                  >
                    <Activity className="h-3 w-3 text-indigo-500" />
                    {ev.message}
                  </span>
                ))}
              </div>
            )}

            {activeRun.error_message && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {activeRun.error_message}
              </div>
            )}
          </div>

          {/* Executive Report */}
          {report?.executive_summary && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileCheck2 className="h-4 w-4 text-indigo-600" />
                  Executive Decision Brief
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {quality && (
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                      Evidence coverage: {Math.round((quality.evidence_coverage || 0) * 100)}%
                    </span>
                  )}
                  <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold uppercase text-amber-800">
                    {report.decision?.replaceAll('_', ' ') || 'pending review'}
                  </span>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-700">{report.executive_summary}</p>

              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-red-100 bg-red-50/40 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-red-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Needs Attention & Risks ({report.risks?.length || 0})
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {(report.risks || []).slice(0, 6).map((risk, idx) => (
                      <li key={idx}>{risk}</li>
                    ))}
                    {(!report.risks || report.risks.length === 0) && <li>No high-severity risks flagged.</li>}
                  </ul>
                </div>

                <div className="rounded-lg border border-emerald-100 bg-emerald-50/40 p-3.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verified Strengths ({report.strengths?.length || 0})
                  </p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {(report.strengths || []).slice(0, 6).map((str, idx) => (
                      <li key={idx}>{str}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {report.missing_evidence && report.missing_evidence.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                  <p className="text-xs font-semibold text-amber-900">Missing Verification Evidence</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-amber-800">
                    {report.missing_evidence.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.recommended_actions && report.recommended_actions.length > 0 && (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-900">
                      Recommended Action Proposals ({report.recommended_actions.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => onSwitchTab('actions')}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Manage in Action Center →
                    </button>
                  </div>
                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                    {report.recommended_actions.slice(0, 4).map((act, idx) => (
                      <div key={idx} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-800">{act.title}</span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                            {act.priority}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">{act.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Human Approval Gate */}
              {canReview && activeRun.status === 'awaiting_approval' && (
                <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-indigo-900">
                    <ShieldCheck className="h-4 w-4 text-indigo-600" />
                    Faculty Mentor / Admin Review Gate
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Optional human review note recorded in audit log..."
                      className="min-w-[240px] flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => handleReview('approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Run
                    </button>
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => handleReview('revision_requested')}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-50"
                    >
                      Request Revision
                    </button>
                    <button
                      type="button"
                      disabled={reviewing}
                      onClick={() => handleReview('rejected')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              )}

              {/* Collapsible AI Team Specialist Details */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowTeamDetails((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-indigo-700"
                >
                  {showTeamDetails ? 'Hide AI Team Specialist Details' : 'Show AI Team Specialist Details'}
                  {showTeamDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {showTeamDetails && (
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {activeRun.tasks.map((task) => (
                      <div key={task.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{task.agent_name}</span>
                          <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium uppercase text-slate-600">
                            {task.status} {task.latency_ms ? `· ${task.latency_ms}ms` : ''}
                          </span>
                        </div>
                        {task.result_json?.summary ? (
                          <p className="mt-1.5 text-xs text-slate-600">{task.result_json.summary}</p>
                        ) : (
                          <p className="mt-1.5 text-xs text-slate-400">{task.error_message || task.objective}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
