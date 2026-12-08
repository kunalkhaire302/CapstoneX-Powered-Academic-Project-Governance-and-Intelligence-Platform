'use strict';

module.exports = {
  async up(q) {
    await q.sequelize.query(`CREATE TABLE enrollment_invitations (
      institution_id uuid NOT NULL REFERENCES institutions(id), email text NOT NULL,
      token_hash char(64) UNIQUE NOT NULL, expires_at timestamptz NOT NULL,
      issued_by uuid NOT NULL, PRIMARY KEY(institution_id,email),
      FOREIGN KEY(institution_id,issued_by) REFERENCES users(institution_id,id)
    )`);
  },
  async down(q) { await q.dropTable('enrollment_invitations'); },
};
