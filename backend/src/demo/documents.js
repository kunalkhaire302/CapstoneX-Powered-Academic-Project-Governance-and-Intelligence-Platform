'use strict';

const sections = [
  ({ scope, audience, measure }) =>
    `Audience: ${audience}.\n\nThe proposed pilot covers ${scope}. An acceptable result must ${measure}. The pilot excludes a campus-wide rollout.`,
  ({ scope, audience }) =>
    `Primary user: ${audience}.\n\nThe system must support ${scope}, preserve an audit trail of corrections and explain missing input to the user. During acceptance testing the team will include a missing-input case and a read-only user.`,
  ({ stack, scope }) =>
    `Decision: separate collection, validation and presentation for ${scope}.\n\nImplementation stack: ${stack}. Validate input before writing observations. Keep a versioned export so the evaluation can be repeated after a schema change.`,
  ({ audience, measure }) =>
    `Research question: can the prototype ${measure}?\n\nCompare the team's proposed approach with the current manual process used by ${audience}. Record assumptions about sample selection and timing before the comparison.`,
  ({ scope, measure }) =>
    `Test subject: ${scope}.\n\nRun the normal workflow, repeat it with a missing observation, and retry after interruption. Capture inputs and outcomes. The final acceptance test must ${measure}.`,
  ({ team, scope }) =>
    `Team ${team} reviewed the pilot dataset for ${scope}. The weekly logbooks contain the members' individual observations. Next review: reconcile disagreements in the sample labels and repeat the baseline.`,
  ({ audience, scope, measure }) =>
    `1. Introduce the problem experienced by ${audience}.\n2. Demonstrate ${scope}.\n3. Explain how to ${measure}.\n4. Show limitations, open questions and next steps.`,
  ({ scope, measure }) =>
    `The final report covers the prototype for ${scope}, the test protocol and the comparison baseline.\n\nEvaluation objective: ${measure}. Present observed outcomes separately from proposed follow-up work.`,
];

module.exports = function documentText(index, title, project, details, complete) {
  const text = sections[index](details);
  return `# ${project}\n\n## ${title}\n\n${text}\n\n${complete ? 'Reviewed sample artifact. See the milestone evidence and weekly submissions.' : 'Sample draft. The results and review sign-off are still outstanding.'}`;
};
