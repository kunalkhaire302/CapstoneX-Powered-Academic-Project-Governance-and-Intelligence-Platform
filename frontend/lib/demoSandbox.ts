import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import type { DemoRole, DemoSession, Persona } from './demo';
import { endDemo } from './demo';

const SESSION_KEY = 'capstonex.demo.v1';
const SANDBOX_KEY = 'capstonex.demo.sandbox.v1';
const TTL_MS = 45 * 60 * 1000;

interface DemoUser {
  id: string;
  name: string;
  email: string;
  role: DemoRole;
  department: string;
  institution_id: string;
  is_active: boolean;
  skills: string[];
  interests: string[];
  sap_id?: string | null;
  roll_no?: string | null;
  branch?: string | null;
  mentor_capacity?: number | null;
  bio?: string;
  created_at: string;
}

interface DemoGroupMember {
  id: string;
  group_id: string;
  student_id: string;
  role_in_group: 'leader' | 'member';
  status: string;
}

interface DemoGroup {
  id: string;
  name: string;
  institution_id: string;
  department: string;
  join_code: string;
  status: string;
  mentor_id: string | null;
  topic_id: string | null;
  batch_year: number;
  max_members: number;
  created_at: string;
}

interface DemoTopic {
  id: string;
  group_id: string;
  title: string;
  abstract: string;
  domain_tags: string[];
  technology_tags: string[];
  status: 'pending' | 'submitted' | 'approved' | 'rejected' | 'revision_requested';
  rejection_reason?: string | null;
  submitted_at: string;
  approved_at?: string | null;
  ai_scores?: { overall: number; uniqueness: number; impact: number; feasibility: number };
  analysis_state?: string;
  analysis_evidence?: { model_version: string; similar_projects: Array<{ id: string; title: string; reason: string }> };
}

interface DemoDeliverable {
  id: string;
  group_id: string;
  title: string;
  document_text: string;
  evidence: string | null;
  due_at: string;
  completed_at: string | null;
}

interface DemoLogbook {
  id: string;
  group_id: string;
  student_id: string;
  week_number: number;
  title: string;
  content: string;
  file_url: string | null;
  status: string;
  submitted_at: string | null;
  createdAt: string;
  feedback: Array<{ id: string; mentor_id: string; comment: string; status: string; created_at: string }>;
}

interface DemoEvaluation {
  id: string;
  group_id: string;
  student_id: string | null;
  mentor_id: string;
  type: string;
  rubric_id?: string | null;
  total_score: number;
  max_score: number;
  submitted_at: string;
  published_at: string | null;
}

interface DemoMeeting {
  id: string;
  group_id: string;
  mentor_id: string;
  title: string;
  description?: string;
  scheduled_at: string;
  duration_minutes: number;
  status: string;
}

interface DemoNotification {
  id: string;
  user_id: string;
  type: 'submission' | 'feedback' | 'approval' | 'alert' | 'system';
  title: string;
  body: string;
  read: boolean;
  link?: string;
  created_at: string;
}

interface DemoAuditLog {
  id: string;
  user_id: string;
  action: string;
  description: string;
  entity_type: string;
  entity_id: string | null;
  outcome: string;
  category: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

interface DemoRiskAssessment {
  id: string;
  group_id: string;
  score: number;
  label: 'low' | 'medium' | 'high';
  assessment_method: string;
  score_semantics: string;
  model_version: string;
  summary: string;
  contributing_factors_json: Array<{ factor: string; severity: string; detail: string }>;
  missing_information_json: string[];
  predicted_at: string;
}

interface DemoIntervention {
  id: string;
  group_id: string;
  created_by: string;
  assigned_to: string | null;
  title: string;
  status: string;
  priority: string;
  notes: string | null;
  follow_up_date: string | null;
  outcome_notes?: string | null;
  created_at: string;
}

interface SandboxState {
  institution: { id: string; name: string };
  personas: Persona[];
  users: DemoUser[];
  groups: DemoGroup[];
  members: DemoGroupMember[];
  topics: DemoTopic[];
  deliverables: DemoDeliverable[];
  logbooks: DemoLogbook[];
  evaluations: DemoEvaluation[];
  meetings: DemoMeeting[];
  notifications: DemoNotification[];
  auditLogs: DemoAuditLog[];
  riskAssessments: DemoRiskAssessment[];
  interventions: DemoIntervention[];
  teamDrafts: any[];
  problemStatements: any[];
  recommendations: any[];
  recommendationHistory: any[];
  previousProjects: any[];
  agentRuns: any[];
  agentActions: any[];
  agentMemory: any[];
  agentConversations: any[];
  agentAlerts: any[];
  academic: {
    team_policy: { minimum: number; default_capacity: number };
    units: Array<{ id: string; kind: string; name: string; parent_id: string | null; term_id: string | null }>;
    assignments: Array<{ id: string; mentor_id: string; mentor: string; unit_id: string; unit: string }>;
    enrollments: Array<{ student_id: string; cohort_id: string; name: string }>;
    deadlines: Array<{ group_id: string; week_number: number; due_at: string }>;
    rubrics: Array<{ id: string; name: string; version: number; criteria: Array<{ label: string; maximum: number }> }>;
  };
  seq: number;
}

const DEPARTMENTS = [
  'Computer Science and Engineering',
  'Information Technology',
  'Artificial Intelligence and Data Science',
  'Electronics and Communication Engineering',
];

const SKILLS = [
  'React', 'Next.js', 'Node.js', 'Python', 'FastAPI', 'Java', 'Spring Boot',
  'PostgreSQL', 'Machine learning', 'Data analytics', 'UI/UX design', 'Cloud computing',
  'Cybersecurity', 'Mobile development', 'Software testing', 'DevOps',
];

const AGENT_CATALOG = [
  { key: 'head_agent', name: 'Head Agent', objective: 'Plan, coordinate, reconcile specialist findings, and produce the final decision brief.', sequence: 1 },
  { key: 'project_analyst', name: 'Project Analyst', objective: 'Evaluate requirements, scope, feasibility, completeness, users, and measurable outcomes.', sequence: 2 },
  { key: 'technical_reviewer', name: 'Technical Reviewer', objective: 'Evaluate architecture, technology choices, implementation risks, security, and operability.', sequence: 3 },
  { key: 'research_agent', name: 'Research Agent', objective: 'Assess novelty using supplied evidence and identify claims that still require external verification.', sequence: 4 },
  { key: 'documentation_agent', name: 'Documentation Agent', objective: 'Assess documentation readiness and create a concise structure for missing project artifacts.', sequence: 5 },
  { key: 'progress_monitor', name: 'Progress Monitor', objective: 'Evaluate milestones, deadlines, dependencies, blockers, and measurable delivery signals.', sequence: 6 },
  { key: 'recommendation_agent', name: 'Recommendation Agent', objective: 'Prioritize practical next actions, technologies, resources, and risk-reduction measures.', sequence: 7 },
  { key: 'communication_agent', name: 'Communication Agent', objective: 'Create clear stakeholder updates, review questions, reminders, and approval-ready messaging.', sequence: 8 },
  { key: 'quality_auditor', name: 'Quality Auditor', objective: 'Check source references, rubric coverage and whether revision is required.', sequence: 9 },
];

const WORKFLOW_CATALOG = [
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
    key: 'project_planning',
    label: 'Create project & milestone plan',
    category: 'planning',
    description: 'Structures phased milestones, dependencies, and measurable exit criteria based on academic deadlines.',
    defaultObjective: 'Generate a realistic, phased project and milestone plan aligned with current progress and academic deadlines.',
    agents: ['head_agent', 'project_analyst', 'progress_monitor', 'recommendation_agent', 'quality_auditor'],
    tools: ['get_project_details', 'get_project_proposal', 'get_project_deadlines', 'get_weekly_logbooks'],
    requiresApproval: false,
  },
];

function uid(prefix: string, state?: SandboxState): string {
  if (state) {
    state.seq += 1;
    return `${prefix}-${state.seq.toString(16).padStart(6, '0')}`;
  }
  return `${prefix}-${Math.random().toString(16).slice(2, 10)}`;
}

function isoOffset(daysOffset: number, hoursOffset = 0): string {
  return new Date(Date.now() + daysOffset * 86400000 + hoursOffset * 3600000).toISOString();
}

function createInitialSandboxState(): SandboxState {
  const instId = 'inst-demo-001';
  const year = new Date().getUTCFullYear();
  const state: SandboxState = {
    institution: { id: instId, name: 'CapstoneX Institute of Technology — Demo University' },
    personas: [],
    users: [],
    groups: [],
    members: [],
    topics: [],
    deliverables: [],
    logbooks: [],
    evaluations: [],
    meetings: [],
    notifications: [],
    auditLogs: [],
    riskAssessments: [],
    interventions: [],
    teamDrafts: [],
    problemStatements: [],
    recommendations: [],
    recommendationHistory: [],
    previousProjects: [],
    agentRuns: [],
    agentActions: [],
    agentMemory: [],
    agentConversations: [],
    agentAlerts: [],
    academic: {
      team_policy: { minimum: 2, default_capacity: 4 },
      units: [],
      assignments: [],
      enrollments: [],
      deadlines: [],
      rubrics: [
        {
          id: 'rubric-v1',
          name: 'Engineering project review',
          version: 1,
          criteria: [
            { label: 'Verification evidence', maximum: 40 },
            { label: 'Implementation', maximum: 40 },
            { label: 'Communication', maximum: 20 },
          ],
        },
      ],
    },
    seq: 100,
  };

  // Academic units
  const campus = { id: 'unit-campus-1', kind: 'campus', name: 'Innovation Campus', parent_id: null, term_id: null };
  const termCurr = { id: 'unit-term-curr', kind: 'term', name: `Studio · ${year}`, parent_id: null, term_id: null };
  const termPrev = { id: 'unit-term-prev', kind: 'term', name: `Studio · ${year - 1}`, parent_id: null, term_id: null };
  state.academic.units.push(campus, termCurr, termPrev);

  const cohorts: string[] = [];
  DEPARTMENTS.forEach((dept, idx) => {
    const deptUnit = { id: `unit-dept-${idx}`, kind: 'department', name: dept, parent_id: campus.id, term_id: null };
    const progUnit = { id: `unit-prog-${idx}`, kind: 'program', name: 'B.Tech', parent_id: deptUnit.id, term_id: null };
    const cohortUnit = { id: `unit-cohort-${idx}`, kind: 'cohort', name: `Final-year studio (${dept.split(' ')[0]})`, parent_id: progUnit.id, term_id: termCurr.id };
    state.academic.units.push(deptUnit, progUnit, cohortUnit);
    cohorts.push(cohortUnit.id);
  });

  // Users
  const admin: DemoUser = {
    id: 'user-admin-1',
    name: 'Anika Dhar',
    email: 'registrar@capstonex.demo',
    role: 'admin',
    department: 'Administration',
    institution_id: instId,
    is_active: true,
    skills: [],
    interests: ['Academic governance', 'Risk oversight'],
    bio: 'Academic Registrar overseeing capstone team allocation and evaluation governance.',
    created_at: isoOffset(-180),
  };
  state.users.push(admin);

  const mentorNames = [
    'Dr. Leela Nair',
    'Dr. Rohan Mehta',
    'Dr. Ira Kapoor',
    'Dr. Kabir Sethi',
    'Dr. Naveen Rao',
    'Dr. Sana Patil',
  ];
  const mentors: DemoUser[] = mentorNames.map((name, i) => ({
    id: `user-mentor-${i + 1}`,
    name,
    email: `faculty.${i + 1}@capstonex.demo`,
    role: 'mentor',
    department: DEPARTMENTS[i % DEPARTMENTS.length],
    institution_id: instId,
    is_active: true,
    skills: [SKILLS[i % SKILLS.length], SKILLS[(i + 5) % SKILLS.length]],
    interests: ['Applied systems', 'Verification'],
    mentor_capacity: 4,
    bio: `Faculty supervisor in ${DEPARTMENTS[i % DEPARTMENTS.length]}.`,
    created_at: isoOffset(-180),
  }));
  state.users.push(...mentors);

  // Grant review assignment for Proposal Mentor
  state.academic.assignments.push({
    id: 'assign-1',
    mentor_id: mentors[3].id,
    mentor: mentors[3].name,
    unit_id: campus.id,
    unit: campus.name,
  });

  const studentNames = [
    'Mira Sen', 'Ishan Shah', 'Nila Bose', 'Aarav Rao',
    'Tara Kapoor', 'Dev Nair', 'Sana Mehta', 'Rohan Das',
    'Leela Patil', 'Ira Roy', 'Kiran Sethi', 'Amal Joshi',
    'Anya Sethi', 'Naveen Lal', 'Sara Basu', 'Veer Gill',
    'Diya Verma', 'Arjun Kulkarni', 'Riya Menon', 'Karan Bhatia',
    'Neha Desai', 'Siddharth Iyer', 'Pooja Agarwal', 'Vivaan Khanna',
    'Aditi Bansal', 'Omkar Kulkarni', 'Tanya Saxena', 'Pranav Tiwari',
    'Shreya Hegde', 'Yash Chopra', 'Meera Krishnan', 'Harsh Mishra',
    'Anjali Menon', 'Nikhil Rao', 'Kavya Reddy', 'Rishi Jain',
    'Veer Malik', 'Tara Joshi', 'Dev Patil', 'Sana Basu',
  ];

  const students: DemoUser[] = studentNames.map((name, i) => ({
    id: `user-student-${i + 1}`,
    name,
    email: `student.${i + 1}@capstonex.demo`,
    role: 'student',
    department: DEPARTMENTS[Math.floor(i / 4) % DEPARTMENTS.length],
    institution_id: instId,
    is_active: true,
    skills: [SKILLS[i % SKILLS.length], SKILLS[(i + 4) % SKILLS.length], SKILLS[(i + 9) % SKILLS.length]],
    interests: ['Campus platforms', 'Applied ML', 'Civic systems'],
    sap_id: `CX-${year}-${1001 + i}`,
    roll_no: String(1001 + i),
    branch: DEPARTMENTS[Math.floor(i / 4) % DEPARTMENTS.length],
    bio: 'Final-year undergraduate capstone student.',
    created_at: isoOffset(-150),
  }));
  state.users.push(...students);

  students.slice(0, 36).forEach((s, i) => {
    state.academic.enrollments.push({
      student_id: s.id,
      cohort_id: cohorts[Math.floor(i / 4) % cohorts.length],
      name: s.name,
    });
  });

  const projectCatalog = [
    ['Stepwise', 'Accessible campus navigation', 'Campus accessibility', 'wheelchair users', 'step-free routes between teaching buildings', 'verify every route against a barrier survey', 'React Native,PostgreSQL'],
    ['Gridline', 'Energy demand forecasting', 'Sustainability', 'facilities engineers', 'next-day demand forecasts for lecture halls', 'beat a weekly seasonal baseline on held-out meter readings', 'Python,FastAPI'],
    ['Lab Ledger', 'Laboratory equipment lending', 'Operations', 'lab technicians', 'checkout and calibration tracking for shared instruments', 'trace each loan from reservation to inspection', 'Java,Spring Boot'],
    ['Rainbank', 'Rainwater storage planning', 'Climate analytics', 'estate planners', 'tank sizing from daily rainfall and building demand', 'compare overflow and shortages across three capacities', 'Python,PostgreSQL'],
    ['Quiet Hours', 'Study space availability', 'Campus services', 'commuter students', 'privacy-preserving occupancy estimates for reading rooms', 'compare estimates with manual counts at peak hours', 'Next.js,Node.js'],
    ['Fieldnote', 'Crop trial observations', 'Agriculture', 'field researchers', 'offline plot observations with conflict-aware synchronization', 'recover all tagged observations after a network outage', 'Flutter,PostgreSQL'],
    ['Proofdesk', 'Credential verification', 'Cybersecurity', 'academic registrars', 'signed certificate verification with revocation checks', 'reject expired, altered and withdrawn sample certificates', 'Next.js,PostgreSQL'],
    ['Second Serve', 'Dining surplus coordination', 'Food systems', 'canteen coordinators', 'time-window matching between kitchens and collection partners', 'measure the fraction collected inside safe pickup windows', 'React,Node.js'],
    ['Pulse Queue', 'Clinic appointment scheduling', 'Healthcare operations', 'clinic receptionists', 'waiting-time estimates for fictional appointments', 'compare median delays against arrival-order scheduling', 'Java,PostgreSQL'],
  ];

  const stages = [
    'project_active',       // 0: Stepwise (Mira Sen + Dr. Leela Nair)
    'topics_submitted',     // 1: Gridline (Dr. Leela Nair inbox)
    'topics_submitted',     // 2: Lab Ledger (revision_requested)
    'pending_approval',     // 3: Rainbank (Anya Sethi = Proposal author, Dr. Kabir Sethi = Proposal mentor)
    'project_active',       // 4: Quiet Hours
    'project_active',       // 5: Fieldnote
    'project_active',       // 6: Proofdesk
    'topics_submitted',     // 7: Second Serve (Dr. Kabir Sethi = Proposal mentor inbox)
    'project_active',       // 8: Pulse Queue (High-risk project)
  ];

  const docNames = [
    'Project proposal', 'Requirements specification', 'Architecture decision',
    'Research summary', 'Test plan', 'Weekly progress report',
  ];
  const logPhases = [
    'Framing the problem', 'User interviews', 'Acceptance criteria',
    'Prototype review', 'Integration checks', 'Pilot observations',
  ];

  projectCatalog.forEach(([team, title, domain, audience, scope, measure, stack], i) => {
    const groupId = `group-${i + 1}`;
    const mentor = i === 1 ? mentors[0] : i === 3 || i === 7 ? mentors[3] : mentors[i % mentors.length];
    const teamMembers = students.slice(i * 4, i * 4 + 4);
    const groupStatus = stages[i];
    const isActive = groupStatus === 'project_active';
    const isHighRisk = i === 8;

    const group: DemoGroup = {
      id: groupId,
      name: team,
      institution_id: instId,
      department: teamMembers[0].department,
      join_code: `CX${1001 + i}`,
      status: groupStatus,
      mentor_id: mentor.id,
      topic_id: null,
      batch_year: year,
      max_members: 4,
      created_at: isoOffset(-65),
    };
    state.groups.push(group);

    teamMembers.forEach((s, j) => {
      state.members.push({
        id: `gm-${i}-${j}`,
        group_id: groupId,
        student_id: s.id,
        role_in_group: j === 0 ? 'leader' : 'member',
        status: 'accepted',
      });
    });

    const abstract = `Build ${scope} for ${audience}. The pilot will ${measure}. The team will validate the result using fictional observations and a repeatable test protocol.`;
    state.previousProjects.push({
      id: `prev-${i + 1}`,
      title: `${title} feasibility study`,
      description: abstract,
      domain,
      tech_stack: stack.split(','),
      year: year - 1,
    });

    // Topics for non-pending_approval groups
    if (groupStatus !== 'pending_approval') {
      const topicStatus: DemoTopic['status'] = isActive
        ? 'approved'
        : i === 2
          ? 'revision_requested'
          : 'submitted';
      const topicId = `topic-${i + 1}-0`;
      state.topics.push({
        id: topicId,
        group_id: groupId,
        title,
        abstract,
        domain_tags: [domain],
        technology_tags: stack.split(','),
        status: topicStatus,
        rejection_reason: topicStatus === 'revision_requested' ? 'Specify the comparison baseline and sample size.' : null,
        submitted_at: isoOffset(-60),
        approved_at: isActive ? isoOffset(-58) : null,
        ai_scores: {
          overall: 82 - (i % 7),
          uniqueness: 79 + (i % 9),
          impact: 85 - (i % 5),
          feasibility: 84 - (i % 6),
        },
        analysis_state: 'completed',
        analysis_evidence: {
          model_version: 'demo-sandbox-v1',
          similar_projects: [
            { id: `prev-${i + 1}`, title: `${title} feasibility study`, reason: 'Shares domain scope; differentiate via your repeatable pilot metric.' },
          ],
        },
      });
      if (isActive) {
        group.topic_id = topicId;
      } else {
        // Add a second candidate option for submitted groups
        state.topics.push({
          id: `topic-${i + 1}-1`,
          group_id: groupId,
          title: `${title} — field study`,
          abstract: `Investigate field requirements for ${scope}. Interview ${audience} and ${measure}.`,
          domain_tags: [domain],
          technology_tags: stack.split(','),
          status: topicStatus,
          submitted_at: isoOffset(-60),
          ai_scores: { overall: 76, uniqueness: 74, impact: 78, feasibility: 77 },
          analysis_state: 'completed',
        });
      }
    }

    // Active project deliverables, deadlines, logbooks, evaluations
    if (isActive) {
      docNames.forEach((docTitle, w) => {
        const week = w + 1;
        const dueAt = isoOffset(-35 + week * 7);
        const completed = !isHighRisk && week <= 4;
        state.deliverables.push({
          id: `deliv-${i + 1}-${week}`,
          group_id: groupId,
          title: docTitle,
          due_at: dueAt,
          document_text: `# ${docTitle} — ${team}\n\n**Project:** ${title}\n**Scope:** ${scope}\n**Target users:** ${audience}\n**Acceptance test:** ${measure}\n**Stack:** ${stack}\n\n${completed ? 'Status: Verified in sandbox workspace.' : 'Status: Pending completion evidence.'}`,
          evidence: completed ? `The ${team} team documented ${logPhases[w].toLowerCase()} for ${scope}. Acceptance test: ${measure}.` : null,
          completed_at: completed ? isoOffset(-36 + week * 7) : null,
        });
        state.academic.deadlines.push({ group_id: groupId, week_number: week, due_at: dueAt });
      });

      const logWeeks = isHighRisk ? 2 : 5;
      for (let week = 1; week <= logWeeks; week++) {
        const reviewed = week <= 3 && !isHighRisk;
        const student = teamMembers[(week - 1) % teamMembers.length];
        const logId = `log-${i + 1}-${week}`;
        state.logbooks.push({
          id: logId,
          group_id: groupId,
          student_id: student.id,
          week_number: week,
          title: logPhases[week - 1],
          content: `Completed ${logPhases[week - 1].toLowerCase()} for ${scope}. Prepared repeatable verification notes to ${measure}.`,
          file_url: null,
          status: reviewed ? 'graded' : 'on_time',
          submitted_at: isoOffset(-36 + week * 7),
          createdAt: isoOffset(-36 + week * 7),
          feedback: reviewed
            ? [
                {
                  id: `fb-${i + 1}-${week}`,
                  mentor_id: mentor.id,
                  comment: `Solid evidence. Keep the test repeatable and next week show how the team will ${measure}.`,
                  status: 'approved',
                  created_at: isoOffset(-34 + week * 7),
                },
              ]
            : [],
        });
      }

      teamMembers.forEach((s, j) => {
        state.evaluations.push({
          id: `eval-${i + 1}-${j}`,
          group_id: groupId,
          student_id: s.id,
          mentor_id: mentor.id,
          type: 'mid_term',
          rubric_id: 'rubric-v1',
          total_score: isHighRisk ? 58 + j : 78 + ((i + j) % 14),
          max_score: 100,
          submitted_at: isoOffset(-4),
          published_at: i === 0 ? isoOffset(-2) : null,
        });
      });
    }

    // Meetings
    state.meetings.push({
      id: `meet-${i + 1}`,
      group_id: groupId,
      mentor_id: mentor.id,
      title: `${team} · design review`,
      description: `Review acceptance evidence for ${scope}.`,
      scheduled_at: isoOffset(1 + (i % 4), 10),
      duration_minutes: 30,
      status: 'scheduled',
    });

    // Notifications for members, mentor, admin
    [...teamMembers, mentor, admin].forEach((u) => {
      state.notifications.push({
        id: uid('notif', state),
        user_id: u.id,
        type: isHighRisk ? 'alert' : 'system',
        title: `${team} · ${isHighRisk ? 'Cadence alert' : 'Design review scheduled'}`,
        body: isHighRisk
          ? `${team} has overdue weekly logbooks and requires a mentor check-in.`
          : `Review the acceptance criteria for ${title}.`,
        read: false,
        link: `/${u.role}/workspace`,
        created_at: isoOffset(-1),
      });
    });

    // Risk assessments
    const riskLevel: 'low' | 'medium' | 'high' = isHighRisk
      ? 'high'
      : groupStatus === 'topics_submitted' || groupStatus === 'pending_approval'
        ? 'medium'
        : 'low';
    const riskScore = riskLevel === 'high' ? 0.81 : riskLevel === 'medium' ? 0.52 : 0.21;
    const riskId = `risk-${i + 1}`;
    state.riskAssessments.push({
      id: riskId,
      group_id: groupId,
      score: riskScore,
      label: riskLevel,
      assessment_method: 'deterministic_governance_checks',
      score_semantics: 'higher_means_higher_risk',
      model_version: 'demo-governance-v1',
      summary:
        riskLevel === 'high'
          ? `${team} has missed 3 consecutive weekly logbooks and has overdue deliverables.`
          : riskLevel === 'medium'
            ? `${team} is awaiting proposal approval before starting weekly milestone tracking.`
            : `${team} maintains steady weekly logbook submissions and mentor feedback coverage.`,
      contributing_factors_json:
        riskLevel === 'high'
          ? [
              { factor: 'Missing weekly logbooks', severity: 'high', detail: 'Only 2 of 5 expected logbooks submitted.' },
              { factor: 'Overdue milestones', severity: 'high', detail: '3 deliverables past due date without completion evidence.' },
            ]
          : riskLevel === 'medium'
            ? [{ factor: 'Pending topic approval', severity: 'medium', detail: 'Group awaits mentor proposal decision.' }]
            : [{ factor: 'Consistent cadence', severity: 'low', detail: 'Logbooks and mentor feedback are up to date.' }],
      missing_information_json: riskLevel === 'high' ? ['Latest prototype test log'] : [],
      predicted_at: isoOffset(-1),
    });

    if (riskLevel === 'high') {
      state.interventions.push({
        id: `inv-${i + 1}`,
        group_id: groupId,
        created_by: admin.id,
        assigned_to: mentor.id,
        title: `Review ${team} evidence & cadence`,
        status: 'open',
        priority: 'high',
        notes: 'Schedule a 15-minute check-in to unblock missing weekly logbooks.',
        follow_up_date: isoOffset(3),
        created_at: isoOffset(-1),
      });
    }

    // Problem statements & recommendations for students
    const psId = `ps-${i + 1}`;
    const recId = `rec-${i + 1}`;
    state.problemStatements.push({
      id: psId,
      student_id: teamMembers[0].id,
      group_id: groupId,
      title,
      problem_statement: abstract,
      description: `Prototype ${scope} and ${measure}.`,
      domain,
      department: teamMembers[0].department,
      skills: teamMembers[0].skills,
      tech_stack: stack.split(','),
      target_audience: audience,
      expected_impact: measure,
      duration: '1 Semester',
      status: 'analyzed',
      updated_at: isoOffset(-12),
    });
    state.recommendations.push({
      id: recId,
      problem_statement_id: psId,
      student_id: teamMembers[0].id,
      title,
      domain,
      status: 'analyzed',
      overall_score: 84 - (i % 6),
      scores: { overall: 84 - (i % 6), uniqueness: 81, impact: 86, feasibility: 83, clarity: 85 },
      similar_projects: [
        { id: `prev-${i + 1}`, title: `${title} feasibility study`, domain, similarity: 0.42, reason: 'Related campus domain with different pilot scope.' },
      ],
      ai_suggestions: {
        overall_verdict: `Strong scoped problem for ${audience}. Keep the acceptance test focused so you can ${measure}.`,
        problem_statement_rewrite: `${title}: ${abstract}`,
        scope_adjustment: 'Limit the initial pilot to a single campus building before expanding.',
        improvement_suggestions: [`Define a quantitative baseline before testing so you can ${measure}.`, 'Document API contracts in Week 3.'],
        missing_features: ['Automated regression check for core workflow'],
        tech_recommendations: stack.split(','),
        risks: ['Data collection delays during mid-semester exams'],
        milestones: ['Week 2: Requirements sign-off', 'Week 4: Working prototype', 'Week 6: Pilot validation'],
        mentor_questions: ['Is the chosen sample size sufficient for mid-term review?'],
        model_mode: 'demo_sandbox',
      },
      warnings: [],
      keywords: [domain, ...stack.split(',')],
      version: 1,
      model_version: 'demo-sandbox-v1',
      analysis_mode: 'demo_sandbox',
      updated_at: isoOffset(-12),
    });

    // AI Team Runs, Memory, Actions, Alerts, Conversations
    const evidenceId = `ev-${groupId}-1`;
    const runId = `run-${i + 1}`;
    const runStatus = i === 1 ? 'approved' : 'awaiting_approval';
    state.agentRuns.push({
      id: runId,
      group_id: groupId,
      objective: `Review ${title} progress, evidence, and acceptance readiness.`,
      workflow: isActive ? 'progress_review' : 'proposal_review',
      status: runStatus,
      current_stage: 'human_review',
      model_mode: 'deterministic_checks',
      context_version: 'ctx-v1',
      confidence: 0.86,
      estimated_cost: 0,
      created_at: isoOffset(-3),
      started_at: isoOffset(-3),
      completed_at: isoOffset(-3),
      token_usage_json: { total_tokens: 1420, input_tokens: 910, output_tokens: 510 },
      group: { id: groupId, name: team, department: group.department, status: group.status, mentor_id: mentor.id },
      tasks: [
        {
          id: `task-${runId}-1`,
          agent_key: 'head_agent',
          agent_name: 'Head Agent',
          objective: 'Coordinate specialist checks against verified records.',
          status: 'completed',
          confidence: 0.88,
          latency_ms: 420,
          result_json: {
            summary: `Synthesized project evidence for ${team}.`,
            findings: [{ title: 'Scope alignment', detail: `Team targets ${audience} with measurable goal to ${measure}.`, severity: 'low', evidence_ids: [evidenceId] }],
            recommendations: ['Maintain weekly logbook cadence and link test outputs to milestones.'],
            model_source: 'demo_sandbox',
          },
        },
        {
          id: `task-${runId}-2`,
          agent_key: 'progress_monitor',
          agent_name: 'Progress Monitor',
          objective: 'Check weekly logbook submissions and deliverable deadlines.',
          status: 'completed',
          confidence: 0.85,
          latency_ms: 380,
          result_json: {
            summary: isHighRisk ? 'Detected 3 missed weekly logbook submissions.' : 'Weekly cadence is on track with mentor feedback.',
            findings: [
              {
                title: isHighRisk ? 'Overdue weekly cadence' : 'Verified milestone evidence',
                detail: isHighRisk ? 'Only 2 logbooks recorded against 5 expected weeks.' : `Completed milestones include repeatable verification notes.`,
                severity: isHighRisk ? 'high' : 'low',
                evidence_ids: [evidenceId],
              },
            ],
            model_source: 'demo_sandbox',
          },
        },
        {
          id: `task-${runId}-3`,
          agent_key: 'quality_auditor',
          agent_name: 'Quality Auditor',
          objective: 'Verify citation coverage and rubric grounding.',
          status: 'completed',
          confidence: 0.9,
          latency_ms: 210,
          result_json: {
            summary: 'All findings trace back to persisted project records.',
            model_source: 'demo_sandbox',
          },
        },
      ],
      events: [
        { id: `evt-${runId}-1`, stage: 'planning', event_type: 'run_started', agent_key: 'head_agent', message: 'Head Agent verified project snapshot.', created_at: isoOffset(-3) },
        { id: `evt-${runId}-2`, stage: 'human_review', event_type: 'awaiting_approval', agent_key: 'quality_auditor', message: 'Quality audit passed; ready for faculty review.', created_at: isoOffset(-3) },
      ],
      quality_report_json: { passed: true, score: 0.88, evidence_coverage: 1, issues: [], revision_count: 0 },
      final_report_json: {
        executive_summary: `Evidence-linked review of ${team} (${title}). Primary target: ${measure}.`,
        decision: 'human_review',
        strengths: [`Clear target audience (${audience})`, `Defined stack (${stack})`],
        risks: isHighRisk ? ['Overdue weekly logbooks require immediate mentor follow-up.'] : ['Ensure pilot evaluation uses held-out test cases.'],
        prioritized_actions: [`Record repeatable test results showing how the team will ${measure}.`],
        evidence_ids: [evidenceId],
      },
      approvals: runStatus === 'approved'
        ? [{ id: `app-${runId}`, decision: 'approved', comment: 'Reviewed and confirmed.', created_at: isoOffset(-1), reviewer: { id: mentor.id, name: mentor.name, role: 'mentor' } }]
        : [],
    });

    state.agentMemory.push({
      id: `mem-${i + 1}`,
      group_id: groupId,
      memory_type: 'assessment',
      title: 'Pilot acceptance criterion',
      content: `During review the team agreed to ${measure}.`,
      is_active: true,
      created_at: isoOffset(-3),
    });

    state.agentActions.push({
      id: `act-${i + 1}`,
      run_id: runId,
      group_id: groupId,
      title: `Document repeatable pilot test for ${team}`,
      description: `Record how the project will ${measure}.`,
      reason: 'Proposal defines the goal; mentor review benefits from a written test checklist.',
      priority: isHighRisk ? 'high' : 'medium',
      action_type: 'save_project_memory',
      responsible_role: 'mentor',
      requires_approval: true,
      status: 'awaiting_approval',
      evidence_ids: [evidenceId],
      context_version: 'ctx-v1',
      created_at: isoOffset(-2),
    });

    if (isHighRisk) {
      state.agentAlerts.push({
        id: `alert-${i + 1}`,
        group_id: groupId,
        alert_key: 'missed_logbooks',
        severity: 'critical',
        title: 'Missed weekly logbook cadence',
        detail: `${team} has overdue logbook entries for Weeks 3–5.`,
        status: 'open',
        created_at: isoOffset(-1),
      });
    }

    // Audit entries
    state.auditLogs.push(
      {
        id: uid('audit', state),
        user_id: admin.id,
        action: 'group.created',
        description: `Created group ${team}`,
        entity_type: 'group',
        entity_id: groupId,
        outcome: 'success',
        category: 'governance',
        metadata_json: { source: 'demo_fixture', group: team },
        created_at: isoOffset(-65),
      },
      {
        id: uid('audit', state),
        user_id: mentor.id,
        action: isActive ? 'topic.approved' : 'topic.submitted',
        description: isActive ? `Approved topic "${title}" for ${team}` : `Proposal queued for ${team}`,
        entity_type: 'topic',
        entity_id: `topic-${i + 1}-0`,
        outcome: isActive ? 'decision' : 'success',
        category: 'academic',
        metadata_json: { group: team, title },
        created_at: isoOffset(-58),
      }
    );
  });

  // Initial team formation draft for Admin Teams page
  const unassignedStudents = students.slice(36);
  state.teamDrafts.push({
    id: 'draft-1',
    title: 'Studio allocation review',
    status: 'draft',
    algorithm: 'balanced_skills',
    policy_snapshot_json: state.academic.team_policy,
    config_json: { team_size: 4, min_size: 2, max_size: 4, num_teams: 1, department_rule: 'any', required_skills: [] },
    teams_json: [
      {
        team_id: 1,
        name: 'Team 1',
        locked: false,
        members: unassignedStudents.map((s) => ({
          id: s.id,
          name: s.name,
          email: s.email,
          sap_id: s.sap_id,
          roll_no: s.roll_no,
          department: s.department,
          skills: s.skills,
          interests: s.interests,
          allocation_status: 'unassigned' as const,
        })),
        skill_coverage: 88,
        skills_summary: Array.from(new Set(unassignedStudents.flatMap((s) => s.skills))).slice(0, 6),
        skills_missing_count: 0,
        composition_explanation: 'Balanced mix of frontend, backend, and analytics skills.',
        policy_issues: [],
        valid: true,
      },
    ],
    unassigned_ids_json: [],
    validation_summary_json: { valid: true, team_count: 1, assigned_count: unassignedStudents.length, unassigned_count: 0, violations: [] },
    created_at: isoOffset(-2),
    updated_at: isoOffset(-2),
    creator: { id: admin.id, name: admin.name },
  });

  state.personas = [
    { id: admin.id, role: 'admin', name: admin.name, label: 'Administrator' },
    { id: mentors[0].id, role: 'mentor', name: mentors[0].name, label: 'Assigned mentor' },
    { id: students[0].id, role: 'student', name: students[0].name, label: 'Active project student' },
    { id: students[12].id, role: 'student', name: students[12].name, label: 'Proposal author' },
    { id: mentors[3].id, role: 'mentor', name: mentors[3].name, label: 'Proposal mentor' },
    { id: students[36].id, role: 'student', name: students[36].name, label: 'Unassigned student' },
    ...mentors.slice(1).filter((m) => m.id !== mentors[3].id).map((m) => ({
      id: m.id,
      role: 'mentor' as DemoRole,
      name: m.name,
      label: `Faculty · ${m.name}`,
    })),
  ];

  return state;
}

function loadState(): SandboxState {
  try {
    const raw = sessionStorage.getItem(SANDBOX_KEY);
    if (raw) return JSON.parse(raw) as SandboxState;
  } catch {
    // Recreate clean state below.
  }
  const fresh = createInitialSandboxState();
  saveState(fresh);
  return fresh;
}

function saveState(state: SandboxState) {
  sessionStorage.setItem(SANDBOX_KEY, JSON.stringify(state));
}

function getSession(): DemoSession | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return null;
  }
}

function writeSession(session: DemoSession, user: DemoUser) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  sessionStorage.setItem('user', JSON.stringify(user));
}

export function clearBrowserSandbox() {
  sessionStorage.removeItem(SANDBOX_KEY);
  endDemo();
}

export async function sandboxCommand(
  action: 'start' | 'role' | 'reset' | 'exit',
  body: Record<string, string> = {}
): Promise<void> {
  if (action === 'exit') {
    clearBrowserSandbox();
    return;
  }

  const state = action === 'start' || action === 'reset' ? createInitialSandboxState() : loadState();
  if (action === 'start' || action === 'reset') saveState(state);

  const existing = getSession();
  const expiresAt = action === 'reset' && existing ? existing.expiresAt : new Date(Date.now() + TTL_MS).toISOString();

  let person: Persona | undefined;
  if (action === 'start') {
    const role = (body.role as DemoRole) || 'student';
    person = state.personas.find((p) => p.role === role) || state.personas[0];
  } else if (action === 'role') {
    person = state.personas.find((p) => p.id === body.personId) || state.personas[0];
  } else if (action === 'reset') {
    const prevLabel = existing?.people.find((p) => p.id === existing.personId)?.label;
    person = state.personas.find((p) => p.label === prevLabel) || state.personas[0];
  }

  if (!person) throw new Error('Unable to select a demo persona.');
  const user = state.users.find((u) => u.id === person!.id)!;

  const session: DemoSession = {
    accessToken: `demo-sandbox-${person.id}-${Date.now()}`,
    role: person.role,
    personId: person.id,
    people: state.personas,
    expiresAt,
    datasetVersion: 'academic-v1-browser',
  };

  sessionStorage.removeItem('capstonex.demo.entry');
  writeSession(session, user);
  if (action === 'reset') {
    sessionStorage.removeItem('capstonex.demo.tour');
    sessionStorage.removeItem('capstonex.demo.guideOpen');
  }
  window.location.assign('/' + session.role);
}

function paginate<T>(items: T[], pageRaw: unknown, limitRaw: unknown) {
  const page = Math.max(1, Number(pageRaw || 1));
  const limit = Math.min(100, Math.max(1, Number(limitRaw || 20)));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const start = (page - 1) * limit;
  return {
    data: items.slice(start, start + limit),
    pagination: { total, page, limit, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
  };
}

function enrichGroup(state: SandboxState, group: DemoGroup) {
  const mentor = state.users.find((u) => u.id === group.mentor_id) || null;
  const members = state.members
    .filter((m) => m.group_id === group.id)
    .map((m) => {
      const student = state.users.find((u) => u.id === m.student_id);
      return {
        ...m,
        student: student
          ? { id: student.id, name: student.name, email: student.email, department: student.department, skills: student.skills }
          : null,
      };
    });
  const topics = state.topics.filter((t) => t.group_id === group.id);
  const topic = topics.find((t) => t.id === group.topic_id) || topics.find((t) => t.status === 'approved') || topics[0] || null;
  return {
    ...group,
    mentor: mentor ? { id: mentor.id, name: mentor.name, email: mentor.email } : null,
    members,
    Topics: topics,
    topics,
    topic,
  };
}

function appendAudit(
  state: SandboxState,
  user: DemoUser,
  action: string,
  entityType: string,
  entityId: string | null,
  description: string,
  outcome = 'success'
) {
  state.auditLogs.unshift({
    id: uid('audit', state),
    user_id: user.id,
    action,
    description,
    entity_type: entityType,
    entity_id: entityId,
    outcome,
    category: 'workspace',
    metadata_json: { source: 'browser_demo' },
    created_at: new Date().toISOString(),
  });
}

function buildAnalytics(state: SandboxState, params: Record<string, string>) {
  let groups = state.groups.slice();
  if (params.department) groups = groups.filter((g) => g.department === params.department);
  if (params.status) groups = groups.filter((g) => g.status === params.status);
  if (params.mentor_id) groups = groups.filter((g) => g.mentor_id === params.mentor_id);

  const groupIds = new Set(groups.map((g) => g.id));
  const topics = state.topics.filter((t) => groupIds.has(t.group_id));
  const logbooks = state.logbooks.filter((l) => groupIds.has(l.group_id));
  const evaluations = state.evaluations.filter((e) => groupIds.has(e.group_id));
  const risks = state.riskAssessments.filter((r) => groupIds.has(r.group_id));

  const countBy = <T,>(items: T[], keyFn: (x: T) => string) => {
    const map = new Map<string, number>();
    for (const item of items) map.set(keyFn(item), (map.get(keyFn(item)) || 0) + 1);
    return Array.from(map.entries()).map(([k, count]) => ({ key: k, count }));
  };

  const activeUsers = state.users.filter((u) => u.is_active);
  const weekBuckets = [1, 2, 3, 4, 5, 6].map((w) => {
    const atWeek = logbooks.filter((l) => l.week_number === w);
    const late = atWeek.filter((l) => l.status === 'late').length;
    return { week: `Week ${w}`, week_number: w, total: atWeek.length, on_time: atWeek.length - late, late };
  });

  const depts = Array.from(new Set(state.groups.map((g) => g.department)));
  return {
    generatedAt: new Date().toISOString(),
    filterOptions: {
      departments: depts,
      statuses: ['forming', 'pending_approval', 'topics_submitted', 'project_active', 'archived'],
      mentors: state.users.filter((u) => u.role === 'mentor').map((m) => ({ id: m.id, name: m.name })),
    },
    overview: {
      activeUsers: activeUsers.length,
      totalGroups: groups.length,
      activeGroups: groups.filter((g) => g.status !== 'archived').length,
      topicsSubmitted: topics.length,
      totalLogbooks: logbooks.length,
      totalEvaluations: evaluations.length,
      pendingReviews: logbooks.filter((l) => ['on_time', 'submitted', 'late'].includes(l.status)).length + topics.filter((t) => t.status === 'submitted').length,
      onTimeSubmissionRate: logbooks.length ? Math.round((logbooks.filter((l) => l.status !== 'late').length / logbooks.length) * 100) : 100,
      highRiskGroups: risks.filter((r) => r.label === 'high').length,
    },
    usersByRole: countBy(activeUsers, (u) => u.role).map((x) => ({ role: x.key, count: String(x.count) })),
    groupsByStatus: countBy(groups, (g) => g.status).map((x) => ({ status: x.key, count: x.count })),
    topicsByStatus: countBy(topics, (t) => t.status).map((x) => ({ status: x.key, count: x.count })),
    weeklyLogbookTrend: weekBuckets,
    departmentPerformance: depts.map((dept) => {
      const dg = groups.filter((g) => g.department === dept);
      const dgIds = new Set(dg.map((g) => g.id));
      return {
        department: dept,
        totalGroups: dg.length,
        activeGroups: dg.filter((g) => g.status === 'project_active').length,
        approvedTopics: topics.filter((t) => dgIds.has(t.group_id) && t.status === 'approved').length,
        logbooksSubmitted: logbooks.filter((l) => dgIds.has(l.group_id)).length,
        evaluationsCount: evaluations.filter((e) => dgIds.has(e.group_id)).length,
        highRiskCount: risks.filter((r) => dgIds.has(r.group_id) && r.label === 'high').length,
      };
    }),
    mentorWorkload: state.users
      .filter((u) => u.role === 'mentor')
      .map((m) => ({
        id: m.id,
        name: m.name,
        department: m.department,
        assigned_groups: groups.filter((g) => g.mentor_id === m.id).length,
      })),
    aiOperations: {
      totalRuns: state.agentRuns.length,
      successfulRuns: state.agentRuns.filter((r) => ['approved', 'awaiting_approval'].includes(r.status)).length,
      failedRuns: state.agentRuns.filter((r) => r.status === 'failed').length,
      deterministicFallbackRuns: state.agentRuns.length,
      avgLatencyMs: 340,
      avgEvidenceCoverage: 100,
      predictiveAccuracyNote: 'Interactive demo sandbox uses deterministic checks grounded in session records.',
    },
    metricDictionary: [
      { key: 'activeGroups', label: 'Active Groups', definition: 'Non-archived capstone teams in the active demo workspace.', source: 'groups' },
      { key: 'onTimeSubmissionRate', label: 'On-time Submission Rate', definition: 'Share of weekly logbooks submitted before deadline.', source: 'logbooks' },
    ],
  };
}

function makeError(config: InternalAxiosRequestConfig, status: number, errorMessage: string) {
  const err = new Error(errorMessage) as Error & {
    response?: AxiosResponse;
    config?: InternalAxiosRequestConfig;
    isAxiosError?: boolean;
  };
  err.isAxiosError = true;
  err.config = config;
  err.response = {
    data: { error: errorMessage, message: errorMessage },
    status,
    statusText: String(status),
    headers: {},
    config,
  };
  return Promise.reject(err);
}

function makeResponse(config: InternalAxiosRequestConfig, data: unknown, status = 200, headers: Record<string, string> = {}): AxiosResponse {
  return {
    data,
    status,
    statusText: 'OK',
    headers,
    config,
  };
}

function parseUrl(config: InternalAxiosRequestConfig) {
  const rawUrl = config.url || '/';
  const [pathPart, queryPart] = rawUrl.split('?');
  const path = (pathPart.startsWith('/api/') ? pathPart.slice(4) : pathPart).replace(/\/+$/, '') || '/';
  const params: Record<string, string> = {};
  if (queryPart) {
    new URLSearchParams(queryPart).forEach((v, k) => { params[k] = v; });
  }
  if (config.params && typeof config.params === 'object') {
    Object.entries(config.params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params[k] = String(v);
    });
  }
  let body: any = {};
  if (config.data) {
    if (typeof config.data === 'string') {
      try { body = JSON.parse(config.data); } catch { body = {}; }
    } else if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      config.data.forEach((v, k) => { body[k] = v; });
    } else {
      body = config.data;
    }
  }
  return { method: (config.method || 'GET').toUpperCase(), path, params, body };
}

function buildContextSnapshot(state: SandboxState, groupId: string) {
  const group = state.groups.find((g) => g.id === groupId);
  if (!group) return null;
  const enriched = enrichGroup(state, group);
  const topics = state.topics.filter((t) => t.group_id === groupId);
  const logs = state.logbooks.filter((l) => l.group_id === groupId);
  const evals = state.evaluations.filter((e) => e.group_id === groupId);
  const risks = state.riskAssessments.filter((r) => r.group_id === groupId);
  const meetings = state.meetings.filter((m) => m.group_id === groupId);
  const deadlines = state.academic.deadlines.filter((d) => d.group_id === groupId);
  const evidenceManifest = [
    {
      id: `ev-${groupId}-1`,
      type: 'project_context',
      record_type: 'group',
      record_id: groupId,
      title: group.name,
      detail: `${group.department} · ${enriched.members.length} members · status ${group.status}`,
    },
    ...topics.slice(0, 2).map((t) => ({
      id: `ev-topic-${t.id}`,
      type: 'topic',
      record_type: 'topic',
      record_id: t.id,
      title: t.title,
      detail: `${t.status} · ${t.domain_tags.join(', ')}`,
    })),
  ];

  return {
    context_version: 'ctx-v1',
    retrieved_at: new Date().toISOString(),
    verified_db: {
      group: {
        id: group.id,
        name: group.name,
        department: group.department,
        status: group.status,
        member_count: enriched.members.length,
        mentor: enriched.mentor,
        members: enriched.members.map((m) => ({ id: m.student_id, name: m.student?.name || 'Student', status: m.status })),
      },
      topics: topics.map((t) => ({ id: t.id, title: t.title, status: t.status, domain: t.domain_tags[0], ai_similarity_score: 0.32 })),
      logbooks_summary: {
        total_submitted: logs.length,
        approved_count: logs.filter((l) => l.status === 'graded').length,
        rejected_count: logs.filter((l) => l.status === 'revision_requested').length,
        feedback_count: logs.reduce((sum, l) => sum + l.feedback.length, 0),
        latest_week: logs.length ? Math.max(...logs.map((l) => l.week_number)) : null,
        recent: logs.slice(-3).map((l) => ({ id: l.id, week_number: l.week_number, status: l.status, summary: l.title })),
      },
      deadlines: {
        overdue_weeks: deadlines.filter((d) => new Date(d.due_at) < new Date()).slice(0, 3).map((d) => ({ week_number: d.week_number, deadline: d.due_at })),
        upcoming_weeks: deadlines.filter((d) => new Date(d.due_at) >= new Date()).slice(0, 3).map((d) => ({ week_number: d.week_number, deadline: d.due_at })),
      },
      evaluations: evals.map((e) => ({ id: e.id, evaluation_type: e.type, total_marks: e.total_score, submitted_at: e.submitted_at })),
      risk_scores: risks.map((r) => ({ id: r.id, risk_level: r.label, score: r.score })),
      meetings: meetings.map((m) => ({ id: m.id, title: m.title, scheduled_at: m.scheduled_at, status: m.status })),
    },
    evidence_manifest: evidenceManifest,
    missing_information: logs.length === 0 ? ['No weekly logbooks recorded yet'] : [],
  };
}

export async function importDemoUsersFromCsv(file: File): Promise<{ message: string }> {
  const session = getSession();
  if (!session) throw new Error('This demo session has ended.');
  const state = loadState();
  const actor = state.users.find((u) => u.id === session.personId);
  if (!actor || actor.role !== 'admin') throw new Error('Administrator access required.');

  const text = await file.text();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error('Provide a CSV header row and at least one user row.');

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const nameIdx = headers.indexOf('name');
  const emailIdx = headers.indexOf('email');
  const roleIdx = headers.indexOf('role');
  const deptIdx = headers.indexOf('department');
  let added = 0;

  for (const row of lines.slice(1)) {
    const cols = row.split(',').map((c) => c.trim());
    const email = cols[emailIdx >= 0 ? emailIdx : 1];
    const name = cols[nameIdx >= 0 ? nameIdx : 0];
    if (!email || !name || state.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) continue;
    const roleVal = cols[roleIdx >= 0 ? roleIdx : 2];
    const role: DemoRole = roleVal === 'mentor' || roleVal === 'admin' ? roleVal : 'student';
    state.users.push({
      id: uid('user', state),
      name,
      email,
      role,
      department: cols[deptIdx >= 0 ? deptIdx : 3] || DEPARTMENTS[0],
      institution_id: state.institution.id,
      is_active: true,
      skills: [],
      interests: [],
      created_at: new Date().toISOString(),
    });
    added += 1;
  }
  appendAudit(state, actor, 'users.bulk_imported', 'user', null, `Imported ${added} user(s) via CSV`);
  saveState(state);
  return { message: `Imported ${added} user(s) into the demo workspace.` };
}

export const demoSandboxAdapter: AxiosAdapter = async (config) => {
  const session = getSession();
  if (!session || Date.parse(session.expiresAt) <= Date.now()) {
    clearBrowserSandbox();
    return makeError(config, 401, 'This demo session has ended.');
  }

  const state = loadState();
  const currentUser = state.users.find((u) => u.id === session.personId);
  if (!currentUser) {
    clearBrowserSandbox();
    return makeError(config, 401, 'This demo session has ended.');
  }

  const { method, path, params, body } = parseUrl(config);
  const myGroupIds = new Set(state.members.filter((m) => m.student_id === currentUser.id).map((m) => m.group_id));
  const assignedGroupIds = new Set(state.groups.filter((g) => g.mentor_id === currentUser.id).map((g) => g.id));

  // Auth
  if (method === 'GET' && path === '/auth/profile') {
    return makeResponse(config, { user: currentUser });
  }
  if (method === 'POST' && path === '/auth/logout') {
    clearBrowserSandbox();
    return makeResponse(config, null, 204);
  }

  // Student dashboard & users
  if (method === 'GET' && path === '/users/dashboard/student') {
    const myLogs = state.logbooks.filter((l) => myGroupIds.has(l.group_id));
    const myEvals = state.evaluations.filter((e) => e.student_id === currentUser.id || (e.student_id === null && myGroupIds.has(e.group_id)));
    const avg = myEvals.length
      ? Math.round(myEvals.reduce((s, e) => s + (e.total_score / e.max_score) * 100, 0) / myEvals.length)
      : 0;
    const recentActivity = state.notifications
      .filter((n) => n.user_id === currentUser.id)
      .slice(0, 5)
      .map((n) => ({ id: n.id, action: n.title, time: n.created_at }));
    return makeResponse(config, {
      stats: {
        groupsJoined: myGroupIds.size,
        logbooksSubmitted: myLogs.length,
        pendingEvaluations: myEvals.filter((e) => !e.published_at).length,
        overallScore: avg,
      },
      recentActivity,
    });
  }

  if (method === 'PUT' && path === '/users/profile') {
    currentUser.name = body.name || currentUser.name;
    currentUser.bio = body.bio ?? currentUser.bio;
    writeSession(session, currentUser);
    saveState(state);
    return makeResponse(config, { user: currentUser });
  }

  if (method === 'GET' && path === '/users') {
    let rows = state.users.slice();
    if (params.is_active === 'true') rows = rows.filter((u) => u.is_active);
    if (params.role) rows = rows.filter((u) => u.role === params.role);
    if (params.search) {
      const q = params.search.toLowerCase();
      rows = rows.filter((u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.department || '').toLowerCase().includes(q));
    }
    return makeResponse(config, paginate(rows, params.page, params.limit || 10));
  }

  if (method === 'POST' && path === '/users/admin-create') {
    if (currentUser.role !== 'admin') return makeError(config, 403, 'Administrator access required.');
    if (state.users.some((u) => u.email.toLowerCase() === String(body.email || '').toLowerCase())) {
      return makeError(config, 409, 'A user with this email already exists.');
    }
    const created: DemoUser = {
      id: uid('user', state),
      name: String(body.name || 'New Member'),
      email: String(body.email || 'member@capstonex.demo'),
      role: (['student', 'mentor', 'admin'].includes(body.role) ? body.role : 'student') as DemoRole,
      department: String(body.department || DEPARTMENTS[0]),
      institution_id: state.institution.id,
      is_active: true,
      skills: [],
      interests: [],
      sap_id: body.sap_id || null,
      roll_no: body.roll_no || null,
      branch: body.branch || null,
      created_at: new Date().toISOString(),
    };
    state.users.push(created);
    appendAudit(state, currentUser, 'user.created', 'user', created.id, `Created user ${created.name}`);
    saveState(state);
    return makeResponse(config, { user: created }, 201);
  }

  const userIdMatch = path.match(/^\/users\/([^/]+)$/);
  if (userIdMatch) {
    const target = state.users.find((u) => u.id === userIdMatch[1]);
    if (!target) return makeError(config, 404, 'User not found.');
    if (method === 'PUT') {
      Object.assign(target, {
        name: body.name ?? target.name,
        role: body.role ?? target.role,
        sap_id: body.sap_id ?? target.sap_id,
        roll_no: body.roll_no ?? target.roll_no,
        branch: body.branch ?? target.branch,
      });
      appendAudit(state, currentUser, 'user.updated', 'user', target.id, `Updated user ${target.name}`);
      saveState(state);
      return makeResponse(config, { user: target });
    }
    if (method === 'DELETE') {
      state.users = state.users.filter((u) => u.id !== target.id);
      appendAudit(state, currentUser, 'user.deleted', 'user', target.id, `Removed user ${target.name}`);
      saveState(state);
      return makeResponse(config, { ok: true });
    }
  }

  // Groups
  if (method === 'GET' && path === '/groups') {
    let visible = state.groups;
    if (currentUser.role === 'mentor') visible = visible.filter((g) => g.mentor_id === currentUser.id);
    if (currentUser.role === 'student') visible = visible.filter((g) => myGroupIds.has(g.id));
    const enriched = visible.map((g) => enrichGroup(state, g));
    return makeResponse(config, paginate(enriched, params.page, params.limit || 100));
  }

  if (method === 'POST' && path === '/groups') {
    if (myGroupIds.size > 0) return makeError(config, 400, 'You already belong to a group.');
    const groupId = uid('group', state);
    const created: DemoGroup = {
      id: groupId,
      name: String(body.name || 'New Team').trim(),
      institution_id: state.institution.id,
      department: currentUser.department,
      join_code: 'CX' + Math.floor(1000 + Math.random() * 9000),
      status: 'forming',
      mentor_id: state.users.find((u) => u.role === 'mentor')?.id || null,
      topic_id: null,
      batch_year: new Date().getUTCFullYear(),
      max_members: state.academic.team_policy.default_capacity,
      created_at: new Date().toISOString(),
    };
    state.groups.push(created);
    state.members.push({
      id: uid('gm', state),
      group_id: groupId,
      student_id: currentUser.id,
      role_in_group: 'leader',
      status: 'accepted',
    });
    appendAudit(state, currentUser, 'group.created', 'group', groupId, `Created group ${created.name}`);
    saveState(state);
    return makeResponse(config, { group: enrichGroup(state, created) }, 201);
  }

  if (method === 'POST' && path === '/groups/join') {
    const code = String(body.join_code || '').trim().toUpperCase();
    const target = state.groups.find((g) => g.join_code.toUpperCase() === code);
    if (!target) return makeError(config, 404, 'No group matched that join code.');
    const existingCount = state.members.filter((m) => m.group_id === target.id).length;
    if (existingCount >= target.max_members) return makeError(config, 400, 'Group is already at capacity.');
    state.members.push({
      id: uid('gm', state),
      group_id: target.id,
      student_id: currentUser.id,
      role_in_group: 'member',
      status: 'accepted',
    });
    appendAudit(state, currentUser, 'group.joined', 'group', target.id, `${currentUser.name} joined ${target.name}`);
    saveState(state);
    return makeResponse(config, { group: enrichGroup(state, target) });
  }

  const groupLockMatch = path.match(/^\/groups\/([^/]+)\/lock$/);
  if (method === 'POST' && groupLockMatch) {
    const group = state.groups.find((g) => g.id === groupLockMatch[1]);
    if (!group) return makeError(config, 404, 'Group not found.');
    group.status = 'pending_approval';
    appendAudit(state, currentUser, 'group.locked', 'group', group.id, `Finalized team ${group.name}`);
    saveState(state);
    return makeResponse(config, { group: enrichGroup(state, group) });
  }

  const allocateMentorMatch = path.match(/^\/groups\/([^/]+)\/allocate-mentor$/);
  if (method === 'POST' && allocateMentorMatch) {
    const group = state.groups.find((g) => g.id === allocateMentorMatch[1]);
    if (!group) return makeError(config, 404, 'Group not found.');
    group.mentor_id = String(body.mentor_id || '');
    appendAudit(state, currentUser, 'group.mentor_allocated', 'group', group.id, `Assigned mentor to ${group.name}`, 'decision');
    saveState(state);
    return makeResponse(config, { group: enrichGroup(state, group) });
  }

  const workspaceMatch = path.match(/^\/groups\/([^/]+)\/workspace$/);
  if (method === 'GET' && workspaceMatch) {
    const group = state.groups.find((g) => g.id === workspaceMatch[1]);
    if (!group) return makeError(config, 404, 'Project not found.');
    const enriched = enrichGroup(state, group);
    return makeResponse(config, {
      group: enriched,
      deliverables: state.deliverables.filter((d) => d.group_id === group.id),
      topics: state.topics.filter((t) => t.group_id === group.id),
      evaluations: state.evaluations
        .filter((e) => e.group_id === group.id)
        .map((e) => ({
          ...e,
          evaluated_student: state.users.find((u) => u.id === e.student_id)
            ? { name: state.users.find((u) => u.id === e.student_id)!.name }
            : null,
        })),
      deadlines: state.academic.deadlines.filter((d) => d.group_id === group.id),
      meetings: state.meetings.filter((m) => m.group_id === group.id),
      logbooks: state.logbooks.filter((l) => l.group_id === group.id),
      events: state.auditLogs
        .filter((a) => a.entity_id === group.id || a.metadata_json?.group === group.name)
        .slice(0, 15)
        .map((a) => ({ id: a.id, action: a.action, createdAt: a.created_at })),
    });
  }

  const milestoneMatch = path.match(/^\/groups\/([^/]+)\/milestones\/([^/]+)$/);
  if (method === 'PUT' && milestoneMatch) {
    const item = state.deliverables.find((d) => d.id === milestoneMatch[2] && d.group_id === milestoneMatch[1]);
    if (!item) return makeError(config, 404, 'Milestone not found.');
    item.evidence = String(body.evidence || '');
    item.completed_at = new Date().toISOString();
    appendAudit(state, currentUser, 'milestone.completed', 'group', item.group_id, `Completed milestone ${item.title}`);
    saveState(state);
    return makeResponse(config, { deliverable: item });
  }

  // Topics
  if (method === 'GET' && path === '/topics/review-inbox') {
    const mentorGroupIds = currentUser.role === 'admin'
      ? new Set(state.groups.map((g) => g.id))
      : assignedGroupIds;
    const pending = state.topics
      .filter((t) => ['submitted', 'pending'].includes(t.status) && mentorGroupIds.has(t.group_id))
      .map((t) => ({
        ...t,
        group_name: state.groups.find((g) => g.id === t.group_id)?.name || 'Team',
      }));
    return makeResponse(config, paginate(pending, params.page, params.limit || 20));
  }

  if (method === 'GET' && path === '/topics') {
    let rows = state.topics.slice();
    if (params.group_id) rows = rows.filter((t) => t.group_id === params.group_id);
    const enriched = rows.map((t) => ({
      ...t,
      group: { name: state.groups.find((g) => g.id === t.group_id)?.name || 'Team' },
    }));
    return makeResponse(config, paginate(enriched, params.page, params.limit || 50));
  }

  if (method === 'POST' && path === '/topics') {
    const group = state.groups.find((g) => g.id === body.group_id);
    if (!group) return makeError(config, 404, 'Group not found.');
    const items = Array.isArray(body.topics) ? body.topics : [];
    const createdTopics: DemoTopic[] = items.map((item: any) => {
      const t: DemoTopic = {
        id: uid('topic', state),
        group_id: group.id,
        title: String(item.title || 'Untitled proposal'),
        abstract: String(item.abstract || ''),
        domain_tags: Array.isArray(item.domain_tags) ? item.domain_tags : [],
        technology_tags: Array.isArray(item.technology_tags) ? item.technology_tags : [],
        status: 'submitted',
        submitted_at: new Date().toISOString(),
        ai_scores: { overall: 84, uniqueness: 82, impact: 85, feasibility: 85 },
        analysis_state: 'completed',
        analysis_evidence: {
          model_version: 'demo-sandbox-v1',
          similar_projects: [],
        },
      };
      state.topics.push(t);
      return t;
    });
    group.status = 'topics_submitted';
    appendAudit(state, currentUser, 'topics.submitted', 'group', group.id, `Submitted ${createdTopics.length} topic(s) for ${group.name}`);
    saveState(state);
    return makeResponse(config, { data: createdTopics }, 201);
  }

  const topicActionMatch = path.match(/^\/topics\/([^/]+)\/(approve|reject|revise)$/);
  if (method === 'PUT' && topicActionMatch) {
    const [, topicId, action] = topicActionMatch;
    const topic = state.topics.find((t) => t.id === topicId);
    if (!topic) return makeError(config, 404, 'Proposal not found.');
    const group = state.groups.find((g) => g.id === topic.group_id);
    if (action === 'approve') {
      state.topics.forEach((t) => {
        if (t.group_id === topic.group_id) t.status = t.id === topic.id ? 'approved' : 'rejected';
      });
      topic.approved_at = new Date().toISOString();
      topic.rejection_reason = null;
      if (group) {
        group.status = 'project_active';
        group.topic_id = topic.id;
      }
      appendAudit(state, currentUser, 'topic.approved', 'topic', topic.id, `Approved proposal "${topic.title}"`, 'decision');
    } else if (action === 'reject') {
      const revise = Boolean(body.request_revision);
      topic.status = revise ? 'revision_requested' : 'rejected';
      topic.rejection_reason = String(body.reason || 'Revision requested.');
      appendAudit(state, currentUser, revise ? 'topic.revision_requested' : 'topic.rejected', 'topic', topic.id, topic.rejection_reason, 'decision');
    } else if (action === 'revise') {
      topic.title = String(body.title || topic.title);
      topic.abstract = String(body.abstract || topic.abstract);
      topic.status = 'submitted';
      topic.rejection_reason = null;
      appendAudit(state, currentUser, 'topic.revised', 'topic', topic.id, `Revised proposal "${topic.title}"`);
    }
    saveState(state);
    return makeResponse(config, { topic });
  }

  // Logbooks
  if (method === 'GET' && path === '/logbooks') {
    let rows = state.logbooks.slice();
    if (params.group_id) rows = rows.filter((l) => l.group_id === params.group_id);
    else if (currentUser.role === 'student') rows = rows.filter((l) => myGroupIds.has(l.group_id));
    else if (currentUser.role === 'mentor') rows = rows.filter((l) => assignedGroupIds.has(l.group_id));

    const enriched = rows
      .sort((a, b) => b.week_number - a.week_number)
      .map((l) => ({
        ...l,
        group: { name: state.groups.find((g) => g.id === l.group_id)?.name || 'Team' },
        student: { name: state.users.find((u) => u.id === l.student_id)?.name || 'Student' },
      }));
    return makeResponse(config, { data: enriched });
  }

  if (method === 'POST' && path === '/logbooks') {
    const entry: DemoLogbook = {
      id: uid('log', state),
      group_id: String(body.group_id),
      student_id: currentUser.id,
      week_number: Number(body.week_number || 1),
      title: String(body.title || 'Weekly update'),
      content: String(body.content || ''),
      file_url: null,
      status: 'on_time',
      submitted_at: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      feedback: [],
    };
    state.logbooks.unshift(entry);
    appendAudit(state, currentUser, 'logbook.submitted', 'logbook', entry.id, `Submitted Week ${entry.week_number} logbook`);
    saveState(state);
    return makeResponse(config, { logbook: entry }, 201);
  }

  const logSubmitMatch = path.match(/^\/logbooks\/([^/]+)\/submit$/);
  if (method === 'PUT' && logSubmitMatch) {
    const entry = state.logbooks.find((l) => l.id === logSubmitMatch[1]);
    if (!entry) return makeError(config, 404, 'Logbook not found.');
    entry.status = 'on_time';
    entry.submitted_at = new Date().toISOString();
    saveState(state);
    return makeResponse(config, { logbook: entry });
  }

  const logFeedbackMatch = path.match(/^\/logbooks\/([^/]+)\/feedback$/);
  if (method === 'POST' && logFeedbackMatch) {
    const entry = state.logbooks.find((l) => l.id === logFeedbackMatch[1]);
    if (!entry) return makeError(config, 404, 'Logbook not found.');
    const outcome = body.status === 'revision_requested' ? 'revision_requested' : 'approved';
    entry.status = outcome === 'approved' ? 'graded' : 'revision_requested';
    entry.feedback.unshift({
      id: uid('fb', state),
      mentor_id: currentUser.id,
      comment: String(body.comment || ''),
      status: outcome,
      created_at: new Date().toISOString(),
    });
    appendAudit(state, currentUser, 'logbook.reviewed', 'logbook', entry.id, `Reviewed Week ${entry.week_number} logbook`, 'decision');
    saveState(state);
    return makeResponse(config, { logbook: entry });
  }

  // Evaluations & Assessment
  if (method === 'GET' && path === '/evaluations') {
    let rows = state.evaluations.slice();
    if (currentUser.role === 'student') rows = rows.filter((e) => e.student_id === currentUser.id || (e.student_id === null && myGroupIds.has(e.group_id)));
    if (currentUser.role === 'mentor') rows = rows.filter((e) => assignedGroupIds.has(e.group_id));
    const enriched = rows.map((e) => ({
      ...e,
      group: { name: state.groups.find((g) => g.id === e.group_id)?.name || 'Team' },
      evaluated_student: e.student_id ? { name: state.users.find((u) => u.id === e.student_id)?.name || 'Student' } : null,
      student: e.student_id ? { name: state.users.find((u) => u.id === e.student_id)?.name || 'Student' } : null,
    }));
    return makeResponse(config, { data: enriched });
  }

  if (method === 'POST' && path === '/evaluations') {
    const rubric = body.rubric_id ? state.academic.rubrics.find((r) => r.id === body.rubric_id) : null;
    const total = rubric && Array.isArray(body.marks)
      ? body.marks.reduce((a: number, b: number) => a + Number(b || 0), 0)
      : Number(body.total_score || 0);
    const maxScore = rubric
      ? rubric.criteria.reduce((a, c) => a + Number(c.maximum || 0), 0)
      : Number(body.max_score || 100);
    const created: DemoEvaluation = {
      id: uid('eval', state),
      group_id: String(body.group_id),
      student_id: body.student_id || null,
      mentor_id: currentUser.id,
      type: String(body.type || 'mid_term'),
      rubric_id: rubric?.id || null,
      total_score: total,
      max_score: maxScore,
      submitted_at: new Date().toISOString(),
      published_at: null,
    };
    state.evaluations.unshift(created);
    appendAudit(state, currentUser, 'evaluation.created', 'evaluation', created.id, `Recorded ${created.type} evaluation (${total}/${maxScore})`, 'decision');
    saveState(state);
    return makeResponse(config, { evaluation: created }, 201);
  }

  if (method === 'GET' && path === '/assessment/rubrics') {
    return makeResponse(config, { data: state.academic.rubrics });
  }

  if (method === 'POST' && path === '/assessment/rubrics') {
    const created = {
      id: uid('rubric', state),
      name: String(body.name || 'Rubric'),
      version: state.academic.rubrics.length + 1,
      criteria: Array.isArray(body.criteria) ? body.criteria : [],
    };
    state.academic.rubrics.push(created);
    saveState(state);
    return makeResponse(config, { rubric: created }, 201);
  }

  const evalPubMatch = path.match(/^\/assessment\/evaluations\/([^/]+)\/publish$/);
  if (method === 'POST' && evalPubMatch) {
    const ev = state.evaluations.find((e) => e.id === evalPubMatch[1]);
    if (!ev) return makeError(config, 404, 'Evaluation not found.');
    ev.published_at = new Date().toISOString();
    appendAudit(state, currentUser, 'evaluation.published', 'evaluation', ev.id, 'Published evaluation result', 'decision');
    saveState(state);
    return makeResponse(config, { evaluation: ev });
  }

  const archiveMatch = path.match(/^\/assessment\/groups\/([^/]+)\/archive$/);
  if (method === 'POST' && archiveMatch) {
    const group = state.groups.find((g) => g.id === archiveMatch[1]);
    if (!group) return makeError(config, 404, 'Group not found.');
    group.status = 'archived';
    appendAudit(state, currentUser, 'group.archived', 'group', group.id, `Archived ${group.name}`, 'decision');
    saveState(state);
    return makeResponse(config, { group });
  }

  // Meetings
  if (method === 'GET' && path === '/meetings') {
    let rows = state.meetings.filter((m) => (currentUser.role === 'mentor' ? assignedGroupIds.has(m.group_id) : true));
    if (params.from && params.to) {
      const fromMs = Date.parse(params.from);
      const toMs = Date.parse(params.to);
      rows = rows.filter((m) => {
        const t = Date.parse(m.scheduled_at);
        return t >= fromMs && t <= toMs;
      });
    }
    const enriched = rows.map((m) => ({
      ...m,
      group: { id: m.group_id, name: state.groups.find((g) => g.id === m.group_id)?.name || 'Team' },
    }));
    return makeResponse(config, { data: enriched });
  }

  if (method === 'POST' && path === '/meetings') {
    const created: DemoMeeting = {
      id: uid('meet', state),
      group_id: String(body.group_id),
      mentor_id: currentUser.id,
      title: String(body.title || 'Project check-in'),
      scheduled_at: String(body.scheduled_at || new Date().toISOString()),
      duration_minutes: Number(body.duration_minutes || 30),
      status: 'scheduled',
    };
    state.meetings.push(created);
    appendAudit(state, currentUser, 'meeting.scheduled', 'group', created.group_id, `Scheduled meeting "${created.title}"`);
    saveState(state);
    return makeResponse(config, { meeting: created }, 201);
  }

  // Notifications
  if (method === 'GET' && path === '/notifications') {
    const rows = state.notifications
      .filter((n) => n.user_id === currentUser.id)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
      .slice(0, Number(params.limit || 100));
    return makeResponse(config, { data: rows });
  }

  const notifReadMatch = path.match(/^\/notifications\/([^/]+)\/read$/);
  if (method === 'PUT' && notifReadMatch) {
    const item = state.notifications.find((n) => n.id === notifReadMatch[1] && n.user_id === currentUser.id);
    if (item) item.read = true;
    saveState(state);
    return makeResponse(config, { ok: true });
  }

  if (method === 'PUT' && path === '/notifications/read-all') {
    state.notifications.forEach((n) => {
      if (n.user_id === currentUser.id) n.read = true;
    });
    saveState(state);
    return makeResponse(config, { ok: true });
  }

  if (method === 'POST' && path === '/notifications/broadcast') {
    const targets = state.users.filter((u) => !body.target_role || u.role === body.target_role);
    targets.forEach((u) => {
      state.notifications.unshift({
        id: uid('notif', state),
        user_id: u.id,
        type: 'system',
        title: String(body.title || 'Announcement'),
        body: String(body.body || ''),
        read: false,
        link: `/${u.role}/notifications`,
        created_at: new Date().toISOString(),
      });
    });
    appendAudit(state, currentUser, 'notification.broadcast', 'notification', null, `Broadcast "${body.title}" to ${targets.length} recipient(s)`);
    saveState(state);
    return makeResponse(config, { message: `Broadcast sent to ${targets.length} user(s).` });
  }

  // Academic settings
  if (method === 'GET' && path === '/academic') {
    return makeResponse(config, state.academic);
  }
  if (method === 'POST' && path === '/academic/units') {
    const unit = {
      id: uid('unit', state),
      kind: String(body.kind || 'campus'),
      name: String(body.name || 'Unit'),
      parent_id: body.parent_id || null,
      term_id: body.term_id || null,
    };
    state.academic.units.push(unit);
    saveState(state);
    return makeResponse(config, { unit }, 201);
  }
  if (method === 'POST' && path === '/academic/enrollments') {
    const student = state.users.find((u) => u.id === body.student_id);
    if (student) {
      state.academic.enrollments.push({ student_id: student.id, cohort_id: String(body.cohort_id), name: student.name });
      saveState(state);
    }
    return makeResponse(config, { ok: true }, 201);
  }
  if (method === 'PUT' && path === '/academic/team-policy') {
    state.academic.team_policy = { minimum: Number(body.minimum || 2), default_capacity: Number(body.default_capacity || 4) };
    saveState(state);
    return makeResponse(config, state.academic.team_policy);
  }
  if (method === 'POST' && path === '/academic/invitations') {
    return makeResponse(config, { code: Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('') }, 201);
  }
  if (method === 'POST' && path === '/academic/review-assignments') {
    const mentor = state.users.find((u) => u.id === body.mentor_id);
    const unit = state.academic.units.find((u) => u.id === body.unit_id);
    if (mentor && unit) {
      state.academic.assignments.push({ id: uid('assign', state), mentor_id: mentor.id, mentor: mentor.name, unit_id: unit.id, unit: unit.name });
      saveState(state);
    }
    return makeResponse(config, { ok: true }, 201);
  }
  const revAssignMatch = path.match(/^\/academic\/review-assignments\/([^/]+)$/);
  if (method === 'DELETE' && revAssignMatch) {
    state.academic.assignments = state.academic.assignments.filter((a) => a.id !== revAssignMatch[1]);
    saveState(state);
    return makeResponse(config, { ok: true });
  }
  const mentorCapMatch = path.match(/^\/academic\/mentors\/([^/]+)\/capacity$/);
  if (method === 'PUT' && mentorCapMatch) {
    const mentor = state.users.find((u) => u.id === mentorCapMatch[1]);
    if (mentor) mentor.mentor_capacity = Number(body.capacity || 4);
    saveState(state);
    return makeResponse(config, { ok: true });
  }
  const deadlineMatch = path.match(/^\/academic\/groups\/([^/]+)\/deadlines$/);
  if (method === 'PUT' && deadlineMatch) {
    const week = Number(body.week_number || 1);
    const existing = state.academic.deadlines.find((d) => d.group_id === deadlineMatch[1] && d.week_number === week);
    if (existing) existing.due_at = String(body.due_at);
    else state.academic.deadlines.push({ group_id: deadlineMatch[1], week_number: week, due_at: String(body.due_at) });
    saveState(state);
    return makeResponse(config, { ok: true });
  }

  // Analytics, Export, Audit
  if (method === 'GET' && path === '/analytics/system') {
    return makeResponse(config, buildAnalytics(state, params));
  }

  const exportMatch = path.match(/^\/export\/groups\/(excel|pdf)$/);
  if (method === 'GET' && exportMatch) {
    const lines = ['Group,Department,Status,Mentor,Members'];
    state.groups.forEach((g) => {
      const e = enrichGroup(state, g);
      lines.push(`"${g.name}","${g.department}","${g.status}","${e.mentor?.name || 'Unassigned'}",${e.members.length}`);
    });
    const text = lines.join('\n');
    const mime = exportMatch[1] === 'pdf' ? 'application/pdf' : 'text/csv';
    return makeResponse(config, new Blob([text], { type: mime }), 200, { 'content-type': mime });
  }

  if (method === 'GET' && (path === '/audit-logs' || path === '/audit-logs/export')) {
    let logs = state.auditLogs.map((a) => {
      const actor = state.users.find((u) => u.id === a.user_id);
      return {
        ...a,
        User: actor ? { id: actor.id, name: actor.name, email: actor.email, role: actor.role, is_active: actor.is_active } : null,
      };
    });
    if (params.search) {
      const q = params.search.toLowerCase();
      logs = logs.filter((l) => l.action.toLowerCase().includes(q) || l.description.toLowerCase().includes(q) || (l.User?.name || '').toLowerCase().includes(q));
    }
    if (params.entity_type) logs = logs.filter((l) => l.entity_type === params.entity_type);
    if (params.actor_role) logs = logs.filter((l) => l.User?.role === params.actor_role);
    if (params.outcome) logs = logs.filter((l) => l.outcome === params.outcome);

    if (path === '/audit-logs/export') {
      const csv = ['Timestamp,Actor,Role,Action,Entity,Outcome,Description']
        .concat(logs.map((l) => `"${l.created_at}","${l.User?.name || 'System'}","${l.User?.role || ''}","${l.action}","${l.entity_type}","${l.outcome}","${l.description.replace(/"/g, '""')}"`))
        .join('\n');
      return makeResponse(config, csv, 200, { 'content-type': 'text/csv' });
    }

    const paged = paginate(logs, params.page, params.limit || 20);
    return makeResponse(config, {
      ...paged,
      summary: {
        totalMatching: logs.length,
        eventsToday: logs.filter((l) => l.created_at.slice(0, 10) === new Date().toISOString().slice(0, 10)).length,
        failedOrDenied: logs.filter((l) => ['denied', 'failed'].includes(l.outcome)).length,
        decisionsCount: logs.filter((l) => l.outcome === 'decision').length,
        uniqueActors: new Set(logs.map((l) => l.user_id)).size,
      },
      retrievedAt: new Date().toISOString(),
    });
  }

  // Team Formation AI
  if (method === 'GET' && path === '/ai/teams/overview') {
    const assignedIds = new Set(state.members.map((m) => m.student_id));
    const eligible = state.users.filter((u) => u.role === 'student' && u.is_active);
    return makeResponse(config, {
      data: {
        summary: {
          eligible_students: eligible.length,
          unassigned_students: eligible.filter((u) => !assignedIds.has(u.id)).length,
          assigned_students: eligible.filter((u) => assignedIds.has(u.id)).length,
          existing_teams: state.groups.length,
          active_drafts: state.teamDrafts.filter((d) => d.status === 'draft').length,
        },
        policy: state.academic.team_policy,
        departments: DEPARTMENTS,
        academic_terms: state.academic.units.filter((u) => u.kind === 'term').map((u) => ({ id: u.id, name: u.name })),
      },
    });
  }

  if (method === 'GET' && path === '/ai/teams/roster') {
    const assignedMap = new Map<string, string>();
    state.members.forEach((m) => {
      const g = state.groups.find((gr) => gr.id === m.group_id);
      if (g) assignedMap.set(m.student_id, g.name);
    });
    let roster = state.users
      .filter((u) => u.role === 'student' && u.is_active)
      .map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        sap_id: u.sap_id,
        roll_no: u.roll_no,
        department: u.department,
        skills: u.skills,
        interests: u.interests,
        allocation_status: assignedMap.has(u.id) ? ('assigned' as const) : ('unassigned' as const),
        group_name: assignedMap.get(u.id) || null,
      }));
    if (params.allocation_status && params.allocation_status !== 'all') {
      roster = roster.filter((r) => r.allocation_status === params.allocation_status);
    }
    if (params.department) roster = roster.filter((r) => r.department === params.department);
    if (params.search) {
      const q = params.search.toLowerCase();
      roster = roster.filter((r) => r.name.toLowerCase().includes(q) || r.email.toLowerCase().includes(q));
    }
    if (params.skill) {
      const sq = params.skill.toLowerCase();
      roster = roster.filter((r) => r.skills.some((s) => s.toLowerCase().includes(sq)));
    }
    return makeResponse(config, paginate(roster, params.page, params.limit || 25));
  }

  if (method === 'GET' && path === '/ai/teams/drafts') {
    return makeResponse(config, { data: state.teamDrafts });
  }

  if (method === 'POST' && path === '/ai/teams/drafts') {
    const assignedIds = new Set(state.members.map((m) => m.student_id));
    const pool = Array.isArray(body.student_ids) && body.student_ids.length
      ? state.users.filter((u) => body.student_ids.includes(u.id))
      : state.users.filter((u) => u.role === 'student' && u.is_active && !assignedIds.has(u.id));
    if (pool.length < 2) return makeError(config, 400, 'Select at least two unassigned students to form a draft.');
    const targetSize = Math.max(2, Number(body.config?.team_size || 4));
    const numTeams = body.config?.num_teams ? Number(body.config.num_teams) : Math.max(1, Math.ceil(pool.length / targetSize));
    const teams: any[] = Array.from({ length: numTeams }, (_, i) => ({
      team_id: i + 1,
      name: `Proposed Team ${i + 1}`,
      locked: false,
      members: [],
      skill_coverage: 85,
      skills_summary: [],
      skills_missing_count: 0,
      composition_explanation: 'Balanced skills and department distribution across selected members.',
      policy_issues: [],
      valid: true,
    }));
    pool.forEach((s, idx) => {
      teams[idx % numTeams].members.push({
        id: s.id,
        name: s.name,
        email: s.email,
        sap_id: s.sap_id,
        roll_no: s.roll_no,
        department: s.department,
        skills: s.skills,
        interests: s.interests,
        allocation_status: 'unassigned',
      });
    });
    teams.forEach((t) => {
      t.skills_summary = Array.from(new Set(t.members.flatMap((m: any) => m.skills))).slice(0, 5);
    });
    const draft = {
      id: uid('draft', state),
      title: String(body.title || `Formation Draft · ${new Date().toLocaleDateString()}`),
      status: 'draft',
      algorithm: 'balanced_skills',
      policy_snapshot_json: state.academic.team_policy,
      config_json: body.config || { team_size: targetSize, min_size: 2, max_size: 4, department_rule: 'any', required_skills: [] },
      teams_json: teams,
      unassigned_ids_json: [],
      validation_summary_json: { valid: true, team_count: teams.length, assigned_count: pool.length, unassigned_count: 0, violations: [] },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      creator: { id: currentUser.id, name: currentUser.name },
    };
    state.teamDrafts.unshift(draft);
    appendAudit(state, currentUser, 'team_formation.draft_created', 'team_formation_draft', draft.id, `Created team draft "${draft.title}"`);
    saveState(state);
    return makeResponse(config, { data: draft }, 201);
  }

  const draftUpdateMatch = path.match(/^\/ai\/teams\/drafts\/([^/]+)$/);
  if (method === 'PUT' && draftUpdateMatch) {
    const draft = state.teamDrafts.find((d) => d.id === draftUpdateMatch[1]);
    if (!draft) return makeError(config, 404, 'Draft not found.');
    draft.teams_json = body.teams || draft.teams_json;
    draft.updated_at = new Date().toISOString();
    saveState(state);
    return makeResponse(config, { data: draft });
  }

  const draftFinalizeMatch = path.match(/^\/ai\/teams\/drafts\/([^/]+)\/finalize$/);
  if (method === 'POST' && draftFinalizeMatch) {
    const draft = state.teamDrafts.find((d) => d.id === draftFinalizeMatch[1]);
    if (!draft) return makeError(config, 404, 'Draft not found.');
    const createdGroupIds: string[] = [];
    for (const team of draft.teams_json) {
      if (!team.members?.length) continue;
      const groupId = uid('group', state);
      createdGroupIds.push(groupId);
      state.groups.push({
        id: groupId,
        name: team.name,
        institution_id: state.institution.id,
        department: team.members[0]?.department || DEPARTMENTS[0],
        join_code: 'CX' + Math.floor(1000 + Math.random() * 9000),
        status: 'pending_approval',
        mentor_id: state.users.find((u) => u.role === 'mentor')?.id || null,
        topic_id: null,
        batch_year: new Date().getUTCFullYear(),
        max_members: state.academic.team_policy.default_capacity,
        created_at: new Date().toISOString(),
      });
      team.members.forEach((m: any, idx: number) => {
        state.members.push({
          id: uid('gm', state),
          group_id: groupId,
          student_id: m.id,
          role_in_group: idx === 0 ? 'leader' : 'member',
          status: 'accepted',
        });
      });
    }
    draft.status = 'finalized';
    draft.finalized_group_ids = createdGroupIds;
    draft.finalized_at = new Date().toISOString();
    draft.updated_at = draft.finalized_at;
    draft.finalizer = { id: currentUser.id, name: currentUser.name };
    appendAudit(state, currentUser, 'team_formation.finalized', 'team_formation_draft', draft.id, `Finalized ${createdGroupIds.length} project team(s)`, 'decision');
    saveState(state);
    return makeResponse(config, { data: draft, message: `Finalized ${createdGroupIds.length} team(s) into active project groups.` });
  }

  // Risk Center & Models
  if (method === 'GET' && path === '/ai/risk/center') {
    let rows = state.groups.filter((g) => g.status !== 'archived').map((g) => {
      const mentor = state.users.find((u) => u.id === g.mentor_id);
      const assessment = state.riskAssessments.find((r) => r.group_id === g.id);
      const groupInvs = state.interventions.filter((inv) => inv.group_id === g.id);
      const latestInv = groupInvs[0] || null;
      const latestAssignee = latestInv?.assigned_to ? state.users.find((u) => u.id === latestInv.assigned_to) : null;
      return {
        group_id: g.id,
        group_name: g.name,
        department: g.department,
        status: g.status,
        mentor: mentor ? { id: mentor.id, name: mentor.name } : null,
        risk_level: assessment?.label || ('unassessed' as const),
        risk_score: assessment ? assessment.score : null,
        score_semantics: assessment?.score_semantics || null,
        assessment_method: assessment?.assessment_method || null,
        model_version: assessment?.model_version || null,
        primary_reason: assessment?.summary || 'Not yet assessed.',
        last_assessed_at: assessment?.predicted_at || null,
        open_interventions_count: groupInvs.filter((x) => x.status !== 'resolved').length,
        latest_intervention: latestInv
          ? {
              id: latestInv.id,
              status: latestInv.status,
              title: latestInv.title,
              follow_up_date: latestInv.follow_up_date,
              assignee: latestAssignee ? { id: latestAssignee.id, name: latestAssignee.name } : null,
            }
          : null,
      };
    });

    const summary = {
      total_active_groups: rows.length,
      high: rows.filter((r) => r.risk_level === 'high').length,
      medium: rows.filter((r) => r.risk_level === 'medium').length,
      low: rows.filter((r) => r.risk_level === 'low').length,
      unassessed: rows.filter((r) => r.risk_level === 'unassessed').length,
      assessed_coverage_pct: rows.length ? Math.round((rows.filter((r) => r.risk_level !== 'unassessed').length / rows.length) * 100) : 0,
    };

    if (params.search) {
      const q = params.search.toLowerCase();
      rows = rows.filter((r) => r.group_name.toLowerCase().includes(q) || r.department.toLowerCase().includes(q));
    }
    if (params.risk_level) rows = rows.filter((r) => r.risk_level === params.risk_level);
    if (params.department) rows = rows.filter((r) => r.department === params.department);
    if (params.mentor_id) rows = rows.filter((r) => r.mentor?.id === params.mentor_id);
    if (params.sortBy === 'name') rows.sort((a, b) => a.group_name.localeCompare(b.group_name));
    else rows.sort((a, b) => (b.risk_score ?? -1) - (a.risk_score ?? -1));

    const paged = paginate(rows, params.page, params.limit || 20);
    return makeResponse(config, {
      ...paged,
      summary,
      filterOptions: {
        departments: DEPARTMENTS,
        mentors: state.users.filter((u) => u.role === 'mentor').map((m) => ({ id: m.id, name: m.name })),
      },
      retrievedAt: new Date().toISOString(),
    });
  }

  const riskGroupMatch = path.match(/^\/ai\/risk\/groups\/([^/]+)$/);
  if (method === 'GET' && riskGroupMatch) {
    const group = state.groups.find((g) => g.id === riskGroupMatch[1]);
    if (!group) return makeError(config, 404, 'Group not found.');
    const mentor = state.users.find((u) => u.id === group.mentor_id);
    const assessment = state.riskAssessments.find((r) => r.group_id === group.id) || null;
    const invs = state.interventions.filter((x) => x.group_id === group.id).map((x) => {
      const assignee = x.assigned_to ? state.users.find((u) => u.id === x.assigned_to) : null;
      return { ...x, assignee: assignee ? { id: assignee.id, name: assignee.name, role: assignee.role } : null };
    });
    return makeResponse(config, {
      data: {
        group: { id: group.id, name: group.name, department: group.department, status: group.status, mentor: mentor ? { id: mentor.id, name: mentor.name, email: mentor.email } : null },
        latest_assessment: assessment,
        is_stale: false,
        live_indicators: {
          factors: assessment?.contributing_factors_json || [],
          missingInfo: assessment?.missing_information_json || [],
          counts: { logbooks: state.logbooks.filter((l) => l.group_id === group.id).length },
        },
        assessment_history: assessment ? [assessment] : [],
        interventions: invs,
        available_assignees: state.users.filter((u) => u.role === 'mentor' || u.role === 'admin').map((u) => ({ id: u.id, name: u.name, role: u.role })),
      },
    });
  }

  const riskAssessMatch = path.match(/^\/ai\/risk\/groups\/([^/]+)\/assess$/);
  if (method === 'POST' && riskAssessMatch) {
    const group = state.groups.find((g) => g.id === riskAssessMatch[1]);
    if (!group) return makeError(config, 404, 'Group not found.');
    let existing = state.riskAssessments.find((r) => r.group_id === group.id);
    const logsCount = state.logbooks.filter((l) => l.group_id === group.id).length;
    const label: 'low' | 'medium' | 'high' = logsCount >= 4 ? 'low' : group.status === 'project_active' ? 'high' : 'medium';
    const score = label === 'high' ? 0.79 : label === 'medium' ? 0.48 : 0.19;
    if (existing) {
      existing.label = label;
      existing.score = score;
      existing.predicted_at = new Date().toISOString();
    } else {
      existing = {
        id: uid('risk', state),
        group_id: group.id,
        score,
        label,
        assessment_method: 'deterministic_governance_checks',
        score_semantics: 'higher_means_higher_risk',
        model_version: 'demo-governance-v1',
        summary: `Assessed ${group.name} (${logsCount} logbook entries).`,
        contributing_factors_json: [],
        missing_information_json: [],
        predicted_at: new Date().toISOString(),
      };
      state.riskAssessments.push(existing);
    }
    appendAudit(state, currentUser, 'risk.assessed', 'group', group.id, `Computed risk assessment for ${group.name} (${label})`);
    saveState(state);
    return makeResponse(config, { message: `Risk assessment updated (${label}).`, assessment: existing });
  }

  if (method === 'POST' && path === '/ai/risk/interventions') {
    const created: DemoIntervention = {
      id: uid('inv', state),
      group_id: String(body.group_id),
      created_by: currentUser.id,
      assigned_to: body.assigned_to || null,
      title: String(body.title || 'Mentor intervention'),
      status: 'open',
      priority: String(body.priority || 'high'),
      notes: body.notes || null,
      follow_up_date: body.follow_up_date || null,
      created_at: new Date().toISOString(),
    };
    state.interventions.unshift(created);
    appendAudit(state, currentUser, 'risk.intervention_created', 'risk_intervention', created.id, `Created intervention "${created.title}"`, 'decision');
    saveState(state);
    return makeResponse(config, { data: created }, 201);
  }

  const invPatchMatch = path.match(/^\/ai\/risk\/interventions\/([^/]+)$/);
  if (method === 'PATCH' && invPatchMatch) {
    const inv = state.interventions.find((x) => x.id === invPatchMatch[1]);
    if (!inv) return makeError(config, 404, 'Intervention not found.');
    inv.status = String(body.status || inv.status);
    appendAudit(state, currentUser, 'risk.intervention_updated', 'risk_intervention', inv.id, `Updated intervention status to ${inv.status}`, 'decision');
    saveState(state);
    return makeResponse(config, { data: inv });
  }

  if (method === 'GET' && path === '/ai/risk-scores') {
    const relevant = currentUser.role === 'mentor'
      ? state.riskAssessments.filter((r) => assignedGroupIds.has(r.group_id))
      : state.riskAssessments;
    return makeResponse(config, { data: relevant });
  }

  if (method === 'GET' && path === '/ai/health/detailed') {
    return makeResponse(config, {
      status: 'healthy',
      version: 'demo-sandbox-v1',
      models: {
        risk_model: 'deterministic-governance-v1',
        embedding_model: 'all-MiniLM-L6-v2 (browser sandbox)',
        vector_store_projects: state.previousProjects.length,
      },
      infrastructure: { database: 'sessionStorage sandbox', cache: 'in-memory' },
    });
  }

  // Student recommendations & advisor
  if (method === 'GET' && path === '/student/recommendations') {
    const recs = state.recommendations.filter((r) => r.student_id === currentUser.id);
    const list = recs.length ? recs : state.recommendations.slice(0, 3);
    return makeResponse(config, {
      recommendations: list.map((r) => ({
        ...r,
        score: (r.overall_score || 82) / 100,
        reason: r.ai_suggestions?.overall_verdict || 'Matches your profile skills.',
      })),
    });
  }

  if (method === 'GET' && path === '/student/advisor-context') {
    const myGroup = state.groups.find((g) => myGroupIds.has(g.id));
    const enrichedGroup = myGroup ? enrichGroup(state, myGroup) : null;
    const drafts = state.problemStatements.filter((p) => p.student_id === currentUser.id);
    const recs = state.recommendations.filter((r) => r.student_id === currentUser.id);
    return makeResponse(config, {
      data: {
        profile: { id: currentUser.id, name: currentUser.name, department: currentUser.department, skills: currentUser.skills, interests: currentUser.interests },
        active_group: enrichedGroup
          ? {
              id: enrichedGroup.id,
              name: enrichedGroup.name,
              status: enrichedGroup.status,
              department: enrichedGroup.department,
              can_submit_proposal: enrichedGroup.status === 'pending_approval' && enrichedGroup.topics.length === 0,
              existing_topics_count: enrichedGroup.topics.length,
              members: enrichedGroup.members.map((m) => ({ id: m.student_id, name: m.student?.name || 'Student', department: m.student?.department, skills: m.student?.skills || [] })),
              combined_skills: Array.from(new Set(enrichedGroup.members.flatMap((m) => m.student?.skills || []))),
            }
          : null,
        drafts,
        recommendations: recs,
        history: state.recommendationHistory.filter((h) => h.student_id === currentUser.id),
      },
    });
  }

  if (method === 'POST' && path === '/student/advisor/discover') {
    const domainQ = String(body.domain || '').trim() || 'Applied Systems';
    const techList = Array.isArray(body.tech_stack) && body.tech_stack.length ? body.tech_stack : ['Next.js', 'Python', 'PostgreSQL'];
    const ideas = [
      {
        id: uid('idea', state),
        title: `${domainQ} evidence & readiness tracker`,
        description: `Build a structured workflow for ${domainQ.toLowerCase()} teams with automated validation checks and repeatable pilot metrics.`,
        domain: domainQ,
        difficulty: 'Intermediate',
        suggested_technologies: techList,
        required_skills: currentUser.skills.slice(0, 3),
        fit_reason: `Aligned with your ${currentUser.department} skills (${currentUser.skills.slice(0, 2).join(', ')}).`,
        learning_outcomes: ['Designing measurable acceptance tests', 'Auditable data modeling'],
        source_type: 'demo_sandbox',
      },
      {
        id: uid('idea', state),
        title: `Low-latency ${domainQ.toLowerCase()} triage assistant`,
        description: `Create a prioritized review queue and anomaly detector for ${domainQ.toLowerCase()} workflows with human sign-off.`,
        domain: domainQ,
        difficulty: 'Advanced',
        suggested_technologies: techList,
        required_skills: ['Python', 'PostgreSQL', 'React'],
        fit_reason: 'Strong portfolio scope with clear baseline comparison.',
        learning_outcomes: ['Baseline evaluation', 'Human-in-the-loop governance'],
        source_type: 'demo_sandbox',
      },
    ];
    return makeResponse(config, { ideas, corpus_note: 'Generated in the interactive browser demo sandbox.' });
  }

  const recGetMatch = path.match(/^\/recommendation\/([^/]+)$/);
  if (method === 'GET' && recGetMatch) {
    const rec = state.recommendations.find((r) => r.id === recGetMatch[1]);
    if (!rec) return makeError(config, 404, 'Recommendation report not found.');
    const ps = state.problemStatements.find((p) => p.id === rec.problem_statement_id);
    return makeResponse(config, {
      recommendation: {
        ...rec,
        problem_statement_text: ps?.problem_statement || '',
        description: ps?.description || '',
        tech_stack: ps?.tech_stack || [],
      },
    });
  }

  if (method === 'POST' && path === '/problem/draft') {
    let draft = body.id ? state.problemStatements.find((p) => p.id === body.id) : null;
    if (draft) {
      Object.assign(draft, {
        title: body.title ?? draft.title,
        problem_statement: body.problem_statement ?? draft.problem_statement,
        description: body.description ?? draft.description,
        domain: body.domain ?? draft.domain,
        tech_stack: body.tech_stack ?? draft.tech_stack,
        target_audience: body.target_audience ?? draft.target_audience,
        expected_impact: body.expected_impact ?? draft.expected_impact,
        duration: body.duration ?? draft.duration,
        updated_at: new Date().toISOString(),
      });
    } else {
      draft = {
        id: uid('ps', state),
        student_id: currentUser.id,
        group_id: body.group_id || null,
        title: String(body.title || 'Untitled idea'),
        problem_statement: String(body.problem_statement || ''),
        description: String(body.description || ''),
        domain: String(body.domain || ''),
        department: String(body.department || currentUser.department),
        skills: body.skills || currentUser.skills,
        tech_stack: body.tech_stack || [],
        target_audience: body.target_audience || '',
        expected_impact: body.expected_impact || '',
        duration: body.duration || '1 Semester',
        status: 'draft',
        updated_at: new Date().toISOString(),
      };
      state.problemStatements.unshift(draft);
    }
    saveState(state);
    return makeResponse(config, { problem_statement: draft });
  }

  const draftDeleteMatch = path.match(/^\/problem\/draft\/([^/]+)$/);
  if (method === 'DELETE' && draftDeleteMatch) {
    state.problemStatements = state.problemStatements.filter((p) => p.id !== draftDeleteMatch[1]);
    saveState(state);
    return makeResponse(config, { ok: true });
  }

  if (method === 'POST' && path === '/problem/analyze') {
    let ps = body.problem_statement_id ? state.problemStatements.find((p) => p.id === body.problem_statement_id) : null;
    if (!ps) {
      ps = {
        id: uid('ps', state),
        student_id: currentUser.id,
        group_id: body.group_id || null,
        title: String(body.title || 'Untitled'),
        problem_statement: String(body.problem_statement || ''),
        description: String(body.description || ''),
        domain: String(body.domain || 'General'),
        tech_stack: body.tech_stack || [],
        status: 'analyzed',
        updated_at: new Date().toISOString(),
      };
      state.problemStatements.unshift(ps);
    } else {
      ps.status = 'analyzed';
      ps.title = body.title || ps.title;
      ps.problem_statement = body.problem_statement || ps.problem_statement;
      ps.updated_at = new Date().toISOString();
    }
    const lenBonus = Math.min(12, Math.floor(String(body.problem_statement || '').length / 25));
    const scores = { overall: 78 + lenBonus, uniqueness: 76 + lenBonus, impact: 82, feasibility: 81, clarity: 80 + Math.floor(lenBonus / 2) };
    const recId = uid('rec', state);
    const rec = {
      id: recId,
      problem_statement_id: ps.id,
      student_id: currentUser.id,
      title: ps.title,
      domain: ps.domain,
      status: 'analyzed',
      overall_score: scores.overall,
      scores,
      similar_projects: state.previousProjects.slice(0, 2).map((p) => ({ id: p.id, title: p.title, domain: p.domain, similarity: 0.36, reason: 'Comparable methodology; distinguish via your target dataset.' })),
      ai_suggestions: {
        overall_verdict: `Well-structured proposal for ${ps.domain || 'your domain'}. Clarify your acceptance metric before mentor review.`,
        problem_statement_rewrite: `${ps.title}: ${ps.problem_statement}`,
        scope_adjustment: 'Focus on one core workflow and validate it against a clear baseline.',
        improvement_suggestions: ['Include a measurable baseline comparison in Section 2.', 'List concrete Week 4 prototype deliverables.'],
        missing_features: ['End-to-end validation test plan'],
        tech_recommendations: ps.tech_stack?.length ? ps.tech_stack : ['Next.js', 'PostgreSQL'],
        risks: ['Scope expansion if external integrations slip'],
        milestones: ['Week 2: Schema & API spec', 'Week 5: Working prototype', 'Week 7: Pilot evaluation'],
        mentor_questions: ['Which evaluation dataset should we freeze for the final demo?'],
        model_mode: 'demo_sandbox',
      },
      warnings: [],
      keywords: ps.tech_stack || [],
      version: 1,
      model_version: 'demo-sandbox-v1',
      analysis_mode: 'demo_sandbox',
      total_projects_compared: state.previousProjects.length,
      updated_at: new Date().toISOString(),
    };
    state.recommendations.unshift(rec);
    saveState(state);
    return makeResponse(config, {
      problem_statement_id: ps.id,
      recommendation_id: recId,
      scores,
      similar_projects: rec.similar_projects,
      ai_suggestions: rec.ai_suggestions,
      warnings: [],
      keywords: rec.keywords,
      version: 1,
      model_version: 'demo-sandbox-v1',
      analysis_mode: 'demo_sandbox',
      total_projects_compared: state.previousProjects.length,
    });
  }

  if (method === 'POST' && path === '/problem/improve') {
    return makeResponse(config, {
      problem_statement_rewrite: `${body.title || 'Project'}: ${(body.problem_statement || '').trim()} Evaluated against a repeatable baseline with measurable latency and accuracy criteria.`,
      improvement_suggestions: [
        'Explicitly state the primary user persona and sample size.',
        'Add a Week 4 integration milestone with acceptance criteria.',
      ],
    });
  }

  const convertMatch = path.match(/^\/problem\/([^/]+)\/convert-proposal$/);
  if (method === 'POST' && convertMatch) {
    const myGroup = state.groups.find((g) => myGroupIds.has(g.id));
    if (!myGroup) return makeError(config, 400, 'Join or finalize a group before converting to a proposal.');
    const t: DemoTopic = {
      id: uid('topic', state),
      group_id: myGroup.id,
      title: String(body.title || 'Proposal'),
      abstract: String(body.abstract || ''),
      domain_tags: body.domain_tags || [],
      technology_tags: body.technology_tags || [],
      status: 'submitted',
      submitted_at: new Date().toISOString(),
      ai_scores: { overall: 86, uniqueness: 84, impact: 87, feasibility: 85 },
      analysis_state: 'completed',
    };
    state.topics.push(t);
    myGroup.status = 'topics_submitted';
    appendAudit(state, currentUser, 'topics.submitted', 'topic', t.id, `Converted advisor draft to proposal "${t.title}"`);
    saveState(state);
    return makeResponse(config, { topic: t }, 201);
  }

  // AI Team workspace
  if (method === 'GET' && path === '/agent-team/catalog') {
    return makeResponse(config, { data: AGENT_CATALOG, workflows: WORKFLOW_CATALOG });
  }
  if (method === 'GET' && path === '/agent-team/status') {
    return makeResponse(config, {
      data: {
        available: true,
        provider: 'CapstoneX Demo Sandbox',
        model: 'deterministic-checks-v1',
        mode: 'deterministic_checks',
        circuit_state: 'closed',
      },
    });
  }
  if (method === 'GET' && path === '/agent-team/diagnostics') {
    return makeResponse(config, {
      data: {
        provider: { available: true, provider: 'CapstoneX Demo Sandbox', model: 'deterministic-checks-v1', mode: 'deterministic_checks' },
        totals: { runs_sampled: state.agentRuns.length, total_tokens: state.agentRuns.length * 1420, estimated_cost: 0, avg_latency_ms: 340, tool_executions: state.agentRuns.length * 4 },
        by_status: { awaiting_approval: state.agentRuns.filter((r) => r.status === 'awaiting_approval').length, approved: state.agentRuns.filter((r) => r.status === 'approved').length },
        by_model_mode: { deterministic_checks: state.agentRuns.length },
      },
    });
  }

  const ctxMatch = path.match(/^\/agent-team\/projects\/([^/]+)\/context$/);
  if (method === 'GET' && ctxMatch) {
    const snapshot = buildContextSnapshot(state, ctxMatch[1]);
    if (!snapshot) return makeError(config, 404, 'Project not found.');
    const alerts = state.agentAlerts.filter((a) => a.group_id === ctxMatch[1]);
    return makeResponse(config, { data: { snapshot, alerts } });
  }

  if (method === 'GET' && path === '/agent-team/runs') {
    const runs = params.group_id ? state.agentRuns.filter((r) => r.group_id === params.group_id) : state.agentRuns;
    return makeResponse(config, { data: runs });
  }

  if (method === 'POST' && path === '/agent-team/runs') {
    const group = state.groups.find((g) => g.id === body.group_id);
    if (!group) return makeError(config, 404, 'Group not found.');
    const wf = WORKFLOW_CATALOG.find((w) => w.key === body.workflow) || WORKFLOW_CATALOG[0];
    const runId = uid('run', state);
    const now = new Date().toISOString();
    const evId = `ev-${group.id}-1`;
    const run = {
      id: runId,
      group_id: group.id,
      objective: String(body.objective || wf.defaultObjective),
      workflow: wf.key,
      status: 'awaiting_approval',
      current_stage: 'human_review',
      model_mode: 'deterministic_checks',
      context_version: 'ctx-v1',
      confidence: 0.87,
      estimated_cost: 0,
      created_at: now,
      started_at: now,
      completed_at: now,
      token_usage_json: { total_tokens: 1580, input_tokens: 980, output_tokens: 600 },
      group: { id: group.id, name: group.name, department: group.department, status: group.status, mentor_id: group.mentor_id },
      tasks: wf.agents.map((agentKey, idx) => {
        const def = AGENT_CATALOG.find((a) => a.key === agentKey)!;
        return {
          id: `task-${runId}-${idx}`,
          agent_key: def.key,
          agent_name: def.name,
          objective: def.objective,
          status: 'completed',
          confidence: 0.86,
          latency_ms: 260 + idx * 55,
          result_json: {
            summary: `${def.name} checked ${group.name} records for "${wf.label}".`,
            findings: [{ title: `${def.name} check`, detail: `Verified project state (${group.status.replace(/_/g, ' ')}) and evidence links.`, severity: 'low', evidence_ids: [evId] }],
            recommendations: ['Proceed to faculty review and attach test verification notes.'],
            model_source: 'demo_sandbox',
          },
        };
      }),
      events: [
        { id: `evt-${runId}-1`, stage: 'planning', event_type: 'run_started', agent_key: 'head_agent', message: 'Planned specialist workflow.', created_at: now },
        { id: `evt-${runId}-2`, stage: 'human_review', event_type: 'awaiting_approval', agent_key: 'quality_auditor', message: 'Completed quality audit; awaiting mentor/admin review.', created_at: now },
      ],
      quality_report_json: { passed: true, score: 0.89, evidence_coverage: 1, issues: [], revision_count: 0 },
      final_report_json: {
        executive_summary: `${wf.label} completed for ${group.name}. All checks grounded in live workspace records.`,
        decision: 'human_review',
        strengths: ['Evidence-linked records verified in workspace'],
        risks: ['Confirm upcoming milestone test results with mentor'],
        prioritized_actions: ['Review proposed checklist and sign off'],
        evidence_ids: [evId],
      },
      approvals: [],
    };
    state.agentRuns.unshift(run);
    appendAudit(state, currentUser, 'agent_run.created', 'agent_run', runId, `Ran ${wf.label} for ${group.name}`);
    saveState(state);
    return makeResponse(config, { data: run }, 201);
  }

  const runDetailMatch = path.match(/^\/agent-team\/runs\/([^/]+)$/);
  if (method === 'GET' && runDetailMatch) {
    const run = state.agentRuns.find((r) => r.id === runDetailMatch[1]);
    if (!run) return makeError(config, 404, 'Run not found.');
    return makeResponse(config, { data: run });
  }

  const runActionMatch = path.match(/^\/agent-team\/runs\/([^/]+)\/(cancel|retry|review)$/);
  if (method === 'POST' && runActionMatch) {
    const [, runId, action] = runActionMatch;
    const run = state.agentRuns.find((r) => r.id === runId);
    if (!run) return makeError(config, 404, 'Run not found.');
    if (action === 'cancel') run.status = 'cancelled';
    if (action === 'retry') run.status = 'awaiting_approval';
    if (action === 'review') {
      run.status = String(body.decision || 'approved');
      run.approvals = [
        ...(run.approvals || []),
        { id: uid('app', state), decision: run.status, comment: body.comment || null, created_at: new Date().toISOString(), reviewer: { id: currentUser.id, name: currentUser.name, role: currentUser.role } },
      ];
      appendAudit(state, currentUser, 'agent_run.reviewed', 'agent_run', runId, `Reviewed AI run (${run.status})`, 'decision');
    }
    saveState(state);
    return makeResponse(config, { data: run });
  }

  const runExportMatch = path.match(/^\/agent-team\/runs\/([^/]+)\/export$/);
  if (method === 'GET' && runExportMatch) {
    const run = state.agentRuns.find((r) => r.id === runExportMatch[1]);
    if (!run) return makeError(config, 404, 'Run not found.');
    if (params.format === 'json') return makeResponse(config, run);
    const md = `# AI Team Run: ${run.workflow}\n\nStatus: ${run.status}\n\nSummary: ${run.final_report_json?.executive_summary || ''}\n`;
    return makeResponse(config, md);
  }

  if (method === 'GET' && path === '/agent-team/actions') {
    const items = params.group_id ? state.agentActions.filter((a) => a.group_id === params.group_id) : state.agentActions;
    return makeResponse(config, { data: items });
  }

  const actionTransMatch = path.match(/^\/agent-team\/actions\/([^/]+)\/transition$/);
  if (method === 'POST' && actionTransMatch) {
    const item = state.agentActions.find((a) => a.id === actionTransMatch[1]);
    if (!item) return makeError(config, 404, 'Action proposal not found.');
    const map: Record<string, string> = {
      accept: 'in_progress',
      complete: 'completed',
      dismiss: 'dismissed',
      approve: 'executed',
      reject: 'rejected',
      execute: 'executed',
    };
    item.status = map[String(body.action)] || String(body.action || 'completed');
    if (body.title) item.title = String(body.title);
    if (body.reason) item.reason = String(body.reason);
    appendAudit(state, currentUser, 'agent_action.transitioned', 'agent_run', item.run_id || null, `Action "${item.title}" -> ${item.status}`, 'decision');
    saveState(state);
    return makeResponse(config, { data: item });
  }

  if (method === 'GET' && path === '/agent-team/memory') {
    const items = params.group_id ? state.agentMemory.filter((m) => m.group_id === params.group_id) : state.agentMemory;
    return makeResponse(config, { data: items });
  }

  const memMatch = path.match(/^\/agent-team\/memory\/([^/]+)$/);
  if (memMatch) {
    if (method === 'PUT') {
      const m = state.agentMemory.find((x) => x.id === memMatch[1]);
      if (m) Object.assign(m, body);
      saveState(state);
      return makeResponse(config, { data: m });
    }
    if (method === 'DELETE') {
      state.agentMemory = state.agentMemory.filter((x) => x.id !== memMatch[1]);
      saveState(state);
      return makeResponse(config, { ok: true });
    }
  }

  if (method === 'GET' && path === '/agent-team/conversations') {
    const convs = params.group_id ? state.agentConversations.filter((c) => c.group_id === params.group_id) : state.agentConversations;
    return makeResponse(config, { data: convs });
  }

  const convMatch = path.match(/^\/agent-team\/conversations\/([^/]+)$/);
  if (method === 'GET' && convMatch) {
    const conv = state.agentConversations.find((c) => c.id === convMatch[1]);
    if (!conv) return makeError(config, 404, 'Conversation not found.');
    return makeResponse(config, { data: conv });
  }

  if (method === 'POST' && path === '/agent-team/assistant/chat') {
    const groupId = String(body.group_id || '');
    const snap = buildContextSnapshot(state, groupId);
    if (!snap) return makeError(config, 404, 'Group not found.');
    let conv = body.conversation_id ? state.agentConversations.find((c) => c.id === body.conversation_id) : null;
    const now = new Date().toISOString();
    if (!conv) {
      conv = {
        id: uid('conv', state),
        group_id: groupId,
        title: String(body.message || 'Project question').slice(0, 48),
        created_at: now,
        updated_at: now,
        messages: [],
      };
      state.agentConversations.unshift(conv);
    }
    conv.messages.push({ id: uid('msg', state), role: 'user', content: String(body.message || ''), created_at: now });
    const g = snap.verified_db.group;
    const logs = snap.verified_db.logbooks_summary;
    const reply = `Based on verified records for **${g.name}** (${g.status.replace(/_/g, ' ')}): ${logs.total_submitted} weekly logbook(s) submitted (${logs.approved_count} graded), ${snap.verified_db.topics.length} topic record(s), and ${snap.verified_db.evaluations.length} evaluation(s). Recommended next step: keep weekly evidence linked to your active milestones.`;
    const responsePayload = {
      reply,
      workflow_used: 'progress_review',
      model_mode: 'deterministic_checks',
      citations: snap.evidence_manifest,
      missing_information: snap.missing_information,
      proposed_actions: [],
    };
    const assistantMsg = {
      id: uid('msg', state),
      role: 'assistant',
      content: reply,
      created_at: now,
      structured_json: responsePayload,
    };
    conv.messages.push(assistantMsg);
    conv.updated_at = now;
    saveState(state);
    return makeResponse(config, { data: { conversation_id: conv.id, message: assistantMsg, response: responsePayload } });
  }

  const alertAckMatch = path.match(/^\/agent-team\/alerts\/([^/]+)\/acknowledge$/);
  if (method === 'POST' && alertAckMatch) {
    const alert = state.agentAlerts.find((a) => a.id === alertAckMatch[1]);
    if (alert) alert.status = 'acknowledged';
    saveState(state);
    return makeResponse(config, { ok: true });
  }

  return makeError(config, 404, `Demo sandbox endpoint not found: ${method} ${path}`);
};
