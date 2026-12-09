const { Sequelize } = require('sequelize');

const isTest = process.env.NODE_ENV === 'test';
const isProduction = process.env.NODE_ENV === 'production';
const { dialectOptions, databaseUrl } = require('./postgresTransport');
const sqlLogging = isTest || isProduction ? false : (msg) => console.log(`[SQL] ${msg}`);

// Support DATABASE_URL (Neon, Render, Railway, etc.) or individual vars
const sequelize = process.env.DATABASE_URL
  ? new Sequelize(databaseUrl(), {
      dialect: 'postgres',
      logging: sqlLogging,
      dialectOptions: dialectOptions(),
      pool: { max: 10, min: 2, acquire: 30000, idle: 10000 },
      define: { timestamps: true, underscored: true, freezeTableName: true },
    })
  : new Sequelize(
      process.env.DB_NAME || 'capstonex_db',
      process.env.DB_USER || 'capstonex',
      process.env.DB_PASS || 'capstonex_pass',
      {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        dialect: 'postgres',
        logging: sqlLogging,
        dialectOptions: dialectOptions(),
        pool: { max: process.env.CAPSTONEX_SANDBOX === '1' ? 8 : 20, min: process.env.CAPSTONEX_SANDBOX === '1' ? 0 : 5, acquire: 30000, idle: 10000 },
        define: { timestamps: true, underscored: true, freezeTableName: true },
      }
    );

module.exports = { sequelize, Sequelize };
