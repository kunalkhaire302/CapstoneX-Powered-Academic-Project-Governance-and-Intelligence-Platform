'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Clock,
  LayoutDashboard,
  ListTodo,
  MessageSquareText,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import api from '@/lib/api';
import { ActionCenterTab } from './ActionCenterTab';
import { AIChatTab } from './AIChatTab';
import { HistoryAndMemoryTab } from './HistoryAndMemoryTab';
import { ProjectContextPanel } from './ProjectContextPanel';
import { ProjectOverviewTab } from './ProjectOverviewTab';
import { WorkflowsTab } from './WorkflowsTab';
import type {
  ActionProposal,
  AgentDef,
  AgentRun,
  DiagnosticsData,
  Group,
  MemoryItem,
  ProactiveAlert,
  ProjectContextSnapshot,
  Role,
  ServiceStatus,
  WorkflowDef,
  WorkspaceTab,
} from './types';

export function AgentTeamWorkspace({ role }: { role: Role }) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [groups, setGroups] = useState<Group[]>([]);
  const [groupId, setGroupId] = useState('');
  const [workflows, setWorkflows] = useState<WorkflowDef[]>([]);
  const [agents, setAgents] = useState<AgentDef[]>([]);
  const [selectedWorkflow, setSelectedWorkflow] = useState('proposal_review');
  const [status, setStatus] = useState<ServiceStatus>({ available: true });
  const [snapshot, setSnapshot] = useState<ProjectContextSnapshot | null>(null);
  const [alerts, setAlerts] = useState<ProactiveAlert[]>([]);
  const [actions, setActions] = useState<ActionProposal[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null);
  const [memory, setMemory] = useState<MemoryItem[]>([]);
  const [diagnostics, setDiagnostics] = useState<DiagnosticsData | null>(null);
  const [loadingContext, setLoadingContext] = useState(false);
  const [extraNotes, setExtraNotes] = useState('');
  const [extraSources, setExtraSources] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState<string | undefined>(undefined);

  // Initial load: groups + catalog + AI provider status
  useEffect(() => {
    const init = async () => {
      try {
        const [groupRes, catalogRes, statusRes] = await Promise.all([
          api.get('/groups'),
          api.get('/agent-team/catalog'),
          api.get('/agent-team/status?detailed=1').catch(() => ({ data: { data: { available: false } } })),
        ]);
        const groupList: Group[] = groupRes.data.data || [];
        setGroups(groupList);
        if (groupList[0]?.id) setGroupId(groupList[0].id);

        setAgents(catalogRes.data.data || []);
        const wfList: WorkflowDef[] = catalogRes.data.workflows || [];
        setWorkflows(wfList);
        if (wfList[0]?.key) setSelectedWorkflow(wfList[0].key);
        setStatus(statusRes.data.data || { available: false });
      } catch {
        toast.error('Failed to load AI Team workspace metadata.');
      }
    };
    init();
  }, []);

  const loadGroupWorkspace = useCallback(async () => {
    if (!groupId) return;
    setLoadingContext(true);
    try {
      const [ctxRes, runsRes, actionsRes, memRes] = await Promise.all([
        api.get(`/agent-team/projects/${groupId}/context`),
        api.get(`/agent-team/runs?group_id=${encodeURIComponent(groupId)}&limit=15`),
        api.get(`/agent-team/actions?group_id=${encodeURIComponent(groupId)}`),
        api.get(`/agent-team/memory?group_id=${encodeURIComponent(groupId)}`),
      ]);
      setSnapshot(ctxRes.data.data?.snapshot || null);
      setAlerts(ctxRes.data.data?.alerts || []);
      const loadedRuns: AgentRun[] = runsRes.data.data || [];
      setRuns(loadedRuns);
      setActions(actionsRes.data.data || []);
      setMemory(memRes.data.data || []);

      if (loadedRuns[0]?.id) {
        const detailRes = await api.get(`/agent-team/runs/${loadedRuns[0].id}`).catch(() => null);
        setActiveRun(detailRes?.data?.data || loadedRuns[0]);
      } else {
        setActiveRun(null);
      }

      if (role === 'admin') {
        const diagRes = await api.get('/agent-team/diagnostics').catch(() => null);
        if (diagRes?.data?.data) setDiagnostics(diagRes.data.data);
      }
    } catch {
      toast.error('Unable to sync verified project context.');
    } finally {
      setLoadingContext(false);
    }
  }, [groupId, role]);

  useEffect(() => {
    if (!groupId) return;
    const timer = setTimeout(() => {
      void loadGroupWorkspace();
    }, 0);
    return () => clearTimeout(timer);
  }, [groupId, loadGroupWorkspace]);

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      await api.post(`/agent-team/alerts/${alertId}/acknowledge`);
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status: 'acknowledged' } : a)));
      toast.success('Alert acknowledged.');
    } catch {
      toast.error('Failed to acknowledge alert.');
    }
  };

  const handleSelectRun = async (runId: string) => {
    try {
      const { data } = await api.get(`/agent-team/runs/${runId}`);
      setActiveRun(data.data);
      setActiveTab('workflows');
    } catch {
      toast.error('Failed to inspect run details.');
    }
  };

  const openActionsCount = actions.filter((a) => !['completed', 'dismissed', 'rejected'].includes(a.status || '')).length;

  const tabs: Array<{ key: WorkspaceTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'assistant', label: 'AI Assistant', icon: MessageSquareText },
    { key: 'workflows', label: 'Workflows', icon: Play },
    { key: 'actions', label: 'Action Center', icon: ListTodo, badge: openActionsCount },
    { key: 'history', label: 'History & Memory', icon: Clock },
  ];

  return (
    <DashboardLayout role={role} title="AI Project Partner">
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Clean Enterprise SaaS Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Bot className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">CapstoneX AI Project Partner</h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                  <Sparkles className="h-3 w-3 text-indigo-600" />
                  {status.available
                    ? status.mode === 'model_backed'
                      ? `AI Online · ${status.model || 'LLM'}`
                      : 'AI Online · Deterministic Checks'
                    : 'Deterministic DB Checks Mode'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Evidence-grounded project analysis, conversational assistance, and human-approved workflow actions.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-[220px]">
              <label className="sr-only" htmlFor="agent-group-select">
                Select Project Group
              </label>
              <select
                id="agent-group-select"
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              >
                {groups.length === 0 ? (
                  <option value="">No project groups available</option>
                ) : (
                  groups.map((grp) => (
                    <option key={grp.id} value={grp.id}>
                      {grp.name} {grp.department ? `(${grp.department})` : ''}
                    </option>
                  ))
                )}
              </select>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              <ShieldCheck className="h-4 w-4" />
              Human-in-the-loop ({role})
            </span>
          </div>
        </div>

        {/* Auto-Loaded Verified Database Context Panel */}
        <ProjectContextPanel
          snapshot={snapshot}
          loading={loadingContext}
          onRefresh={loadGroupWorkspace}
          extraNotes={extraNotes}
          onExtraNotesChange={setExtraNotes}
          extraSources={extraSources}
          onExtraSourcesChange={setExtraSources}
        />

        {/* Workspace Tab Navigation */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'overview' && (
          <ProjectOverviewTab
            role={role}
            snapshot={snapshot}
            alerts={alerts}
            actions={actions}
            onAcknowledgeAlert={handleAcknowledgeAlert}
            onQuickWorkflow={(wfKey) => {
              setSelectedWorkflow(wfKey);
              setActiveTab('workflows');
            }}
            onQuickQuestion={(question) => {
              setPendingQuestion(question);
              setActiveTab('assistant');
            }}
            onSwitchTab={setActiveTab}
          />
        )}

        {activeTab === 'assistant' && (
          <AIChatTab
            key={groupId || 'no-group'}
            role={role}
            groupId={groupId}
            initialPrompt={pendingQuestion}
            onConsumeInitialPrompt={() => setPendingQuestion(undefined)}
            onSwitchTab={setActiveTab}
            onActionsUpdated={loadGroupWorkspace}
          />
        )}

        {activeTab === 'workflows' && (
          <WorkflowsTab
            role={role}
            groupId={groupId}
            workflows={workflows}
            agents={agents}
            selectedWorkflow={selectedWorkflow}
            onSelectWorkflow={setSelectedWorkflow}
            activeRun={activeRun}
            onRunUpdated={setActiveRun}
            extraNotes={extraNotes}
            extraSources={extraSources}
            onRefreshAll={loadGroupWorkspace}
            onSwitchTab={setActiveTab}
          />
        )}

        {activeTab === 'actions' && (
          <ActionCenterTab role={role} actions={actions} onRefresh={loadGroupWorkspace} />
        )}

        {activeTab === 'history' && (
          <HistoryAndMemoryTab
            role={role}
            runs={runs}
            memory={memory}
            diagnostics={diagnostics}
            onSelectRun={handleSelectRun}
            onRefresh={loadGroupWorkspace}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

export default AgentTeamWorkspace;
