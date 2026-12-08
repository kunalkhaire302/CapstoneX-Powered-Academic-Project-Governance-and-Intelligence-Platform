const router = require('express').Router();
const Joi = require('joi');
const { Op } = require('sequelize');
const { sequelize, Meeting, Group, User } = require('../models');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validator');
const { institutionScope } = require('../utils/authorization');

router.use(verifyToken, checkRole('mentor'));
const range = Joi.object({ from: Joi.date().iso().required(), to: Joi.date().iso().greater(Joi.ref('from')).required() });
router.get('/', validate(range, 'query'), async (req, res, next) => {
  try {
    const { from, to } = req.query;
    if (to - from > 32 * 86400000) return res.status(400).json({ error: 'Select a range of at most 32 days.' });
    const data = await Meeting.findAll({
      where: { mentor_id: req.user.id, scheduled_at: { [Op.gte]: from, [Op.lt]: to } },
      include: [{ model: Group, attributes: ['id','name'], where: { ...institutionScope(req.user), mentor_id: req.user.id } }],
      order: [['scheduled_at','ASC']],
    });
    res.json({ data });
  } catch (error) { next(error); }
});

const form = Joi.object({
  group_id: Joi.string().uuid().required(), title: Joi.string().trim().min(2).max(255).required(),
  scheduled_at: Joi.date().iso().greater('now').required(), duration_minutes: Joi.number().integer().min(5).max(240).required(),
});
router.post('/', validate(form), async (req, res, next) => {
  try {
    const meeting = await sequelize.transaction(async transaction => {
      const { scheduled_at, duration_minutes, group_id } = req.body;
      await User.findByPk(req.user.id, { transaction, lock: transaction.LOCK.UPDATE });
      const group = await Group.findOne({ where: { id: group_id, ...institutionScope(req.user), mentor_id: req.user.id },
        transaction, lock: transaction.LOCK.UPDATE });
      if (!group) throw Object.assign(new Error('Assigned group not found.'), { statusCode: 404 });
      const [overlaps] = await sequelize.query(`SELECT id FROM meetings WHERE mentor_id = :mentor AND status = 'scheduled'
        AND scheduled_at < :end AND scheduled_at + duration_minutes * interval '1 minute' > :start LIMIT 1`,
      { replacements: { mentor: req.user.id, start: scheduled_at, end: new Date(+scheduled_at + duration_minutes*60000) }, transaction });
      if (overlaps.length) throw Object.assign(new Error('You already have a meeting at this time.'), { statusCode: 409 });
      return Meeting.create({ ...req.body, mentor_id: req.user.id, status: 'scheduled' }, { transaction });
    });
    res.status(201).json({ meeting });
  } catch (error) { next(error); }
});
module.exports = router;
