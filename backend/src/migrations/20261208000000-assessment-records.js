'use strict';

module.exports = {
  async up(q) {
    await q.sequelize.transaction(transaction => q.sequelize.query(`
      CREATE TABLE assessment_rubrics (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        institution_id uuid NOT NULL REFERENCES institutions(id),
        name text NOT NULL, version integer NOT NULL CHECK(version>0),
        criteria jsonb NOT NULL CHECK(jsonb_typeof(criteria)='array' AND jsonb_array_length(criteria)>0),
        created_by uuid NOT NULL REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(institution_id,name,version)
      );
      ALTER TABLE evaluations ADD COLUMN rubric_id uuid REFERENCES assessment_rubrics(id),
        ADD COLUMN published_at timestamptz, ADD COLUMN published_by uuid REFERENCES users(id);
      -- Preserve visibility of completed legacy results.
      UPDATE evaluations SET published_at=coalesce(submitted_at,created_at) WHERE total_score IS NOT NULL;
      CREATE TABLE project_archives (
        group_id uuid PRIMARY KEY REFERENCES groups(id), archived_by uuid NOT NULL REFERENCES users(id),
        archived_at timestamptz NOT NULL DEFAULT now(), record jsonb NOT NULL
      );
      CREATE FUNCTION protect_academic_record() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF TG_TABLE_NAME='evaluations' THEN
          IF OLD.published_at IS NULL THEN
            IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
          END IF;
        END IF;
        RAISE EXCEPTION 'Finalized academic records are immutable' USING ERRCODE='23514';
      END $body$;
      CREATE TRIGGER published_evaluation BEFORE UPDATE OR DELETE ON evaluations FOR EACH ROW EXECUTE FUNCTION protect_academic_record();
      CREATE TRIGGER fixed_rubric BEFORE UPDATE OR DELETE ON assessment_rubrics FOR EACH ROW EXECUTE FUNCTION protect_academic_record();
      CREATE TRIGGER fixed_archive BEFORE UPDATE OR DELETE ON project_archives FOR EACH ROW EXECUTE FUNCTION protect_academic_record();
    `,{transaction}));
  },
  async down(q) {
    await q.sequelize.transaction(transaction => q.sequelize.query(`
      DROP TRIGGER published_evaluation ON evaluations;
      DROP TABLE project_archives;
      ALTER TABLE evaluations DROP COLUMN published_at,DROP COLUMN published_by,DROP COLUMN rubric_id;
      DROP TABLE assessment_rubrics;
      DROP FUNCTION protect_academic_record();
    `,{transaction}));
  },
};
