'use strict';
const { randomUUID } = require('crypto');
module.exports = function intelligence({
  add,
  audit,
  group,
  members,
  mentor,
  scope,
  measure,
  projectTitle,
  abstract,
  stack,
  domain,
  date,
  active,
  closed,
}) {
  add('PreviousProject', {
    id: randomUUID(),
    title: projectTitle + ' feasibility study',
    description: abstract,
    domain,
    tech_stack: stack.split(','),
    year: date(-365).getUTCFullYear(),
  });
  for (const [index, student] of members.slice(0, 2).entries()) {
    const statement = add('ProblemStatement', {
      id: randomUUID(),
      student_id: student.id,
      group_id: group.id,
      title: projectTitle,
      problem_statement: abstract,
      description: `Prototype ${scope} and ${measure}.`,
      domain,
      skills: student.skills,
      tech_stack: stack.split(','),
      status: 'analyzed',
      createdAt: date(-62),
      updatedAt: date(-61),
    });
    const report = add('Recommendation', {
      id: randomUUID(),
      problem_statement_id: statement.id,
      student_id: student.id,
      model_version: 'demo-fixture-v1',
      ai_suggestions_json: {
        overall_verdict: 'Demo fixture · Narrow the pilot and define a repeatable test.',
        improvement_suggestions: [`For the pilot, ${measure}.`],
      },
      domain_analysis_json: { primary_domain: domain },
      keywords: scope.split(' ').slice(-3),
      createdAt: date(-61),
      updatedAt: date(-61),
    });
    add('RecommendationHistory', {
      id: randomUUID(),
      recommendation_id: report.id,
      problem_statement_id: statement.id,
      student_id: student.id,
      action: 'analyzed',
      payload_snapshot: { source: 'demo_fixture', title: projectTitle },
      createdAt: date(-61),
      updatedAt: date(-61),
    });
    if (index === 0)
      add('ProblemStatement', {
        ...statement,
        id: randomUUID(),
        title: projectTitle + ' pilot',
        status: 'draft',
      });
  }
  for (const [n, workflow] of (active
    ? [
        'proposal_review',
        'progress_review',
        'technical_review',
        'documentation_review',
        'project_planning',
        'risk_analysis',
      ]
    : ['proposal_review']
  ).entries()) {
    const objective = `Demo fixture · ${projectTitle} · ${workflow.replace(/_/g, ' ')}`;
    const status = [
      'approved',
      'awaiting_approval',
      'revision_requested',
      'failed',
      'cancelled',
      'awaiting_approval',
    ][n];
    const reviewed = active && ['approved', 'revision_requested'].includes(status);
    const state = active ? status : 'awaiting_approval';
    const hasReport = !['failed', 'cancelled'].includes(state);
    const evidence = {
      id: 'db-group-' + group.id.slice(0, 8),
      type: 'project_context',
      record_type: 'group',
      record_id: group.id,
      title: group.name,
      detail: 'Fictional academic project for ' + scope,
      timestamp: date(-3),
    };
    const run = add('AgentRun', {
      id: randomUUID(),
      group_id: group.id,
      created_by: members[0].id,
      workflow,
      objective,
      status: state,
      model_mode: 'demo_fixture',
      context_snapshot_json: { source: 'demo_fixture', evidence_manifest: [evidence] },
      current_stage: hasReport ? 'human_review' : state,
      error_message: state === 'failed' ? 'Demo fixture · source document was incomplete.' : null,
      canceled_at: state === 'cancelled' ? date(-2) : null,
      final_report_json: hasReport
        ? {
            risks: ['A field pilot still needs representative observations.'],
            strengths: [measure],
            decision: 'human_review',
            executive_summary: `Synthetic historical review of ${scope}. The acceptance criterion is to ${measure}.`,
            findings: [
              {
                title: 'Acceptance criteria',
                description: `Measure whether the pilot can ${measure}.`,
                evidence_ids: [evidence.id],
              },
            ],
            recommended_actions: [],
          }
        : null,
      completed_at: date(-2),
      approved_by: reviewed && state === 'approved' ? mentor.id : null,
      approved_at: reviewed && state === 'approved' ? date(-1) : null,
      createdAt: date(-3),
      updatedAt: date(-1),
    });
    if (n === 0 && active && !closed) {
      const shared = {
        group_id: group.id,
        institution_id: group.institution_id,
        created_by: members[0].id,
        createdAt: date(-1),
        updatedAt: date(-1),
      };
      add('ProjectIntelligenceMemory', {
        ...shared,
        memory_type: 'assessment',
        title: 'Demo fixture · Pilot acceptance criterion',
        content: 'During the review the team agreed to ' + measure + '.',
        source_run_id: run.id,
        evidence_json: [evidence.id],
      });
      add('AIActionProposal', {
        ...shared,
        run_id: run.id,
        title: 'Demo fixture · Document the pilot test',
        description: 'Record how the project will ' + measure + '.',
        reason:
          'The proposal identifies the test objective. The team still needs a repeatable procedure.',
        action_type: 'save_project_memory',
        responsible_role: 'mentor',
        requires_approval: true,
        payload_json: {
          title: 'Pilot test objective',
          content: 'Test whether the team can ' + measure + '.',
        },
        evidence_ids: [evidence.id],
      });
    }
    if (reviewed)
      add('AgentApproval', {
        id: randomUUID(),
        run_id: run.id,
        reviewer_id: mentor.id,
        decision: state,
        comment: 'Demo fixture · Acceptance criteria reviewed.',
        createdAt: date(-1),
        updatedAt: date(-1),
      });
    audit(members[0], 'agent.review.fixture', 'agent_run', run.id, date(-2));
  }
};
