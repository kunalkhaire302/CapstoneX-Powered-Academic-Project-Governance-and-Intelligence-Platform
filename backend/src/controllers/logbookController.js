const { institutionScope } = require('../utils/authorization');
const { sequelize, Logbook, LogbookFeedback, User, Group, GroupMember } = require('../models');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { createAuditLog } = require('../utils/auditLog');
const { uploadToCloudinary } = require('../utils/cloudinary');
const { Op } = require('sequelize');

const createLogbook = async (req, res, next) => {
  try {
    const { group_id, week_number, title, content, file_url } = req.body;

    // RBAC: Check if student belongs to the group
    const isMember = await GroupMember.findOne({ where: { group_id, student_id: req.user.id, status: 'accepted' },
      include: [{model:Group,where:institutionScope(req.user),attributes:[]}] });
    if (!isMember) {
      return res.status(403).json({ error: 'Access denied: You are not a member of this group.' });
    }

    let finalFileUrl = file_url;

    if (req.file) {
      finalFileUrl = await uploadToCloudinary(req.file.buffer, 'logbooks');
    }

    const logbook = await Logbook.create({
      group_id, student_id: req.user.id, week_number, title, content, file_url: finalFileUrl,
      status: 'draft',
    });
    res.status(201).json({ message: 'Logbook entry created.', logbook });
  } catch (error) { next(error); }
};

async function changeDraft(req, action) {
  return sequelize.transaction(async transaction=>{
    const entry=await Logbook.findOne({where:{id:req.params.id,student_id:req.user.id},transaction});
    if(!entry)throw Object.assign(new Error('Logbook not found.'),{statusCode:404});
    const group=await Group.findOne({where:{id:entry.group_id,...institutionScope(req.user)},transaction,lock:transaction.LOCK.UPDATE});
    if(!group)throw Object.assign(new Error('Group not found.'),{statusCode:404});
    await entry.reload({transaction,lock:transaction.LOCK.UPDATE});
    if(!['draft','revision_requested'].includes(entry.status))throw Object.assign(new Error('Logbook is no longer a draft.'),{statusCode:409});
    return action(entry,transaction);
  });
}

const submitLogbook = async (req,res,next) => {
  try {
    const logbook=await changeDraft(req,async(entry,transaction)=>{
      const [deadlines]=await sequelize.query('SELECT due_at FROM logbook_deadlines WHERE group_id=:group AND week_number=:week',
        {replacements:{group:entry.group_id,week:entry.week_number},transaction});
      const now=new Date();
      const status=deadlines.length?(now>deadlines[0].due_at?'late':'on_time'):'submitted';
      await entry.update({status,submitted_at:now},{transaction});
      await createAuditLog({transaction,userId:req.user.id,action:'logbook.submitted_'+status,entityType:'logbook',entityId:entry.id});
      return entry;
    });
    res.json({message:'Logbook submitted ('+logbook.status+').',logbook});
  } catch(error){next(error);}
};

const listLogbooks = async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const where = {};
    if (req.query.group_id) where.group_id = req.query.group_id;
    if (req.query.student_id) where.student_id = req.query.student_id;
    if (req.query.status) where.status = req.query.status;
    if (req.query.week_number) where.week_number = parseInt(req.query.week_number, 10);
    if (req.user.role === 'student') where.student_id = req.user.id;
    if (req.user.role === 'mentor') {
      const groups = await Group.findAll({ where: { mentor_id: req.user.id }, attributes: ['id'] });
      const ids = groups.map(group => group.id);
      where.group_id = { [Op.in]: req.query.group_id ? ids.filter(id => id === req.query.group_id) : ids };
    }

    const { rows, count } = await Logbook.findAndCountAll({
      where,
      include: [
        { model: User, as: 'student', attributes: ['id', 'name', 'email'] },
        { model: Group, where: institutionScope(req.user), attributes: ['id', 'name'] },
        { model: LogbookFeedback, as: 'feedback', include: [{ model: User, as: 'mentor', attributes: ['id', 'name'] }] },
      ],
      order: [['week_number', 'DESC'], ['created_at', 'DESC']],
      limit, offset, distinct: true,
    });
    res.json(paginatedResponse(rows, count, page, limit));
  } catch (error) { next(error); }
};

const updateLogbook = async (req, res, next) => {
  try {
    const {title,content,file_url}=req.body;
    const logbook=await changeDraft(req,(entry,transaction)=>entry.update({
      ...(title && {title}), ...(content && {content}), ...(file_url!==undefined && {file_url}),
    },{transaction}));
    res.json({ message: 'Logbook updated.', logbook });
  } catch (error) { next(error); }
};

const addFeedback = async (req, res, next) => {
  try {
    const feedback = await sequelize.transaction(async transaction => {
      const logbook = await Logbook.findByPk(req.params.id,{transaction});
      if (!logbook) throw Object.assign(new Error('Logbook not found.'),{statusCode:404});
      const group = await Group.findOne({where:{id:logbook.group_id,mentor_id:req.user.id,...institutionScope(req.user)},
        transaction,lock:transaction.LOCK.UPDATE});
      if (!group) throw Object.assign(new Error('Current mentor assignment required.'),{statusCode:403});
      await logbook.reload({transaction,lock:transaction.LOCK.UPDATE});
      if (!['on_time','late','submitted'].includes(logbook.status)) throw Object.assign(new Error('Logbook is not awaiting review.'),{statusCode:409});
      const {comment,status}=req.body;
      const entry=await LogbookFeedback.create({logbook_id:logbook.id,mentor_id:req.user.id,comment,status},{transaction});
      await logbook.update({status:status==='revision_requested'?'revision_requested':'graded'},{transaction});
      await createAuditLog({transaction,userId:req.user.id,action:'logbook.feedback',entityType:'logbook',entityId:logbook.id});
      return entry;
    });
    res.status(201).json({ message: 'Feedback added.', feedback });
  } catch (error) { next(error); }
};

module.exports = { createLogbook, submitLogbook, listLogbooks, updateLogbook, addFeedback };
