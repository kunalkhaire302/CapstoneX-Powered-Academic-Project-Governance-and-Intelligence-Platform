'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Building2,
  Cpu,
  FolderGit2,
  Info,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DashboardLayout from '@/components/layout/DashboardLayout';
import PageHeader from '@/components/ui/PageHeader';
import { ErrorState } from '@/components/ui/Feedback';
import {
  ChartContainer,
  DetailDrawer,
  ExportMenu,
  FilterBar,
  MetricCard,
  PageToolbar,
} from '@/components/ui/SaasPrimitives';
import api from '@/lib/api';
import { useCurrentUser } from '@/lib/hooks';
import { downloadJson, downloadSafeCsv } from '@/lib/csvExport';

interface AnalyticsPayload {
  generatedAt: string;
  filterOptions: {
    departments: string[];
    statuses: string[];
    mentors: Array<{ id: string; name: string }>;
  };
  overview: {
    activeUsers: number | null;
    totalGroups: number | null;
    activeGroups: number | null;
    topicsSubmitted: number | null;
    totalLogbooks: number | null;
    totalEvaluations: number | null;
    pendingReviews: number | null;
    onTimeSubmissionRate: number | null;
    highRiskGroups: number | null;
  };
  usersByRole: Array<{ role: string; count: number | string }>;
  groupsByStatus: Array<{ status: string; count: number }>;
  topicsByStatus: Array<{ status: string; count: number }>;
  weeklyLogbookTrend: Array<{ week: string; week_number: number; total: number; on_time: number; late: number }>;
  departmentPerformance: Array<{
    department: string;
    totalGroups: number;
    activeGroups: number;
    approvedTopics: number;
    logbooksSubmitted: number;
    evaluationsCount: number;
    highRiskCount: number;
  }>;
  mentorWorkload: Array<{ id: string; name: string; department: string; assigned_groups: number }>;
  aiOperations: {
    totalRuns: number;
    successfulRuns: number;
    failedRuns: number;
    deterministicFallbackRuns: number;
    avgLatencyMs: number | null;
    avgEvidenceCoverage: number | null;
    predictiveAccuracyNote: string;
  };
  metricDictionary: Array<{ key: string; label: string; definition: string; source: string }>;
}

const CHART_COLORS = ['#2563EB', '#059669', '#D97706', '#DC2626', '#7C3AED', '#475569'];

export default function AdminAnalyticsPage() {
  const user = useCurrentUser();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [department, setDepartment] = useState(searchParams.get('department') || '');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [mentorId, setMentorId] = useState(searchParams.get('mentor_id') || '');
  const [fromDate, setFromDate] = useState(searchParams.get('from_date') || '');
  const [toDate, setToDate] = useState(searchParams.get('to_date') || '');

  const [activeTab, setActiveTab] = useState<'overview' | 'progress' | 'departments' | 'ai'>('overview');
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDept, setSelectedDept] = useState<AnalyticsPayload['departmentPerformance'][0] | null>(null);
  const [showDefinitions, setShowDefinitions] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {};
      if (department) params.department = department;
      if (statusFilter) params.status = statusFilter;
      if (mentorId) params.mentor_id = mentorId;
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;
      const res = await api.get('/analytics/system', { params });
      setData(res.data);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Academic analytics could not be retrieved.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [department, fromDate, mentorId, statusFilter, toDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAnalytics();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAnalytics]);

  const handleExportCsv = () => {
    if (!data) return;
    downloadSafeCsv(
      `capstonex-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Department', 'Total Groups', 'Active Groups', 'Approved Topics', 'Logbooks Submitted', 'Evaluations', 'High Risk Groups'],
      data.departmentPerformance.map((d) => [
        d.department,
        d.totalGroups,
        d.activeGroups,
        d.approvedTopics,
        d.logbooksSubmitted,
        d.evaluationsCount,
        d.highRiskCount,
      ]),
    );
  };

  const groupsChartData = (data?.groupsByStatus || []).map((g, idx) => ({
    name: g.status.replaceAll('_', ' '),
    count: Number(g.count || 0),
    fill: CHART_COLORS[idx % CHART_COLORS.length],
  }));

  const topicsChartData = (data?.topicsByStatus || []).map((t, idx) => ({
    name: t.status.replaceAll('_', ' '),
    count: Number(t.count || 0),
    fill: CHART_COLORS[idx % CHART_COLORS.length],
  }));

  const hasFilters = Boolean(department || statusFilter || mentorId || fromDate || toDate);

  return (
    <DashboardLayout role="admin" title="Academic Analytics" userName={user?.name || 'Admin'}>
      <PageToolbar
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Academic Analytics' }]}
        lastUpdated={data?.generatedAt || null}
        loading={loading}
        onRefresh={loadAnalytics}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDefinitions(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Info className="h-3.5 w-3.5" />
              Metric Definitions
            </button>
            <ExportMenu
              disabled={!data}
              onExportCsv={handleExportCsv}
              onExportJson={() => data && downloadJson('capstonex-analytics.json', data)}
            />
          </div>
        }
      />

      <PageHeader
        title="Academic Analytics"
        description="Track project lifecycle velocity, submission compliance, departmental bottlenecks, and operational AI reliability."
      />

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setDepartment('');
          setStatusFilter('');
          setMentorId('');
          setFromDate('');
          setToDate('');
        }}
      >
        <select
          aria-label="Filter by department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Departments</option>
          {(data?.filterOptions?.departments || []).map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>

        <select
          aria-label="Filter by project status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Project Statuses</option>
          {(data?.filterOptions?.statuses || []).map((s) => (
            <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>
          ))}
        </select>

        <select
          aria-label="Filter by mentor"
          value={mentorId}
          onChange={(e) => setMentorId(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Mentors</option>
          {(data?.filterOptions?.mentors || []).map((m) => (
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>

        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        />
        <span className="text-xs text-slate-400">to</span>
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        />
      </FilterBar>

      {error && (
        <div className="mb-6">
          <ErrorState title="Analytics unavailable" description={error} onRetry={loadAnalytics} />
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Active Project Groups"
          value={data?.overview?.activeGroups}
          subtitle={`${data?.overview?.totalGroups ?? 0} total scoped · ${data?.overview?.activeUsers ?? 0} active accounts`}
          icon={<FolderGit2 className="h-4 w-4" />}
          loading={loading}
        />
        <MetricCard
          label="On-Time Logbook Rate"
          value={data?.overview?.onTimeSubmissionRate != null ? `${data.overview.onTimeSubmissionRate}%` : 'N/A'}
          subtitle={`${data?.overview?.totalLogbooks ?? 0} submitted logbook(s)`}
          icon={<BookOpen className="h-4 w-4" />}
          loading={loading}
        />
        <MetricCard
          label="Pending Faculty Reviews"
          value={data?.overview?.pendingReviews}
          subtitle={`${data?.overview?.topicsSubmitted ?? 0} topics submitted`}
          tone={data?.overview?.pendingReviews && data.overview.pendingReviews > 0 ? 'warning' : 'neutral'}
          icon={<Activity className="h-4 w-4" />}
          loading={loading}
          onClick={() => router.push('/admin/topics')}
        />
        <MetricCard
          label="Projects Flagged High Risk"
          value={data?.overview?.highRiskGroups}
          subtitle="Latest persisted RiskScore = high"
          tone={data?.overview?.highRiskGroups && data.overview.highRiskGroups > 0 ? 'danger' : 'success'}
          icon={<AlertTriangle className="h-4 w-4" />}
          loading={loading}
          onClick={() => router.push(`/admin/risk${department ? `?department=${encodeURIComponent(department)}` : ''}`)}
        />
      </div>

      {/* Section Tabs */}
      <div className="mb-6 flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: 'overview', label: 'Overview', icon: BarChart3 },
          { id: 'progress', label: 'Academic Progress', icon: Activity },
          { id: 'departments', label: 'Department Performance', icon: Building2 },
          { id: 'ai', label: 'AI Operations', icon: Cpu },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ─── TAB 1: OVERVIEW ───────────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <ChartContainer
            title="Project Lifecycle Distribution"
            subtitle="Groups grouped by current governance stage"
            unit="groups"
            loading={loading}
            empty={groupsChartData.length === 0}
            tableView={
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b"><th className="py-2">Stage</th><th className="py-2">Groups</th></tr></thead>
                <tbody>
                  {groupsChartData.map((r) => (
                    <tr key={r.name} className="border-b border-slate-100"><td className="py-2 capitalize">{r.name}</td><td className="py-2 font-semibold">{r.count}</td></tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupsChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Groups" radius={[6, 6, 0, 0]}>
                  {groupsChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartContainer>

          <ChartContainer
            title="Proposal Approval Breakdown"
            subtitle="Submitted capstone topics by approval state"
            unit="topics"
            loading={loading}
            empty={topicsChartData.length === 0}
            tableView={
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b"><th className="py-2">Status</th><th className="py-2">Topics</th></tr></thead>
                <tbody>
                  {topicsChartData.map((r) => (
                    <tr key={r.name} className="border-b border-slate-100"><td className="py-2 capitalize">{r.name}</td><td className="py-2 font-semibold">{r.count}</td></tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={topicsChartData} dataKey="count" nameKey="name" innerRadius={52} outerRadius={84} paddingAngle={2}>
                  {topicsChartData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>
      )}

      {/* ─── TAB 2: ACADEMIC PROGRESS ──────────────────────────────────── */}
      {activeTab === 'progress' && (
        <div className="space-y-6">
          <ChartContainer
            title="Weekly Logbook Submissions Trend"
            subtitle="On-time vs late weekly logbook volume across cohorts"
            unit="entries / week"
            loading={loading}
            empty={(data?.weeklyLogbookTrend || []).length === 0}
            tableView={
              <table className="w-full text-left text-xs">
                <thead><tr className="border-b"><th className="py-2">Week</th><th className="py-2">On-Time</th><th className="py-2">Late</th><th className="py-2">Total</th></tr></thead>
                <tbody>
                  {(data?.weeklyLogbookTrend || []).map((w) => (
                    <tr key={w.week} className="border-b border-slate-100"><td className="py-2">{w.week}</td><td className="py-2">{w.on_time}</td><td className="py-2">{w.late}</td><td className="py-2 font-semibold">{w.total}</td></tr>
                  ))}
                </tbody>
              </table>
            }
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.weeklyLogbookTrend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="on_time" name="On-Time" stroke="#059669" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="late" name="Late" stroke="#DC2626" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartContainer>
        </div>
      )}

      {/* ─── TAB 3: DEPARTMENT PERFORMANCE & MENTOR WORKLOAD ───────────── */}
      {activeTab === 'departments' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <h3 className="mb-1 text-sm font-semibold text-slate-900">Department Comparison (Raw Counts, No Arbitrary Ranking)</h3>
            <p className="mb-4 text-xs text-slate-500">Click any row to inspect departmental project counts and open filtered risk or topic queues.</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 pr-3 font-semibold">Department</th>
                    <th className="py-2.5 px-2 font-semibold">Active Groups</th>
                    <th className="py-2.5 px-2 font-semibold">Approved Topics</th>
                    <th className="py-2.5 px-2 font-semibold">Logbooks</th>
                    <th className="py-2.5 px-2 font-semibold">High Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(data?.departmentPerformance || []).map((dept) => (
                    <tr
                      key={dept.department}
                      onClick={() => setSelectedDept(dept)}
                      className="cursor-pointer hover:bg-slate-50"
                    >
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">{dept.department}</td>
                      <td className="py-2.5 px-2">{dept.activeGroups} / {dept.totalGroups}</td>
                      <td className="py-2.5 px-2">{dept.approvedTopics}</td>
                      <td className="py-2.5 px-2">{dept.logbooksSubmitted}</td>
                      <td className="py-2.5 px-2">
                        <span className={dept.highRiskCount > 0 ? 'font-semibold text-red-700' : 'text-slate-600'}>
                          {dept.highRiskCount}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!data?.departmentPerformance || data.departmentPerformance.length === 0) && (
                    <tr><td colSpan={5} className="py-6 text-center text-slate-500">No departmental records found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="h-4 w-4 text-slate-500" />
              Mentor Supervision Load
            </h3>
            <p className="mb-4 text-xs text-slate-500">Groups assigned per active faculty mentor within current filter scope.</p>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {(data?.mentorWorkload || []).map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{m.name}</p>
                    <p className="text-[11px] text-slate-500">{m.department}</p>
                  </div>
                  <span className="rounded bg-white px-2 py-0.5 font-semibold text-slate-700 border border-slate-200">
                    {m.assigned_groups} group{m.assigned_groups === 1 ? '' : 's'}
                  </span>
                </div>
              ))}
              {(!data?.mentorWorkload || data.mentorWorkload.length === 0) && (
                <p className="py-4 text-center text-xs text-slate-500">No active mentors match this scope.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 4: AI OPERATIONS ──────────────────────────────────────── */}
      {activeTab === 'ai' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-xs text-blue-950">
            <strong>Operational vs Predictive Accuracy:</strong>{' '}
            {data?.aiOperations?.predictiveAccuracyNote || 'Metrics below reflect execution reliability and evidence coverage across AgentRuns, not unmeasured predictive model accuracy.'}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard label="Total AI Runs" value={data?.aiOperations?.totalRuns} subtitle="Persisted AgentRuns" loading={loading} />
            <MetricCard label="Completed Runs" value={data?.aiOperations?.successfulRuns} subtitle={`${data?.aiOperations?.failedRuns ?? 0} failed runs`} tone="success" loading={loading} />
            <MetricCard
              label="Avg Evidence Coverage"
              value={data?.aiOperations?.avgEvidenceCoverage != null ? `${Math.round(data.aiOperations.avgEvidenceCoverage * 100)}%` : 'N/A'}
              subtitle={`${data?.aiOperations?.deterministicFallbackRuns ?? 0} deterministic fallback`}
              loading={loading}
            />
            <MetricCard
              label="Avg Execution Latency"
              value={data?.aiOperations?.avgLatencyMs != null ? `${data.aiOperations.avgLatencyMs} ms` : 'N/A'}
              subtitle="End-to-end runtime"
              loading={loading}
            />
          </div>
        </div>
      )}

      {/* Department Drill-Down Drawer */}
      <DetailDrawer
        open={Boolean(selectedDept)}
        onClose={() => setSelectedDept(null)}
        title={selectedDept ? `Department: ${selectedDept.department}` : ''}
        subtitle="Authorized operational metrics and drill-down links"
      >
        {selectedDept && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <MetricCard label="Active / Total Groups" value={`${selectedDept.activeGroups} / ${selectedDept.totalGroups}`} />
              <MetricCard label="Approved Topics" value={selectedDept.approvedTopics} />
              <MetricCard label="Logbooks Logged" value={selectedDept.logbooksSubmitted} />
              <MetricCard label="High Risk Projects" value={selectedDept.highRiskCount} tone={selectedDept.highRiskCount > 0 ? 'danger' : 'success'} />
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => router.push(`/admin/risk?department=${encodeURIComponent(selectedDept.department)}`)}
                className="rounded-lg bg-brand px-3.5 py-2 font-semibold text-white hover:bg-brand-hover"
              >
                Open Department in Risk Center →
              </button>
              <button
                type="button"
                onClick={() => {
                  setDepartment(selectedDept.department);
                  setSelectedDept(null);
                }}
                className="rounded-lg border border-slate-200 px-3.5 py-2 font-medium text-slate-700 hover:bg-slate-50"
              >
                Filter Analytics to {selectedDept.department}
              </button>
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Metric Dictionary Drawer */}
      <DetailDrawer
        open={showDefinitions}
        onClose={() => setShowDefinitions(false)}
        title="Academic Analytics Metric Dictionary"
        subtitle="Exact numerator, denominator, source tables, and missing-data rules"
      >
        <div className="space-y-3">
          {(data?.metricDictionary || []).map((m) => (
            <div key={m.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
              <p className="font-semibold text-slate-900">{m.label}</p>
              <p className="mt-1 text-slate-600">{m.definition}</p>
              <p className="mt-1 font-mono text-[11px] text-slate-500">Source: {m.source}</p>
            </div>
          ))}
        </div>
      </DetailDrawer>
    </DashboardLayout>
  );
}
