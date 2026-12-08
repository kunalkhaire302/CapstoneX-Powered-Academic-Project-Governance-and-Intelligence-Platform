const { sequelize, Topic, Group, GroupMember } = require('../models');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { createAuditLog } = require('../utils/auditLog');
const { institutionScope } = require('../utils/authorization');
const { Op } = require('sequelize');

function deny(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

async function lockGroup(user, id, transaction) {
  const group = await Group.findOne({ where: { id, ...institutionScope(user) }, transaction, lock: transaction.LOCK.UPDATE });
  if (!group) deny(404, 'Group not found.');
  return group;
}

const submitTopic = async (req, res, next) => {
  try {
    const { group_id, topics } = req.body;
    const created = await sequelize.transaction(async transaction => {
      const group = await lockGroup(req.user, group_id, transaction);
      if (!await GroupMember.findOne({ where: { group_id, student_id: req.user.id, status: 'accepted' }, transaction })) {
        deny(403, 'Only accepted group members can submit proposals.');
      }
      if (group.status !== 'pending_approval' || await Topic.count({ where: { group_id }, transaction })) {
        deny(409, 'Group is not accepting initial proposals.');
      }
      const rows = await Topic.bulkCreate(topics.map(topic => ({
        ...topic, group_id, submitted_at: new Date(), status: 'submitted', analysis_state: 'queued',
      })), { transaction, returning: true });
      await group.update({ status: 'topics_submitted' }, { transaction });
      await createAuditLog({ transaction, userId: req.user.id, action: 'topics.submitted', entityType: 'group', entityId: group.id });
      return rows;
    });
    res.status(201).json({ message: 'Topics submitted successfully.', topics: created });
  } catch (error) { next(error); }
};

const listTopics = async (req, res, next) => {
  try {
    const { limit, offset, page } = parsePagination(req.query);
    const scope = institutionScope(req.user);
    if (req.query.department) scope.department = req.query.department;
    if (req.user.role === 'mentor') scope.mentor_id = req.user.id;
    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.user.role === 'student') {
      const memberships = await GroupMember.findAll({ where: { student_id: req.user.id, status: 'accepted' }, attributes: ['group_id'] });
      where.group_id = { [Op.in]: memberships.map(m => m.group_id) };
    }
    const { rows, count } = await Topic.findAndCountAll({
      where, include: [{ model: Group, where: scope, attributes: ['id', 'name', 'department'] }],
      order: [['created_at', 'DESC']], limit, offset, distinct: true,
    });
    res.json(paginatedResponse(rows, count, page, limit));
  } catch (error) { next(error); }
};

function review(approved) {
  return async (req, res, next) => {
    try {
      const topic = await sequelize.transaction(async transaction => {
        const row = await Topic.findByPk(req.params.id, { transaction });
        if (!row) deny(404, 'Topic not found.');
        const group = await lockGroup(req.user, row.group_id, transaction);
        if (!await require('../services/proposalReview').permitted(req.user,group,transaction)) deny(403, 'Review assignment required.');
        await row.reload({ transaction });
        if (group.topic_id || group.status !== 'topics_submitted' || !['submitted','pending'].includes(row.status)) {
          deny(409, 'The proposal is no longer awaiting review.');
        }
        const status = approved ? 'approved' : req.body.request_revision ? 'revision_requested' : 'rejected';
        if (approved) {
          await Topic.update({ status: 'rejected' }, { where: { group_id: group.id, id: { [Op.ne]: row.id } }, transaction });
          await group.update({ topic_id: row.id, status: 'project_active' }, { transaction });
        }
        await row.update(approved ? { status, approved_at: new Date(), approved_by: req.user.id } :
          { status, rejection_reason: req.body.reason }, { transaction });
        await createAuditLog({ transaction, userId: req.user.id, action: `topic.${status}`, entityType: 'topic', entityId: row.id });
        return row;
      });
      res.json({ message: `Topic ${topic.status.replace('_',' ')}.`, topic });
    } catch (error) { next(error); }
  };
}

async function reviseTopic(req,res,next) {
  try {
    const revised=await sequelize.transaction(async transaction=>{
      const topic=await Topic.findByPk(req.params.id,{transaction});
      if (!topic) deny(404,'Topic not found.');
      const group=await lockGroup(req.user,topic.group_id,transaction);
      if (!await GroupMember.findOne({where:{group_id:group.id,student_id:req.user.id,status:'accepted'},transaction})) deny(403,'Membership required.');
      await topic.reload({transaction});
      if (group.status!=='topics_submitted' || topic.status!=='revision_requested') deny(409,'Revision is closed.');
      await createAuditLog({transaction,userId:req.user.id,action:'topic.revised',entityType:'topic',entityId:topic.id,
        metadata:{previous_title:topic.title,previous_abstract:topic.abstract,feedback:topic.rejection_reason}});
      return topic.update({...req.body,status:'submitted',submitted_at:new Date(),rejection_reason:null,
        ai_scores:{},ai_suggestions:{},analysis_state:'queued',analysis_due:new Date(),analysis_attempt:0,analysis_claim:null,analysis_evidence:null},{transaction});
    });
    res.json({topic:revised});
  } catch(error){next(error);}
}

module.exports = { reviseTopic, submitTopic, listTopics, approveTopic: review(true), rejectTopic: review(false) };
