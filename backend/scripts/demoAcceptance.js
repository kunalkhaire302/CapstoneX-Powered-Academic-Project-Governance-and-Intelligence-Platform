'use strict';
const assert = require('node:assert/strict');
const { randomBytes } = require('crypto');
const base = process.env.DEMO_TEST_API || 'http://127.0.0.1:5096/api';
if (!['localhost', '127.0.0.1'].includes(new URL(base).hostname))
  throw new Error('Use a local disposable demo host.');
let session,
  other,
  cleanup = [];
async function request(path, method = 'GET', body, who = session, expected) {
  const response = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(who ? { Authorization: 'Bearer ' + who.accessToken } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.text();
  if (expected) {
    assert.ok(
      expected.includes(response.status),
      `${method} ${path}: ${response.status} ${data.slice(0, 170)}`
    );
    return;
  }
  assert.ok(response.ok, `${method} ${path}: ${response.status} ${data.slice(0, 200)}`);
  return data && (response.headers.get('content-type')?.includes('json') ? JSON.parse(data) : data);
}
async function change(label) {
  const person = session.people.find((p) => p.label === label);
  assert.ok(person, label);
  session = await request('/demo/role', 'POST', { personId: person.id });
  cleanup[0] = session;
}
async function main() {
  const start = performance.now();
  session = await request('/demo/start', 'POST', {
    role: 'admin',
    key: randomBytes(32).toString('hex'),
  });
  cleanup.push(session);
  console.log('Provisioning milliseconds:', Math.round(performance.now() - start));
  const dashboardTime = performance.now();
  const baseline = await request('/analytics/system');
  console.log('Admin analytics milliseconds:', Math.round(performance.now() - dashboardTime));
  const original = await request('/groups?limit=100');
  assert.ok(original.data.length >= 8);
  other = await request('/demo/start', 'POST', { role: 'admin', key: randomBytes(32).toString('hex') });
  cleanup.push(other);
  await request('/groups/' + original.data[0].id + '/workspace', 'GET', null, other, [404]);
  await request('/demo/role', 'POST', { personId: session.personId }, other, [403]);
  await request('/demo/role', 'POST', { personId: session.personId }, { accessToken: '' }, [401]);
  await request('/academic/invitations', 'POST', {}, session, [403]);
  await request('/notifications/broadcast', 'POST', {
    title: 'Studio review schedule',
    body: 'Bring the latest progress notes.',
    target_role: 'student',
  });
  await change('Active project student');
  const notice = (await request('/notifications')).data.find(
    (n) => n.title === 'Studio review schedule'
  );
  assert.ok(notice && !notice.read);
  await request('/notifications/' + notice.id + '/read', 'PUT', {});
  assert.ok((await request('/notifications?read=true')).data.some((n) => n.id === notice.id));
  const project = (await request('/groups')).data[0];
  const detail = await request('/groups/' + project.id + '/workspace');
  const milestone = detail.deliverables.find((d) => !d.completed_at);
  assert.ok(milestone && milestone.document_text.length > 40);
  const completion = '/groups/' + project.id + '/milestones/' + milestone.id;
  await request(completion, 'PUT', { evidence: 'short' }, session, [400, 422]);
  await request(completion, 'PUT', { evidence: 'The team reviewed its pilot acceptance evidence.' });
  assert.ok(
    (await request('/groups/' + project.id + '/workspace')).deliverables.find(
      (d) => d.id === milestone.id
    ).completed_at
  );
  await change('Administrator');
  const empty = session.people.find((p) => p.label === 'Unassigned student');
  const mentor = session.people.find((p) => p.label === 'Assigned mentor');
  const users = (await request('/users?role=student&limit=100&search=example.invalid')).data;
  assert.ok(users.length > 0);
  const cohort = (await request('/ai/teams/roster?limit=500')).data;
  const free = cohort.filter(
    (s) =>
      s.allocation_status === 'unassigned' &&
      s.department === cohort.find((s) => s.id === empty.id)?.department
  );
  assert.ok(
    free.some((s) => s.id === empty.id),
    'unassigned persona in roster'
  );
  const ids = [
    empty.id,
    ...free
      .filter((s) => s.id !== empty.id)
      .slice(0, 3)
      .map((s) => s.id),
  ];
  const draft = (
    await request('/ai/teams/drafts', 'POST', {
      student_ids: ids,
      config: { min_size: 2, max_size: 4, target_team_count: 1 },
    })
  ).data;
  const finalized = await request('/ai/teams/drafts/' + draft.id + '/finalize', 'POST', {});
  const group = finalized.groups[0];
  assert.ok(group?.id);
  const old = session;
  await change('Unassigned student');
  await request('/auth/profile', 'GET', null, old, [401]);
  await request('/analytics/system', 'GET', null, session, [403]);
  const topic = (
    await request('/topics', 'POST', {
      group_id: group.id,
      topics: [
        {
          title: 'Campus refill station coverage',
          abstract:
            'Compare campus refill station coverage with walking time between teaching buildings and find unmet demand.',
        },
      ],
    })
  ).topics[0];
  await change('Administrator');
  await request('/groups/' + group.id + '/allocate-mentor', 'POST', { mentor_id: mentor.id });
  await change('Assigned mentor');
  const unrelated = original.data.find((g) => g.mentor_id !== mentor.id);
  await request('/groups/' + unrelated.id + '/workspace', 'GET', null, session, [404]);
  await request('/topics/' + topic.id + '/approve', 'PUT', {});
  await change('Unassigned student');
  const record = await request('/groups/' + group.id + '/workspace');
  assert.equal(record.group.status, 'project_active');
  const b = await request('/logbooks', 'POST', {
    group_id: group.id,
    week_number: 1,
    title: 'Refill station survey',
    content: 'Compared the accessible walking times for three teaching buildings.',
  });
  const book = b.logbook || b.data;
  await request('/logbooks/' + book.id + '/submit', 'PUT', {});
  await change('Assigned mentor');
  await request('/logbooks/' + book.id + '/feedback', 'POST', {
    status: 'approved',
    comment: 'The three routes provide a repeatable baseline.',
  });
  const launched = await request('/agent-team/runs', 'POST', {
    group_id: group.id,
    workflow: 'progress_review',
    objective: 'Check weekly progress against submitted evidence.',
  });
  let run = launched.data;
  for (let i = 0; i < 90 && ['queued', 'running'].includes(run.status); i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    run = (await request('/agent-team/runs/' + run.id)).data;
  }
  assert.equal(
    run.status,
    'awaiting_approval',
    JSON.stringify({ status: run.status, error: run.error_message })
  );
  assert.ok(run.final_report_json && run.context_snapshot_json.evidence_manifest.length);
  console.log('Progress review mode:', run.model_mode, 'specialist tasks:', run.tasks?.length || 0);
  const answer = await request('/agent-team/assistant/chat', 'POST', {
    group_id: group.id,
    message: 'What progress has this project recorded?',
  });
  assert.ok(JSON.stringify(answer).includes('Refill') || JSON.stringify(answer).includes('refill'));
  await change('Unassigned student');
  const advisor = await request('/problem/analyze', 'POST', {
    group_id: group.id,
    title: 'Measuring refill station demand',
    problem_statement:
      'Measure the walking time between classrooms and refill stations and identify coverage gaps for students travelling during a short break.',
    domain: 'Sustainability',
    tech_stack: ['Python'],
    skills: ['Python'],
  });
  assert.ok(advisor);
  const logs = await request('/logbooks?group_id=' + group.id);
  assert.equal(logs.data[0].feedback[0].status, 'approved');
  await change('Administrator');
  const updated = await request('/analytics/system');
  for (const field of ['totalGroups', 'topicsSubmitted', 'totalLogbooks'])
    assert.equal(updated.overview[field], baseline.overview[field] + 1, field);
  const events = await request('/audit-logs?limit=100');
  assert.ok(JSON.stringify(events).includes('logbook.'));
  const exports = await request('/audit-logs/export');
  assert.ok(exports.includes('group.mentor_allocated'));
  const otherProfile = (await request('/auth/profile', 'GET', null, other)).user;
  const scoped = await request('/groups?limit=100&institution_id=' + otherProfile.institution_id);
  assert.ok(scoped.data.some((entry) => entry.id === group.id));
  assert.ok(scoped.data.every((entry) => entry.institution_id !== otherProfile.institution_id));
  const pending = await request('/agent-team/runs', 'POST', {
    group_id: group.id,
    workflow: 'technical_review',
    objective: 'Review the new project before replacement.',
  });
  assert.ok(pending.data.id);
  const before = session;
  session = await request('/demo/reset', 'POST', {});
  cleanup[0] = session;
  assert.equal((await request('/groups?limit=100')).data.length, original.data.length);
  await request('/groups/' + group.id + '/workspace', 'GET', null, session, [404]);
  await request('/auth/profile', 'GET', null, before, [401]);
  await request('/agent-team/runs/' + pending.data.id, 'GET', null, session, [404]);
  assert.equal(
    (await request('/analytics/system')).aiOperations.totalRuns,
    baseline.aiOperations.totalRuns
  );
  assert.equal(
    (await request('/groups?limit=100', 'GET', null, other)).data.length,
    original.data.length
  );
  console.log(
    'Passed: distinct visitors, role exchange, team allocation, mentor assignment, proposal approval, logbook feedback, grounded assistant, analytics, audit and reset.'
  );
}
main()
  .catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    for (const who of cleanup) await request('/demo/exit', 'POST', {}, who).catch(() => {});
  });
