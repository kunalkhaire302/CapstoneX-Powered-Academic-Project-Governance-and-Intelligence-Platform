'use strict';
module.exports={
  async up(q,S){await q.addColumn('users','bio',{type:S.TEXT});},
  async down(q){await q.removeColumn('users','bio');},
};
