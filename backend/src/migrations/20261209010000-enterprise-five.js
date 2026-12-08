'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const addColIfMissing = async (table, col, spec) => {
      const desc = await queryInterface.describeTable(table);
      if (!desc[col]) {
        await queryInterface.addColumn(table, col, spec);
      }
    };

    // 1. AuditLog institutional scope + structured outcome/category/request tracking
    await addColIfMissing('audit_logs', 'institution_id', {
      type: Sequelize.UUID,
      allowNull: true,
      references: { model: 'institutions', key: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    });
    await addColIfMissing('audit_logs', 'outcome', { type: Sequelize.STRING(30), allowNull: true, defaultValue: 'success' });
    await addColIfMissing('audit_logs', 'category', { type: Sequelize.STRING(40), allowNull: true, defaultValue: 'admin_action' });
    await addColIfMissing('audit_logs', 'request_id', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.sequelize.query(
      'CREATE INDEX IF NOT EXISTS audit_logs_inst_created_idx ON audit_logs (institution_id, created_at DESC);'
    );

    // 2. RiskScore structured explainability fields
    await addColIfMissing('risk_scores', 'assessment_method', { type: Sequelize.STRING(40), allowNull: true, defaultValue: 'deterministic_indicators' });
    await addColIfMissing('risk_scores', 'score_semantics', { type: Sequelize.STRING(80), allowNull: true, defaultValue: 'adverse_outcome_probability' });
    await addColIfMissing('risk_scores', 'model_version', { type: Sequelize.STRING(60), allowNull: true });
    await addColIfMissing('risk_scores', 'context_version', { type: Sequelize.STRING(64), allowNull: true });
    await addColIfMissing('risk_scores', 'summary', { type: Sequelize.TEXT, allowNull: true });
    await addColIfMissing('risk_scores', 'contributing_factors_json', { type: Sequelize.JSONB, allowNull: false, defaultValue: [] });
    await addColIfMissing('risk_scores', 'missing_information_json', { type: Sequelize.JSONB, allowNull: false, defaultValue: [] });

    // 3. Risk Interventions (decoupled from RiskScore predictions)
    await queryInterface.createTable('risk_interventions', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      group_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'groups', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      institution_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'institutions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      risk_score_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'risk_scores', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      created_by: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      assigned_to: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'open' },
      priority: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'high' },
      title: { type: Sequelize.STRING(300), allowNull: false },
      notes: { type: Sequelize.TEXT, allowNull: true },
      follow_up_date: { type: Sequelize.DATE, allowNull: true },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      outcome_notes: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('risk_interventions', ['institution_id', 'status', 'created_at']);
    await queryInterface.addIndex('risk_interventions', ['group_id', 'status']);

    // 4. Team Formation Drafts & Allocation History
    await queryInterface.createTable('team_formation_drafts', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      institution_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'institutions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      created_by: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      title: { type: Sequelize.STRING(255), allowNull: false },
      academic_term_id: { type: Sequelize.UUID, allowNull: true },
      status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'draft' },
      algorithm: { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'deterministic_skill_balance' },
      policy_snapshot_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      config_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      teams_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
      unassigned_ids_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
      validation_summary_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      idempotency_key: { type: Sequelize.STRING(120), allowNull: true },
      finalized_group_ids: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
      finalized_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      finalized_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS team_formation_drafts_inst_idemp_uq ON team_formation_drafts (institution_id, idempotency_key) WHERE idempotency_key IS NOT NULL;'
    );
    await queryInterface.addIndex('team_formation_drafts', ['institution_id', 'status', 'updated_at']);

    // 5. Recommendation History payload snapshots for version diff comparison
    await addColIfMissing('recommendation_history', 'payload_snapshot', { type: Sequelize.JSONB, allowNull: false, defaultValue: {} });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('team_formation_drafts').catch(() => {});
    await queryInterface.dropTable('risk_interventions').catch(() => {});
  },
};
