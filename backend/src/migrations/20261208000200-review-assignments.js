'use strict';

module.exports={
  async up(q){
    await q.sequelize.transaction(transaction=>q.sequelize.query(`
      CREATE TABLE review_assignments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), institution_id uuid NOT NULL,
        mentor_id uuid NOT NULL, unit_id uuid NOT NULL, unit_kind text NOT NULL,
        permission text NOT NULL DEFAULT 'topic.review' CHECK(permission='topic.review'),
        granted_by uuid NOT NULL REFERENCES users(id), granted_at timestamptz NOT NULL DEFAULT now(),
        FOREIGN KEY(institution_id,mentor_id) REFERENCES users(institution_id,id),
        FOREIGN KEY(institution_id,unit_id,unit_kind) REFERENCES academic_units(institution_id,id,kind),
        UNIQUE(institution_id,mentor_id,unit_id)
      );`,{transaction}));
  },
  async down(q){await q.dropTable('review_assignments');},
};
