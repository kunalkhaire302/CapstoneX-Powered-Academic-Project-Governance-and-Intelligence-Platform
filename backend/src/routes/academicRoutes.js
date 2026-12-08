const router = require('express').Router();
const Joi = require('joi');
const { QueryTypes, Op } = require('sequelize');
const { sequelize, User, Group } = require('../models');
const { verifyToken } = require('../middleware/auth');
const { checkRole } = require('../middleware/rbac');
const { validate } = require('../middleware/validator');
const { institutionScope } = require('../utils/authorization');

router.use(verifyToken, checkRole('admin'));
const parents = { campus: null, department: 'campus', program: 'department', term: null, cohort: 'program' };
const select = (sql, replacements, transaction) => sequelize.query(sql,{ type: QueryTypes.SELECT, replacements, transaction });
const scope = req => institutionScope(req.user).institution_id;

router.get('/', async (req,res,next) => {
  try {
    const args = { institution: scope(req) };
    const units = await select('SELECT id,name,kind,parent_id,term_id FROM academic_units WHERE institution_id=:institution ORDER BY name,id',args);
    const enrollments = await select(`SELECT e.student_id,u.name,e.cohort_id FROM cohort_enrollments e
      JOIN users u ON u.id=e.student_id WHERE e.institution_id=:institution ORDER BY u.name`,args);
    const deadlines = await select(`SELECT d.* FROM logbook_deadlines d JOIN groups g ON g.id=d.group_id
      WHERE g.institution_id=:institution ORDER BY d.due_at`,args);
    res.json({ units,enrollments,deadlines });
  } catch (error) { next(error); }
});
router.post('/units',validate(Joi.object({
  kind: Joi.string().valid(...Object.keys(parents)).required(), name: Joi.string().trim().min(1).max(160).required(),
  parent_id: Joi.string().uuid().allow(null), term_id: Joi.string().uuid().allow(null),
})),async (req,res,next) => {
  try {
    const { kind,name,parent_id=null,term_id=null } = req.body;
    if (Boolean(parents[kind]) !== Boolean(parent_id) || (kind === 'cohort') !== Boolean(term_id)) {
      return res.status(400).json({ error: 'Choose the required parent and term for this unit.' });
    }
    const [unit] = await select(`INSERT INTO academic_units(institution_id,kind,name,parent_id,parent_kind,term_id)
      VALUES (:institution,:kind,:name,:parent_id,:parent_kind,:term_id) RETURNING id,name,kind,parent_id,term_id`,
    { institution: scope(req),kind,name,parent_id,parent_kind:parents[kind],term_id });
    res.status(201).json({ unit });
  } catch (error) { next(error); }
});
router.post('/enrollments',validate(Joi.object({ student_id:Joi.string().uuid().required(), cohort_id:Joi.string().uuid().required() })),
  async (req,res,next) => {
    try {
      const { student_id,cohort_id } = req.body;
      const [enrolled] = await select(`INSERT INTO cohort_enrollments(institution_id,student_id,cohort_id)
        SELECT c.institution_id,u.id,c.id FROM academic_units c JOIN users u ON u.institution_id=c.institution_id
        WHERE c.kind='cohort' AND c.id=:cohort_id AND u.id=:student_id AND u.role='student' AND u.is_active
          AND c.institution_id=:institution RETURNING student_id,cohort_id`,{institution:scope(req),student_id,cohort_id});
      if (!enrolled) return res.status(404).json({ error: 'Student or cohort not found.' });
      res.status(201).json({ enrollment: enrolled });
    } catch (error) { next(error); }
  });
router.put('/mentors/:id/capacity',validate(Joi.object({ capacity:Joi.number().integer().min(0).max(1000).required() })),
  async (req,res,next) => {
    try {
      const { capacity } = req.body;
      await sequelize.transaction(async transaction => {
        const mentor = await User.findOne({ where: { id:req.params.id,role:'mentor',...institutionScope(req.user) },
          transaction,lock:transaction.LOCK.UPDATE });
        if (!mentor) throw Object.assign(new Error('Mentor not found.'),{statusCode:404});
        const assigned = await Group.count({ where: { mentor_id:mentor.id, status: { [Op.ne]:'archived' } },transaction });
        if (assigned > capacity) throw Object.assign(new Error('Capacity is below the current assignment count.'),{statusCode:409});
        await mentor.update({ mentor_capacity:capacity },{ transaction });
      });
      res.json({ capacity });
    } catch (error) { next(error); }
  });
router.put('/groups/:id/deadlines',validate(Joi.object({ week_number:Joi.number().integer().min(1).max(20).required(),
  due_at:Joi.date().iso().required() })), async (req,res,next) => {
  try {
    const [deadline] = await select(`INSERT INTO logbook_deadlines(group_id,week_number,due_at)
      SELECT id,:week_number,:due_at FROM groups WHERE id=:id AND institution_id=:institution
      ON CONFLICT (group_id,week_number) DO UPDATE SET due_at=excluded.due_at RETURNING *`,
    {...req.body,id:req.params.id,institution:scope(req)});
    if (!deadline) return res.status(404).json({error:'Group not found.'});
    res.json({ deadline });
  } catch (error) { next(error); }
});
module.exports = router;
