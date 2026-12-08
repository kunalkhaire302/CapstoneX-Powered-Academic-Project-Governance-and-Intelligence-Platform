const router = require('express').Router();
const Joi = require('joi');
const { QueryTypes } = require('sequelize');
const { sequelize, Institution, Group, Topic, GroupMember, Evaluation } = require('../models');
const { verifyToken } = require('../middleware/auth');
const { validate } = require('../middleware/validator');
const { checkRole } = require('../middleware/rbac');
const { institutionScope } = require('../utils/authorization');
const { createAuditLog } = require('../utils/auditLog');
const fail = (statusCode,message) => { throw Object.assign(new Error(message),{statusCode}); };
router.use(verifyToken);
router.get('/rubrics',checkRole('mentor','admin'),async(req,res,next)=>{
  try {
    const data = await sequelize.query('SELECT id,name,version,criteria FROM assessment_rubrics WHERE institution_id=:id ORDER BY name,version DESC',
      { replacements:{id:institutionScope(req.user).institution_id},type:QueryTypes.SELECT });
    res.json({data});
  } catch(error){next(error);}
});
router.post('/rubrics',checkRole('admin'),validate(Joi.object({
  name:Joi.string().trim().min(2).max(120).required(),criteria:Joi.array().min(1).max(30).items(Joi.object({
    label:Joi.string().trim().min(1).max(120).required(),maximum:Joi.number().integer().positive().max(1000).required(),
  })).unique('label').required(),
})),async(req,res,next)=>{
  try {
    const rubric = await sequelize.transaction(async transaction=>{
      const id=institutionScope(req.user).institution_id;
      await Institution.findByPk(id,{transaction,lock:transaction.LOCK.UPDATE});
      const [row]=await sequelize.query(`INSERT INTO assessment_rubrics(institution_id,name,version,criteria,created_by)
        SELECT :id,:name,coalesce(max(version),0)+1,cast(:criteria AS jsonb),:actor FROM assessment_rubrics
        WHERE institution_id=:id AND name=:name RETURNING id,name,version,criteria`,{transaction,type:QueryTypes.SELECT,
        replacements:{id,name:req.body.name,criteria:JSON.stringify(req.body.criteria),actor:req.user.id}});
      return row;
    });
    res.status(201).json({rubric});
  } catch(error){next(error);}
});

router.post('/evaluations/:id/publish',checkRole('admin'),async(req,res,next)=>{
  try {
    const result=await sequelize.transaction(async transaction=>{
      const row=await Evaluation.findByPk(req.params.id,{transaction});
      if (!row) fail(404,'Evaluation not found.');
      const group=await Group.findOne({where:{id:row.group_id,...institutionScope(req.user)},transaction,lock:transaction.LOCK.UPDATE});
      if (!group) fail(404,'Evaluation not found.');
      await row.reload({transaction,lock:transaction.LOCK.UPDATE});
      if (row.published_at) return row;
      if (group.status==='archived' || row.total_score===null || row.total_score<0 || row.total_score>row.max_score) fail(409,'Evaluation cannot be published.');
      await row.update({published_at:new Date(),published_by:req.user.id},{transaction});
      await createAuditLog({transaction,userId:req.user.id,action:'evaluation.published',entityType:'evaluation',entityId:row.id});
      return row;
    });
    res.json({evaluation:result});
  } catch(error){next(error);}
});

router.post('/groups/:id/archive',checkRole('admin'),async(req,res,next)=>{
  try {
    const record=await sequelize.transaction(async transaction=>{
      const group=await Group.findOne({where:{id:req.params.id,...institutionScope(req.user)},transaction,lock:transaction.LOCK.UPDATE});
      if (!group) fail(404,'Project not found.');
      const [existing]=await sequelize.query('SELECT * FROM project_archives WHERE group_id=:id',
        {replacements:{id:group.id},transaction,type:QueryTypes.SELECT});
      if (existing) return existing;
      if (group.status!=='project_active' || !group.topic_id) fail(409,'An approved active project is required.');
      const topic=await Topic.findOne({where:{id:group.topic_id,group_id:group.id,status:'approved'},transaction});
      const members=await GroupMember.findAll({where:{group_id:group.id,status:'accepted'},transaction});
      const grades=await Evaluation.findAll({where:{group_id:group.id},transaction});
      const final=grades.filter(g=>g.type==='final'&&g.published_at);
      if (!topic || !members.length || grades.some(g=>!g.published_at) ||
          !members.every(m=>final.some(g=>!g.student_id || g.student_id===m.student_id))) fail(409,'Publish a final result for every member before archiving.');
      const [archive]=await sequelize.query(`INSERT INTO project_archives(group_id,archived_by,record)
        VALUES(:id,:actor,cast(:snapshot AS jsonb)) RETURNING *`,{transaction,type:QueryTypes.SELECT,replacements:{
        id:group.id,actor:req.user.id,snapshot:JSON.stringify({group,topic,members,evaluations:grades})}});
      await group.update({status:'archived'},{transaction});
      await createAuditLog({transaction,userId:req.user.id,action:'project.archived',entityType:'group',entityId:group.id});
      return archive;
    });
    res.json({archive:record});
  } catch(error){next(error);}
});
module.exports=router;
