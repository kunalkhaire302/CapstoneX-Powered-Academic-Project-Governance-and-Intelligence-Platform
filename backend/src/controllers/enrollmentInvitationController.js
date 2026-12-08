const { createHash, randomBytes } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const { sequelize, User, GroupMember } = require('../models');
const { institutionScope } = require('../utils/authorization');
const { createAuditLog } = require('../utils/auditLog');

const digest = value => createHash('sha256').update(value).digest('hex');

async function issue(req,res,next) {
  try {
    const code = randomBytes(32).toString('hex');
    await sequelize.query(`INSERT INTO enrollment_invitations(institution_id,email,token_hash,expires_at,issued_by)
      VALUES (:institution,:email,:hash,now()+interval '24 hours',:actor)
      ON CONFLICT(institution_id,email) DO UPDATE SET token_hash=excluded.token_hash,
      expires_at=excluded.expires_at,issued_by=excluded.issued_by`,{replacements:{
      institution:institutionScope(req.user).institution_id,email:req.body.email,hash:digest(code),actor:req.user.id,
    }});
    res.status(201).json({code});
  } catch(error){next(error);}
}

async function redeem(req,res,next) {
  try {
    await sequelize.transaction(async transaction=>{
      const student=await User.findByPk(req.user.id,{transaction,lock:transaction.LOCK.UPDATE});
      if(student.institution_id || student.role!=='student') throw Object.assign(new Error('Account already assigned or ineligible.'),{statusCode:409});
      if(await GroupMember.count({where:{student_id:student.id},transaction})) {
        throw Object.assign(new Error('Existing academic records require registrar reconciliation.'),{statusCode:409});
      }
      const [invitation]=await sequelize.query(`DELETE FROM enrollment_invitations
        WHERE token_hash=:hash AND email=:email AND expires_at>now() RETURNING institution_id`,{
        replacements:{hash:digest(req.body.code),email:student.email.toLowerCase()},transaction,type:QueryTypes.SELECT,
      });
      if(!invitation) throw Object.assign(new Error('Invitation unavailable for this account.'),{statusCode:400});
      await student.update({institution_id:invitation.institution_id,session_version:student.session_version+1,
        sessions_revoked_at:new Date()},{transaction});
      await createAuditLog({transaction,userId:student.id,action:'institution.joined',entityType:'institution',entityId:invitation.institution_id});
    });
    res.sendStatus(204);
  } catch(error){next(error);}
}
module.exports={issue,redeem};
