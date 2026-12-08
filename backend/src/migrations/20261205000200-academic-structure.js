'use strict';

module.exports = {
  async up(q) {
    await q.sequelize.transaction(transaction => q.sequelize.query(`
      CREATE TABLE academic_units (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        institution_id uuid NOT NULL REFERENCES institutions(id),
        kind text NOT NULL CHECK (kind IN ('campus','department','program','term','cohort')),
        name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 160),
        parent_id uuid, parent_kind text,
        term_id uuid, term_kind text GENERATED ALWAYS AS ('term'::text) STORED,
        UNIQUE (institution_id, id, kind),
        FOREIGN KEY (institution_id,parent_id,parent_kind) REFERENCES academic_units(institution_id,id,kind),
        FOREIGN KEY (institution_id,term_id,term_kind) REFERENCES academic_units(institution_id,id,kind),
        CHECK ((kind IN ('campus','term') AND parent_id IS NULL AND parent_kind IS NULL) OR
          (parent_id IS NOT NULL AND parent_kind IS NOT NULL AND
           (kind,parent_kind) IN (('department','campus'),('program','department'),('cohort','program')))),
        CHECK ((kind = 'cohort') = (term_id IS NOT NULL))
      );
      CREATE UNIQUE INDEX academic_unit_name ON academic_units(institution_id,kind,
        coalesce(parent_id,'00000000-0000-0000-0000-000000000000'::uuid),
        coalesce(term_id,'00000000-0000-0000-0000-000000000000'::uuid),lower(name));
      ALTER TABLE users ADD UNIQUE (institution_id,id);
      CREATE TABLE cohort_enrollments (
        institution_id uuid NOT NULL, student_id uuid PRIMARY KEY, cohort_id uuid NOT NULL,
        kind text GENERATED ALWAYS AS ('cohort'::text) STORED,
        enrolled_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY (institution_id,student_id) REFERENCES users(institution_id,id),
        FOREIGN KEY (institution_id,cohort_id,kind) REFERENCES academic_units(institution_id,id,kind)
      );
      ALTER TABLE groups ADD COLUMN cohort_id uuid, ADD COLUMN cohort_kind text GENERATED ALWAYS AS ('cohort'::text) STORED,
        ADD FOREIGN KEY (institution_id,cohort_id,cohort_kind) REFERENCES academic_units(institution_id,id,kind),
        ADD CHECK (cohort_id IS NULL OR institution_id IS NOT NULL);
      CREATE TABLE logbook_deadlines (
        group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
        week_number integer NOT NULL CHECK (week_number BETWEEN 1 AND 20), due_at timestamptz NOT NULL,
        PRIMARY KEY(group_id,week_number)
      );
      ALTER TABLE users ADD COLUMN mentor_capacity integer CHECK (mentor_capacity >= 0);
      ALTER TABLE evaluations ADD CONSTRAINT evaluation_score_range
        CHECK (max_score > 0 AND total_score BETWEEN 0 AND max_score) NOT VALID;
      CREATE FUNCTION validate_group_participant() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF EXISTS (SELECT 1 FROM groups g JOIN users u ON u.id=NEW.student_id
          WHERE g.id=NEW.group_id AND g.institution_id IS DISTINCT FROM u.institution_id) THEN
          RAISE EXCEPTION 'Member and group must belong to the same institution' USING ERRCODE='23514';
        END IF;
        RETURN NEW;
      END $body$;
      CREATE TRIGGER group_member_institution BEFORE INSERT OR UPDATE OF group_id,student_id
        ON group_members FOR EACH ROW EXECUTE FUNCTION validate_group_participant();
    `, { transaction }));
  },
  async down(q) {
    await q.sequelize.transaction(transaction => q.sequelize.query(`
      DROP TRIGGER group_member_institution ON group_members;
      DROP FUNCTION validate_group_participant();
      ALTER TABLE evaluations DROP CONSTRAINT evaluation_score_range;
      ALTER TABLE users DROP COLUMN mentor_capacity;
      DROP TABLE logbook_deadlines;
      ALTER TABLE groups DROP COLUMN cohort_kind, DROP COLUMN cohort_id;
      DROP TABLE cohort_enrollments;
      ALTER TABLE users DROP CONSTRAINT users_institution_id_id_key;
      DROP TABLE academic_units;
    `, { transaction }));
  },
};
