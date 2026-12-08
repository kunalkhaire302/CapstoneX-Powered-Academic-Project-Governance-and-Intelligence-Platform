'use strict';

// One institution and three login accounts. Academic records are created by the visitor.
const bcrypt = require('bcryptjs');
const { sequelize, Institution, User } = require('../models');

async function provision() {
  if (process.env.CAPSTONEX_LOCAL_DEMO !== '1' || !/^demo_[a-f0-9]{12}$/.test(process.env.DB_NAME || '') ||
      process.env.DATABASE_URL || !process.env.DEMO_PASSWORD || process.env.DEMO_PASSWORD.length < 20) {
    throw new Error('An isolated demo database and a generated credential are required.');
  }
  const password_hash=await bcrypt.hash(process.env.DEMO_PASSWORD,12);
  await sequelize.transaction(async transaction=>{
    await sequelize.query("SELECT pg_advisory_xact_lock(hashtext('provision_local_demo'))",{transaction});
    if (await Institution.count({transaction}) || await User.count({transaction})) throw new Error('Demo database already initialized.');
    const institution=await Institution.create({name:'Portfolio workspace'},{transaction});
    await User.bulkCreate(['admin','mentor','student'].map(role=>({
      role,name:`Demo ${role}`,email:`${role}@example.org`,institution_id:institution.id,password_hash,
    })),{transaction});
  });
}
provision().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>sequelize.close());
