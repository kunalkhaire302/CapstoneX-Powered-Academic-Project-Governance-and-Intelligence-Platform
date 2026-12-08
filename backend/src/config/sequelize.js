const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const { dialectOptions, databaseUrl } = require('./postgresTransport');

function configuration(defaultName) {
  const url=databaseUrl();
  return {
    ...(url ? {url} : {
      username:process.env.DB_USER || 'capstonex',
      password:process.env.DB_PASS || 'capstonex_pass',
      database:process.env.DB_NAME || defaultName,
      host:process.env.DB_HOST || 'localhost',port:Number(process.env.DB_PORT || 5432),
    }),
    dialect:'postgres',dialectOptions:dialectOptions(),logging:false,
  };
}
module.exports={development:configuration('capstonex_db'),test:configuration('capstonex_test'),production:configuration('capstonex_db')};
