'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Compass,
  FileCheck2,
  History,
  Lightbulb,
  Plus,
  RefreshCw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '@/components/layout/DashboardLayout';
import PageHeader from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/Badge';
import { Alert, EmptyState, ErrorState } from '@/components/ui/Feedback';
import {
  AIInsightPanel,
  ConfirmationDialog,
  DetailDrawer,
  FormStepper,
  PageToolbar,
  SeverityBadge,
} from '@/components/ui/SaasPrimitives';
import api from '@/lib/api';
import { useCurrentUser } from '@/lib/hooks';
import { downloadJson } from '@/lib/csvExport';

interface AdvisorProfile {
  id: string;
  name: string;
  department: string;
  skills: string[];
  interests: string[];
}

interface ActiveGroupInfo {
  id: string;
  name: string;
  status: string;
  department?: string;
  can_submit_proposal: boolean;
  existing_topics_count: number;
  members: Array<{ id: string; name: string; department?: string; skills: string[] }>;
  combined_skills: string[];
}

interface SavedDraft {
  id: string;
  title: string;
  problem_statement: string;
  description?: string;
  domain?: string;
  department?: string;
  skills?: string[];
  tech_stack?: string[];
  target_audience?: string;
  expected_impact?: string;
  duration?: string;
  status: string;
  updated_at: string;
}

interface SavedRecommendation {
  id: string;
  problem_statement_id: string;
  title: string;
  domain: string;
  status: string;
  overall_score: number | null;
  scores: Record<string, number | null>;
  similar_projects?: Array<{ id?: string; title: string; domain?: string; similarity: number; reason?: string }>;
  ai_suggestions?: {
    overall_verdict?: string;
    problem_statement_rewrite?: string;
    scope_adjustment?: string;
    improvement_suggestions?: string[];
    missing_features?: string[];
    tech_recommendations?: string[];
    risks?: string[];
    milestones?: string[];
    mentor_questions?: string[];
    model_mode?: string;
  };
  warnings?: Array<{ type?: string; severity?: string; message: string }>;
  keywords?: string[];
  version: number;
  model_version: string;
  updated_at: string;
  analysis_mode?: string;
  total_projects_compared?: number;
}

interface DiscoveryIdea {
  id: string;
  title: string;
  description: string;
  domain: string;
  difficulty: string;
  suggested_technologies: string[];
  required_skills: string[];
  fit_reason: string;
  learning_outcomes: string[];
  source_type: string;
}

type JourneyTab = 'discover' | 'analyze' | 'history';

export default function StudentProjectAdvisorPage() {
  const user = useCurrentUser();
  const [journey, setJourney] = useState<JourneyTab>('analyze');

  const [profile, setProfile] = useState<AdvisorProfile | null>(null);
  const [activeGroup, setActiveGroup] = useState<ActiveGroupInfo | null>(null);
  const [drafts, setDrafts] = useState<SavedDraft[]>([]);
  const [recommendations, setRecommendations] = useState<SavedRecommendation[]>([]);
  const [loadingContext, setLoadingContext] = useState(true);
  const [contextError, setContextError] = useState('');

  // Discover state
  const [discoverDomain, setDiscoverDomain] = useState('');
  const [discoverTech, setDiscoverTech] = useState('');
  const [discovering, setDiscovering] = useState(false);
  const [ideas, setIdeas] = useState<DiscoveryIdea[]>([]);
  const [corpusNote, setCorpusNote] = useState('');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Guided Form state (minimal required: title + problem_statement)
  const [draftId, setDraftId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [description, setDescription] = useState('');
  const [domain, setDomain] = useState('');
  const [techStackText, setTechStackText] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [expectedImpact, setExpectedImpact] = useState('');
  const [duration, setDuration] = useState('1 Semester');
  const [showOptionalSteps, setShowOptionalSteps] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [improving, setImproving] = useState(false);
  const [activeReport, setActiveReport] = useState<SavedRecommendation | null>(null);
  const [showScoreDetails, setShowScoreDetails] = useState(false);

  // Proposal conversion modal
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalAbstract, setProposalAbstract] = useState('');
  const [submittingProposal, setSubmittingProposal] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const loadContext = useCallback(async () => {
    setLoadingContext(true);
    setContextError('');
    try {
      const res = await api.get('/student/advisor-context');
      const d = res.data.data;
      setProfile(d.profile || null);
      setActiveGroup(d.active_group || null);
      setDrafts(d.drafts || []);
      setRecommendations(d.recommendations || []);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not load your academic profile and saved drafts.';
      setContextError(msg);
    } finally {
      setLoadingContext(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadContext();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadContext]);

  const parseTags = (raw: string) => raw.split(',').map((s) => s.trim()).filter(Boolean);

  const handleDiscover = async () => {
    setDiscovering(true);
    try {
      const res = await api.post('/student/advisor/discover', {
        domain: discoverDomain.trim(),
        tech_stack: parseTags(discoverTech),
      });
      setIdeas(res.data.ideas || []);
      setCorpusNote(res.data.corpus_note || '');
    } catch {
      toast.error('Project discovery request failed.');
    } finally {
      setDiscovering(false);
    }
  };

  const loadDraftIntoForm = (draft: SavedDraft) => {
    setDraftId(draft.id);
    setTitle(draft.title || '');
    setProblemStatement(draft.problem_statement || '');
    setDescription(draft.description || '');
    setDomain(draft.domain || '');
    setTechStackText((draft.tech_stack || []).join(', '));
    setTargetAudience(draft.target_audience || '');
    setExpectedImpact(draft.expected_impact || '');
    setDuration(draft.duration || '1 Semester');
    setShowOptionalSteps(Boolean(draft.description || draft.tech_stack?.length || draft.target_audience));
    setActiveReport(null);
    setJourney('analyze');
  };

  const openSavedRecommendation = async (recId: string) => {
    try {
      const res = await api.get(`/recommendation/${recId}`);
      const r = res.data.recommendation;
      setDraftId(r.problem_statement_id);
      setTitle(r.title || '');
      setProblemStatement(r.problem_statement_text || '');
      setDescription(r.description || '');
      setDomain(r.domain || '');
      setTechStackText((r.tech_stack || []).join(', '));
      setActiveReport({
        ...r,
        overall_score: r.scores?.overall ?? null,
        total_projects_compared: r.similar_projects?.length ?? 0,
      });
      setJourney('analyze');
    } catch {
      toast.error('Failed to open saved recommendation report.');
    }
  };

  const handleSaveDraft = async (customTitle?: string, customDesc?: string, customDomain?: string, customTech?: string[]) => {
    const useTitle = (customTitle ?? title).trim();
    if (!useTitle) {
      toast.error('Please provide a project title before saving.');
      return null;
    }
    setSavingDraft(true);
    try {
      const res = await api.post('/problem/draft', {
        id: customTitle ? undefined : draftId,
        title: useTitle,
        problem_statement: customTitle ? customDesc : problemStatement.trim(),
        description: customTitle ? customDesc : description.trim(),
        domain: (customDomain ?? domain).trim(),
        department: profile?.department || '',
        skills: activeGroup?.combined_skills || profile?.skills || [],
        tech_stack: customTech ?? parseTags(techStackText),
        target_audience: targetAudience.trim(),
        expected_impact: expectedImpact.trim(),
        duration,
        group_id: activeGroup?.id || undefined,
      });
      const saved: SavedDraft = res.data.problem_statement;
      if (!customTitle) setDraftId(saved.id);
      toast.success('Draft saved cleanly.');
      void loadContext();
      return saved;
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not save draft.';
      toast.error(msg);
      return null;
    } finally {
      setSavingDraft(false);
    }
  };

  const handleAnalyze = async () => {
    if (!title.trim() || !problemStatement.trim()) {
      toast.error('Project title and problem statement are required.');
      return;
    }
    setAnalyzing(true);
    setSubmittedSuccess(false);
    try {
      const res = await api.post('/problem/analyze', {
        problem_statement_id: draftId || undefined,
        title: title.trim(),
        problem_statement: problemStatement.trim(),
        description: description.trim(),
        domain: domain.trim(),
        department: profile?.department || '',
        skills: activeGroup?.combined_skills || profile?.skills || [],
        tech_stack: parseTags(techStackText),
        target_audience: targetAudience.trim(),
        expected_impact: expectedImpact.trim(),
        duration,
        team_members: (activeGroup?.members || []).map((m) => ({ name: m.name, skills: m.skills })),
        group_id: activeGroup?.id || undefined,
      });
      const payload = res.data;
      setDraftId(payload.problem_statement_id);
      setActiveReport({
        id: payload.recommendation_id,
        problem_statement_id: payload.problem_statement_id,
        title: title.trim(),
        domain: domain.trim(),
        status: 'analyzed',
        overall_score: payload.scores?.overall ?? null,
        scores: payload.scores || {},
        similar_projects: payload.similar_projects || [],
        ai_suggestions: payload.ai_suggestions || {},
        warnings: payload.warnings || [],
        keywords: payload.keywords || [],
        version: payload.version || 1,
        model_version: payload.model_version,
        updated_at: new Date().toISOString(),
        analysis_mode: payload.analysis_mode,
        total_projects_compared: payload.total_projects_compared,
      });
      toast.success(
        payload.analysis_mode === 'deterministic_checks'
          ? 'Completed deterministic readiness check (AI service offline).'
          : `Analysis report v${payload.version || 1} saved!`,
      );
      void loadContext();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Problem statement analysis failed.';
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRequestImprovement = async () => {
    if (!activeReport) return;
    setImproving(true);
    try {
      const res = await api.post('/problem/improve', {
        problem_statement_id: activeReport.problem_statement_id,
        title,
        problem_statement: problemStatement,
        description,
        domain,
        tech_stack: parseTags(techStackText),
        scores: activeReport.scores,
        similar_projects: activeReport.similar_projects || [],
      });
      setActiveReport((prev) =>
        prev ? { ...prev, ai_suggestions: { ...prev.ai_suggestions, ...res.data } } : prev,
      );
      toast.success('Generated fresh editable refinement suggestions.');
    } catch {
      toast.error('Improvement request failed.');
    } finally {
      setImproving(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    try {
      await api.delete(`/problem/draft/${id}`);
      if (draftId === id) {
        setDraftId(null);
        setActiveReport(null);
      }
      toast.success('Draft removed.');
      void loadContext();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not remove draft.';
      toast.error(msg);
    }
  };

  const handleSubmitProposal = async () => {
    if (!activeReport?.problem_statement_id) return;
    setSubmittingProposal(true);
    try {
      await api.post(`/problem/${activeReport.problem_statement_id}/convert-proposal`, {
        title: proposalTitle.trim(),
        abstract: proposalAbstract.trim(),
        domain_tags: domain.trim() ? [domain.trim()] : [],
        technology_tags: parseTags(techStackText),
        submit_now: true,
      });
      setProposalModalOpen(false);
      setSubmittedSuccess(true);
      toast.success('Topic proposal submitted for faculty mentor review!');
      void loadContext();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Could not submit proposal.';
      toast.error(msg);
    } finally {
      setSubmittingProposal(false);
    }
  };

  const currentStep = activeReport ? 3 : showOptionalSteps ? 1 : 0;

  return (
    <DashboardLayout role="student" title="Project Advisor" userName={user?.name || 'Student'}>
      <PageToolbar
        breadcrumbs={[{ label: 'Student', href: '/student' }, { label: 'Project Advisor' }]}
        loading={loadingContext}
        onRefresh={loadContext}
        actions={
          <button
            type="button"
            onClick={() => {
              setDraftId(null);
              setTitle('');
              setProblemStatement('');
              setDescription('');
              setActiveReport(null);
              setJourney('analyze');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            New Idea
          </button>
        }
      />

      <PageHeader
        title="Project Advisor"
        description="Discover capstone ideas, validate problem clarity and feasibility against your team profile, and convert refined drafts into proposals."
      />

      {/* Auto-loaded Institutional Profile & Active Group Strip */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <Users className="h-4 w-4 text-brand" />
            {activeGroup ? `Group: ${activeGroup.name}` : 'No Active Group Yet'}
          </span>
          {activeGroup && <StatusBadge status={activeGroup.status} />}
          <span className="text-slate-500">
            Department: <strong className="text-slate-700">{profile?.department || 'Unspecified'}</strong>
          </span>
          <span className="text-slate-500">
            Team Skills: <strong className="text-slate-700">{(activeGroup?.combined_skills || profile?.skills || []).slice(0, 5).join(', ') || 'None listed yet'}</strong>
          </span>
        </div>
        {!activeGroup && (
          <Link href="/student/groups" className="font-semibold text-brand underline">
            Form or Join a Group →
          </Link>
        )}
      </div>

      {contextError && (
        <div className="mb-6">
          <ErrorState title="Unable to load advisor workspace" description={contextError} onRetry={loadContext} />
        </div>
      )}

      {/* Three Primary Journeys Navigation */}
      <div className="mb-6 flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { key: 'discover', label: 'Explore Project Ideas', icon: Compass },
          { key: 'analyze', label: activeReport ? 'Analysis & Improvement Report' : 'Analyse & Refine Idea', icon: Sparkles },
          { key: 'history', label: `Saved Drafts & Versions (${drafts.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = journey === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setJourney(tab.key as JourneyTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                active ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ─── JOURNEY 1: EXPLORE PROJECT IDEAS ──────────────────────────── */}
      {journey === 'discover' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Find Ideas Tailored to Your Profile</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Your department ({profile?.department || 'general'}) and skills are automatically included. Add an optional focus area below:
            </p>
            <div className="mt-4 grid gap-3 md:grid-cols-12">
              <input
                type="text"
                value={discoverDomain}
                onChange={(e) => setDiscoverDomain(e.target.value)}
                placeholder="Domain focus (e.g. Healthcare AI, Smart Campus, Cybersecurity)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 md:col-span-5"
              />
              <input
                type="text"
                value={discoverTech}
                onChange={(e) => setDiscoverTech(e.target.value)}
                placeholder="Preferred tech (comma-separated, e.g. React, FastAPI)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 md:col-span-4"
              />
              <button
                type="button"
                disabled={discovering}
                onClick={handleDiscover}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover md:col-span-3"
              >
                <Lightbulb className="h-4 w-4" />
                {discovering ? 'Searching...' : 'Discover Project Ideas'}
              </button>
            </div>
          </div>

          {corpusNote && (
            <Alert title="Discovery & Uniqueness Disclaimer" tone="info">
              {corpusNote}
            </Alert>
          )}

          {ideas.length === 0 ? (
            <EmptyState
              title="Ready when you are"
              description="Click Discover Project Ideas above to generate tailored capstone starting concepts matched to your department and skills."
            />
          ) : (
            <div className="space-y-4">
              {compareIds.length >= 2 && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-indigo-950">Side-by-Side Comparison ({compareIds.length} ideas selected)</span>
                    <button type="button" onClick={() => setCompareIds([])} className="text-indigo-700 underline">Clear compare</button>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {ideas.filter((id) => compareIds.includes(id.id)).map((item) => (
                      <div key={item.id} className="rounded-lg border border-indigo-200 bg-white p-3">
                        <p className="font-semibold text-slate-900">{item.title}</p>
                        <p className="mt-1 text-slate-600">Difficulty: {item.difficulty} · Tech: {item.suggested_technologies.join(', ')}</p>
                        <p className="mt-1 text-slate-500">{item.fit_reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-3">
                {ideas.map((idea) => {
                  const inCompare = compareIds.includes(idea.id);
                  return (
                    <div key={idea.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {idea.source_type === 'ai_discovery_template' ? 'AI Starting Template' : 'Indexed Reference'}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500">{idea.difficulty}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{idea.title}</h3>
                        <p className="text-xs leading-relaxed text-slate-600">{idea.description}</p>
                        <p className="text-[11px] text-slate-500"><strong>Why it fits:</strong> {idea.fit_reason}</p>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {idea.suggested_technologies.map((tech) => (
                            <span key={tech} className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-700">{tech}</span>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setTitle(idea.title);
                            setProblemStatement(idea.description);
                            setDomain(idea.domain);
                            setTechStackText(idea.suggested_technologies.join(', '));
                            setDraftId(null);
                            setActiveReport(null);
                            setJourney('analyze');
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
                        >
                          Analyse This Idea
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveDraft(idea.title, idea.description, idea.domain, idea.suggested_technologies)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCompareIds((prev) =>
                              prev.includes(idea.id) ? prev.filter((x) => x !== idea.id) : [...prev.slice(-1), idea.id],
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                            inCompare ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {inCompare ? 'Comparing' : 'Compare'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── JOURNEY 2: ANALYSE & IMPROVE REPORT ───────────────────────── */}
      {journey === 'analyze' && (
        <div className="space-y-6">
          <FormStepper
            currentStep={currentStep}
            steps={[
              { label: 'Core Problem', description: 'Title & statement' },
              { label: 'Scope & Stack', description: 'Optional details' },
              { label: 'Team Auto-Sync', description: activeGroup ? activeGroup.name : 'Individual' },
              { label: 'Readiness Brief', description: activeReport ? `v${activeReport.version}` : 'Pending analysis' },
            ]}
          />

          {submittedSuccess && (
            <Alert title="Topic proposal submitted cleanly!" tone="success">
              Your proposal is now queued under your project group for faculty mentor review. Visit <Link href="/student/topics" className="underline font-semibold">Topics</Link> to track review status.
            </Alert>
          )}

          {/* Concise Guided Input Form */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-800" htmlFor="advisor-title">
                  Project Title <span className="text-red-600">*</span>
                </label>
                <input
                  id="advisor-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Offline-First Clinical Triage Queue for Campus Health Centers"
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-800" htmlFor="advisor-problem">
                  What real-world problem are you solving, and who faces it? <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="advisor-problem"
                  rows={3}
                  value={problemStatement}
                  onChange={(e) => setProblemStatement(e.target.value)}
                  placeholder="Describe the pain point clearly, who is affected, and how success can be measured..."
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-brand focus:outline-none"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowOptionalSteps((p) => !p)}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  {showOptionalSteps ? 'Hide optional scope, stack & impact details' : '+ Add proposed workflow, technology stack & impact criteria (optional)'}
                </button>

                {showOptionalSteps && (
                  <div className="mt-4 grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-slate-700">Proposed Solution & Architecture Workflow</label>
                      <textarea
                        rows={2}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Summarize main modules, APIs, data store, or ML pipeline..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Academic Domain</label>
                      <input
                        type="text"
                        value={domain}
                        onChange={(e) => setDomain(e.target.value)}
                        placeholder="e.g. Web Platforms, Applied NLP"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Planned Technology Stack</label>
                      <input
                        type="text"
                        value={techStackText}
                        onChange={(e) => setTechStackText(e.target.value)}
                        placeholder="Next.js, Express, PostgreSQL"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Target Users</label>
                      <input
                        type="text"
                        value={targetAudience}
                        onChange={(e) => setTargetAudience(e.target.value)}
                        placeholder="e.g. Capstone mentors & students"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Measurable Evaluation Criteria</label>
                      <input
                        type="text"
                        value={expectedImpact}
                        onChange={(e) => setExpectedImpact(e.target.value)}
                        placeholder="e.g. Reduce turnaround delay by verified test scenarios"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={savingDraft}
                  onClick={() => void handleSaveDraft()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingDraft ? 'Saving...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={handleAnalyze}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  {analyzing ? 'Analysing Project Idea...' : activeReport ? 'Re-Analyse Updated Draft' : 'Analyse My Idea'}
                </button>
              </div>
            </div>
          </div>

          {/* Decision-Support Report */}
          {activeReport && (
            <div className="space-y-5">
              {(activeReport.warnings || []).map((w, idx) => (
                <Alert key={idx} title={w.type === 'ai_offline' ? 'Deterministic Readiness Mode' : 'Similarity Notice'} tone="warning">
                  {w.message}
                </Alert>
              ))}

              <AIInsightPanel
                title={`Overall Readiness Brief (Version ${activeReport.version})`}
                mode={activeReport.analysis_mode === 'model_backed' ? 'model_backed' : 'deterministic'}
                summary={activeReport.ai_suggestions?.overall_verdict || 'Your draft has been evaluated against completeness, clarity, and team skill alignment.'}
                notes={activeReport.ai_suggestions?.improvement_suggestions}
                action={
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowScoreDetails(true)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      View Score Methodology
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadJson(`advisor-report-v${activeReport.version}.json`, activeReport)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Export JSON
                    </button>
                  </div>
                }
              />

              {/* Editable AI Before/After Refinement */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">AI-Guided Improvement Draft (Editable)</h3>
                  <button
                    type="button"
                    disabled={improving}
                    onClick={handleRequestImprovement}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${improving ? 'animate-spin' : ''}`} />
                    Regenerate Suggestions
                  </button>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <p className="font-semibold text-slate-700">Your Current Problem Statement</p>
                    <p className="mt-1.5 text-slate-600">{problemStatement}</p>
                  </div>
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/40 p-3.5 text-xs">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-indigo-950">Suggested Clarified Framing</p>
                      {activeReport.ai_suggestions?.problem_statement_rewrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setProblemStatement(activeReport.ai_suggestions!.problem_statement_rewrite!);
                            toast.success('Applied suggested wording to your editable draft.');
                          }}
                          className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          <Check className="h-3 w-3" />
                          Apply to Draft
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-slate-700">
                      {activeReport.ai_suggestions?.problem_statement_rewrite || 'No rewrite generated.'}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 md:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-slate-200 p-3.5">
                    <p className="font-semibold text-slate-900">Missing Elements & Feasibility Risks</p>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600">
                      {(activeReport.ai_suggestions?.missing_features || []).map((m, i) => <li key={`m-${i}`}>{m}</li>)}
                      {(activeReport.ai_suggestions?.risks || []).map((r, i) => <li key={`r-${i}`}>{r}</li>)}
                    </ul>
                  </div>

                  <div className="rounded-lg border border-slate-200 p-3.5">
                    <p className="font-semibold text-slate-900">
                      Similar Indexed Projects ({activeReport.similar_projects?.length || 0})
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Covers CapstoneX corpus only ({activeReport.total_projects_compared || 0} compared); similarity does not establish plagiarism.
                    </p>
                    {(!activeReport.similar_projects || activeReport.similar_projects.length === 0) ? (
                      <p className="mt-2 text-slate-500">Novelty could not be verified externally or no indexed matches were found.</p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {activeReport.similar_projects.slice(0, 4).map((sim, idx) => (
                          <li key={idx} className="rounded bg-slate-50 px-2.5 py-1.5">
                            <span className="font-semibold text-slate-800">{sim.title}</span> ({Math.round(sim.similarity)}%)
                            {sim.reason && <p className="text-[11px] text-slate-500">{sim.reason}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Proposal Conversion CTA */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="text-xs">
                    <p className="flex items-center gap-1.5 font-semibold text-emerald-950">
                      <BookOpenCheck className="h-4 w-4 text-emerald-700" />
                      Ready to prepare an official project proposal?
                    </p>
                    <p className="mt-0.5 text-emerald-800">
                      {activeGroup?.can_submit_proposal
                        ? `Group ${activeGroup.name} is pending_approval and eligible for submission.`
                        : activeGroup
                        ? `Group ${activeGroup.name} status is '${activeGroup.status}' (${activeGroup.existing_topics_count} topics submitted).`
                        : 'Join and finalize a group first before official submission.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!activeGroup?.can_submit_proposal}
                    onClick={() => {
                      setProposalTitle(title.trim());
                      setProposalAbstract(`${problemStatement.trim()}\n\n${description.trim()}`.trim());
                      setProposalModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Convert to Group Proposal
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── JOURNEY 3: SAVED DRAFTS & REPORTS ─────────────────────────── */}
      {journey === 'history' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Saved Problem Drafts ({drafts.length})</h2>
            {drafts.length === 0 ? (
              <p className="text-xs text-slate-500">No drafts saved yet. Start under Analyse & Refine Idea.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {drafts.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-slate-900">{d.title}</p>
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {d.domain || 'Unspecified'} · Updated {new Date(d.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadDraftIntoForm(d)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Reopen
                      </button>
                      {d.status !== 'submitted' && (
                        <button
                          type="button"
                          aria-label={`Delete draft ${d.title}`}
                          onClick={() => void handleDeleteDraft(d.id)}
                          className="rounded-md border border-red-200 p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Analyzed Reports ({recommendations.length})</h2>
            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-500">No recommendation reports generated yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recommendations.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-slate-900">{rec.title}</p>
                        <SeverityBadge level="info" label={`v${rec.version}`} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Model: {rec.model_version} · {new Date(rec.updated_at).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void openSavedRecommendation(rec.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" />
                      Open Report
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Expandable Score & Methodology Drawer */}
      <DetailDrawer
        open={showScoreDetails}
        onClose={() => setShowScoreDetails(false)}
        title="Detailed Heuristic Scores & Limitations"
        subtitle={activeReport ? `Model: ${activeReport.model_version} · Version ${activeReport.version}` : ''}
      >
        {activeReport && (
          <div className="space-y-4 text-xs">
            <Alert title="Heuristic Methodology Disclosure" tone="info">
              Numeric dimension values combine keyword taxonomy matching, text completeness rules, and skill overlap ratios. Commercial viability is omitted (`null`) unless market data is provided; repository similarity only inspects CapstoneX indexed records.
            </Alert>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {Object.entries(activeReport.scores || {}).map(([k, val]) => (
                <div key={k} className="flex items-center justify-between px-4 py-2.5">
                  <span className="font-medium capitalize text-slate-700">{k.replaceAll('_', ' ')}</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {val === null || val === undefined ? 'Not evaluated' : `${Math.round(val)}/100`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </DetailDrawer>

      {/* Convert to Proposal Confirmation Dialog */}
      <ConfirmationDialog
        open={proposalModalOpen}
        onClose={() => setProposalModalOpen(false)}
        onConfirm={handleSubmitProposal}
        busy={submittingProposal}
        title="Submit Project Proposal for Faculty Review"
        description={`Submitting directly to group "${activeGroup?.name || ''}". Edit your final title and abstract below before submitting.`}
        confirmLabel="Submit Proposal"
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Proposal Title</label>
            <input
              type="text"
              value={proposalTitle}
              onChange={(e) => setProposalTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Abstract</label>
            <textarea
              rows={4}
              value={proposalAbstract}
              onChange={(e) => setProposalAbstract(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>
      </ConfirmationDialog>
    </DashboardLayout>
  );
}
