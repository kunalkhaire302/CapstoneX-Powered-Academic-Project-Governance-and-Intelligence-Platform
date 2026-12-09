'use strict';
const { randomUUID } = require('crypto');
const m = require('../models');
const { projects } = require('./catalog');
const academic = require('./academic');
const documentText = require('./documents');
const sizes = { small: 8, standard: 32, large: 48 };
const version = 'academic-v1';
const documents = [
  'Project proposal',
  'Requirements specification',
  'Architecture decision',
  'Research summary',
  'Test plan',
  'Weekly progress report',
  'Presentation outline',
  'Final report',
];
const phases = [
  'Framing the problem',
  'User interviews',
  'Acceptance criteria',
  'Prototype review',
  'Integration checks',
  'Pilot observations',
  'Findings review',
  'Delivery rehearsal',
];

async function provision(size = 'standard', reference = new Date()) {
  const count = sizes[size];
  if (
    !count ||
    !Number.isFinite(reference.getTime()) ||
    !/^demo_[a-f0-9]{32}$/.test(process.env.DB_NAME || '') ||
    process.env.DATABASE_URL ||
    process.env.CAPSTONEX_SANDBOX !== '1'
  )
    throw new Error('Invalid sandbox configuration.');
  return m.sequelize.transaction(async (transaction) => {
    const opt = { transaction };
    await m.sequelize.query("SELECT pg_advisory_xact_lock(hashtext('academic-v1'))", opt);
    if ((await m.Institution.count(opt)) || (await m.User.count(opt)))
      throw new Error('Seed requires an empty workspace.');
    const { institution, admin, mentors, students, cohorts, rubric, historical } = await academic(
      count,
      reference,
      transaction
    );
    const rows = {};
    const add = (key, value) => {
      (rows[key] ||= []).push(value);
      return value;
    };
    const audit = (actor, action, type, id, at) =>
      add('AuditLog', {
        id: randomUUID(),
        institution_id: institution.id,
        user_id: actor.id,
        action,
        entity_type: type,
        entity_id: id,
        createdAt: at,
        updatedAt: at,
        metadata_json: { source: 'demo_fixture', dataset_version: version },
      });
    const deliverables = [],
      deadlines = [],
      archives = [];
    const day = 86400000;
    for (let i = 0; i < count; i++) {
      const [team, title, domain, audience, baseScope, measure, stack] = projects[i % projects.length];
      const suffix =
        i < projects.length ? '' : i < 2 * projects.length ? ' · mobile pilot' : ' · campus extension';
      const scope =
        i < projects.length
          ? baseScope
          : i < 2 * projects.length
            ? baseScope + ' on low-bandwidth mobile devices'
            : baseScope + ' across two campus sites';
      const groupId = randomUUID(),
        projectTitle = title + suffix;
      const mentor = mentors[i === 1 ? 0 : i % mentors.length],
        members = students.slice(i * 4, i * 4 + 4);
      const closed = historical(i);
      const date = (offset) =>
        new Date(reference.getTime() + (offset - (closed ? 365 : 0)) * day - i * 60000);
      const stage = closed
        ? 'approved'
        : [
            'approved',
            'submitted',
            'revision_requested',
            'ready',
            'approved',
            'approved',
            'forming',
            'approved',
          ][i % 8];
      const active = stage === 'approved';
      const group = add('Group', {
        id: groupId,
        name: team + suffix,
        institution_id: institution.id,
        cohort_id: cohorts[i % 4][Number(closed)].id,
        batch_year: date(0).getUTCFullYear(),
        mentor_id: mentor.id,
        department: members[0].department,
        join_code: 'ST' + String(100000 + i),
        status: active
          ? 'project_active'
          : stage === 'ready'
            ? 'pending_approval'
            : stage === 'forming'
              ? 'forming'
              : 'topics_submitted',
        createdAt: date(-65),
        updatedAt: date(-1),
      });
      audit(admin, 'group.created', 'group', groupId, date(-65));
      members.forEach((s, j) => {
        add('GroupMember', {
          id: randomUUID(),
          group_id: groupId,
          student_id: s.id,
          role_in_group: j ? 'member' : 'leader',
          status: 'accepted',
          createdAt: date(-64),
          updatedAt: date(-64),
        });
        audit(s, 'group.joined', 'group', groupId, date(-64));
      });
      const abstract = `Build ${scope} for ${audience}. The pilot will ${measure}. The team will validate the result using fictional observations and a repeatable test protocol.`;
      if (!['forming', 'ready'].includes(stage)) {
        for (let v = 0; v < 3; v++) {
          const topic = add('Topic', {
            id: randomUUID(),
            group_id: groupId,
            title: projectTitle + ['', ' — field study', ' — evaluation toolkit'][v],
            abstract:
              v === 0
                ? abstract
                : `Investigate ${v === 1 ? 'field requirements' : 'measurement reliability'} for ${scope}. Interview ${audience} and ${measure}.`,
            domain_tags: [domain],
            technology_tags: stack.split(','),
            status: v && active ? 'rejected' : v ? 'submitted' : stage,
            submitted_at: date(-61),
            approved_at: !v && active ? date(-59) : null,
            approved_by: !v && active ? mentor.id : null,
            rejection_reason:
              stage === 'revision_requested' && !v
                ? 'Specify the comparison baseline and sample size.'
                : null,
            createdAt: date(-61),
            updatedAt: date(-59),
          });
          audit(members[0], 'topics.submitted', 'topic', topic.id, date(-61));
          if (!v && active) {
            group.topic_id = topic.id;
            audit(mentor, 'topic.approved', 'topic', topic.id, date(-59));
          }
        }
      }
      if (active) {
        for (let week = 1; week <= 8; week++) {
          const due = date(-52 + week * 7);
          const evidence = `The ${team} team documented ${phases[week - 1].toLowerCase()} for ${scope}. Acceptance test: ${measure}.`;
          const complete = closed || week <= 4 + (i % 3);
          deliverables.push({
            id: randomUUID(),
            group_id: groupId,
            title: documents[week - 1],
            due_at: due,
            document_text: documentText(
              week - 1,
              documents[week - 1],
              projectTitle,
              { team, scope, audience, measure, stack },
              complete
            ),
            evidence: complete ? evidence : null,
            completed_at: complete ? date(-54 + week * 7) : null,
          });
          deadlines.push({ group_id: groupId, week_number: week, due_at: due });
          if ((week <= 6 || closed) && !(i % 5 === 4 && week >= 4)) {
            for (const student of members) {
              const at = date(-54 + week * 7);
              const reviewed = week < 5 || closed;
              const book = add('Logbook', {
                id: randomUUID(),
                group_id: groupId,
                student_id: student.id,
                week_number: week,
                title: phases[week - 1],
                content: evidence,
                status: reviewed ? 'graded' : 'on_time',
                submitted_at: at,
                createdAt: at,
                updatedAt: at,
              });
              audit(student, 'logbook.submitted', 'logbook', book.id, at);
              if (reviewed) {
                add('LogbookFeedback', {
                  id: randomUUID(),
                  logbook_id: book.id,
                  mentor_id: mentor.id,
                  comment: `Keep the test repeatable. In the next review, show how the team will ${measure}.`,
                  status: 'approved',
                  createdAt: due,
                  updatedAt: due,
                });
                audit(mentor, 'logbook.reviewed', 'logbook', book.id, due);
              }
            }
          }
        }
        members.forEach((s, j) => {
          const marks = [30 + (i % 8), 28 + j, 16];
          const grade = add('Evaluation', {
            id: randomUUID(),
            group_id: groupId,
            student_id: s.id,
            mentor_id: mentor.id,
            type: closed ? 'final' : 'mid_term',
            rubric_id: rubric.id,
            rubric_json: { name: rubric.name, version: 1, criteria: rubric.criteria, marks },
            total_score: marks.reduce((a, b) => a + b),
            max_score: 100,
            submitted_at: date(closed ? 5 : -4),
            published_at: date(closed ? 6 : -3),
            published_by: admin.id,
            createdAt: date(closed ? 5 : -4),
            updatedAt: date(closed ? 6 : -3),
          });
          audit(admin, 'evaluation.published', 'evaluation', grade.id, grade.published_at);
        });
        if (closed)
          archives.push({
            group_id: groupId,
            archived_by: admin.id,
            archived_at: date(8),
            record: JSON.stringify({
              group,
              topic: rows.Topic.find((t) => t.id === group.topic_id),
              members: rows.GroupMember.filter((r) => r.group_id === groupId),
              evaluations: rows.Evaluation.filter((r) => r.group_id === groupId),
            }),
          });
      }
      add('Meeting', {
        id: randomUUID(),
        group_id: groupId,
        mentor_id: mentor.id,
        title: `${team} · design review`,
        description: `Review the evidence for ${scope}.`,
        scheduled_at: date(closed ? -5 : 2 + (i % 4)),
        status: closed ? 'completed' : 'scheduled',
        createdAt: date(-9),
        updatedAt: date(-9),
      });
      for (const u of [...members, mentor, admin])
        add('Notification', {
          id: randomUUID(),
          user_id: u.id,
          type: 'system',
          title: `${team} design review`,
          body: `Review the acceptance criteria for ${projectTitle}.`,
          link: `/${u.role}/workspace`,
          createdAt: date(-2),
          updatedAt: date(-2),
        });
      require('./intelligence')({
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
      });
    }
    for (const model of [
      'Group',
      'GroupMember',
      'Topic',
      'Logbook',
      'LogbookFeedback',
      'Evaluation',
      'Meeting',
      'Notification',
      'ProblemStatement',
      'Recommendation',
      'RecommendationHistory',
      'PreviousProject',
      'AgentRun',
      'AgentApproval',
      'ProjectIntelligenceMemory',
      'AIActionProposal',
      'AuditLog',
    ]) {
      if (rows[model]?.length) await m[model].bulkCreate(rows[model], opt);
    }
    const qi = m.sequelize.getQueryInterface();
    await qi.bulkInsert('project_deliverables', deliverables, opt);
    await qi.bulkInsert('logbook_deadlines', deadlines, opt);
    if (archives.length) {
      await qi.bulkInsert('project_archives', archives, opt);
      await m.Group.update(
        { status: 'archived' },
        { where: { id: archives.map((a) => a.group_id) }, transaction }
      );
    }
    await require('./validate')(institution.id, count, transaction);
    const persona = (u, label) => ({ id: u.id, name: u.name, role: u.role, label });
    return [
      persona(admin, 'Administrator'),
      persona(mentors[0], 'Assigned mentor'),
      persona(students[0], 'Active project student'),
      persona(students[12], 'Proposal author'),
      persona(mentors[3], 'Proposal mentor'),
      persona(students[count * 4], 'Unassigned student'),
      ...mentors
        .slice(1)
        .filter((u) => u.id !== mentors[3].id)
        .map((u) => persona(u, 'Faculty · ' + u.name)),
    ];
  });
}
module.exports = { provision, version };
