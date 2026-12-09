const { Op, QueryTypes } = require('sequelize');
const { sequelize, Group, GroupMember, Topic, Evaluation, Meeting, Logbook, User, AuditLog } = require('../models');
const { institutionScope } = require('../utils/authorization');

module.exports = async function workspace(req,res,next) {
  try {
    const where={ id:req.params.id,...institutionScope(req.user) };
    if(req.user.role==='mentor') where.mentor_id=req.user.id;
    const group=await Group.findOne({where,attributes:['id','name','status','topic_id','mentor_id','cohort_id'],
      include:[{model:User,as:'mentor',attributes:['id','name']}]});
    const group_id=group?.id;
    if(!group || (req.user.role==='student' && !await GroupMember.findOne({
      where:{group_id,student_id:req.user.id,status:'accepted'},
    }))) return res.status(404).json({error:'Project not found.'});
    const grades={group_id},books={group_id};
    if(req.user.role==='student'){
      grades.published_at={ [Op.ne]:null };
      grades[Op.or]=[{student_id:null},{student_id:req.user.id}];
      books.student_id=req.user.id;
    }
    const [topics,evaluations,logbooks,meetings,deadlines,deliverables]=await Promise.all([
      Topic.findAll({where:{group_id},order:[['submitted_at','DESC']]}),
      Evaluation.findAll({where:grades,include:[{model:User,as:'evaluated_student',attributes:['name']}],order:[['submitted_at','DESC']]}),
      Logbook.findAll({where:books,attributes:['id','title','week_number','status','submitted_at'],order:[['week_number','DESC']]}),
      Meeting.findAll({where:{group_id,status:'scheduled',scheduled_at:{[Op.gte]:new Date()}},order:[['scheduled_at','ASC']]}),
      sequelize.query('SELECT week_number,due_at FROM logbook_deadlines WHERE group_id=:group_id ORDER BY week_number',{replacements:{group_id},type:QueryTypes.SELECT}),
      sequelize.query('SELECT id,title,due_at,completed_at,evidence,document_text FROM project_deliverables WHERE group_id=:group_id ORDER BY due_at',{replacements:{group_id},type:QueryTypes.SELECT}),
    ]);
    const events=await AuditLog.findAll({where:{[Op.or]:[
      {entity_type:'group',entity_id:group_id},
      {entity_type:'topic',entity_id:{[Op.in]:topics.map(t=>t.id)}},
      {entity_type:'evaluation',entity_id:{[Op.in]:evaluations.map(e=>e.id)}},
      {entity_type:'logbook',entity_id:{[Op.in]:logbooks.map(l=>l.id)}},
    ]},attributes:['id','action','createdAt'],order:[['createdAt','DESC']],limit:100});
    res.json({group,topics,evaluations,logbooks,meetings,deadlines,deliverables,events});
  } catch(error){next(error);}
};
