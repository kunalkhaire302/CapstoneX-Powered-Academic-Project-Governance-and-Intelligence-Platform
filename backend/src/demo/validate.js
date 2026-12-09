'use strict';
const { sequelize } = require('../models');
module.exports = async function validate(id, count, transaction) {
  const [[row]] = await sequelize.query(
    `SELECT
    (SELECT count(*) FROM institutions)=1 AND
    (SELECT count(*) FROM users WHERE role='student')=:students AND
    (SELECT count(*) FROM groups)=:groups AND
    NOT EXISTS(SELECT FROM users WHERE institution_id IS DISTINCT FROM :id OR email NOT LIKE '%@example.invalid') AND
    NOT EXISTS(SELECT FROM groups g WHERE institution_id IS DISTINCT FROM :id OR
      (SELECT count(*) FROM group_members m WHERE m.group_id=g.id AND status='accepted') NOT BETWEEN min_members AND max_members) AND
    NOT EXISTS(SELECT FROM users u WHERE role='mentor' AND mentor_capacity<(SELECT count(*) FROM groups WHERE mentor_id=u.id AND status<>'archived')) AND
    NOT EXISTS(SELECT FROM topics t JOIN groups g ON g.id=t.group_id WHERE t.status='approved' AND (t.approved_at IS NULL OR t.approved_by IS DISTINCT FROM g.mentor_id OR g.topic_id IS DISTINCT FROM t.id)) AND
    NOT EXISTS(SELECT FROM logbooks l WHERE submitted_at IS NULL OR NOT EXISTS(SELECT FROM group_members m WHERE m.group_id=l.group_id AND m.student_id=l.student_id)) AND
    NOT EXISTS(SELECT FROM evaluations e JOIN assessment_rubrics r ON e.rubric_id=r.id WHERE e.rubric_json->'criteria'<>r.criteria OR e.total_score<>(SELECT sum(value::int) FROM jsonb_array_elements_text(e.rubric_json->'marks'))) AND
    NOT EXISTS(SELECT FROM agent_runs a WHERE NOT EXISTS(SELECT FROM group_members m WHERE m.group_id=a.group_id AND m.student_id=a.created_by)) AND
    NOT EXISTS(SELECT FROM project_deliverables WHERE completed_at IS NOT NULL AND length(trim(coalesce(evidence,'')))=0) AND
    NOT EXISTS(SELECT FROM logbook_feedback f JOIN logbooks l ON l.id=f.logbook_id JOIN groups g ON g.id=l.group_id WHERE f.mentor_id IS DISTINCT FROM g.mentor_id) AND
    NOT EXISTS(SELECT FROM evaluations e JOIN groups g ON g.id=e.group_id WHERE e.mentor_id IS DISTINCT FROM g.mentor_id OR (e.published_at IS NOT NULL AND NOT EXISTS(SELECT FROM users u WHERE u.id=e.published_by AND u.role='admin' AND u.institution_id=:id))) AND
    NOT EXISTS(SELECT FROM recommendations r JOIN problem_statements p ON p.id=r.problem_statement_id WHERE r.student_id IS DISTINCT FROM p.student_id) AND
    NOT EXISTS(SELECT FROM groups g WHERE g.status='archived' AND NOT EXISTS(SELECT FROM project_archives a WHERE a.group_id=g.id)) AND
    NOT EXISTS(SELECT FROM audit_logs WHERE institution_id IS DISTINCT FROM :id) AS valid`,
    { transaction, replacements: { id, groups: count, students: count * 5 } }
  );
  if (!row.valid) throw new Error('Academic fixture integrity check failed.');
};
