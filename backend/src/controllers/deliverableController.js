'use strict';
const { QueryTypes } = require('sequelize');
const { sequelize, Group, GroupMember } = require('../models');
const { institutionScope } = require('../utils/authorization');
const { createAuditLog } = require('../utils/auditLog');

module.exports = async function complete(req, res, next) {
  try {
    const result = await sequelize.transaction(async (transaction) => {
      const where = { id: req.params.id, ...institutionScope(req.user) };
      if (req.user.role === 'mentor') where.mentor_id = req.user.id;
      const group = await Group.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
      if (
        !group ||
        (req.user.role === 'student' &&
          !(await GroupMember.findOne({
            where: { group_id: group.id, student_id: req.user.id, status: 'accepted' },
            transaction,
          })))
      )
        return { status: 404, error: 'Project not found.' };
      if (group.status === 'archived') return { status: 409, error: 'This project is archived.' };
      const [row] = await sequelize.query(
        `UPDATE project_deliverables SET completed_at=now(), evidence=:evidence
        WHERE id=:item AND group_id=:group AND completed_at IS NULL RETURNING id`,
        {
          replacements: {
            item: req.params.item,
            group: group.id,
            evidence: req.body.evidence,
          },
          transaction,
          type: QueryTypes.SELECT,
        }
      );
      if (!row) return { status: 409, error: 'This milestone is unavailable or already complete.' };
      await createAuditLog({
        transaction,
        userId: req.user.id,
        entityId: group.id,
        entityType: 'group',
        action: 'milestone.completed',
        metadata: { milestone_id: row.id },
      });
      return { status: 200, id: row.id };
    });
    res.status(result.status).json(result);
  } catch (err) {
    next(err);
  }
};
