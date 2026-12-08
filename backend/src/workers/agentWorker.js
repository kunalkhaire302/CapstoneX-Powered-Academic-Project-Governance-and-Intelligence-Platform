require('dotenv').config();
const { Op } = require('sequelize');
const { sequelize, AgentRun, AgentTask } = require('../models');
const { executeRun, recordRunEvent } = require('../services/agentTeamService');
const logger = require('../utils/logger');

// PostgreSQL is the durable pending-work store. executeRun claims work with a
// conditional UPDATE + unique claim_token + lease expiration, preventing duplicate execution.
let stopping = false;
process.on('SIGTERM', () => { stopping = true; });
process.on('SIGINT', () => { stopping = true; });

async function recoverInterruptedRuns() {
  const timeout = Number(process.env.AGENT_TEAM_TIMEOUT_MS || 120000);
  const now = new Date();
  const fallbackStaleBefore = new Date(Date.now() - timeout * 2);

  await sequelize.transaction(async transaction => {
    const stale = await AgentRun.findAll({
      where: {
        status: 'running',
        [Op.or]: [
          { lease_expires_at: { [Op.lt]: now } },
          { lease_expires_at: null, started_at: { [Op.lt]: fallbackStaleBefore } },
        ],
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
      skipLocked: true,
    });
    for (const run of stale) {
      const tasks = await AgentTask.findAll({ where: { run_id: run.id }, transaction });
      const exhausted = tasks.some(task => task.attempt >= task.max_attempts);
      const nextStatus = exhausted ? 'failed' : 'queued';
      await run.update({
        status: nextStatus,
        current_stage: nextStatus,
        claim_token: null,
        lease_expires_at: null,
        error_message: exhausted
          ? 'Worker lease expired after maximum attempts.'
          : 'Worker lease expired; queued for recovery.',
      }, { transaction });
      await AgentTask.update(
        { status: exhausted ? 'failed' : 'queued' },
        { where: { run_id: run.id, status: { [Op.in]: ['working', 'queued'] } }, transaction },
      );
      await recordRunEvent(run.id, nextStatus, 'worker_recovery', exhausted ? 'Run failed after lease expiry.' : 'Run requeued after worker interruption.');
    }
  });
}

async function main() {
  if (!process.env.AI_INTERNAL_SECRET || !process.env.AI_SERVICE_URL) {
    throw new Error('AI service URL and internal secret are required');
  }
  await sequelize.authenticate();
  while (!stopping) {
    try {
      await require('../services/topicAnalysis').processTopic();
      await recoverInterruptedRuns();
      const runs = await AgentRun.findAll({
        where: { status: 'queued' },
        attributes: ['id'],
        order: [['created_at', 'ASC']],
        limit: 1,
      });
      if (runs.length) await executeRun(runs[0].id);
      else await new Promise(resolve => setTimeout(resolve, 2000));
    } catch (error) {
      logger.error(`Agent worker iteration failed: ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
  await sequelize.close();
}

if (require.main === module) {
  main().catch(error => {
    logger.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { recoverInterruptedRuns };
