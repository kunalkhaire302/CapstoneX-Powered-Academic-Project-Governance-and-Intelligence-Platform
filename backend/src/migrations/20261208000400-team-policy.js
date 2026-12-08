'use strict';
module.exports={
  async up(q){
    await q.sequelize.transaction(transaction=>q.sequelize.query(`
      ALTER TABLE groups ADD COLUMN min_members integer NOT NULL DEFAULT 2;
      UPDATE groups SET min_members=1 WHERE max_members=1 AND status<>'archived';
      ALTER TABLE groups ADD CONSTRAINT valid_team_minimum CHECK(min_members BETWEEN 1 AND 10) ;
    `,{transaction}));
  },
  async down(q){await q.removeColumn('groups','min_members');},
};
