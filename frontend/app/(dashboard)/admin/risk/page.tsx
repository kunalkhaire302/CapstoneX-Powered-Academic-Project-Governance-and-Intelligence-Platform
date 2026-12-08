'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ClipboardPlus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import PageHeader from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/Badge';
import { ErrorState, Alert } from '@/components/ui/Feedback';
import {
  DetailDrawer,
  EvidencePanel,
  FilterBar,
  MetricCard,
  PageToolbar,
  Pagination,
  SearchInput,
  SeverityBadge,
} from '@/components/ui/SaasPrimitives';
import api from '@/lib/api';
import { useCurrentUser } from '@/lib/hooks';

interface RiskGroupRow {
  group_id: string;
  group_name: string;
  department: string;
  status: string;
  mentor?: { id: string; name: string } | null;
  risk_level: 'high' | 'medium' | 'low' | 'unassessed';
  risk_score: number | null;
  score_semantics?: string | null;
  assessment_method?: string | null;
  model_version?: string | null;
  primary_reason: string;
  last_assessed_at?: string | null;
  open_interventions_count: number;
  latest_intervention?: {
    id: string;
    status: string;
    title: string;
    follow_up_date?: string | null;
    assignee?: { id: string; name: string } | null;
  } | null;
}

interface RiskSummary {
  total_active_groups: number;
  high: number;
  medium: number;
  low: number;
  unassessed: number;
  assessed_coverage_pct: number;
}

interface GroupRiskDetail {
  group: { id: string; name: string; department: string; status: string; mentor?: { id: string; name: string; email?: string } | null };
  latest_assessment: {
    id: string;
    label: string;
    score: number;
    assessment_method?: string;
    score_semantics?: string;
    model_version?: string;
    summary?: string;
    contributing_factors_json?: Array<{ factor: string; severity: string; detail: string }>;
    missing_information_json?: string[];
    predicted_at: string;
  } | null;
  is_stale: boolean;
  live_indicators: {
    factors: Array<{ factor: string; severity: string; detail: string }>;
    missingInfo: string[];
    counts: Record<string, unknown>;
  };
  assessment_history: Array<{
    id: string;
    label: string;
    score: number;
    assessment_method?: string;
    model_version?: string;
    summary?: string;
    predicted_at: string;
  }>;
  interventions: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    notes?: string | null;
    follow_up_date?: string | null;
    outcome_notes?: string | null;
    created_at: string;
    assignee?: { id: string; name: string; role: string } | null;
  }>;
  available_assignees: Array<{ id: string; name: string; role: string }>;
}

export default function AdminRiskPage() {
  const user = useCurrentUser();
  const searchParams = useSearchParams();

  const [rows, setRows] = useState<RiskGroupRow[]>([]);
  const [summary, setSummary] = useState<RiskSummary | null>(null);
  const [departments, setDepartments] = useState<string[]>([]);
  const [mentors, setMentors] = useState<Array<{ id: string; name: string }>>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState(searchParams.get('risk_level') || '');
  const [deptFilter, setDeptFilter] = useState(searchParams.get('department') || '');
  const [mentorFilter, setMentorFilter] = useState('');
  const [interventionFilter, setInterventionFilter] = useState('');
  const [sortBy, setSortBy] = useState<'priority' | 'name'>('priority');
  const [showMethodInfo, setShowMethodInfo] = useState(false);

  // Detail Drawer + Intervention Form
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [detail, setDetail] = useState<GroupRiskDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [assessingId, setAssessingId] = useState<string | null>(null);

  const [invTitle, setInvTitle] = useState('Schedule Mentor Intervention & Milestone Check-In');
  const [invPriority, setInvPriority] = useState<'medium' | 'high' | 'critical'>('high');
  const [invAssignee, setInvAssignee] = useState('');
  const [invDate, setInvDate] = useState('');
  const [invNotes, setInvNotes] = useState('');
  const [savingInv, setSavingInv] = useState(false);

  const loadCenter = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string | number> = { page, limit: 20, sortBy };
      if (search.trim()) params.search = search.trim();
      if (riskFilter) params.risk_level = riskFilter;
      if (deptFilter) params.department = deptFilter;
      if (mentorFilter) params.mentor_id = mentorFilter;
      if (interventionFilter) params.intervention_status = interventionFilter;

      const res = await api.get('/ai/risk/center', { params });
      setRows(res.data.data || []);
      setTotal(res.data.pagination?.total ?? 0);
      setSummary(res.data.summary || null);
      setDepartments(res.data.filterOptions?.departments || []);
      setMentors(res.data.filterOptions?.mentors || []);
      setLastSyncedAt(res.data.retrievedAt || new Date().toISOString());
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Risk Center data could not be loaded.';
      setError(msg);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [deptFilter, interventionFilter, mentorFilter, page, riskFilter, search, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCenter();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadCenter]);

  const openDetailDrawer = async (groupId: string) => {
    setSelectedGroupId(groupId);
    setLoadingDetail(true);
    try {
      const res = await api.get(`/ai/risk/groups/${groupId}`);
      const payload: GroupRiskDetail = res.data.data;
      setDetail(payload);
      setInvAssignee(payload.group.mentor?.id || payload.available_assignees[0]?.id || '');
    } catch {
      toast.error('Failed to load group risk profile.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleAssessGroup = async (groupId: string, force = true) => {
    setAssessingId(groupId);
    try {
      const res = await api.post(`/ai/risk/groups/${groupId}/assess`, { force });
      toast.success(res.data.message || 'Risk assessment refreshed.');
      void loadCenter();
      if (selectedGroupId === groupId) {
        void openDetailDrawer(groupId);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to compute risk assessment.';
      toast.error(msg);
    } finally {
      setAssessingId(null);
    }
  };

  const handleCreateIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId || savingInv) return;
    setSavingInv(true);
    try {
      await api.post('/ai/risk/interventions', {
        group_id: selectedGroupId,
        title: invTitle.trim(),
        priority: invPriority,
        assigned_to: invAssignee || undefined,
        follow_up_date: invDate || undefined,
        notes: invNotes.trim() || undefined,
      });
      toast.success('Intervention plan recorded and audited.');
      setInvNotes('');
      void loadCenter();
      void openDetailDrawer(selectedGroupId);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not create intervention.';
      toast.error(msg);
    } finally {
      setSavingInv(false);
    }
  };

  const handleTransitionIntervention = async (id: string, status: string) => {
    try {
      await api.patch(`/ai/risk/interventions/${id}`, { status });
      toast.success(`Intervention updated (${status.replaceAll('_', ' ')}).`);
      void loadCenter();
      if (selectedGroupId) void openDetailDrawer(selectedGroupId);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not update intervention status.';
      toast.error(msg);
    }
  };

  const hasFilters = Boolean(search || riskFilter || deptFilter || mentorFilter || interventionFilter);

  return (
    <DashboardLayout role="admin" title="Project Risk Center" userName={user?.name || 'Admin'}>
      <PageToolbar
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Project Risk Center' }]}
        lastUpdated={lastSyncedAt}
        loading={loading}
        onRefresh={loadCenter}
        actions={
          <button
            type="button"
            onClick={() => setShowMethodInfo((p) => !p)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {showMethodInfo ? 'Hide Methodology' : 'Assessment Methodology'}
          </button>
        }
      />

      <PageHeader
        title="Project Risk Center"
        description="Identify struggling capstone projects, verify evidence drivers, and coordinate faculty interventions."
        badge={
          summary ? (
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              Coverage: {summary.assessed_coverage_pct}% assessed
            </span>
          ) : null
        }
      />

      {showMethodInfo && (
        <div className="mb-6">
          <Alert title="Experimental Decision-Support Notice & Score Semantics" tone="info">
            Deterministic checks inspect missing mentor assignments, unapproved topics, and overdue weekly deadlines. When ML prediction runs, <strong>Risk Index (0–100%)</strong> increases monotonically with adverse-outcome indicators; this is distinct from statistical confidence and never modifies academic grades or eligibility automatically. Unassessed projects remain explicitly labeled <strong>Not Assessed</strong>.
          </Alert>
        </div>
      )}

      {/* 4 Mutually Exclusive Summary Cards */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="High Risk"
          value={summary?.high}
          subtitle="Immediate intervention priority"
          tone="danger"
          icon={<ShieldAlert className="h-4 w-4" />}
          loading={loading}
          onClick={() => {
            setRiskFilter(riskFilter === 'high' ? '' : 'high');
            setPage(1);
          }}
        />
        <MetricCard
          label="Needs Monitoring"
          value={summary?.medium}
          subtitle="Watchlist milestones & cadence"
          tone="warning"
          icon={<AlertTriangle className="h-4 w-4" />}
          loading={loading}
          onClick={() => {
            setRiskFilter(riskFilter === 'medium' ? '' : 'medium');
            setPage(1);
          }}
        />
        <MetricCard
          label="On Track"
          value={summary?.low}
          subtitle="Assessed without severe blockers"
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4" />}
          loading={loading}
          onClick={() => {
            setRiskFilter(riskFilter === 'low' ? '' : 'low');
            setPage(1);
          }}
        />
        <MetricCard
          label="Not Assessed"
          value={summary?.unassessed}
          subtitle="Never grouped as low risk"
          tone="neutral"
          icon={<Activity className="h-4 w-4" />}
          loading={loading}
          onClick={() => {
            setRiskFilter(riskFilter === 'unassessed' ? '' : 'unassessed');
            setPage(1);
          }}
        />
      </div>

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setRiskFilter('');
          setDeptFilter('');
          setMentorFilter('');
          setInterventionFilter('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search project or group name..."
          className="min-w-[200px] flex-1"
        />
        <select
          aria-label="Filter by risk level"
          value={riskFilter}
          onChange={(e) => {
            setRiskFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Risk States</option>
          <option value="high">High Risk</option>
          <option value="medium">Needs Monitoring</option>
          <option value="unassessed">Not Assessed</option>
          <option value="low">On Track</option>
        </select>
        <select
          aria-label="Filter by department"
          value={deptFilter}
          onChange={(e) => {
            setDeptFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
        <select
          aria-label="Filter by mentor"
          value={mentorFilter}
          onChange={(e) => {
            setMentorFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Mentors</option>
          {mentors.map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <select
          aria-label="Filter by intervention status"
          value={interventionFilter}
          onChange={(e) => {
            setInterventionFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Intervention States</option>
          <option value="active">Active Intervention</option>
          <option value="none">No Active Intervention</option>
          <option value="acknowledged">Acknowledged</option>
          <option value="in_progress">In Progress</option>
        </select>
        <select
          aria-label="Sort projects"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'priority' | 'name')}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="priority">Sort: Highest Priority First</option>
          <option value="name">Sort: Project Name (A–Z)</option>
        </select>
      </FilterBar>

      {error ? (
        <ErrorState title="Project Risk Center unavailable" description={error} onRetry={loadCenter} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Project / Group</th>
                <th className="px-4 py-3 font-semibold">Risk State</th>
                <th className="px-4 py-3 font-semibold">Primary Risk Reason</th>
                <th className="px-4 py-3 font-semibold">Department & Mentor</th>
                <th className="px-4 py-3 font-semibold">Last Assessed</th>
                <th className="px-4 py-3 font-semibold">Intervention</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">Loading project risk center...</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No active project groups match the selected filters.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.group_id}
                    onClick={() => void openDetailDrawer(row.group_id)}
                    className="cursor-pointer hover:bg-slate-50/70"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{row.group_name}</p>
                      <p className="text-[11px] text-slate-400">{row.status.replaceAll('_', ' ')}</p>
                    </td>
                    <td className="px-4 py-3">
                      <SeverityBadge level={row.risk_level === 'unassessed' ? 'unknown' : row.risk_level} />
                      {row.risk_score !== null && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Index: {Math.round(row.risk_score * 100)}%
                        </p>
                      )}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-slate-700">{row.primary_reason}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-800">{row.department}</p>
                      <p className="text-[11px] text-slate-500">{row.mentor?.name || 'Mentor unassigned'}</p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                      {row.last_assessed_at ? new Date(row.last_assessed_at).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="px-4 py-3">
                      {row.latest_intervention ? (
                        <div>
                          <StatusBadge status={row.latest_intervention.status} />
                          {row.latest_intervention.assignee && (
                            <p className="mt-0.5 text-[11px] text-slate-500">{row.latest_intervention.assignee.name}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">None open</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={assessingId === row.group_id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleAssessGroup(row.group_id, true);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        <RefreshCw className={`h-3 w-3 ${assessingId === row.group_id ? 'animate-spin' : ''}`} />
                        {row.risk_level === 'unassessed' ? 'Assess' : 'Reassess'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} total={total} limit={20} onPageChange={setPage} />

      {/* Risk Detail & Intervention Drawer */}
      <DetailDrawer
        open={Boolean(selectedGroupId)}
        onClose={() => setSelectedGroupId(null)}
        title={detail?.group.name || 'Project Risk Profile'}
        subtitle={detail ? `${detail.group.department} · Mentor: ${detail.group.mentor?.name || 'Unassigned'}` : ''}
      >
        {loadingDetail || !detail ? (
          <div className="py-12 text-center text-xs text-slate-500">Loading assessment history and evidence...</div>
        ) : (
          <div className="space-y-6 text-xs">
            {detail.is_stale && (
              <Alert title="Assessment is stale" tone="warning">
                Project records changed since the last saved risk score. Trigger a reassessment to update indicators.
              </Alert>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <SeverityBadge
                    level={detail.latest_assessment ? (detail.latest_assessment.label as 'low' | 'medium' | 'high') : 'unknown'}
                  />
                  {detail.latest_assessment && (
                    <span className="font-mono text-[11px] text-slate-500">
                      Method: {detail.latest_assessment.assessment_method || 'deterministic'}
                    </span>
                  )}
                </div>
                <p className="mt-2 leading-relaxed text-slate-700">
                  {detail.latest_assessment?.summary || 'No formal persisted risk score yet; live indicators appear below.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={assessingId === detail.group.id}
                  onClick={() => handleAssessGroup(detail.group.id, true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 font-semibold text-white hover:bg-brand-hover"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${assessingId === detail.group.id ? 'animate-spin' : ''}`} />
                  Refresh Assessment
                </button>
                <Link
                  href="/admin/ai-team"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Bot className="h-3.5 w-3.5" />
                  Analyse in AI Team
                </Link>
              </div>
            </div>

            <EvidencePanel
              items={detail.live_indicators.factors.map((f, i) => ({
                id: `f-${i}`,
                title: `[${f.severity.toUpperCase()}] ${f.factor}`,
                detail: f.detail,
              }))}
              missingInfo={detail.live_indicators.missingInfo}
            />

            {/* Intervention Creation Form */}
            <form onSubmit={handleCreateIntervention} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                <ClipboardPlus className="h-4 w-4 text-brand" />
                Record New Intervention Plan
              </h3>
              <input
                type="text"
                required
                value={invTitle}
                onChange={(e) => setInvTitle(e.target.value)}
                placeholder="Intervention action title..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
              />
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  aria-label="Intervention priority"
                  value={invPriority}
                  onChange={(e) => setInvPriority(e.target.value as 'medium' | 'high' | 'critical')}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-700"
                >
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="critical">Critical</option>
                </select>
                <select
                  aria-label="Assign responsible person"
                  value={invAssignee}
                  onChange={(e) => setInvAssignee(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-700"
                >
                  {detail.available_assignees.map((a) => (
                    <option key={a.id} value={a.id}>{a.name} ({a.role})</option>
                  ))}
                </select>
                <div className="relative flex items-center">
                  <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="date"
                    aria-label="Follow-up date"
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 py-2 pl-8 pr-2 text-xs text-slate-700"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={invNotes}
                onChange={(e) => setInvNotes(e.target.value)}
                placeholder="Support steps, expected deliverable, or blocker context..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
              />
              <button
                type="submit"
                disabled={savingInv}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingInv ? 'Saving...' : 'Create Intervention Plan'}
              </button>
            </form>

            {/* Recorded Interventions */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900">Interventions ({detail.interventions.length})</h3>
              {detail.interventions.length === 0 ? (
                <p className="text-slate-500">No interventions created for this group yet.</p>
              ) : (
                detail.interventions.map((inv) => (
                  <div key={inv.id} className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{inv.title}</span>
                      <StatusBadge status={inv.status} />
                    </div>
                    <p className="mt-1 text-slate-600">{inv.notes || 'No notes recorded.'}</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Owner: {inv.assignee?.name || 'Unassigned'}
                      {inv.follow_up_date && ` · Follow-up: ${new Date(inv.follow_up_date).toLocaleDateString()}`}
                    </p>
                    {inv.status !== 'resolved' && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {inv.status === 'open' && (
                          <button
                            type="button"
                            onClick={() => handleTransitionIntervention(inv.id, 'acknowledged')}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium hover:bg-slate-50"
                          >
                            Acknowledge
                          </button>
                        )}
                        {inv.status !== 'in_progress' && (
                          <button
                            type="button"
                            onClick={() => handleTransitionIntervention(inv.id, 'in_progress')}
                            className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                          >
                            Mark In Progress
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleTransitionIntervention(inv.id, 'resolved')}
                          className="rounded bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTransitionIntervention(inv.id, 'reassess_requested')}
                          className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium hover:bg-slate-50"
                        >
                          Reassess Group
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Assessment History Timeline */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-900">Assessment History ({detail.assessment_history.length})</h3>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {detail.assessment_history.map((h) => (
                  <div key={h.id} className="flex items-center justify-between px-3.5 py-2.5">
                    <div>
                      <span className="font-semibold capitalize text-slate-900">{h.label}</span>
                      <span className="ml-2 text-slate-500">({Math.round(h.score * 100)}%)</span>
                      <p className="text-[11px] text-slate-500">{h.summary || h.model_version || 'Stored assessment'}</p>
                    </div>
                    <span className="text-[11px] text-slate-400">{new Date(h.predicted_at).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>
    </DashboardLayout>
  );
}
