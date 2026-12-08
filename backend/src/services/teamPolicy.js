const { Institution }=require('../models');
const defaults={minimum:2,default_capacity:4};
async function forInstitution(id,transaction){
  const institution=await Institution.findByPk(id,{attributes:['settings_json'],transaction});
  return institution?.settings_json?.team_policy || defaults;
}
module.exports={forInstitution};
