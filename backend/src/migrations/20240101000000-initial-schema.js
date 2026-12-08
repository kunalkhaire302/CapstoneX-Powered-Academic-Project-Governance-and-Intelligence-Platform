'use strict';

const fs = require('fs');
const path = require('path');
const ddl = fs.readFileSync(path.join(__dirname, 'sql', 'initial-schema.sql'), 'utf8');

module.exports = {
  async up(queryInterface) {
    const tables = await queryInterface.showAllTables();
    // Installations created with the original bootstrap already own these tables.
    // Reject a partial legacy schema before recording the migration as applied.
    const definitions = [...ddl.matchAll(/CREATE TABLE "(\w+)" \(([\s\S]*?)\);/g)];
    if (definitions.some(([, name]) => tables.includes(name))) {
      for (const [, name, body] of definitions) {
        const existing = await queryInterface.describeTable(name);
        for (const [, column] of body.matchAll(/^ {2}"(\w+)"/gm)) {
          if (!existing[column]) throw new Error(`Incomplete legacy schema: ${name}.${column}`);
        }
      }
      return;
    }
    await queryInterface.sequelize.transaction(transaction =>
      queryInterface.sequelize.query(ddl, { transaction }));
  },

  async down() {
    throw new Error('The shared baseline is irreversible. Restore the pre-migration backup.');
  },
};
