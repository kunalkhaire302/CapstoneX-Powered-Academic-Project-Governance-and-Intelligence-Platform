// Run on a dedicated loopback API with the production request limits enabled.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { Institution, User, Group, GroupMember } = require('../models');

async function mixedWorkload(api) {
  const password=randomUUID(), password_hash=await bcrypt.hash(password,10);
  const lanes=[];
  for(let i=0;i<3;i++){
    const institution=await Institution.create({name:'Load test '+randomUUID()});
    const actors={};
    for(const role of ['student','mentor','admin']){
      const email=randomUUID()+'@example.org';
      const user=await User.create({name:'Load test '+role,role,email,password_hash,institution_id:institution.id});
      const response=await fetch(api+'/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password})});
      assert.equal(response.status,200);
      actors[role]={id:user.id,token:(await response.json()).accessToken};
    }
    const group=await Group.create({name:'Load test group',status:'project_active',mentor_id:actors.mentor.id,institution_id:institution.id});
    await GroupMember.create({group_id:group.id,student_id:actors.student.id,status:'accepted',role_in_group:'leader'});
    for(const [role,actor] of Object.entries(actors)) lanes.push({role,actor,group});
  }
  const timings=[],statuses={};
  let writes=0;
  const start=performance.now();
  await Promise.all(lanes.map(async({role,actor,group})=>{
    async function request(method,path,expected,body){
      const before=performance.now();
      const response=await fetch(api+path,{method,headers:{Authorization:'Bearer '+actor.token,'content-type':'application/json'},
        body:body===undefined?undefined:JSON.stringify(body)});
      const data=await response.json();
      timings.push(performance.now()-before);
      statuses[response.status]=(statuses[response.status]||0)+1;
      assert.equal(response.status,expected,method+' '+path+' '+JSON.stringify(data.error));
      if(method!=='GET')writes++;
      return data;
    }
    for(let week=1;week<=12;week++){
      const group_id=group.id;
      const date=new Date(Date.now()+week*86400000).toISOString();
      if(role==='student'){
        const {logbook}=await request('POST','/logbooks',201,{group_id,week_number:week,title:'Weekly progress',content:'Document completed work and validation.'});
        await request('PUT','/logbooks/'+logbook.id+'/submit',200);
        await request('GET','/groups/'+group_id+'/workspace',200);
      }else if(role==='mentor'){
        await request('POST','/meetings',201,{group_id,title:'Mentor review',scheduled_at:date,duration_minutes:30});
        await request('GET','/logbooks?group_id='+group_id,200);
        await request('GET','/topics/review-inbox',200);
      }else{
        await request('PUT','/academic/groups/'+group_id+'/deadlines',200,{week_number:week,due_at:date});
        await request('GET','/analytics/system',200);
        await request('GET','/audit-logs',200);
      }
    }
  }));
  const seconds=(performance.now()-start)/1000;
  timings.sort((a,b)=>a-b);
  const percentile=p=>+timings[Math.ceil(p*timings.length)-1].toFixed(1);
  console.log(JSON.stringify({workload:'mixedAcademic',institutions:3,sessions:9,concurrency:9,requests:timings.length,writes,statuses,
    seconds:+seconds.toFixed(2),requestsPerSecond:+(timings.length/seconds).toFixed(1),p50ms:percentile(.5),p95ms:percentile(.95),p99ms:percentile(.99)}));
}

async function main() {
  if(process.env.NODE_ENV!=='test' || process.env.DB_HOST!=='localhost' ||
    !process.env.DB_NAME?.startsWith('gate_') || process.env.DATABASE_URL) throw Error('Disposable gate database required');
  const {sequelize}=require('../models');
  const server=require('node:http').createServer(require('../app'));
  try{
    await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'localhost',resolve));
    await mixedWorkload('http://localhost:'+server.address().port+'/api');
  }finally{
    server.closeAllConnections();await new Promise(resolve=>server.close(resolve));await sequelize.close();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
