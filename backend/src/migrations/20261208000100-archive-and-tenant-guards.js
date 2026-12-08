'use strict';

const children = ['group_members','logbooks','evaluations','meetings','logbook_deadlines','topics'];

module.exports = {
  async up(q) {
    await q.sequelize.transaction(async transaction => {
      await q.sequelize.query(`
        CREATE FUNCTION check_open_group() RETURNS trigger LANGUAGE plpgsql AS $body$
        DECLARE target uuid; closed boolean;
        BEGIN
          IF TG_OP='DELETE' THEN target=OLD.group_id; ELSE target=NEW.group_id; END IF;
          SELECT status='archived' INTO closed FROM groups WHERE id=target FOR SHARE;
          IF closed THEN RAISE EXCEPTION 'Archived project' USING ERRCODE='23514'; END IF;
          IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
        END $body$;
        CREATE FUNCTION check_group_owner() RETURNS trigger LANGUAGE plpgsql AS $body$
        BEGIN
          IF TG_OP='UPDATE' AND OLD.status='archived' THEN RAISE EXCEPTION 'Archived project' USING ERRCODE='23514'; END IF;
          IF NEW.mentor_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id=NEW.mentor_id
            AND u.institution_id IS NOT DISTINCT FROM NEW.institution_id AND u.role='mentor') THEN
            RAISE EXCEPTION 'Mentor and institution must agree' USING ERRCODE='23514';
          END IF;
          RETURN NEW;
        END $body$;
        CREATE TRIGGER group_owner BEFORE INSERT OR UPDATE ON groups FOR EACH ROW EXECUTE FUNCTION check_group_owner();
      `, {transaction});
      for (const name of children) {
        // Background inference may finish after archival. It can update only its own analysis fields.
        const events=name==='topics' ? 'INSERT OR DELETE OR UPDATE OF group_id,status,title,abstract,rejection_reason,approved_by' : 'INSERT OR UPDATE OR DELETE';
        await q.sequelize.query(`CREATE TRIGGER open_project BEFORE ${events} ON ${name} FOR EACH ROW EXECUTE FUNCTION check_open_group()`,{transaction});
      }
    });
  },
  async down(q) {
    await q.sequelize.transaction(async transaction=>{
      for(const name of children) await q.sequelize.query(`DROP TRIGGER open_project ON ${name}`,{transaction});
      await q.sequelize.query('DROP TRIGGER group_owner ON groups; DROP FUNCTION check_group_owner(); DROP FUNCTION check_open_group();',{transaction});
    });
  },
};
