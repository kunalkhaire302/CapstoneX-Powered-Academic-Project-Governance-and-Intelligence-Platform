'use strict';

const { execFileSync } = require('child_process');
const path = require('path');
const { sequelize, User } = require('../models');
const demoSeeder = require('../seeders/20240101000001-demo-data');

async function bootstrap() {
  const cli = require.resolve('sequelize-cli/lib/sequelize');
  execFileSync(process.execPath, [cli, 'db:migrate'], { cwd: path.resolve(__dirname, '../..'), stdio: 'inherit' });
  if (process.env.CAPSTONEX_BOOTSTRAP_DEMO === 'true' && !await User.count()) {
    await demoSeeder.up(sequelize.getQueryInterface());
  }
}

bootstrap().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => sequelize.close());
