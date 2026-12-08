'use strict';

module.exports = {
  async up(q, S) {
    await q.sequelize.transaction(async transaction => {
      const columns = {
        analysis_state: { type: S.STRING(20) },
        analysis_attempt: { type: S.INTEGER, allowNull: false, defaultValue: 0 },
        analysis_due: { type: S.DATE, defaultValue: S.literal('CURRENT_TIMESTAMP') },
        analysis_claim: { type: S.UUID },
        analysis_evidence: { type: S.JSONB },
      };
      for (const [name, definition] of Object.entries(columns)) await q.addColumn('topics', name, definition, { transaction });
      await q.sequelize.query("CREATE INDEX topics_analysis_due ON topics (analysis_due) WHERE analysis_state IN ('queued','running')", { transaction });
    });
  },
  async down(q) {
    await q.sequelize.transaction(async transaction => {
      for (const name of ['analysis_state','analysis_attempt','analysis_due','analysis_claim','analysis_evidence']) {
        await q.removeColumn('topics',name,{ transaction });
      }
    });
  },
};
