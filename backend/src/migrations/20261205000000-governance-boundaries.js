'use strict';

module.exports = {
  async up(q, S) {
    await q.sequelize.transaction(async transaction => {
      await q.addColumn('users', 'session_version', { type: S.INTEGER, allowNull: false, defaultValue: 0 }, { transaction });
      await q.addColumn('users', 'sessions_revoked_at', { type: S.DATE }, { transaction });
      await q.addColumn('groups', 'institution_id', {
        type: S.UUID, references: { model: 'institutions', key: 'id' }, onDelete: 'RESTRICT',
      }, { transaction });
      // Ambiguous and unowned legacy groups require manual assignment.
      await q.sequelize.query(`
        WITH links AS (
          SELECT group_id, student_id AS user_id FROM group_members WHERE status IN ('pending','accepted')
          UNION SELECT id, mentor_id FROM groups WHERE mentor_id IS NOT NULL
          UNION SELECT id, coordinator_id FROM groups WHERE coordinator_id IS NOT NULL
        ), ownership AS (
          SELECT group_id, min(u.institution_id::text)::uuid institution_id
          FROM links JOIN users u ON u.id = links.user_id GROUP BY group_id
          HAVING count(*) = count(u.institution_id) AND count(DISTINCT u.institution_id) = 1
        )
        UPDATE groups g SET institution_id = o.institution_id FROM ownership o WHERE o.group_id = g.id
      `, { transaction });
      await q.addIndex('groups', ['institution_id', 'mentor_id'], { transaction });
      await q.sequelize.query("CREATE UNIQUE INDEX group_members_one_active ON group_members(student_id) WHERE status IN ('pending','accepted')", { transaction });
      await q.sequelize.query("CREATE UNIQUE INDEX topics_one_approved ON topics(group_id) WHERE status = 'approved'", { transaction });
    });
  },
  async down(q) {
    await q.sequelize.transaction(async transaction => {
      await q.removeIndex('topics','topics_one_approved',{ transaction });
      await q.removeIndex('group_members','group_members_one_active',{ transaction });
      await q.removeColumn('groups','institution_id',{ transaction });
      await q.removeColumn('users','sessions_revoked_at',{ transaction });
      await q.removeColumn('users','session_version',{ transaction });
    });
  },
};
