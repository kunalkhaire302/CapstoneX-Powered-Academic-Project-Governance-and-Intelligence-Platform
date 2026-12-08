'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const tableDesc = await queryInterface.describeTable('agent_runs');
    const addColIfMissing = async (table, col, spec) => {
      const desc = table === 'agent_runs' ? tableDesc : await queryInterface.describeTable(table);
      if (!desc[col]) {
        await queryInterface.addColumn(table, col, spec);
      }
    };

    await addColIfMissing('agent_runs', 'idempotency_key', { type: Sequelize.STRING(120), allowNull: true });
    await addColIfMissing('agent_runs', 'claim_token', { type: Sequelize.UUID, allowNull: true });
    await addColIfMissing('agent_runs', 'lease_expires_at', { type: Sequelize.DATE, allowNull: true });
    await addColIfMissing('agent_runs', 'heartbeat_at', { type: Sequelize.DATE, allowNull: true });
    await addColIfMissing('agent_runs', 'context_version', { type: Sequelize.STRING(64), allowNull: true });
    await addColIfMissing('agent_runs', 'context_snapshot_json', { type: Sequelize.JSONB, allowNull: false, defaultValue: {} });
    await addColIfMissing('agent_runs', 'execution_plan_json', { type: Sequelize.JSONB, allowNull: false, defaultValue: {} });
    await addColIfMissing('agent_runs', 'current_stage', { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'queued' });
    await addColIfMissing('agent_runs', 'model_mode', { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'unknown' });

    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS agent_runs_group_idempotency_uq ON agent_runs (group_id, idempotency_key) WHERE idempotency_key IS NOT NULL;'
    );
    await queryInterface.sequelize.query(
      'CREATE INDEX IF NOT EXISTS agent_runs_lease_idx ON agent_runs (status, lease_expires_at);'
    );

    await queryInterface.createTable('agent_execution_events', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      run_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'agent_runs', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      stage: { type: Sequelize.STRING(80), allowNull: false },
      agent_key: { type: Sequelize.STRING(80), allowNull: true },
      event_type: { type: Sequelize.STRING(60), allowNull: false },
      message: { type: Sequelize.TEXT, allowNull: false },
      metadata_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('agent_execution_events', ['run_id', 'created_at']);

    await queryInterface.createTable('ai_conversations', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      group_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'groups', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      user_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      institution_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'institutions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      title: { type: Sequelize.STRING(255), allowNull: false },
      last_workflow: { type: Sequelize.STRING(100), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('ai_conversations', ['group_id', 'user_id', 'updated_at']);

    await queryInterface.createTable('ai_conversation_messages', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      conversation_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'ai_conversations', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      role: { type: Sequelize.STRING(20), allowNull: false },
      content: { type: Sequelize.TEXT, allowNull: false },
      structured_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      run_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'agent_runs', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('ai_conversation_messages', ['conversation_id', 'created_at']);

    await queryInterface.createTable('ai_action_proposals', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      run_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'agent_runs', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      group_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'groups', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      institution_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'institutions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      created_by: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      assigned_to: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      title: { type: Sequelize.STRING(300), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: false },
      reason: { type: Sequelize.TEXT, allowNull: false },
      priority: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'medium' },
      action_type: { type: Sequelize.STRING(80), allowNull: false, defaultValue: 'recommendation' },
      payload_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      evidence_ids: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
      responsible_role: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'student' },
      expected_outcome: { type: Sequelize.TEXT, allowNull: true },
      suggested_deadline: { type: Sequelize.DATE, allowNull: true },
      requires_approval: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      status: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'pending' },
      context_version: { type: Sequelize.STRING(64), allowNull: true },
      dedupe_key: { type: Sequelize.STRING(120), allowNull: true },
      approved_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      approved_at: { type: Sequelize.DATE, allowNull: true },
      dismiss_reason: { type: Sequelize.TEXT, allowNull: true },
      executed_result_json: { type: Sequelize.JSONB, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('ai_action_proposals', ['group_id', 'status', 'created_at']);
    await queryInterface.sequelize.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS ai_action_proposals_active_dedupe_uq ON ai_action_proposals (group_id, dedupe_key) WHERE dedupe_key IS NOT NULL AND status IN (\'pending\', \'awaiting_approval\', \'in_progress\');'
    );

    await queryInterface.createTable('project_intelligence_memory', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      group_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'groups', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      institution_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'institutions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      memory_type: { type: Sequelize.STRING(40), allowNull: false },
      title: { type: Sequelize.STRING(300), allowNull: false },
      content: { type: Sequelize.TEXT, allowNull: false },
      source_run_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'agent_runs', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      evidence_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      created_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      updated_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('project_intelligence_memory', ['group_id', 'is_active', 'created_at']);

    await queryInterface.createTable('ai_tool_executions', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      run_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'agent_runs', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      group_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'groups', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      user_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      tool_name: { type: Sequelize.STRING(100), allowNull: false },
      side_effect: { type: Sequelize.STRING(20), allowNull: false },
      status: { type: Sequelize.STRING(30), allowNull: false },
      input_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      output_summary_json: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
      latency_ms: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('ai_tool_executions', ['group_id', 'created_at']);
    await queryInterface.addIndex('ai_tool_executions', ['run_id', 'created_at']);

    await queryInterface.createTable('ai_proactive_alerts', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      group_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'groups', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      institution_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'institutions', key: 'id' }, onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      alert_key: { type: Sequelize.STRING(120), allowNull: false },
      category: { type: Sequelize.STRING(60), allowNull: false },
      severity: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'warning' },
      title: { type: Sequelize.STRING(300), allowNull: false },
      detail: { type: Sequelize.TEXT, allowNull: false },
      recommended_action: { type: Sequelize.TEXT, allowNull: true },
      status: { type: Sequelize.STRING(30), allowNull: false, defaultValue: 'open' },
      cooldown_until: { type: Sequelize.DATE, allowNull: true },
      acknowledged_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL', onUpdate: 'CASCADE' },
      acknowledged_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('ai_proactive_alerts', ['group_id', 'alert_key'], { unique: true });
    await queryInterface.addIndex('ai_proactive_alerts', ['group_id', 'status']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ai_proactive_alerts');
    await queryInterface.dropTable('ai_tool_executions');
    await queryInterface.dropTable('project_intelligence_memory');
    await queryInterface.dropTable('ai_action_proposals');
    await queryInterface.dropTable('ai_conversation_messages');
    await queryInterface.dropTable('ai_conversations');
    await queryInterface.dropTable('agent_execution_events');
    for (const col of [
      'idempotency_key', 'claim_token', 'lease_expires_at', 'heartbeat_at',
      'context_version', 'context_snapshot_json', 'execution_plan_json',
      'current_stage', 'model_mode',
    ]) {
      await queryInterface.removeColumn('agent_runs', col).catch(() => {});
    }
  },
};
