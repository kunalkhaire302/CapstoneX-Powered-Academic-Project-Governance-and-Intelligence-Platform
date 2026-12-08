const { QueryTypes }=require('sequelize');
const { sequelize }=require('../models');
const { institutionScope }=require('../utils/authorization');

// Expand a campus, department, program, term or cohort grant into the cohorts it covers.
// Group and institution predicates are evaluated before any proposal text is selected.
const coverage=`WITH RECURSIVE granted(id) AS (
  SELECT unit_id FROM review_assignments WHERE institution_id=:institution AND mentor_id=:mentor
  UNION
  SELECT u.id FROM academic_units u JOIN granted p ON u.parent_id=p.id OR u.term_id=p.id
    WHERE u.institution_id=:institution
)`;
async function permitted(user,group,transaction){
  if(group.institution_id!==institutionScope(user).institution_id) return false;
  if(user.role==='admin' || group.mentor_id===user.id) return true;
  if(user.role!=='mentor' || !group.cohort_id) return false;
  // A grant revocation and a decision take the same mentor-row lock.
  await sequelize.query('SELECT id FROM users WHERE id=:id FOR UPDATE',{replacements:{id:user.id},transaction});
  const rows=await sequelize.query(coverage+' SELECT id FROM granted WHERE id=:cohort',{
    replacements:{institution:user.institution_id,mentor:user.id,cohort:group.cohort_id},transaction,type:QueryTypes.SELECT});
  return rows.length>0;
}
async function inbox(req,res,next){
  try {
    const {page,limit,offset}=require('../utils/pagination').parsePagination(req.query);
    const rows=await sequelize.query(coverage+`
      SELECT t.id,t.title,t.abstract,t.status,g.name AS group_name,count(*) OVER()::integer AS total
      FROM topics t JOIN groups g ON g.id=t.group_id
      WHERE g.institution_id=:institution AND g.status='topics_submitted' AND t.status IN ('submitted','pending')
        AND (:admin OR g.mentor_id=:mentor OR g.cohort_id IN (SELECT id FROM granted))
      ORDER BY t.submitted_at,t.id LIMIT :limit OFFSET :offset`,{
      replacements:{institution:institutionScope(req.user).institution_id,mentor:req.user.id,admin:req.user.role==='admin',limit,offset},
      type:QueryTypes.SELECT});
    res.json({data:rows,pagination:{page,hasNext:offset+rows.length<(rows[0]?.total||0)}});
  } catch(error){next(error);}
}
module.exports={permitted,inbox};
