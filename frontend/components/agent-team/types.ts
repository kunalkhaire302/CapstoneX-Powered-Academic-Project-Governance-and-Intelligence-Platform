export type Role = 'student' | 'mentor' | 'admin';

export type RunStatus =
  | 'queued'
  | 'running'
  | 'awaiting_approval'
  | 'approved'
  | 'rejected'
  | 'revision_requested'
  | 'failed'
  | 'cancelled';

export type WorkspaceTab = 'overview' | 'assistant' | 'workflows' | 'actions' | 'history';

export interface Group {
  id: string;
  name: string;
  department?: string;
  status?: string;
  mentor_id?: string | null;
}

export interface AgentDef {
  key: string;
  name: string;
  objective: string;
  sequence: number;
}

export interface WorkflowDef {
  key: string;
  label: string;
  category: string;
  description: string;
  defaultObjective: string;
  agents: string[];
  tools: string[];
  requiresApproval: boolean;
}

export interface ToolDef {
  name: string;
  description: string;
  category: string;
  requiresApproval: boolean;
  allowedRoles: Role[];
}

export interface EvidenceItem {
  id: string;
  type: string;
  title: string;
  detail?: string;
  source_url?: string;
  record_type?: string;
  record_id?: string;
}

export interface FindingItem {
  title: string;
  detail: string;
  severity: 'low' | 'medium' | 'high' | 'critical' | string;
  evidence_ids: string[];
}

export interface ActionProposal {
  id?: string;
  run_id?: string;
  group_id?: string;
  title: string;
  description?: string;
  reason: string;
  priority: 'low' | 'medium' | 'high' | 'critical' | string;
  action_type: string;
  responsible_role: Role | string;
  expected_outcome?: string | null;
  requires_approval: boolean;
  status?: 'pending' | 'awaiting_approval' | 'in_progress' | 'completed' | 'dismissed' | 'rejected' | 'executed';
  evidence_ids?: string[];
  context_version?: string | null;
  created_at?: string;
}

export interface AgentTask {
  id: string;
  agent_key: string;
  agent_name: string;
  objective: string;
  status: string;
  confidence?: number | null;
  latency_ms?: number;
  error_message?: string | null;
  result_json?: {
    summary?: string;
    findings?: FindingItem[];
    recommendations?: string[];
    proposed_actions?: ActionProposal[];
    evidence?: EvidenceItem[];
    missing_evidence?: string[];
    model_source?: string;
  };
}

export interface ExecutionEvent {
  id: string;
  stage: string;
  event_type: string;
  agent_key?: string | null;
  message: string;
  created_at: string;
}

export interface AgentRun {
  id: string;
  group_id: string;
  objective: string;
  workflow: string;
  status: RunStatus;
  current_stage?: string;
  model_mode?: 'model_backed' | 'deterministic_checks' | 'partial' | string;
  context_version?: string | null;
  is_stale?: boolean;
  confidence?: number | null;
  estimated_cost?: number;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  token_usage_json?: { total_tokens?: number; input_tokens?: number; output_tokens?: number };
  error_message?: string | null;
  tasks: AgentTask[];
  events?: ExecutionEvent[];
  action_proposals?: ActionProposal[];
  approvals?: Array<{
    id: string;
    decision: string;
    comment?: string | null;
    created_at: string;
    reviewer?: { id: string; name: string; role: string };
  }>;
  group?: Group;
  quality_report_json?: {
    passed?: boolean;
    score?: number | null;
    evidence_coverage?: number;
    issues?: string[];
    revision_count?: number;
  };
  final_report_json?: {
    executive_summary?: string;
    decision?: string;
    strengths?: string[];
    risks?: string[];
    prioritized_actions?: string[];
    recommended_actions?: ActionProposal[];
    needs_attention?: string[];
    missing_evidence?: string[];
    evidence_ids?: string[];
    human_review_notes?: string | string[];
  };
}

export interface ProjectContextSnapshot {
  context_version: string;
  retrieved_at: string;
  verified_db: {
    group: {
      id: string;
      name: string;
      department?: string;
      status: string;
      member_count: number;
      mentor?: { id: string; name: string; email?: string } | null;
      members?: Array<{ id: string; name: string; status: string }>;
    };
    topics: Array<{ id: string; title: string; status: string; domain?: string; ai_similarity_score?: number }>;
    logbooks_summary: {
      total_submitted: number;
      approved_count: number;
      rejected_count: number;
      feedback_count: number;
      latest_week: number | null;
      recent: Array<{ id: string; week_number: number; status: string; summary: string }>;
    };
    deadlines: {
      overdue_weeks: Array<{ week_number: number; title?: string; deadline?: string }>;
      upcoming_weeks: Array<{ week_number: number; title?: string; deadline?: string }>;
    };
    evaluations: Array<{ id: string; evaluation_type?: string; total_marks?: number; submitted_at?: string }>;
    risk_scores: Array<{ id: string; risk_level: string; score: number }>;
    meetings: Array<{ id: string; title?: string; scheduled_at?: string; status?: string }>;
  };
  evidence_manifest: EvidenceItem[];
  missing_information: string[];
}

export interface ProactiveAlert {
  id: string;
  group_id: string;
  alert_key: string;
  severity: 'info' | 'warning' | 'critical' | string;
  title: string;
  detail: string;
  status: string;
  created_at: string;
}

export interface ConversationSummary {
  id: string;
  group_id: string;
  title: string;
  updated_at: string;
  created_at: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  structured_json?: {
    workflow_used?: string;
    model_mode?: string;
    citations?: EvidenceItem[];
    missing_information?: string[];
    proposed_actions?: ActionProposal[];
  };
}

export interface MemoryItem {
  id: string;
  group_id: string;
  memory_type: string;
  title: string;
  content: string;
  is_active: boolean;
  created_at: string;
}

export interface ServiceStatus {
  available: boolean;
  reason?: string | null;
  provider?: string;
  model?: string;
  fallback_model?: string | null;
  circuit_state?: string;
  mode?: string;
}

export interface DiagnosticsData {
  provider: ServiceStatus;
  totals: {
    runs_sampled: number;
    total_tokens: number;
    estimated_cost: number;
    avg_latency_ms: number | null;
    tool_executions: number;
  };
  by_status: Record<string, number>;
  by_model_mode: Record<string, number>;
}
