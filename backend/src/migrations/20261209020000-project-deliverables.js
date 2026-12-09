'use strict';
module.exports = {
  async up(q) {
    await q.sequelize.query(`CREATE TABLE project_deliverables (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), group_id uuid NOT NULL REFERENCES groups(id),
      title varchar(200) NOT NULL, due_at timestamptz NOT NULL, document_text text NOT NULL DEFAULT '',
      completed_at timestamptz, evidence text, CHECK(completed_at IS NULL OR length(trim(evidence))>0 AND evidence IS NOT NULL)
    ); CREATE INDEX project_deliverables_schedule ON project_deliverables(group_id,due_at);
    CREATE TRIGGER open_project BEFORE INSERT OR UPDATE OR DELETE ON project_deliverables
      FOR EACH ROW EXECUTE FUNCTION check_open_group();`);
  },
  async down(q) {
    await q.dropTable('project_deliverables');
  },
};
