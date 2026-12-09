'use strict';
const { parentPort } = require('worker_threads');
const { provision } = require('./fixtures');
const { User, Group, RiskIntervention } = require('../models');
const { assessProjectRisk } = require('../services/riskCenterService');

async function launch() {
  const people = await provision(
    process.env.DEMO_SIZE,
    new Date(process.env.DEMO_REFERENCE_DATE || Date.now())
  );
  const admin = await User.findByPk(people[0].id);
  const student = people.find((p) => p.label === 'Unassigned student');
  const first = await User.findByPk(student.id);
  const unassigned = await User.findAll({
    where: { role: 'student', is_active: true, department: first.department },
    order: [['roll_no', 'DESC']],
  });
  const free = unassigned.filter((u) => Number(u.roll_no) >= Number(first.roll_no)).slice(0, 4);
  if (free.length >= 2)
    await require('../services/teamFormationService').generateFormationDraft(admin, {
      title: 'Studio allocation review',
      student_ids: free.map((u) => u.id),
      config: { min_size: 2, max_size: 4, target_team_count: 1 },
    });
  const groups = await Group.findAll({ limit: 5, order: [['join_code', 'ASC']] });
  for (const group of groups) {
    const { assessment } = await assessProjectRisk(admin, group.id);
    if (assessment.label !== 'low') {
      await RiskIntervention.create({
        institution_id: admin.institution_id,
        group_id: group.id,
        created_by: admin.id,
        assigned_to: group.mentor_id,
        risk_score_id: assessment.id,
        title: `Review ${group.name} evidence`,
        notes: assessment.summary,
        follow_up_date: new Date(Date.now() + 3 * 86400000),
      });
    }
  }
  const { sequelize } = require('../models');
  const [[records]] =
    await sequelize.query(`SELECT (SELECT count(*) FROM users WHERE role='student') AS students,
    (SELECT count(*) FROM users WHERE role='mentor') AS mentors, (SELECT count(*) FROM groups) AS teams,
    (SELECT count(*) FROM topics) AS proposals, (SELECT count(*) FROM logbooks) AS logbooks,
    (SELECT count(*) FROM project_deliverables) AS milestones, (SELECT count(*) FROM evaluations) AS evaluations,
    (SELECT count(*) FROM notifications) AS notifications, (SELECT count(*) FROM agent_runs) AS runs,
    (SELECT count(*) FROM recommendations) AS recommendations, (SELECT count(*) FROM audit_logs) AS audit_events`);
  console.info('Demo dataset ready', JSON.stringify(records));
  const api = require('../app');
  require('../services/topicAnalysis').startTopicWorker();
  const server = api.listen(0, '127.0.0.1', () =>
    parentPort.postMessage({ port: server.address().port, people })
  );
}
launch().catch((err) => {
  console.error('Sandbox startup:', err.message);
  process.exit(1);
});
