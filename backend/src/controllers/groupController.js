const { institutionScope } = require('../utils/authorization');
const { sequelize, Group, GroupMember, User, Topic } = require('../models');
const { createAuditLog } = require('../utils/auditLog');
const { parsePagination, paginatedResponse } = require('../utils/pagination');
const { Op } = require('sequelize');

function reject(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

async function availableStudent(studentId, actor, transaction, creator = false) {
  const where = { id: studentId, ...institutionScope(actor), is_active: true };
  if (!creator) where.role = 'student';
  const student = await User.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
  if (!student) reject(404, 'Student not found.');
  const membership = await GroupMember.findOne({ where: {
    student_id: studentId, status: { [Op.in]: ['pending', 'accepted'] },
  }, transaction });
  if (membership) reject(409, 'Student already belongs to a group or has a pending invitation.');
}

async function lockedGroup(where, actor, transaction) {
  const group = await Group.findOne({ where: { ...where, ...institutionScope(actor) }, transaction, lock: transaction.LOCK.UPDATE });
  if (!group) reject(404, 'Group not found.');
  return group;
}

async function reserveMember(group, studentId, actor, status, transaction) {
  if (group.status !== 'forming') reject(409, 'Group formation is closed.');
  await availableStudent(studentId, actor, transaction);
  const [enrollments] = await sequelize.query('SELECT cohort_id FROM cohort_enrollments WHERE student_id=:student',
    { replacements: {student: studentId}, transaction });
  if ((group.cohort_id || enrollments.length) && group.cohort_id !== enrollments[0]?.cohort_id) reject(409, 'Group and student cohorts must match.');
  const count = await GroupMember.count({ where: {
    group_id: group.id, status: { [Op.in]: ['pending', 'accepted'] },
  }, transaction });
  if (count >= group.max_members) reject(409, 'Group is full.');
  return GroupMember.create({ group_id: group.id, student_id: studentId,
    role_in_group: 'member', status }, { transaction });
}

/**
 * Create a new capstone group
 */
const createGroup = async (req, res, next) => {
  try {
    const { name, department, batch_year, max_members } = req.body;
    // Generate a secure random 8-character join code
    const crypto = require('crypto');
    const join_code = crypto.randomBytes(4).toString('hex').toUpperCase();

    const group = await sequelize.transaction(async transaction => {
      await availableStudent(req.user.id, req.user, transaction, true);
      const [enrollments] = await sequelize.query('SELECT cohort_id FROM cohort_enrollments WHERE student_id=:student', { replacements: { student:req.user.id }, transaction });
      const policy=await require('../services/teamPolicy').forInstitution(req.user.institution_id,transaction);
      const capacity=max_members ?? policy.default_capacity;
      if(capacity<policy.minimum) reject(400,'Capacity is below the institutional team minimum.');
      const created = await Group.create({
        cohort_id: enrollments[0]?.cohort_id || null,
        name, join_code, ...institutionScope(req.user), department: department || req.user.department,
        batch_year: batch_year || new Date().getFullYear(), min_members:policy.minimum, max_members:capacity, status: 'forming',
      }, { transaction });
      await GroupMember.create({ group_id: created.id, student_id: req.user.id,
        role_in_group: 'leader', status: 'accepted' }, { transaction });
      return created;
    });

    await createAuditLog({ userId: req.user.id, action: 'group.created', entityType: 'group', entityId: group.id, ipAddress: req.ip });
    res.status(201).json({ group, join_code });
  } catch (error) {
    next(error);
  }
};

/**
 * Join a group via join code
 */
const joinGroup = async (req, res, next) => {
  try {
    const join_code = req.body.join_code.trim().toUpperCase();
    const group = await sequelize.transaction(async transaction => {
      const target = await lockedGroup({ join_code }, req.user, transaction);
      await reserveMember(target, req.user.id, req.user, 'accepted', transaction);
      return target;
    });

    await createAuditLog({ userId: req.user.id, action: 'group.joined', entityType: 'group', entityId: group.id, ipAddress: req.ip });
    res.json({ message: 'Joined group successfully', group });
  } catch (error) {
    next(error);
  }
};

/**
 * List groups with filters
 */
const listGroups = async (req, res, next) => {
  try {
    const { page, limit, offset } = parsePagination(req.query);
    const where = institutionScope(req.user);

    if (req.user.role === 'student') {
      const memberships = await GroupMember.findAll({ where: { student_id: req.user.id, status: { [Op.in]: ['accepted', 'pending'] } }, attributes: ['group_id'] });
      where.id = { [Op.in]: memberships.map(m => m.group_id) };
    } else if (req.user.role === 'mentor') {
      where.mentor_id = req.user.id;
    } else if (['coordinator'].includes(req.user.role)) {
      where.department = req.user.department;
    }

    const { rows, count } = await Group.findAndCountAll({
      where,
      include: [
        { model: User, as: 'mentor', attributes: ['id', 'name', 'email'] },
        { model: GroupMember, as: 'members', include: [{ model: User, as: 'student', attributes: ['id', 'name', 'email'] }] }
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
      distinct: true,
    });
    
    res.json(paginatedResponse(rows, count, page, limit));
  } catch (error) {
    next(error);
  }
};

/**
 * Get single group with members
 */
const getGroup = async (req, res, next) => {
  try {
    const group = await Group.findOne({
      where: { id: req.params.id, ...institutionScope(req.user) },
      include: [
        { model: User, as: 'mentor', attributes: ['id', 'name', 'email'] },

        { model: GroupMember, as: 'members', include: [{ model: User, as: 'student', attributes: ['id', 'name', 'email', 'avatar_url'] }] },
        { model: Topic, as: 'topics' },
      ],
    });
    if (!group) return res.status(404).json({ error: 'Group not found' });

    // RBAC Check
    if (req.user.role === 'student') {
      const isMember = group.members.some(m => m.student_id === req.user.id && m.status === 'accepted');
      if (!isMember) return res.status(403).json({ error: 'Access denied: You are not a member of this group.' });
    } else if (req.user.role === 'mentor' && group.mentor_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied: You are not assigned to this group.' });
    } else if (['coordinator'].includes(req.user.role) && group.department !== req.user.department) {
      return res.status(403).json({ error: 'Access denied: Group not in your department.' });
    }

    res.json({ group });
  } catch (error) {
    next(error);
  }
};

/**
 * Update group details
 */
async function assignMentor(group, id, actor, transaction) {
  const mentor = await User.findOne({ where: { id, role:'mentor', is_active:true, ...institutionScope(actor) },
    transaction, lock: transaction.LOCK.UPDATE });
  if (!mentor) reject(404, 'Mentor not found.');
  if (group.mentor_id !== id && mentor.mentor_capacity !== null) {
    const used = await Group.count({ where: { mentor_id:id, status: { [Op.ne]:'archived' } },transaction });
    if (used >= mentor.mentor_capacity) reject(409, 'Mentor capacity has been reached.');
  }
  await group.update({mentor_id:id}, {transaction});
}

const updateGroup = async (req, res, next) => {
  try {
    const group = await sequelize.transaction(async transaction => {
      const target = await lockedGroup({id:req.params.id},req.user,transaction);
      const { mentor_id,name,status } = req.body;
      if (req.user.role !== 'admin' && (target.mentor_id !== req.user.id || mentor_id !== undefined || status !== undefined)) reject(403, 'Administrator permission required.');
      if (target.status === 'archived' || status === 'archived') reject(409,'Use project archival for finalized records.');
      if (mentor_id) await assignMentor(target,mentor_id,req.user,transaction);
      return target.update({ ...(name && {name}), ...(status && {status}) },{transaction});
    });
    await createAuditLog({ userId: req.user.id, action: 'group.updated', entityType: 'group', entityId: group.id, ipAddress: req.ip });
    res.json(group);
  } catch (error) {
    next(error);
  }
};

/**
 * Invite a member to the group
 */
const inviteMember = async (req, res, next) => {
  try {
    const { student_id } = req.body;
    const group_id = req.params.id;

    const invite = await sequelize.transaction(async transaction => {
      const group = await lockedGroup({ id: group_id }, req.user, transaction);
      if (req.user.role !== 'admin' && !await GroupMember.findOne({
        where: { group_id, student_id: req.user.id, role_in_group: 'leader', status: 'accepted' }, transaction,
      })) reject(403, 'Only the leader can invite members.');
      return reserveMember(group, student_id, req.user, 'pending', transaction);
    });

    res.status(201).json({ message: 'Invitation sent', invite });
  } catch (error) {
    next(error);
  }
};

/**
 * Respond to an invitation
 */
const respondToInvite = async (req, res, next) => {
  try {
    const { status } = req.body; // 'accepted' or 'rejected'
    if (!['accepted', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

    const invite = await sequelize.transaction(async transaction => {
      const where = { id: req.params.invite_id, student_id: req.user.id };
      const invitation = await GroupMember.findOne({ where, transaction });
      if (!invitation) reject(404, 'Invitation not found.');
      const group = await lockedGroup({ id: invitation.group_id }, req.user, transaction);
      await invitation.reload({ transaction });
      if (invitation.status !== 'pending' || group.status !== 'forming') reject(409, 'Invitation is closed.');
      return invitation.update({ status }, { transaction });
    });
    res.json({ message: `Invitation ${status}`, invite });
  } catch (error) {
    next(error);
  }
};

/**
 * Lock group formation and request approval
 */
const lockGroup = async (req, res, next) => {
  try {
    const group_id = req.params.id;
    const group = await sequelize.transaction(async transaction => {
      const target = await lockedGroup({ id: group_id }, req.user, transaction);
      if (target.status !== 'forming') reject(409, 'Group is not forming.');
      if (req.user.role !== 'admin' && !await GroupMember.findOne({
        where: { group_id, student_id: req.user.id, role_in_group: 'leader', status: 'accepted' }, transaction,
      })) reject(403, 'Only the leader can lock the group.');
      const count = await GroupMember.count({ where: { group_id, status: 'accepted' }, transaction });
      if (count < target.min_members) reject(400, 'Group needs '+target.min_members+' accepted members.');
      await GroupMember.update({ status: 'rejected' }, { where: { group_id, status: 'pending' }, transaction });
      return target.update({ status: 'pending_approval' }, { transaction });
    });
    res.json({ message: 'Group locked and submitted for approval', group });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin assigns a mentor to the group
 */
const allocateMentor = async (req, res, next) => {
  try {
    const { mentor_id } = req.body;
    const group_id = req.params.id;

    const group = await sequelize.transaction(async transaction => {
      const target = await lockedGroup({ id: group_id }, req.user, transaction);
      if (target.status !== 'topics_submitted') reject(409, 'Group must submit proposals before allocation.');
      await assignMentor(target, mentor_id, req.user, transaction);
      return target;
    });
    await createAuditLog({ userId: req.user.id, action: 'group.mentor_allocated', entityType: 'group', entityId: group.id, metadata: { mentor_id }, ipAddress: req.ip });

    res.json({ message: 'Mentor allocated successfully', group });
  } catch (error) {
    next(error);
  }
};

module.exports = { createGroup, joinGroup, listGroups, getGroup, updateGroup, inviteMember, respondToInvite, lockGroup, allocateMentor };
