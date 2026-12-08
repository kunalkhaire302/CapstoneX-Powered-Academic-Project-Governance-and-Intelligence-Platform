const { randomUUID } = require('crypto');
const axios = require('axios');
const { Op } = require('sequelize');
const { sequelize, Topic } = require('../models');
const logger = require('../utils/logger');

const maxAttempts = 3;
const timeout = 10000;

async function processTopic() {
  const url = process.env.AI_MODEL_SERVICE_URL || process.env.AI_SERVICE_URL;
  if (!url || !process.env.AI_INTERNAL_SECRET) return false;
  const job = await sequelize.transaction(async transaction => {
    const topic = await Topic.findOne({
      where: { analysis_state: { [Op.in]: ['queued','running'] }, analysis_due: { [Op.lte]: new Date() } },
      order: [['analysis_due','ASC']], transaction, lock: transaction.LOCK.UPDATE, skipLocked: true,
    });
    if (!topic) return null;
    if (topic.analysis_attempt >= maxAttempts) {
      await topic.update({ analysis_state: 'failed', analysis_claim: null }, { transaction });
      return null;
    }
    return topic.update({ analysis_state: 'running', analysis_claim: randomUUID(),
      analysis_attempt: topic.analysis_attempt + 1, analysis_due: new Date(Date.now() + timeout * 3) }, { transaction });
  });
  if (!job) return false;
  const where = { id: job.id, analysis_claim: job.analysis_claim };
  let changes;
  try {
    const { data } = await axios.post(`${url}/api/ai/problem/analyze`, {
      title: job.title, problem_statement: job.abstract, description: job.abstract,
      domain: (job.domain_tags || []).join(', '), tech_stack: job.technology_tags || [],
    }, { timeout, headers: { 'X-Internal-Token': process.env.AI_INTERNAL_SECRET } });
    if (!data.model_version || !['overall','impact','feasibility','uniqueness'].every(k =>
      Number.isFinite(data.scores?.[k]) && data.scores[k] >= 0 && data.scores[k] <= 100)) throw new Error('Invalid analysis response');
    changes = { analysis_state: 'complete', ai_scores: data.scores, ai_suggestions: data.ai_suggestions,
      analysis_evidence: { model_version: data.model_version, similar_projects: data.similar_projects, warnings: data.warnings } };
  } catch (error) {
    logger.warn('Topic analysis attempt failed', { topicId: job.id, attempt: job.analysis_attempt, code: error.code });
    changes = { analysis_state: job.analysis_attempt >= maxAttempts ? 'failed' : 'queued',
      analysis_due: new Date(Date.now() + 1000 * 2 ** job.analysis_attempt) };
  }
  await Topic.update({ ...changes, analysis_claim: null }, { where });
  return true;
}

function startTopicWorker() {
  async function poll() {
    try { await processTopic(); } catch (error) { logger.error('Topic worker iteration failed', { message: error.message }); }
    setTimeout(poll, 2000).unref();
  }
  void poll();
}
module.exports = { processTopic, startTopicWorker };
