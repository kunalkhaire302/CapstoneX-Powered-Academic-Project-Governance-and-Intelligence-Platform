const { institutionScope } = require('../utils/authorization');
const { sequelize, User, Group, GroupMember, Topic, Logbook, Evaluation } = require('../models');
const { Op } = require('sequelize');

const getSystemAnalytics = async (req, res, next) => {
  try {
    const scope = institutionScope(req.user);
    const children = { include: [{ model: Group, attributes: [], where: scope }] };
    const [totalUsers, totalGroups, totalTopics, totalLogbooks, totalEvaluations] = await Promise.all([
      User.count({ where: { ...scope, is_active: true } }),
      Group.count({ where: scope }),
      Topic.count(children),
      Logbook.count(children),
      Evaluation.count(children),
    ]);

    const usersByRole = await User.findAll({
      attributes: ['role', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
      where: { ...scope, is_active: true }, group: ['role'], raw: true,
    });

    const groupsByStatus = await Group.findAll({
      attributes: ['status', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
      where: scope, group: ['status'], raw: true,
    });

    const topicsByStatus = await Topic.findAll({
      attributes: ['status', [sequelize.fn('COUNT', sequelize.col('topics.id')), 'count']],
      ...children, group: ['topics.status'], raw: true,
    });

    // Submission rate last 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentSubmissions = await Logbook.count({
      ...children, where: { submitted_at: { [Op.gte]: sevenDaysAgo } },
    });

    // Evaluations completed this month
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const monthlyEvaluations = await Evaluation.count({
      ...children, where: { submitted_at: { [Op.gte]: startOfMonth } },
    });

    res.json({
      overview: { totalUsers, totalGroups, totalTopics, totalLogbooks, totalEvaluations },
      usersByRole, groupsByStatus, topicsByStatus,
      recentActivity: { submissionsLast7Days: recentSubmissions, evaluationsThisMonth: monthlyEvaluations },
    });
  } catch (error) { next(error); }
};

const getDepartmentAnalytics = async (req, res, next) => {
  try {
    const department = req.query.department || req.user.department;
    const groups = await Group.findAll({
      where: { ...institutionScope(req.user), ...(department && { department }), ...(req.user.role === 'mentor' && { mentor_id: req.user.id }) },
      include: [
        { model: Topic, as: 'topics', attributes: ['id', 'status'] },
        { model: GroupMember, as: 'members', attributes: ['id'] },
      ],
    });

    const stats = {
      totalGroups: groups.length,
      byStatus: { not_started: 0, in_progress: 0, submitted: 0, evaluated: 0 },
      topicsApproved: 0, topicsPending: 0,
      avgGroupSize: 0,
    };

    let totalMembers = 0;
    groups.forEach(g => {
      stats.byStatus[g.status] = (stats.byStatus[g.status] || 0) + 1;
      const selected = g.topics.find(t => t.id === g.topic_id);
      if (selected) {
        if (selected.status === 'approved') stats.topicsApproved++;
        else stats.topicsPending++;
      }
      totalMembers += g.members ? g.members.length : 0;
    });
    stats.avgGroupSize = groups.length ? (totalMembers / groups.length).toFixed(1) : 0;

    res.json({ department, stats });
  } catch (error) { next(error); }
};

module.exports = { getSystemAnalytics, getDepartmentAnalytics };
