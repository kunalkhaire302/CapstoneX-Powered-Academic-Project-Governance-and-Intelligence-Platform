const { institutionScope } = require('../utils/authorization');
const { sequelize, Evaluation, Group, GroupMember, User } = require('../models');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { createAuditLog } = require('../utils/auditLog');

const createEvaluation = async (req, res, next) => {
  try {
    const { group_id, student_id, type, rubric_json, total_score, max_score } = req.body;

    const evaluation = await sequelize.transaction(async transaction => {
      const group = await Group.findOne({ where: { id: group_id, ...institutionScope(req.user), mentor_id: req.user.id },
        transaction, lock: transaction.LOCK.UPDATE });
      if (!group) throw Object.assign(new Error('Assigned group not found.'), { statusCode: 404 });
      if (student_id && !await GroupMember.findOne({ where: { group_id, student_id, status: 'accepted' }, transaction })) {
        throw Object.assign(new Error('Evaluation requires an accepted group member.'), { statusCode: 400 });
      }
      return Evaluation.create({ group_id, mentor_id: req.user.id, student_id, type, rubric_json,
        total_score, max_score, submitted_at: new Date() }, { transaction });
    });
    await createAuditLog({ userId: req.user.id, action: 'evaluation.created', entityType: 'evaluation', entityId: evaluation.id, ipAddress: req.ip });
    res.status(201).json({ message: 'Evaluation submitted.', evaluation });
  } catch (error) { next(error); }
};

const listEvaluations = async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const where = {};
    if (req.query.group_id) where.group_id = req.query.group_id;
    if (req.query.student_id) where.student_id = req.query.student_id;
    if (req.query.type) where.type = req.query.type;
    if (req.user.role === 'mentor') where.mentor_id = req.user.id;
    if (req.user.role === 'student') where.student_id = req.user.id;

    const { rows, count } = await Evaluation.findAndCountAll({
      where,
      include: [
        { model: Group, where: institutionScope(req.user), attributes: ['id', 'name'] },
        { model: User, as: 'evaluator', attributes: ['id', 'name'] },
        { model: User, as: 'evaluated_student', attributes: ['id', 'name'] },
      ],
      order: [['submitted_at', 'DESC']], limit, offset, distinct: true,
    });
    res.json(paginatedResponse(rows, count, page, limit));
  } catch (error) { next(error); }
};

const updateEvaluation = async (req, res, next) => {
  try {
    const evaluation = await Evaluation.findByPk(req.params.id);
    if (!evaluation) return res.status(404).json({ error: 'Evaluation not found.' });

    // RBAC: Check ownership
    if (evaluation.mentor_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You can only update your own evaluations.' });
    }

    if (!await Group.findOne({ where: { id: evaluation.group_id, mentor_id: req.user.id, ...institutionScope(req.user) } })) return res.status(403).json({ error: 'Current mentor assignment required.' });
    if (req.body.total_score > evaluation.max_score) return res.status(400).json({ error: 'Score exceeds maximum.' });
    const { rubric_json, total_score, ai_feedback } = req.body;
    await evaluation.update({
      ...(rubric_json && { rubric_json }), ...(total_score !== undefined && { total_score }),
      ...(ai_feedback && { ai_feedback }),
    });
    res.json({ message: 'Evaluation updated.', evaluation });
  } catch (error) { next(error); }
};

module.exports = { createEvaluation, listEvaluations, updateEvaluation };
