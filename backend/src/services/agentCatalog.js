const AGENT_CATALOG = Object.freeze([
  { key: 'head_agent', name: 'Head Agent', objective: 'Plan, coordinate, reconcile specialist findings, and produce the final decision brief.', sequence: 1 },
  { key: 'project_analyst', name: 'Project Analyst', objective: 'Evaluate requirements, scope, feasibility, completeness, users, and measurable outcomes.', sequence: 2 },
  { key: 'technical_reviewer', name: 'Technical Reviewer', objective: 'Evaluate architecture, technology choices, implementation risks, security, and operability.', sequence: 3 },
  { key: 'research_agent', name: 'Research Agent', objective: 'Assess novelty using supplied evidence and identify claims that still require external verification.', sequence: 4 },
  { key: 'documentation_agent', name: 'Documentation Agent', objective: 'Assess documentation readiness and create a concise structure for missing project artifacts.', sequence: 5 },
  { key: 'progress_monitor', name: 'Progress Monitor', objective: 'Evaluate milestones, deadlines, dependencies, blockers, and measurable delivery signals.', sequence: 6 },
  { key: 'recommendation_agent', name: 'Recommendation Agent', objective: 'Prioritize practical next actions, technologies, resources, and risk-reduction measures.', sequence: 7 },
  { key: 'communication_agent', name: 'Communication Agent', objective: 'Create clear stakeholder updates, review questions, reminders, and approval-ready messaging.', sequence: 8 },
  { key: 'quality_auditor', name: 'Quality Auditor', objective: 'Check source references, rubric coverage and whether revision is required.', sequence: 9 },
]);

const WORKFLOW_CATALOG = Object.freeze([
  {
    key: 'proposal_review',
    label: 'Review project proposal',
    category: 'planning',
    description: 'Checks scope, feasibility, novelty evidence, technical readiness, and submission quality.',
    defaultObjective: 'Review this capstone proposal for requirements completeness, feasibility, novelty evidence, and technical readiness.',
    agents: ['head_agent', 'project_analyst', 'technical_reviewer', 'research_agent', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_previous_reviews', 'search_project_evidence'],
    requiresApproval: false,
  },
  {
    key: 'progress_review',
    label: 'Check project progress',
    category: 'tracking',
    description: 'Evaluates weekly logbooks, deadlines, blockers, and recommends prioritized next actions.',
    defaultObjective: 'Review current project progress against weekly logbooks and deadlines, identify blockers, and propose practical next actions.',
    agents: ['head_agent', 'progress_monitor', 'documentation_agent', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_weekly_logbooks', 'get_project_deadlines', 'get_mentor_feedback', 'get_project_meetings'],
    requiresApproval: false,
  },
  {
    key: 'technical_review',
    label: 'Find technical & security issues',
    category: 'engineering',
    description: 'Reviews architecture, stack selection, API boundaries, testing gaps, and delivery risk.',
    defaultObjective: 'Review the system architecture, security boundaries, data design, testing coverage, and deployment readiness.',
    agents: ['head_agent', 'technical_reviewer', 'documentation_agent', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_weekly_logbooks', 'search_project_evidence'],
    requiresApproval: false,
  },
  {
    key: 'complete_health_review',
    label: 'Complete project health review',
    category: 'comprehensive',
    description: 'Full cross-functional audit across requirements, technical architecture, logbooks, risks, and readiness.',
    defaultObjective: 'Perform a comprehensive project health check across scope, technical design, weekly progress, documentation, and risks.',
    agents: ['head_agent', 'project_analyst', 'technical_reviewer', 'documentation_agent', 'progress_monitor', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_members', 'get_project_proposal', 'get_weekly_logbooks', 'get_project_deadlines', 'get_project_risks'],
    requiresApproval: false,
  },
  {
    key: 'project_planning',
    label: 'Create project & milestone plan',
    category: 'planning',
    description: 'Structures phased milestones, dependencies, and measurable exit criteria based on academic deadlines.',
    defaultObjective: 'Generate a realistic, phased project and milestone plan aligned with current progress and academic deadlines.',
    agents: ['head_agent', 'project_analyst', 'progress_monitor', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_project_deadlines', 'get_weekly_logbooks'],
    requiresApproval: false,
  },
  {
    key: 'milestone_planning',
    label: 'Plan weekly milestones',
    category: 'planning',
    description: 'Breaks upcoming weeks into owner-assigned deliverables and completion signals.',
    defaultObjective: 'Create actionable weekly milestone targets with owners, dependencies, and verification signals.',
    agents: ['head_agent', 'progress_monitor', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_members', 'get_project_deadlines', 'get_weekly_logbooks'],
    requiresApproval: false,
  },
  {
    key: 'risk_analysis',
    label: 'Analyse project risks & blockers',
    category: 'governance',
    description: 'Inspects late logbooks, missing approvals, stored risk scores, and technical blockers.',
    defaultObjective: 'Diagnose why this project may be at risk using persisted records and propose prioritized risk mitigations.',
    agents: ['head_agent', 'progress_monitor', 'technical_reviewer', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_risks', 'get_weekly_logbooks', 'get_project_deadlines'],
    requiresApproval: false,
  },
  {
    key: 'requirements_analysis',
    label: 'Analyse requirements & scope',
    category: 'planning',
    description: 'Checks functional/nonfunctional requirements, stakeholder clarity, and unrealistic scope.',
    defaultObjective: 'Analyse functional and nonfunctional requirements, detect scope gaps, and define measurable acceptance criteria.',
    agents: ['head_agent', 'project_analyst', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_previous_reviews'],
    requiresApproval: false,
  },
  {
    key: 'documentation_review',
    label: 'Review documentation completeness',
    category: 'documentation',
    description: 'Audits SRS, proposal, logbooks, test records, and creates editable missing outlines.',
    defaultObjective: 'Identify missing project documentation and draft structured outlines grounded in verified project records.',
    agents: ['head_agent', 'documentation_agent', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_weekly_logbooks'],
    requiresApproval: false,
  },
  {
    key: 'research_novelty_review',
    label: 'Review research & novelty evidence',
    category: 'research',
    description: 'Reviews supplied references and similarity checks while flagging claims needing external citation.',
    defaultObjective: 'Assess supplied research references, compare stated approaches, and flag unsupported novelty claims.',
    agents: ['head_agent', 'research_agent', 'project_analyst', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'search_project_evidence'],
    requiresApproval: false,
  },
  {
    key: 'architecture_review',
    label: 'Architecture & database review',
    category: 'engineering',
    description: 'Evaluates system layers, database schema, API contracts, and operational reliability.',
    defaultObjective: 'Inspect documented system architecture, data model integrity, API security, and scaling risks.',
    agents: ['head_agent', 'technical_reviewer', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'search_project_evidence'],
    requiresApproval: false,
  },
  {
    key: 'weekly_logbook_analysis',
    label: 'Weekly logbook & cadence review',
    category: 'tracking',
    description: 'Compares weekly logbook submissions against deadlines and mentor feedback.',
    defaultObjective: 'Analyse weekly logbook submissions, missed weeks, mentor feedback patterns, and next-week focus.',
    agents: ['head_agent', 'progress_monitor', 'documentation_agent', 'communication_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_weekly_logbooks', 'get_mentor_feedback', 'get_project_deadlines'],
    requiresApproval: false,
  },
  {
    key: 'mentor_feedback_drafting',
    label: 'Draft mentor review feedback',
    category: 'communication',
    description: 'Prepares editable, evidence-cited feedback and meeting talking points for faculty review.',
    defaultObjective: 'Draft constructive, evidence-cited mentor review feedback and discussion questions for human review.',
    agents: ['head_agent', 'progress_monitor', 'communication_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_weekly_logbooks', 'get_mentor_feedback', 'get_project_evaluations'],
    requiresApproval: true,
  },
  {
    key: 'review_preparation',
    label: 'Prepare for evaluation / viva',
    category: 'evaluation',
    description: 'Generates review readiness checklist, anticipated questions, and evidence gaps before faculty review.',
    defaultObjective: 'Prepare the project team for upcoming mentor evaluation with a readiness check and review questions.',
    agents: ['head_agent', 'documentation_agent', 'technical_reviewer', 'communication_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_evaluations', 'get_project_meetings', 'get_weekly_logbooks'],
    requiresApproval: false,
  },
  {
    key: 'final_submission_readiness',
    label: 'Final submission & rubric check',
    category: 'evaluation',
    description: 'Checks final submission artifacts, evaluation coverage, and unresolved blockers.',
    defaultObjective: 'Evaluate final submission readiness, documentation completeness, and academic rubric alignment.',
    agents: ['head_agent', 'project_analyst', 'documentation_agent', 'progress_monitor', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_weekly_logbooks', 'get_project_evaluations'],
    requiresApproval: false,
  },
  {
    key: 'rubric_coverage_review',
    label: 'Academic rubric coverage review',
    category: 'evaluation',
    description: 'Maps current project artifacts and evidence against recorded academic evaluation criteria.',
    defaultObjective: 'Assess project evidence against academic rubric expectations and list missing verification items.',
    agents: ['head_agent', 'project_analyst', 'documentation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_evaluations', 'get_project_proposal', 'get_weekly_logbooks'],
    requiresApproval: false,
  },
  {
    key: 'quick_assistant',
    label: 'Quick project assistant query',
    category: 'assistant',
    description: 'Fast targeted answer grounded in current verified project records.',
    defaultObjective: 'Answer the user question concisely using verified project records and cite evidence.',
    agents: ['head_agent', 'progress_monitor', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_weekly_logbooks', 'get_project_deadlines', 'get_project_risks'],
    requiresApproval: false,
  },
]);

const ALLOWED_AGENT_KEYS = new Set(AGENT_CATALOG.map(agent => agent.key));
const WORKFLOW_MAP = new Map(WORKFLOW_CATALOG.map(wf => [wf.key, wf]));
const ALLOWED_WORKFLOW_KEYS = WORKFLOW_CATALOG.map(wf => wf.key);

function normalizeAgentSelection(selectedAgents, workflowKey = null) {
  if (Array.isArray(selectedAgents) && selectedAgents.length) {
    const requested = selectedAgents.filter(key => ALLOWED_AGENT_KEYS.has(key));
    return AGENT_CATALOG.filter(agent => requested.includes(agent.key));
  }
  const workflow = workflowKey ? WORKFLOW_MAP.get(workflowKey) : null;
  if (workflow) {
    return AGENT_CATALOG.filter(agent => workflow.agents.includes(agent.key));
  }
  return AGENT_CATALOG;
}

function getWorkflowDefinition(workflowKey) {
  return WORKFLOW_MAP.get(workflowKey) || WORKFLOW_MAP.get('proposal_review');
}

function classifyIntentToWorkflow(text = '') {
  const lower = String(text || '').toLowerCase();
  if (!lower.trim()) return getWorkflowDefinition('complete_health_review');
  if (/(feedback|mentor.*note|draft.*feedback|meeting agenda|review question)/.test(lower)) return getWorkflowDefinition('mentor_feedback_drafting');
  if (/(viva|presentation|prepare.*review|upcoming review|evaluation prep)/.test(lower)) return getWorkflowDefinition('review_preparation');
  if (/(final|submission|ready to submit|handover|publish)/.test(lower)) return getWorkflowDefinition('final_submission_readiness');
  if (/(rubric|grading criteria|marks criteria)/.test(lower)) return getWorkflowDefinition('rubric_coverage_review');
  if (/(risk|blocker|danger|failing|behind|delay)/.test(lower)) return getWorkflowDefinition('risk_analysis');
  if (/(architect|security|database|api|tech stack|technical|code|scalab|bug)/.test(lower)) return getWorkflowDefinition('architecture_review');
  if (/(document|srs|missing.*doc|report draft|readme|spec)/.test(lower)) return getWorkflowDefinition('documentation_review');
  if (/(research|novel|paper|citation|plagiarism|literature|related work)/.test(lower)) return getWorkflowDefinition('research_novelty_review');
  if (/(requirement|scope|problem statement|feasib)/.test(lower)) return getWorkflowDefinition('requirements_analysis');
  if (/(proposal|submit.*topic|topic)/.test(lower)) return getWorkflowDefinition('proposal_review');
  if (/(milestone|sprint|schedule|roadmap|plan|completion plan)/.test(lower)) return getWorkflowDefinition('project_planning');
  if (/(logbook|this week|last week|weekly|progress|status|what should.*work on|next)/.test(lower)) return getWorkflowDefinition('progress_review');
  return getWorkflowDefinition('complete_health_review');
}

module.exports = {
  AGENT_CATALOG,
  WORKFLOW_CATALOG,
  ALLOWED_WORKFLOW_KEYS,
  normalizeAgentSelection,
  getWorkflowDefinition,
  classifyIntentToWorkflow,
};
