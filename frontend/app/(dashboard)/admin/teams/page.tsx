'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardCheck,
  Download,
  History,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import PageHeader from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/Badge';
import { ErrorState, EmptyState } from '@/components/ui/Feedback';
import {
  ConfirmationDialog,
  FilterBar,
  FormStepper,
  MetricCard,
  PageToolbar,
  Pagination,
  SearchInput,
} from '@/components/ui/SaasPrimitives';
import api from '@/lib/api';
import { useCurrentUser } from '@/lib/hooks';
import { downloadSafeCsv } from '@/lib/csvExport';

interface RosterStudent {
  id: string;
  name: string;
  email: string;
  sap_id?: string | null;
  roll_no?: string | null;
  department: string;
  academic_term?: string | null;
  cohort_id?: string | null;
  skills: string[];
  interests: string[];
  allocation_status: 'assigned' | 'unassigned';
  group_name?: string | null;
}

interface DraftTeam {
  team_id: number;
  name: string;
  locked?: boolean;
  members: RosterStudent[];
  skill_coverage?: number | null;
  skills_summary?: string[];
  skills_missing_count?: number;
  composition_explanation?: string;
  policy_issues?: string[];
  valid?: boolean;
}

interface FormationDraft {
  id: string;
  title: string;
  status: 'draft' | 'finalized' | 'archived';
  algorithm: string;
  policy_snapshot_json: { minimum: number; default_capacity: number };
  config_json: {
    team_size: number;
    min_size: number;
    max_size: number;
    num_teams?: number | null;
    department_rule: string;
    required_skills: string[];
  };
  teams_json: DraftTeam[];
  unassigned_ids_json: string[];
  validation_summary_json: {
    valid: boolean;
    team_count: number;
    assigned_count: number;
    unassigned_count: number;
    violations: string[];
  };
  finalized_group_ids?: string[];
  finalized_at?: string | null;
  created_at: string;
  updated_at: string;
  creator?: { id: string; name: string };
  finalizer?: { id: string; name: string };
}

interface OverviewPayload {
  summary: {
    eligible_students: number;
    unassigned_students: number;
    assigned_students: number;
    existing_teams: number;
    active_drafts: number;
  };
  policy: { minimum: number; default_capacity: number };
  departments: string[];
  academic_terms: Array<{ id: string; name: string; code?: string }>;
}

type ViewTab = 'overview' | 'roster' | 'workspace' | 'history';

export default function AdminTeamsPage() {
  const user = useCurrentUser();
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [overviewError, setOverviewError] = useState('');
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [lastSynced, setLastSynced] = useState<string | null>(null);

  // Roster state
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [rosterTotal, setRosterTotal] = useState(0);
  const [rosterPage, setRosterPage] = useState(1);
  const [loadingRoster, setLoadingRoster] = useState(false);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [termFilter, setTermFilter] = useState('');
  const [skillFilter, setSkillFilter] = useState('');
  const [allocFilter, setAllocFilter] = useState<'unassigned' | 'assigned' | 'all'>('unassigned');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Workspace / configuration state
  const [step, setStep] = useState(0);
  const [planTitle, setPlanTitle] = useState('');
  const [targetSize, setTargetSize] = useState(4);
  const [minSize, setMinSize] = useState(2);
  const [maxSize, setMaxSize] = useState(4);
  const [deptRule, setDeptRule] = useState<'any' | 'same_department' | 'cross_department'>('any');
  const [requiredSkillsText, setRequiredSkillsText] = useState('');
  const [targetTeamsText, setTargetTeamsText] = useState('');
  const [showAdvancedRules, setShowAdvancedRules] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);
  const [dragStudent, setDragStudent] = useState<{ studentId: string; fromTeamIdx: number } | null>(null);

  // Drafts & History
  const [drafts, setDrafts] = useState<FormationDraft[]>([]);
  const [activeDraft, setActiveDraft] = useState<FormationDraft | null>(null);
  const [undoStack, setUndoStack] = useState<DraftTeam[][]>([]);

  const loadOverviewAndDrafts = useCallback(async () => {
    setLoadingOverview(true);
    setOverviewError('');
    try {
      const [ovRes, drRes] = await Promise.all([
        api.get('/ai/teams/overview'),
        api.get('/ai/teams/drafts'),
      ]);
      const ov: OverviewPayload = ovRes.data.data;
      setOverview(ov);
      if (ov?.policy) {
        setMinSize(ov.policy.minimum);
        setMaxSize(ov.policy.default_capacity);
        setTargetSize(ov.policy.default_capacity);
      }
      const list: FormationDraft[] = drRes.data.data || [];
      setDrafts(list);
      setLastSynced(new Date().toISOString());
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Team formation overview could not be loaded.';
      setOverviewError(msg);
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadRoster = useCallback(async () => {
    setLoadingRoster(true);
    try {
      const params: Record<string, string | number> = {
        page: rosterPage,
        limit: 25,
        allocation_status: allocFilter,
      };
      if (search.trim()) params.search = search.trim();
      if (departmentFilter) params.department = departmentFilter;
      if (termFilter) params.academic_term = termFilter;
      if (skillFilter.trim()) params.skill = skillFilter.trim();

      const res = await api.get('/ai/teams/roster', { params });
      setRoster(res.data.data || []);
      setRosterTotal(res.data.pagination?.total || 0);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to load eligible student roster.';
      toast.error(msg);
      setRoster([]);
    } finally {
      setLoadingRoster(false);
    }
  }, [allocFilter, departmentFilter, rosterPage, search, skillFilter, termFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadOverviewAndDrafts();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadOverviewAndDrafts]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRoster();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadRoster]);

  const selectAllMatchingEligible = async () => {
    try {
      const params: Record<string, string> = { allocation_status: 'unassigned', ids_only: '1' };
      if (search.trim()) params.search = search.trim();
      if (departmentFilter) params.department = departmentFilter;
      if (termFilter) params.academic_term = termFilter;
      if (skillFilter.trim()) params.skill = skillFilter.trim();
      const res = await api.get('/ai/teams/roster', { params });
      const ids: string[] = res.data.ids || [];
      setSelectedIds(ids);
      toast.success(`Selected all ${ids.length} matching unassigned eligible student(s).`);
    } catch {
      toast.error('Failed to select matching students.');
    }
  };

  const handleGenerateDraft = async () => {
    setGenerating(true);
    try {
      const requiredSkills = requiredSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await api.post('/ai/teams/drafts', {
        title: planTitle.trim() || undefined,
        student_ids: selectedIds.length > 0 ? selectedIds : undefined,
        config: {
          team_size: targetSize,
          min_size: minSize,
          max_size: maxSize,
          num_teams: targetTeamsText ? Number(targetTeamsText) : null,
          department_rule: deptRule,
          required_skills: requiredSkills,
          academic_term_id: termFilter || null,
        },
      });
      const created: FormationDraft = res.data.data;
      setActiveDraft(created);
      setUndoStack([]);
      setStep(2);
      setActiveTab('workspace');
      toast.success(`Saved draft "${created.title}" with ${created.teams_json.length} proposed team(s).`);
      void loadOverviewAndDrafts();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Team generation failed.';
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  };

  const persistDraftTeams = async (nextTeams: DraftTeam[], extra: Record<string, unknown> = {}) => {
    if (!activeDraft || activeDraft.status === 'finalized') return;
    setSavingDraft(true);
    try {
      setUndoStack((prev) => [...prev.slice(-8), activeDraft.teams_json]);
      const res = await api.put(`/ai/teams/drafts/${activeDraft.id}`, {
        teams: nextTeams,
        ...extra,
      });
      setActiveDraft(res.data.data);
      void loadOverviewAndDrafts();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not save draft update.';
      toast.error(msg);
    } finally {
      setSavingDraft(false);
    }
  };

  const moveStudentToTeam = (studentId: string, fromTeamIdx: number, toTeamIdx: number) => {
    if (!activeDraft || fromTeamIdx === toTeamIdx || activeDraft.status === 'finalized') return;
    const teamsCopy: DraftTeam[] = activeDraft.teams_json.map((t) => ({ ...t, members: [...t.members] }));
    const source = teamsCopy[fromTeamIdx];
    const target = teamsCopy[toTeamIdx];
    if (!source || !target) return;
    const stu = source.members.find((m) => m.id === studentId);
    if (!stu) return;
    source.members = source.members.filter((m) => m.id !== studentId);
    target.members.push(stu);
    void persistDraftTeams(teamsCopy);
  };

  const toggleLockTeam = (teamIdx: number) => {
    if (!activeDraft || activeDraft.status === 'finalized') return;
    const teamsCopy = activeDraft.teams_json.map((t, idx) =>
      idx === teamIdx ? { ...t, locked: !t.locked } : t,
    );
    void persistDraftTeams(teamsCopy);
  };

  const renameTeam = (teamIdx: number, name: string) => {
    if (!activeDraft || !name.trim() || activeDraft.status === 'finalized') return;
    const teamsCopy = activeDraft.teams_json.map((t, idx) =>
      idx === teamIdx ? { ...t, name: name.trim() } : t,
    );
    void persistDraftTeams(teamsCopy);
  };

  const addEmptyDraftTeam = () => {
    if (!activeDraft || activeDraft.status === 'finalized') return;
    const nextNum = activeDraft.teams_json.length + 1;
    const teamsCopy = [
      ...activeDraft.teams_json,
      { team_id: nextNum, name: `Team ${nextNum}`, locked: false, members: [] },
    ];
    void persistDraftTeams(teamsCopy);
  };

  const removeEmptyTeam = (teamIdx: number) => {
    if (!activeDraft || activeDraft.status === 'finalized') return;
    if (activeDraft.teams_json[teamIdx]?.members.length > 0) {
      toast.error('Move all students out of a team before removing it.');
      return;
    }
    const teamsCopy = activeDraft.teams_json.filter((_, idx) => idx !== teamIdx);
    void persistDraftTeams(teamsCopy);
  };

  const handleUndo = () => {
    if (!activeDraft || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    void persistDraftTeams(prev);
  };

  const handleFinalizeDraft = async () => {
    if (!activeDraft) return;
    setFinalizing(true);
    try {
      const idempotencyKey = `finalize-${activeDraft.id}-${activeDraft.updated_at}`;
      const res = await api.post(`/ai/teams/drafts/${activeDraft.id}/finalize`, {
        idempotency_key: idempotencyKey,
      });
      setActiveDraft(res.data.data);
      setStep(3);
      setConfirmFinalizeOpen(false);
      toast.success(res.data.message || 'Teams finalized and saved to project groups.');
      void loadOverviewAndDrafts();
      void loadRoster();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Finalization failed.';
      toast.error(msg);
    } finally {
      setFinalizing(false);
    }
  };

  const handleExportActiveDraft = () => {
    if (!activeDraft) return;
    const statusLabel = activeDraft.status === 'finalized' ? 'FINALIZED' : 'DRAFT';
    const rows: unknown[][] = [];
    activeDraft.teams_json.forEach((team) => {
      team.members.forEach((m) => {
        rows.push([
          statusLabel,
          team.name,
          m.name,
          m.sap_id || m.roll_no || m.email,
          m.department,
          m.skills.join('; '),
          team.skill_coverage != null ? `${team.skill_coverage}%` : 'Missing skills',
        ]);
      });
    });
    downloadSafeCsv(
      `capstonex-teams-${statusLabel.toLowerCase()}-${activeDraft.id.slice(0, 8)}.csv`,
      ['Allocation Status', 'Team Name', 'Member Name', 'Identifier', 'Department', 'Skills', 'Skill Coverage'],
      rows,
    );
    toast.success(`Exported ${statusLabel.toLowerCase()} allocation CSV.`);
  };

  const policyMin = overview?.policy.minimum ?? 2;
  const policyMax = overview?.policy.default_capacity ?? 4;

  return (
    <DashboardLayout role="admin" title="Team Formation" userName={user?.name || 'Admin'}>
      <PageToolbar
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Team Formation' }]}
        lastUpdated={lastSynced}
        loading={loadingOverview}
        onRefresh={() => {
          void loadOverviewAndDrafts();
          void loadRoster();
        }}
        actions={
          <button
            type="button"
            onClick={() => setActiveTab('workspace')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Create Teams
          </button>
        }
      />

      <PageHeader
        title="Team Formation"
        description="Organize eligible students into balanced, policy-compliant project teams with durable drafts and transactional finalization."
      />

      {overviewError && (
        <div className="mb-6">
          <ErrorState title="Unable to load team formation metrics" description={overviewError} onRetry={loadOverviewAndDrafts} />
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { key: 'overview', label: 'Overview', icon: Users },
          { key: 'roster', label: `Student Roster (${overview?.summary.unassigned_students ?? 0} unassigned)`, icon: ClipboardCheck },
          { key: 'workspace', label: 'Formation Workspace', icon: Sparkles },
          { key: 'history', label: `Team History (${drafts.length})`, icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key as ViewTab)}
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
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              label="Eligible Students"
              value={overview?.summary.eligible_students}
              subtitle="Active institution students"
              loading={loadingOverview}
              onClick={() => setActiveTab('roster')}
            />
            <MetricCard
              label="Unassigned Students"
              value={overview?.summary.unassigned_students}
              subtitle="Awaiting group allocation"
              tone={overview && overview.summary.unassigned_students > 0 ? 'warning' : 'success'}
              loading={loadingOverview}
              onClick={() => {
                setAllocFilter('unassigned');
                setActiveTab('roster');
              }}
            />
            <MetricCard
              label="Existing Teams"
              value={overview?.summary.existing_teams}
              subtitle="Active institutional groups"
              loading={loadingOverview}
            />
            <MetricCard
              label="Saved Draft Plans"
              value={overview?.summary.active_drafts}
              subtitle={`Policy limits: ${policyMin}–${policyMax} members/team`}
              loading={loadingOverview}
              onClick={() => setActiveTab('history')}
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900">Guided Team Allocation Workflow</h2>
                <p className="text-sm text-slate-600">
                  Institutional rules enforce <strong>{policyMin}</strong> to <strong>{policyMax}</strong> members per team.
                  Drafts are saved to PostgreSQL and create real project groups only after explicit confirmation.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('roster')}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Inspect Eligible Roster
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('workspace')}
                  className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  Open Formation Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── TAB 2: STUDENT ROSTER ─────────────────────────────────────── */}
      {activeTab === 'roster' && (
        <div className="space-y-4">
          <FilterBar
            hasActiveFilters={Boolean(search || departmentFilter || termFilter || skillFilter || allocFilter !== 'unassigned')}
            onReset={() => {
              setSearch('');
              setDepartmentFilter('');
              setTermFilter('');
              setSkillFilter('');
              setAllocFilter('unassigned');
              setRosterPage(1);
            }}
          >
            <SearchInput
              value={search}
              onChange={(v) => {
                setSearch(v);
                setRosterPage(1);
              }}
              placeholder="Search name, email, or SAP/Roll ID..."
              className="min-w-[220px] flex-1"
            />
            <select
              aria-label="Filter by department"
              value={departmentFilter}
              onChange={(e) => {
                setDepartmentFilter(e.target.value);
                setRosterPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="">All Departments</option>
              {(overview?.departments || []).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            {overview && overview.academic_terms.length > 0 && (
              <select
                aria-label="Filter by academic term"
                value={termFilter}
                onChange={(e) => {
                  setTermFilter(e.target.value);
                  setRosterPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
              >
                <option value="">All Academic Terms</option>
                {overview.academic_terms.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={skillFilter}
              onChange={(e) => {
                setSkillFilter(e.target.value);
                setRosterPage(1);
              }}
              placeholder="Skill (e.g. React)"
              aria-label="Filter by skill"
              className="w-36 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            />
            <select
              aria-label="Filter by allocation status"
              value={allocFilter}
              onChange={(e) => {
                setAllocFilter(e.target.value as 'unassigned' | 'assigned' | 'all');
                setRosterPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
            >
              <option value="unassigned">Unassigned Only</option>
              <option value="assigned">Already Assigned</option>
              <option value="all">All Active Students</option>
            </select>
          </FilterBar>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">{selectedIds.length} student(s) selected</span>
              <button
                type="button"
                onClick={selectAllMatchingEligible}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
              >
                Select all matching eligible
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-slate-500 underline hover:text-slate-800"
                >
                  Clear selection
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setStep(selectedIds.length > 0 ? 1 : 0);
                setActiveTab('workspace');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 font-semibold text-white hover:bg-brand-hover"
            >
              Use Cohort in Workspace →
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="w-10 px-4 py-3">Select</th>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Identifier</th>
                  <th className="px-4 py-3 font-semibold">Department / Term</th>
                  <th className="px-4 py-3 font-semibold">Skills</th>
                  <th className="px-4 py-3 font-semibold">Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingRoster ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Loading authorized student roster...
                    </td>
                  </tr>
                ) : roster.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No matching students found for the selected filter criteria.
                    </td>
                  </tr>
                ) : (
                  roster.map((stu) => {
                    const checked = selectedIds.includes(stu.id);
                    const eligible = stu.allocation_status === 'unassigned';
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            disabled={!eligible}
                            checked={checked}
                            aria-label={`Select ${stu.name}`}
                            onChange={() =>
                              setSelectedIds((prev) =>
                                prev.includes(stu.id) ? prev.filter((id) => id !== stu.id) : [...prev, stu.id],
                              )
                            }
                            className="h-4 w-4 rounded border-slate-300"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{stu.name}</p>
                          <p className="text-[11px] text-slate-500">{stu.email}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{stu.sap_id || stu.roll_no || '—'}</td>
                        <td className="px-4 py-3">
                          <p className="text-slate-700">{stu.department}</p>
                          {stu.academic_term && <p className="text-[11px] text-slate-400">{stu.academic_term}</p>}
                        </td>
                        <td className="px-4 py-3">
                          {stu.skills.length === 0 ? (
                            <span className="text-slate-400">Skills missing</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {stu.skills.slice(0, 4).map((sk) => (
                                <span key={sk} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700">
                                  {sk}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {eligible ? (
                            <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">
                              Unassigned
                            </span>
                          ) : (
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
                              In {stu.group_name || 'Group'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <Pagination page={rosterPage} total={rosterTotal} limit={25} onPageChange={setRosterPage} />
        </div>
      )}

      {/* ─── TAB 3: FORMATION WORKSPACE ────────────────────────────────── */}
      {activeTab === 'workspace' && (
        <div className="space-y-6">
          <FormStepper
            currentStep={step}
            onStepClick={(idx) => {
              if (idx <= 1 || activeDraft) setStep(idx);
            }}
            steps={[
              { label: 'Select Cohort', description: selectedIds.length ? `${selectedIds.length} chosen` : 'All unassigned' },
              { label: 'Configure Rules', description: `${minSize}–${maxSize} per team` },
              { label: 'Review & Adjust Draft', description: activeDraft ? `${activeDraft.teams_json.length} teams` : 'Generate plan' },
              { label: 'Confirm & Finalize', description: activeDraft?.status === 'finalized' ? 'Persisted' : 'Create DB groups' },
            ]}
          />

          {/* Step 1 & 2 Configurator */}
          {step <= 1 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="plan-title-input">
                    Allocation Plan Name
                  </label>
                  <input
                    id="plan-title-input"
                    type="text"
                    value={planTitle}
                    onChange={(e) => setPlanTitle(e.target.value)}
                    placeholder={`Capstone Teams (${new Date().toLocaleDateString()})`}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Cohort scope: <strong>{selectedIds.length > 0 ? `${selectedIds.length} explicitly selected` : `${overview?.summary.unassigned_students ?? 0} unassigned eligible students`}</strong>
                    {' · '}
                    <button type="button" onClick={() => setActiveTab('roster')} className="text-brand underline">
                      Adjust roster selection
                    </button>
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="target-size-select">
                    Target Team Size (Institutional Policy: {policyMin}–{policyMax})
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[2, 3, 4, 5, 6]
                      .filter((n) => n >= policyMin && n <= policyMax)
                      .map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setTargetSize(n)}
                          className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                            targetSize === n
                              ? 'border-brand bg-brand text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {n} members
                        </button>
                      ))}
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setShowAdvancedRules((prev) => !prev)}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  {showAdvancedRules ? 'Hide advanced constraints' : 'Configure advanced rules (department, required skills, bounds)'}
                </button>

                {showAdvancedRules && (
                  <div className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Department Rule</label>
                      <select
                        value={deptRule}
                        onChange={(e) => setDeptRule(e.target.value as typeof deptRule)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      >
                        <option value="any">Allow Mixed or Same Department</option>
                        <option value="cross_department">Prefer Cross-Department Diversity</option>
                        <option value="same_department">Enforce Same Department Teams</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Required Skills (comma-separated)</label>
                      <input
                        type="text"
                        value={requiredSkillsText}
                        onChange={(e) => setRequiredSkillsText(e.target.value)}
                        placeholder="React, Python, SQL"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Fixed Team Count (optional)</label>
                      <input
                        type="number"
                        min={1}
                        value={targetTeamsText}
                        onChange={(e) => setTargetTeamsText(e.target.value)}
                        placeholder="Auto"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                {activeDraft && (
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Return to Active Draft
                  </button>
                )}
                <button
                  type="button"
                  disabled={generating}
                  onClick={handleGenerateDraft}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  {generating ? 'Generating Balanced Draft...' : 'Generate Draft Teams'}
                </button>
              </div>
            </div>
          )}

          {/* Step 3 & 4 Interactive Allocation Board */}
          {step >= 2 && (
            !activeDraft ? (
              <EmptyState
                title="No active formation draft loaded"
                description="Configure cohort rules to generate a durable draft plan, or resume one from Team History."
                action={
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white"
                  >
                    Configure Rules
                  </button>
                }
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900">{activeDraft.title}</h2>
                      <StatusBadge status={activeDraft.status} />
                      {savingDraft && <span className="text-xs text-slate-500">Saving draft...</span>}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Algorithm: {activeDraft.algorithm} · {activeDraft.validation_summary_json.assigned_count} assigned · {activeDraft.validation_summary_json.unassigned_count} unassigned
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportActiveDraft}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV ({activeDraft.status === 'finalized' ? 'Final' : 'Draft'})
                    </button>

                    {activeDraft.status !== 'finalized' && (
                      <>
                        {undoStack.length > 0 && (
                          <button
                            type="button"
                            onClick={handleUndo}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            Undo
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={addEmptyDraftTeam}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add Team
                        </button>
                        <button
                          type="button"
                          onClick={() => persistDraftTeams(activeDraft.teams_json, { regenerate_unlocked: true })}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Regenerate Unlocked
                        </button>
                        <button
                          type="button"
                          disabled={!activeDraft.validation_summary_json.valid || finalizing}
                          onClick={() => setConfirmFinalizeOpen(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Confirm & Finalize Teams
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {activeDraft.status === 'finalized' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                    <span className="flex items-center gap-2 font-medium">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Allocation finalized cleanly into {activeDraft.finalized_group_ids?.length || activeDraft.teams_json.length} official project groups.
                    </span>
                    <Link href="/admin/workspace" className="font-semibold text-emerald-800 underline">
                      Open Created Groups in Project Workspace →
                    </Link>
                  </div>
                )}

                {!activeDraft.validation_summary_json.valid && activeDraft.status !== 'finalized' && (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4" />
                      Draft violates institutional policy and cannot be finalized yet:
                    </p>
                    <ul className="mt-1 list-disc pl-5">
                      {activeDraft.validation_summary_json.violations.map((v, i) => (
                        <li key={i}>{v}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-4 md:grid-cols-2">
                  {activeDraft.teams_json.map((team, tIdx) => (
                    <div
                      key={`${team.team_id}-${tIdx}`}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragStudent) {
                          moveStudentToTeam(dragStudent.studentId, dragStudent.fromTeamIdx, tIdx);
                          setDragStudent(null);
                        }
                      }}
                      className={`rounded-xl border bg-white p-4 shadow-xs transition ${
                        team.valid === false ? 'border-red-300' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <input
                            type="text"
                            defaultValue={team.name}
                            disabled={activeDraft.status === 'finalized'}
                            aria-label={`Team name for ${team.name}`}
                            onBlur={(e) => {
                              if (e.target.value !== team.name) renameTeam(tIdx, e.target.value);
                            }}
                            className="w-40 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 hover:border-slate-200 focus:border-brand focus:bg-white focus:outline-none"
                          />
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            {team.members.length} members
                          </span>
                          {team.skill_coverage != null && (
                            <span
                              title="Distinct team skills divided by cohort/target skill count"
                              className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700"
                            >
                              {team.skill_coverage}% skill coverage
                            </span>
                          )}
                        </div>

                        {activeDraft.status !== 'finalized' && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => toggleLockTeam(tIdx)}
                              aria-label={team.locked ? `Unlock ${team.name}` : `Lock ${team.name}`}
                              className={`rounded p-1.5 text-xs ${
                                team.locked ? 'bg-amber-50 text-amber-700' : 'text-slate-400 hover:bg-slate-100'
                              }`}
                            >
                              {team.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                            </button>
                            {team.members.length === 0 && (
                              <button
                                type="button"
                                onClick={() => removeEmptyTeam(tIdx)}
                                aria-label={`Remove empty ${team.name}`}
                                className="rounded p-1.5 text-red-500 hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {team.composition_explanation && (
                        <p className="mt-2.5 text-xs text-slate-600">{team.composition_explanation}</p>
                      )}

                      {team.policy_issues && team.policy_issues.length > 0 && (
                        <div className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
                          {team.policy_issues.join(' ')}
                        </div>
                      )}

                      <div className="mt-3 space-y-2">
                        {team.members.map((m) => (
                          <div
                            key={m.id}
                            draggable={activeDraft.status !== 'finalized'}
                            onDragStart={() => setDragStudent({ studentId: m.id, fromTeamIdx: tIdx })}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-slate-900">{m.name}</p>
                              <p className="text-[11px] text-slate-500">
                                {m.department} · {m.skills.length ? m.skills.slice(0, 4).join(', ') : 'Skills undeclared'}
                              </p>
                            </div>
                            {activeDraft.status !== 'finalized' && activeDraft.teams_json.length > 1 && (
                              <div className="flex items-center gap-1">
                                <ArrowRightLeft className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                <select
                                  aria-label={`Move ${m.name} to another team`}
                                  value={String(tIdx)}
                                  onChange={(e) => moveStudentToTeam(m.id, tIdx, Number(e.target.value))}
                                  className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                                >
                                  {activeDraft.teams_json.map((dest, dIdx) => (
                                    <option key={dIdx} value={String(dIdx)}>{dest.name}</option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* ─── TAB 4: TEAM HISTORY ───────────────────────────────────────── */}
      {activeTab === 'history' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Saved Drafts & Finalized Allocations</h2>
          {drafts.length === 0 ? (
            <EmptyState
              title="No team formation plans saved yet"
              description="Generate a team draft from the Formation Workspace to save, adjust, and finalize student allocations."
              action={
                <button
                  type="button"
                  onClick={() => setActiveTab('workspace')}
                  className="rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white"
                >
                  Create First Team Plan
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {drafts.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{d.title}</span>
                      <StatusBadge status={d.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {d.teams_json.length} teams · {d.validation_summary_json.assigned_count} students · Created by {d.creator?.name || 'Admin'} on {new Date(d.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDraft(d);
                        setStep(d.status === 'finalized' ? 3 : 2);
                        setActiveTab('workspace');
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {d.status === 'finalized' ? 'View Final Allocation' : 'Resume Draft'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmationDialog
        open={confirmFinalizeOpen}
        onClose={() => setConfirmFinalizeOpen(false)}
        onConfirm={handleFinalizeDraft}
        busy={finalizing}
        title="Finalize Team Allocation"
        description={`This will permanently create ${activeDraft?.teams_json.length || 0} official project group(s) and assign ${activeDraft?.validation_summary_json.assigned_count || 0} student(s) in PostgreSQL. Students must still submit proposals for approval.`}
        confirmLabel="Confirm & Create Groups"
      />
    </DashboardLayout>
  );
}
