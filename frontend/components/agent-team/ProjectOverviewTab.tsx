'use client';

import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileWarning,
  ListChecks,
  MessageSquare,
  Play,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { ActionProposal, ProactiveAlert, ProjectContextSnapshot, Role, WorkspaceTab } from './types';

interface Props {
  role: Role;
  snapshot: ProjectContextSnapshot | null;
  alerts: ProactiveAlert[];
  actions: ActionProposal[];
  onAcknowledgeAlert: (id: string) => void;
  onQuickWorkflow: (workflowKey: string) => void;
  onQuickQuestion: (question: string) => void;
  onSwitchTab: (tab: WorkspaceTab) => void;
}

const ROLE_QUICK_TASKS: Record<Role, Array<{ title: string; subtitle: string; workflow: string }>> = {
  student: [
    {
      title: 'Check proposal readiness',
      subtitle: 'Audit requirements, technical feasibility, and missing artifacts.',
      workflow: 'proposal_review',
    },
    {
      title: 'Plan upcoming milestones',
      subtitle: 'Turn overdue weeks and deadlines into concrete team tasks.',
      workflow: 'project_planning',
    },
    {
      title: 'Prepare for mentor viva',
      subtitle: 'Generate review readiness checks and expected evaluation questions.',
      workflow: 'review_preparation',
    },
  ],
  mentor: [
    {
      title: 'Complete project health review',
      subtitle: 'Cross-check scope, weekly logbooks, architecture, and risk signals.',
      workflow: 'complete_health_review',
    },
    {
      title: 'Draft mentor review feedback',
      subtitle: 'Prepare evidence-cited review notes and talking points for approval.',
      workflow: 'mentor_feedback_drafting',
    },
    {
      title: 'Diagnose blockers & risk drivers',
      subtitle: 'Inspect missed deadlines, unassigned work, and risk score factors.',
      workflow: 'risk_analysis',
    },
  ],
  admin: [
    {
      title: 'Institution governance & risk check',
      subtitle: 'Review project blockers, missing mentors, and submission compliance.',
      workflow: 'complete_health_review',
    },
    {
      title: 'Academic rubric alignment audit',
      subtitle: 'Verify recorded evaluations and evidence completeness before finals.',
      workflow: 'rubric_coverage_review',
    },
    {
      title: 'Final submission readiness',
      subtitle: 'Inspect documentation completeness and unresolved action gates.',
      workflow: 'final_submission_readiness',
    },
  ],
};

export function ProjectOverviewTab({
  role,
  snapshot,
  alerts,
  actions,
  onAcknowledgeAlert,
  onQuickWorkflow,
  onQuickQuestion,
  onSwitchTab,
}: Props) {
  const db = snapshot?.verified_db;
  const openActions = actions.filter((a) => !['completed', 'dismissed', 'rejected', 'stale'].includes(a.status || ''));
  const awaitingApproval = actions.filter((a) => a.status === 'awaiting_approval');
  const activeAlerts = alerts.filter((a) => !['acknowledged', 'resolved'].includes(a.status || ''));
  const approvedTopic = db?.topics.find((t) => t.status === 'approved');
  const latestRisk = db?.risk_scores?.[0];

  return (
    <div className="space-y-6">
      {/* Executive Role Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Topic & Scope</span>
            <Compass className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-slate-900">
            {approvedTopic ? approvedTopic.title : db ? `${db.topics.length} submitted (pending)` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {approvedTopic ? 'Approved in governance DB' : 'Requires topic submission & approval'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Weekly Logbooks</span>
            <ClipboardList className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {db ? db.logbooks_summary.total_submitted : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {db
              ? `${db.logbooks_summary.approved_count} approved · ${db.logbooks_summary.feedback_count} feedback notes`
              : 'Waiting for project selection'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Schedule & Risk</span>
            <ShieldAlert className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {db ? `${db.deadlines.overdue_weeks.length} overdue` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {latestRisk ? `Latest risk engine: ${latestRisk.risk_level} (${latestRisk.score})` : 'No computed risk score yet'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Action Center</span>
            <ListChecks className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{openActions.length}</p>
          <p className="mt-1 text-xs text-slate-500">
            {awaitingApproval.length} awaiting mentor/admin approval
          </p>
        </div>
      </div>

      {/* Main Grid: Proactive Alerts + Quick Workflows */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Bell className="h-4 w-4 text-indigo-600" />
                Proactive Governance Alerts ({activeAlerts.length})
              </h2>
              <button
                type="button"
                onClick={() => onQuickQuestion('Explain the highest priority alerts and what we should fix first.')}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Ask AI Partner about alerts
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {activeAlerts.length === 0 ? (
                <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>No active risk or missed-deadline alerts for this project group.</span>
                </div>
              ) : (
                activeAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3 ${
                      alert.severity === 'critical'
                        ? 'border-red-200 bg-red-50/60'
                        : 'border-amber-200 bg-amber-50/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className={`h-4 w-4 shrink-0 ${
                            alert.severity === 'critical' ? 'text-red-600' : 'text-amber-600'
                          }`}
                        />
                        <p className="text-xs font-semibold text-slate-900">{alert.title}</p>
                      </div>
                      <p className="text-xs text-slate-600">{alert.detail}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcknowledgeAlert(alert.id)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Acknowledge
                    </button>
                  </div>
                ))
              )}
            </div>

            {snapshot && snapshot.missing_information.length > 0 && (
              <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <FileWarning className="h-3.5 w-3.5 text-amber-600" />
                  Missing Evidence Detected ({snapshot.missing_information.length})
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                  {snapshot.missing_information.slice(0, 4).map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* Role-Tailored Quick Actions */}
        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Recommended Next Tasks ({role})
              </h2>
              <button
                type="button"
                onClick={() => onSwitchTab('workflows')}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                All workflows →
              </button>
            </div>
            <div className="mt-4 space-y-2.5">
              {ROLE_QUICK_TASKS[role].map((item) => (
                <button
                  key={item.workflow}
                  type="button"
                  onClick={() => onQuickWorkflow(item.workflow)}
                  className="group flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
                >
                  <div>
                    <p className="text-xs font-semibold text-slate-900 group-hover:text-indigo-700">{item.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>
                  </div>
                  <span className="ml-3 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-indigo-600 group-hover:text-white">
                    <Play className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Open Action Proposals</h2>
              <button
                type="button"
                onClick={() => onSwitchTab('actions')}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Open Action Center
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            {openActions.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Run a workflow or ask AI Assistant to generate trackable action proposals.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {openActions.slice(0, 3).map((act, idx) => (
                  <div key={act.id || idx} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-medium text-slate-900">{act.title}</p>
                      <span className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {act.priority}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">{act.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
