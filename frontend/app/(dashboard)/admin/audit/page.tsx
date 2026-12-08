'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Lock,
  ShieldAlert,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import PageHeader from '@/components/ui/PageHeader';
import { ErrorState, Alert } from '@/components/ui/Feedback';
import {
  DetailDrawer,
  FilterBar,
  MetricCard,
  PageToolbar,
  Pagination,
  SearchInput,
  SeverityBadge,
} from '@/components/ui/SaasPrimitives';
import api from '@/lib/api';
import { useCurrentUser } from '@/lib/hooks';
import { downloadJson, downloadSafeCsv } from '@/lib/csvExport';

interface AuditEntry {
  id: string;
  action: string;
  description?: string;
  entity_type?: string;
  entity_id?: string | null;
  ip_address?: string | null;
  request_id?: string | null;
  outcome?: 'success' | 'decision' | 'denied' | 'failed' | string;
  category?: string;
  metadata_json?: Record<string, unknown>;
  created_at?: string;
  User?: { id: string; name: string; email: string; role: string; is_active?: boolean } | null;
}

interface AuditSummary {
  totalMatching: number;
  eventsToday: number;
  failedOrDenied: number;
  decisionsCount: number;
  uniqueActors: number;
}

const ENTITIES = ['user', 'auth', 'group', 'topic', 'logbook', 'evaluation', 'team_formation_draft', 'risk_intervention', 'agent_run'];

export default function AdminAuditPage() {
  const user = useCurrentUser();
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const limit = 20;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [staleCacheWarning, setStaleCacheWarning] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [selectedEvent, setSelectedEvent] = useState<AuditEntry | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string | number> = { page, limit };
      if (search.trim()) params.search = search.trim();
      if (entityFilter) params.entity_type = entityFilter;
      if (roleFilter) params.actor_role = roleFilter;
      if (outcomeFilter) params.outcome = outcomeFilter;
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;

      const res = await api.get('/audit-logs', { params });
      setLogs(res.data.data || []);
      setTotal(res.data.pagination?.total ?? 0);
      setSummary(res.data.summary || null);
      setLastSyncedAt(res.data.retrievedAt || new Date().toISOString());
      setStaleCacheWarning(false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Audit log records could not be retrieved from the server.';
      setError(msg);
      if (logs.length > 0) {
        setStaleCacheWarning(true);
      }
    } finally {
      setLoading(false);
    }
  }, [entityFilter, fromDate, logs.length, outcomeFilter, page, roleFilter, search, toDate]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLogs();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchLogs]);

  const handleServerExport = async () => {
    try {
      const params: Record<string, string> = {};
      if (search.trim()) params.search = search.trim();
      if (entityFilter) params.entity_type = entityFilter;
      if (roleFilter) params.actor_role = roleFilter;
      if (outcomeFilter) params.outcome = outcomeFilter;
      if (fromDate) params.from_date = fromDate;
      if (toDate) params.to_date = toDate;
      const res = await api.get('/audit-logs/export', { params, responseType: 'text' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `capstonex-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Authorized audit log CSV exported.');
    } catch {
      // Fallback safe local export of currently authorized rows if export route unavailable
      downloadSafeCsv(
        'capstonex-audit-view.csv',
        ['Timestamp', 'Actor', 'Role', 'Description', 'Action', 'Entity', 'Outcome'],
        logs.map((l) => [
          l.created_at || '',
          l.User ? `${l.User.name} (${l.User.email})` : 'System',
          l.User?.role || 'system',
          l.description || l.action,
          l.action,
          l.entity_type || '',
          l.outcome || 'success',
        ]),
      );
    }
  };

  const outcomeBadge = (outcome?: string) => {
    if (outcome === 'failed' || outcome === 'denied') return <SeverityBadge level="danger" label={outcome === 'denied' ? 'Access Denied' : 'Failed'} />;
    if (outcome === 'decision') return <SeverityBadge level="info" label="Decision" />;
    return <SeverityBadge level="success" label="Completed" />;
  };

  const entityLink = (entry: AuditEntry) => {
    if (!entry.entity_id) return null;
    if (entry.entity_type === 'group') return `/admin/workspace?groupId=${entry.entity_id}`;
    if (entry.entity_type === 'topic') return '/admin/topics';
    if (entry.entity_type === 'risk_intervention') return '/admin/risk';
    if (entry.entity_type === 'agent_run') return '/admin/ai-team';
    if (entry.entity_type === 'team_formation_draft') return '/admin/teams';
    return null;
  };

  const hasFilters = Boolean(search || entityFilter || roleFilter || outcomeFilter || fromDate || toDate);

  return (
    <DashboardLayout role="admin" title="Audit Log" userName={user?.name || 'Admin'}>
      <PageToolbar
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Audit Log' }]}
        lastUpdated={lastSyncedAt}
        loading={loading}
        onRefresh={fetchLogs}
        actions={
          <button
            type="button"
            disabled={logs.length === 0}
            onClick={handleServerExport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export Authorized CSV
          </button>
        }
      />

      <PageHeader
        title="Audit Log"
        description="Append-only institutional activity and governance event trail with institution isolation and secret redaction."
        badge={
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
            <Lock className="h-3 w-3" />
            Append-only
          </span>
        }
      />

      {/* Server-calculated Institutional Summaries */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Total Matching Events"
          value={summary ? summary.totalMatching : null}
          subtitle="Across full authorized scope"
          icon={<FileText className="h-4 w-4" />}
          loading={loading}
        />
        <MetricCard
          label="Events Today (UTC)"
          value={summary ? summary.eventsToday : null}
          subtitle="Recorded since 00:00 UTC"
          icon={<CheckCircle2 className="h-4 w-4" />}
          loading={loading}
        />
        <MetricCard
          label="Failures & Access Denials"
          value={summary ? summary.failedOrDenied : null}
          subtitle={`${summary?.decisionsCount ?? 0} academic/admin decisions`}
          tone={summary && summary.failedOrDenied > 0 ? 'danger' : 'neutral'}
          icon={<ShieldAlert className="h-4 w-4" />}
          loading={loading}
          onClick={() => {
            setOutcomeFilter('denied');
            setPage(1);
          }}
        />
        <MetricCard
          label="Unique Active Actors"
          value={summary ? summary.uniqueActors : null}
          subtitle="Distinct users in matching scope"
          icon={<Users className="h-4 w-4" />}
          loading={loading}
        />
      </div>

      <FilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setEntityFilter('');
          setRoleFilter('');
          setOutcomeFilter('');
          setFromDate('');
          setToDate('');
          setPage(1);
        }}
      >
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search actor, action, entity, or request ID..."
          className="min-w-[230px] flex-1"
        />
        <select
          aria-label="Filter by entity"
          value={entityFilter}
          onChange={(e) => {
            setEntityFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Entities</option>
          {ENTITIES.map((ent) => (
            <option key={ent} value={ent}>{ent.replaceAll('_', ' ')}</option>
          ))}
        </select>
        <select
          aria-label="Filter by actor role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Roles</option>
          <option value="student">Student</option>
          <option value="mentor">Mentor</option>
          <option value="admin">Admin</option>
        </select>
        <select
          aria-label="Filter by outcome"
          value={outcomeFilter}
          onChange={(e) => {
            setOutcomeFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        >
          <option value="">All Outcomes</option>
          <option value="success">Completed</option>
          <option value="decision">Governance Decision</option>
          <option value="denied">Access Denied</option>
          <option value="failed">Operation Failed</option>
        </select>
        <input
          type="date"
          aria-label="From date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        />
        <input
          type="date"
          aria-label="To date"
          value={toDate}
          onChange={(e) => {
            setToDate(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
        />
      </FilterBar>

      {staleCacheWarning && (
        <div className="mb-4">
          <Alert title="Displaying previously verified records (refresh failed)" tone="warning">
            Last successful sync: {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Unknown'}. Error: {error}
          </Alert>
        </div>
      )}

      {error && logs.length === 0 ? (
        <ErrorState title="Audit records unavailable" description={error} onRetry={fetchLogs} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Timestamp</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Action & Description</th>
                <th className="px-4 py-3 font-semibold">Resource</th>
                <th className="px-4 py-3 font-semibold">Outcome</th>
                <th className="px-4 py-3 font-semibold text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">Loading verified audit events...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No matching audit events found for the selected filters.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr
                    key={entry.id}
                    onClick={() => {
                      setSelectedEvent(entry);
                      setShowRawJson(false);
                    }}
                    className="cursor-pointer hover:bg-slate-50/70"
                  >
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {entry.created_at ? new Date(entry.created_at).toLocaleString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {entry.User ? (
                        <div>
                          <p className="font-semibold text-slate-900">
                            {entry.User.name}
                            {entry.User.is_active === false && (
                              <span className="ml-1.5 text-[10px] font-normal text-slate-400">(deactivated)</span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500">{entry.User.role} · {entry.User.email}</p>
                        </div>
                      ) : (
                        <span className="text-slate-500">System / Automated</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{entry.description || entry.action}</p>
                      <p className="font-mono text-[11px] text-slate-400">{entry.action}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {entry.entity_type || 'system'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{outcomeBadge(entry.outcome)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEvent(entry);
                          setShowRawJson(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3 w-3" />
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} total={total} limit={limit} onPageChange={setPage} />

      {/* Event Investigation Drawer */}
      <DetailDrawer
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.description || selectedEvent?.action || 'Audit Event'}
        subtitle={selectedEvent ? `${selectedEvent.action} · ${selectedEvent.created_at ? new Date(selectedEvent.created_at).toUTCString() : ''}` : ''}
      >
        {selectedEvent && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Outcome</p>
                <div className="mt-1">{outcomeBadge(selectedEvent.outcome)}</div>
              </div>
              <div>
                <p className="text-slate-500">Actor</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {selectedEvent.User ? `${selectedEvent.User.name} (${selectedEvent.User.role})` : 'System'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Entity Reference</p>
                <p className="mt-1 font-mono text-[11px] text-slate-800">
                  {selectedEvent.entity_type || 'none'} {selectedEvent.entity_id ? `· ${selectedEvent.entity_id}` : ''}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Request / Client Trace</p>
                <p className="mt-1 font-mono text-[11px] text-slate-800">
                  {selectedEvent.request_id || 'no-req-id'} · {selectedEvent.ip_address || 'IP omitted'}
                </p>
              </div>
            </div>

            {entityLink(selectedEvent) && (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                <span className="font-medium text-slate-700">Inspect related resource</span>
                <Link href={entityLink(selectedEvent)!} className="font-semibold text-brand underline">
                  Open {selectedEvent.entity_type?.replaceAll('_', ' ')} →
                </Link>
              </div>
            )}

            <div>
              <h3 className="mb-2 text-xs font-semibold text-slate-900">Structured Event Details</h3>
              {!selectedEvent.metadata_json || Object.keys(selectedEvent.metadata_json).length === 0 ? (
                <p className="text-slate-500">No additional metadata recorded for this event.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {Object.entries(selectedEvent.metadata_json).map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-4 px-3.5 py-2.5">
                      <span className="font-medium text-slate-600">{k.replaceAll('_', ' ')}</span>
                      <span className="max-w-xs break-all text-right font-mono text-[11px] text-slate-900">
                        {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowRawJson((p) => !p)}
                  className="text-xs font-semibold text-slate-600 underline"
                >
                  {showRawJson ? 'Hide technical JSON payload' : 'View technical JSON payload'}
                </button>
                <button
                  type="button"
                  onClick={() => downloadJson(`audit-event-${selectedEvent.id.slice(0, 8)}.json`, selectedEvent)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <AlertTriangle className="hidden" />
                  <Download className="h-3.5 w-3.5" />
                  Download JSON
                </button>
              </div>
              {showRawJson && (
                <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                  {JSON.stringify(selectedEvent, null, 2)}
                </pre>
              )}
            </div>
          </div>
        )}
      </DetailDrawer>
    </DashboardLayout>
  );
}
