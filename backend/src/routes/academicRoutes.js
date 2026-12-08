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
    const assignments=await select(`SELECT a.id,u.name AS mentor,s.name AS unit FROM review_assignments a
      JOIN users u ON u.id=a.mentor_id JOIN academic_units s ON s.id=a.unit_id WHERE a.institution_id=:institution ORDER BY u.name,s.name`,args);
    const team_policy=await require('../services/teamPolicy').forInstitution(args.institution);
    res.json({ units,enrollments,deadlines,assignments,team_policy });
  } catch (error) { next(error); }
});
router.put('/team-policy',validate(Joi.object({
  minimum:Joi.number().integer().min(1).max(10).required(),
  default_capacity:Joi.number().integer().min(Joi.ref('minimum')).max(10).required(),
})),async(req,res,next)=>{
  try{
    await sequelize.transaction(async transaction=>{
      await sequelize.query(`UPDATE institutions SET settings_json=jsonb_set(coalesce(settings_json,'{}'::jsonb),
        '{team_policy}',cast(:policy AS jsonb)) WHERE id=:id`,{
        replacements:{id:scope(req),policy:JSON.stringify(req.body)},transaction});
      await require('../utils/auditLog').createAuditLog({transaction,userId:req.user.id,entityId:scope(req),
        entityType:'institution',action:'team.policy_changed',metadata:req.body});
    });
    res.json({team_policy:req.body});
  }catch(error){next(error);}
});
router.post('/invitations',validate(Joi.object({email:Joi.string().trim().lowercase().email().required()})),require('../controllers/enrollmentInvitationController').issue);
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
router.post('/review-assignments',validate(Joi.object({mentor_id:Joi.string().uuid().required(),unit_id:Joi.string().uuid().required()})),
  async(req,res,next)=>{
    try {
      const [grant]=await select(`INSERT INTO review_assignments(institution_id,mentor_id,unit_id,unit_kind,granted_by)
        SELECT s.institution_id,u.id,s.id,s.kind,:actor FROM academic_units s JOIN users u ON u.institution_id=s.institution_id
        WHERE s.institution_id=:institution AND s.id=:unit_id AND u.id=:mentor_id AND u.role='mentor' AND u.is_active RETURNING id`,
      {...req.body,actor:req.user.id,institution:scope(req)});
      if(!grant)return res.status(404).json({error:'Mentor or scope not found.'});
      res.status(201).json({assignment:grant});
    } catch(error){next(error);}
  });
router.delete('/review-assignments/:id',async(req,res,next)=>{
  try {
    const removed=await sequelize.transaction(async transaction=>{
      const args={id:req.params.id,institution:scope(req)};
      await select(`SELECT u.id FROM users u JOIN review_assignments a ON a.mentor_id=u.id
        WHERE a.id=:id AND a.institution_id=:institution FOR UPDATE OF u`,args,transaction);
      return select('DELETE FROM review_assignments WHERE id=:id AND institution_id=:institution RETURNING id',args,transaction);
    });
    if(!removed.length)return res.status(404).json({error:'Assignment not found.'});
    res.sendStatus(204);
  } catch(error){next(error);}
});
module.exports = router;
