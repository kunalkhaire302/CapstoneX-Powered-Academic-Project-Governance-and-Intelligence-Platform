'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ─── Breadcrumb & Toolbar ───────────────────────────────────────────────── */
export function PageToolbar({
  breadcrumbs,
  lastUpdated,
  loading,
  onRefresh,
  actions,
}: {
  breadcrumbs: Array<{ label: string; href?: string }>;
  lastUpdated?: string | null;
  loading?: boolean;
  onRefresh?: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
        {breadcrumbs.map((crumb, idx) => (
          <span key={crumb.label} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
            {crumb.href ? (
              <a href={crumb.href} className="hover:text-slate-900">
                {crumb.label}
              </a>
            ) : (
              <span className="font-medium text-slate-800">{crumb.label}</span>
            )}
          </span>
        ))}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        {lastUpdated && (
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600">
            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            Synced {new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} aria-hidden="true" />
            Refresh
          </button>
        )}
        {actions}
      </div>
    </div>
  );
}

/* ─── Metric Card ────────────────────────────────────────────────────────── */
export function MetricCard({
  label,
  value,
  subtitle,
  icon,
  tone = 'neutral',
  delta,
  onClick,
  loading,
}: {
  label: string;
  value: string | number | null | undefined;
  subtitle?: string;
  icon?: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'brand';
  delta?: string | null;
  onClick?: () => void;
  loading?: boolean;
}) {
  const toneRing: Record<string, string> = {
    neutral: 'border-slate-200',
    success: 'border-emerald-200',
    warning: 'border-amber-200',
    danger: 'border-red-200',
    brand: 'border-brand-200',
  };

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'w-full rounded-xl border bg-white p-4 text-left shadow-xs transition-all',
        toneRing[tone],
        onClick && 'cursor-pointer hover:border-slate-300 hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {icon && <span className="text-slate-400">{icon}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        {loading ? (
          <div className="h-7 w-16 animate-pulse rounded bg-slate-100" />
        ) : (
          <span className="text-2xl font-semibold tracking-tight text-slate-900">
            {value === null || value === undefined ? 'N/A' : value}
          </span>
        )}
        {delta && (
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
            {delta}
          </span>
        )}
      </div>
      {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
    </Tag>
  );
}

/* ─── Severity Badge ─────────────────────────────────────────────────────── */
export function SeverityBadge({
  level,
  label,
}: {
  level: 'low' | 'medium' | 'high' | 'critical' | 'unknown' | 'success' | 'info' | 'warning' | 'danger';
  label?: string;
}) {
  const config: Record<string, { cls: string; icon: ReactNode; text: string }> = {
    low: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: <CheckCircle2 className="h-3.5 w-3.5" />, text: 'On Track' },
    success: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-800', icon: <CheckCircle2 className="h-3.5 w-3.5" />, text: 'Success' },
    medium: { cls: 'border-amber-200 bg-amber-50 text-amber-800', icon: <AlertTriangle className="h-3.5 w-3.5" />, text: 'Needs Monitoring' },
    warning: { cls: 'border-amber-200 bg-amber-50 text-amber-800', icon: <AlertTriangle className="h-3.5 w-3.5" />, text: 'Warning' },
    high: { cls: 'border-red-200 bg-red-50 text-red-800', icon: <ShieldAlert className="h-3.5 w-3.5" />, text: 'High Risk' },
    critical: { cls: 'border-red-300 bg-red-100 text-red-900', icon: <ShieldAlert className="h-3.5 w-3.5" />, text: 'Critical' },
    danger: { cls: 'border-red-200 bg-red-50 text-red-800', icon: <AlertCircle className="h-3.5 w-3.5" />, text: 'Failed' },
    info: { cls: 'border-blue-200 bg-blue-50 text-blue-800', icon: <Info className="h-3.5 w-3.5" />, text: 'Info' },
    unknown: { cls: 'border-slate-200 bg-slate-100 text-slate-700', icon: <Info className="h-3.5 w-3.5" />, text: 'Not Assessed' },
  };
  const c = config[level] || config.unknown;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium', c.cls)}>
      {c.icon}
      <span>{label || c.text}</span>
    </span>
  );
}

/* ─── Debounced Search Input & Filter Bar ────────────────────────────────── */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function FilterBar({
  children,
  onReset,
  hasActiveFilters,
}: {
  children: ReactNode;
  onReset?: () => void;
  hasActiveFilters?: boolean;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
      {children}
      {hasActiveFilters && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="h-3.5 w-3.5" />
          Reset filters
        </button>
      )}
    </div>
  );
}

/* ─── Pagination ─────────────────────────────────────────────────────────── */
export function Pagination({
  page,
  total,
  limit,
  onPageChange,
}: {
  page: number;
  total: number;
  limit: number;
  onPageChange: (nextPage: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = total === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
      <span>
        Showing <strong>{start}</strong>–<strong>{end}</strong> of <strong>{total}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        <span className="px-2 font-medium text-slate-700">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ─── Accessible Chart Container ──────────────────────────────────────────── */
export function ChartContainer({
  title,
  subtitle,
  unit,
  loading,
  empty,
  emptyMessage = 'No data available for the active filter scope.',
  tableView,
  children,
}: {
  title: string;
  subtitle?: string;
  unit?: string;
  loading?: boolean;
  empty?: boolean;
  emptyMessage?: string;
  tableView?: ReactNode;
  children: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);

  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {unit && (
            <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {unit}
            </span>
          )}
          {tableView && (
            <button
              type="button"
              onClick={() => setShowTable((prev) => !prev)}
              aria-pressed={showTable}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
            >
              <Table2 className="h-3 w-3" />
              {showTable ? 'Chart' : 'Table'}
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="h-64 animate-pulse rounded-lg bg-slate-100" />
      ) : empty ? (
        <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 p-4 text-center text-xs text-slate-500">
          {emptyMessage}
        </div>
      ) : showTable && tableView ? (
        <div className="max-h-64 overflow-auto">{tableView}</div>
      ) : (
        <div className="h-64 w-full">{children}</div>
      )}
    </div>
  );
}

/* ─── Detail Drawer ──────────────────────────────────────────────────────── */
export function DetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}

/* ─── Confirmation Dialog ────────────────────────────────────────────────── */
export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmTone = 'primary',
  busy = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  confirmTone?: 'primary' | 'danger';
  busy?: boolean;
  children?: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="alertdialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={cn(
              'rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50',
              confirmTone === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-brand hover:bg-brand-hover',
            )}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Form Stepper ───────────────────────────────────────────────────────── */
export function FormStepper({
  steps,
  currentStep,
  onStepClick,
}: {
  steps: Array<{ label: string; description?: string }>;
  currentStep: number;
  onStepClick?: (idx: number) => void;
}) {
  return (
    <ol className="grid gap-2 sm:grid-cols-4">
      {steps.map((step, idx) => {
        const active = idx === currentStep;
        const done = idx < currentStep;
        const Tag = onStepClick ? 'button' : 'div';
        return (
          <li key={step.label}>
            <Tag
              type={onStepClick ? 'button' : undefined}
              onClick={onStepClick ? () => onStepClick(idx) : undefined}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition',
                active
                  ? 'border-brand bg-brand-50/60 text-slate-900'
                  : done
                  ? 'border-emerald-200 bg-emerald-50/40 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-500',
              )}
            >
              <span
                className={cn(
                  'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  active
                    ? 'bg-brand text-white'
                    : done
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600',
                )}
              >
                {done ? '✓' : idx + 1}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-semibold">{step.label}</span>
                {step.description && (
                  <span className="block truncate text-[11px] opacity-75">{step.description}</span>
                )}
              </span>
            </Tag>
          </li>
        );
      })}
    </ol>
  );
}

/* ─── Evidence & AI Insight Panels ───────────────────────────────────────── */
export function EvidencePanel({
  items,
  missingInfo,
}: {
  items: Array<{ id?: string; title: string; detail?: string }>;
  missingInfo?: string[];
}) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <p className="text-xs font-semibold text-slate-800">Supporting Evidence</p>
      {items.length === 0 ? (
        <p className="text-xs text-slate-500">No verified source records attached yet.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((ev, i) => (
            <li key={ev.id || i} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
              <p className="font-medium text-slate-800">{ev.title}</p>
              {ev.detail && <p className="mt-0.5 text-slate-500">{ev.detail}</p>}
            </li>
          ))}
        </ul>
      )}
      {missingInfo && missingInfo.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          <p className="font-semibold">Missing Information:</p>
          <ul className="mt-1 list-disc pl-4">
            {missingInfo.map((m, idx) => (
              <li key={idx}>{m}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function AIInsightPanel({
  title = 'AI-Assisted Analysis',
  mode = 'deterministic',
  summary,
  notes,
  unavailableMessage,
  action,
}: {
  title?: string;
  mode?: 'model_backed' | 'deterministic' | 'unavailable';
  summary?: string | null;
  notes?: string[];
  unavailableMessage?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand" aria-hidden="true" />
          <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {mode === 'model_backed'
              ? 'AI Model Explanation'
              : mode === 'unavailable'
              ? 'AI Service Offline'
              : 'Deterministic Rules'}
          </span>
        </div>
        {action}
      </div>

      {mode === 'unavailable' ? (
        <p className="mt-2 text-xs text-amber-800">
          {unavailableMessage || 'AI service is offline. Deterministic project checks and governance records remain active.'}
        </p>
      ) : (
        <>
          {summary && <p className="mt-2 text-xs leading-relaxed text-slate-700">{summary}</p>}
          {notes && notes.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {notes.map((n, idx) => (
                <li key={idx}>{n}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/* ─── Safe Export Menu ───────────────────────────────────────────────────── */
export function ExportMenu({
  onExportCsv,
  onExportJson,
  disabled,
  label = 'Export',
}: {
  onExportCsv?: () => void;
  onExportJson?: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <div className="inline-flex items-center gap-1.5">
      {onExportCsv && (
        <button
          type="button"
          disabled={disabled}
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {label} CSV
        </button>
      )}
      {onExportJson && (
        <button
          type="button"
          disabled={disabled}
          onClick={onExportJson}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          JSON
        </button>
      )}
    </div>
  );
}
