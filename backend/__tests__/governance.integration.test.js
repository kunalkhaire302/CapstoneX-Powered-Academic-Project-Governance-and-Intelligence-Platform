// Set GOVERNANCE_TEST_DB only for a disposable, migrated PostgreSQL database.
// Fixtures are namespaced per run. The suite never drops or truncates tables.
jest.setTimeout(45000);
const run = process.env.GOVERNANCE_TEST_DB === '1' ? describe : describe.skip;
run('academic governance with PostgreSQL and signed sessions', () => {
  let app, models, http, issue;
  let admin, otherAdmin, mentor, leader, peers, outsider, group, otherGroup, topics;
  const { randomUUID } = require('crypto');
  const tag = randomUUID();
  const api = (method, path, user) => http(app)[method](`/api${path}`).set('Authorization', `Bearer ${issue(user)}`);
  beforeAll(async () => {
    if (!process.env.DB_NAME?.startsWith('gate_') || process.env.DATABASE_URL || process.env.NODE_ENV !== 'test') {
      throw new Error('Use an isolated gate_ database with individual test connection settings');
    }
    app = require('../src/app');
    models = require('../src/models');
    http = require('supertest');
    issue = require('../src/utils/jwt').generateAccessToken;
    const a = await models.Institution.create({ name: `A-${tag}` });
    const b = await models.Institution.create({ name: `B-${tag}` });
    const make = (name, role, tenant) => models.User.create({
      name, email: `${name}-${tag}@example.test`, role, institution_id: tenant.id,
    });
    [admin, otherAdmin, mentor, leader, outsider, ...peers] = await Promise.all([
      make('admin','admin',a), make('adminB','admin',b), make('mentor','mentor',a),
      make('leader','student',a), make('outside','student',b), make('peer1','student',a), make('peer2','student',a),
    ]);
    otherGroup = await models.Group.create({ name: 'Private group B', institution_id: b.id });
  });
  afterAll(async () => { if (models) await models.sequelize.close(); });

  test('one active membership and two seats hold under concurrent creation and joins', async () => {
    const create = () => api('post','/groups',leader).send({ name: 'Concurrency group', max_members: 2 });
    const results = await Promise.all([create(), create()]);
    expect(results.map(r => r.status).sort()).toEqual([201,409]);
    group = results.find(r => r.status === 201).body.group;
    expect((await api('post','/groups/join',outsider).send({ join_code: group.join_code })).status).toBe(404);
    const joins = await Promise.all(peers.map(p => api('post','/groups/join',p).send({ join_code: group.join_code })));
    expect(joins.map(r => r.status).sort()).toEqual([200,409]);
    expect(await models.GroupMember.count({ where: { group_id: group.id, status: 'accepted' } })).toBe(2);
    expect((await api('post',`/groups/${group.id}/lock`,leader)).status).toBe(200);
  });

  test('competing submissions and approvals commit one result without an inference server', async () => {
    const payload = { group_id: group.id, topics: ['First proposal','Second proposal'].map(title => ({
      title, abstract: 'Design and evaluate an accessible academic workflow.',
    })) };
    const submit = () => api('post','/topics',leader).send(payload);
    const submissions = await Promise.all([submit(),submit()]);
    expect(submissions.map(r => r.status).sort()).toEqual([201,409]);
    topics = submissions.find(r => r.status === 201).body.topics;
    expect(topics.every(t => t.analysis_state === 'queued')).toBe(true);
    expect((await api('post',`/groups/${group.id}/allocate-mentor`,mentor).send({ mentor_id: mentor.id })).status).toBe(403);
    expect((await api('post',`/groups/${group.id}/allocate-mentor`,admin).send({ mentor_id: mentor.id })).status).toBe(200);
    expect((await api('put',`/topics/${topics[0].id}/approve`,otherAdmin)).status).toBe(404);
    expect((await api('post','/evaluations',mentor).send({group_id:group.id,type:'final',total_score:3,max_score:5})).status).toBe(409);
    const revision = await api('put',`/topics/${topics[0].id}/reject`,mentor).send({reason:'Explain validation.',request_revision:true});
    expect(revision.body.topic.status).toBe('revision_requested');
    const revised={title:'Revised proposal',abstract:'Document a validation method and review the results.'};
    expect((await api('put',`/topics/${topics[0].id}/revise`,outsider).send(revised)).status).toBe(404);
    expect((await api('put',`/topics/${topics[0].id}/revise`,leader).send(revised)).body.topic.status).toBe('submitted');
    const decisions = await Promise.all(topics.map(t => api('put',`/topics/${t.id}/approve`,mentor)));
    expect(decisions.map(r => r.status).sort()).toEqual([200,409]);
    const selected = await models.Topic.findAll({ where: { group_id: group.id, status: 'approved' } });
    expect(selected).toHaveLength(1);
    expect((await models.Group.findByPk(group.id)).topic_id).toBe(selected[0].id);
  });

  test('reports scope the workbook and the PDF definition to authorized groups', async () => {
    const excel = require('exceljs');
    const unassigned = await models.Group.create({ name: `Unassigned-${tag}`, institution_id: admin.institution_id });
    for (const actor of [admin, mentor]) {
      const res = await api('get','/export/groups/excel',actor).buffer(true).parse((stream, done) => {
        const chunks = []; stream.on('data', c => chunks.push(c)); stream.on('end', () => done(null, Buffer.concat(chunks)));
      });
      expect(res.status).toBe(200);
      const book = new excel.Workbook();
      await book.xlsx.load(res.body);
      const names = book.worksheets[0].getColumn(1).values;
      expect(names).toContain(group.name);
      expect(names).not.toContain(otherGroup.name);
      expect(names.includes(unassigned.name)).toBe(actor.role === 'admin');
      const pdf = await api('get','/export/groups/pdf',actor);
      expect(pdf.status).toBe(200);
      expect(JSON.stringify(pdf.body)).not.toContain(otherGroup.name);
    }
    expect((await api('get','/export/groups/excel',leader)).status).toBe(403);
    expect((await api('get','/analytics/system',admin)).body.overview.totalGroups).toBe(2);
  });

  test('marks require a current assignment, accepted student and bounded score', async () => {
    const payload = { group_id: group.id, student_id: leader.id, type: 'final', total_score: 0, max_score: 10 };
    const submit = fields => api('post','/evaluations',mentor).send({ ...payload, ...fields });
    expect((await submit({ student_id: outsider.id })).status).toBe(400);
    expect((await submit({ total_score: 11 })).status).toBe(400);
    const saved = await submit({});
    expect(saved.status).toBe(201);
    expect((await api('put',`/evaluations/${saved.body.evaluation.id}`,mentor).send({ total_score: 12 })).status).toBe(400);
    expect((await api('get','/evaluations',otherAdmin)).body.data).toHaveLength(0);
  });

  test('institution hierarchy, term enrollment and group scope agree across API and database', async () => {
    const create = (kind,name,fields={}) => api('post','/academic/units',admin).send({kind,name,...fields});
    const campus = await create('campus','North');
    expect(campus.status).toBe(201);
    const department = await create('department','Computing',{parent_id:campus.body.unit.id});
    const program = await create('program','Software Engineering',{parent_id:department.body.unit.id});
    const term = await create('term','Autumn');
    const cohort = await create('cohort','Section A',{parent_id:program.body.unit.id,term_id:term.body.unit.id});
    expect(cohort.status).toBe(201);
    expect((await api('post','/academic/units',otherAdmin).send({kind:'department',name:'Foreign link',parent_id:campus.body.unit.id})).status).toBe(400);
    expect((await api('get','/academic',mentor)).status).toBe(403);
    const student = await models.User.create({name:'Enrollee',role:'student',email:`enroll-${tag}@example.org`,institution_id:admin.institution_id});
    const payload = {student_id:student.id,cohort_id:cohort.body.unit.id};
    expect((await api('post','/academic/enrollments',otherAdmin).send(payload)).status).toBe(404);
    expect((await api('post','/academic/enrollments',admin).send(payload)).status).toBe(201);
    const created = await api('post','/groups',student).send({name:'Enrolled team'});
    expect(created.body.group.cohort_id).toBe(cohort.body.unit.id);
    expect((await api('get','/academic',otherAdmin)).body.units).toHaveLength(0);
    expect((await api('get',`/groups/${created.body.group.id}/workspace`,mentor)).status).toBe(404);
    const groupId=created.body.group.id;
    const grant={mentor_id:mentor.id,unit_id:campus.body.unit.id};
    await models.Group.update({status:'topics_submitted'},{where:{id:groupId}});
    const proposal=await models.Topic.create({group_id:groupId,title:'Delegated review',abstract:'Assess community outcomes.',status:'submitted'});
    const inbox=()=>api('get','/topics/review-inbox',mentor);
    const decision=()=>api('put','/topics/'+proposal.id+'/approve',mentor);
    expect((await inbox()).body.data.map(t=>t.id)).not.toContain(proposal.id);
    expect((await api('post','/academic/review-assignments',otherAdmin).send(grant)).status).toBe(404);
    const grantReview=()=>api('post','/academic/review-assignments',admin).send(grant);
    const assigned=await grantReview();
    expect(assigned.status).toBe(201);
    expect((await inbox()).body.data.map(t=>t.id)).toContain(proposal.id);
    expect((await api('get','/groups/'+groupId+'/workspace',mentor)).status).toBe(404);
    const revoke='/academic/review-assignments/'+assigned.body.assignment.id;
    expect((await api('delete',revoke,otherAdmin)).status).toBe(404);
    expect((await api('delete',revoke,admin)).status).toBe(204);
    expect((await decision()).status).toBe(403);
    expect((await grantReview()).status).toBe(201);
    expect((await decision()).status).toBe(200);
    await expect(models.GroupMember.create({group_id:created.body.group.id,student_id:outsider.id,status:'pending'})).rejects.toThrow();
  });

  test('capacity, calendar conflicts, dated deadlines and published rubric results use persisted state', async () => {
    const capacity = n => api('put',`/academic/mentors/${mentor.id}/capacity`,admin).send({capacity:n});
    expect((await capacity(0)).status).toBe(409);
    expect((await capacity(1)).status).toBe(200);
    const waiting = await models.Group.create({name:'Waiting',status:'topics_submitted',institution_id:mentor.institution_id});
    expect((await api('post',`/groups/${waiting.id}/allocate-mentor`,admin).send({mentor_id:mentor.id})).status).toBe(409);
    const start = new Date(Date.now()+86400000);
    const meeting={group_id:group.id,title:'Proposal review',scheduled_at:start.toISOString(),duration_minutes:30};
    const schedule = () => api('post','/meetings',mentor).send(meeting);
    expect((await Promise.all([schedule(),schedule()])).map(r=>r.status).sort()).toEqual([201,409]);
    const window={from:new Date(+start-60000).toISOString(),to:new Date(+start+86400000).toISOString()};
    expect((await api('get','/meetings',mentor).query(window)).body.data).toHaveLength(1);
    const due_at=new Date(Date.now()-1000).toISOString();
    expect((await api('put',`/academic/groups/${group.id}/deadlines`,admin).send({week_number:1,due_at})).status).toBe(200);
    const book=await api('post','/logbooks',leader).send({group_id:group.id,week_number:1,title:'Progress record',content:'Completed the proposal review.'});
    expect(book.status).toBe(201);
    const sendBook=()=>api('put','/logbooks/'+book.body.logbook.id+'/submit',leader);
    const submissions=await Promise.all([sendBook(),sendBook()]);
    expect(submissions.map(r=>r.status).sort()).toEqual([200,409]);
    expect(submissions.find(r=>r.status===200).body.logbook.status).toBe('late');
    const definition={name:'Final review',criteria:[{label:'Design',maximum:6},{label:'Evidence',maximum:4}]};
    const rubric=await api('post','/assessment/rubrics',admin).send(definition);
    expect(rubric.status).toBe(201);
    expect((await api('post','/assessment/rubrics',admin).send(definition)).body.rubric.version).toBe(2);
    const submit=marks=>api('post','/evaluations',mentor).send({group_id:group.id,type:'final',rubric_id:rubric.body.rubric.id,marks});
    expect((await submit([7,0])).status).toBe(400);
    const row=(await submit([3,2])).body.evaluation;
    expect([row.total_score,row.max_score,row.rubric_json.version]).toEqual([5,10,1]);
    expect((await api('get','/evaluations',leader)).body.data).toHaveLength(0);
    expect((await api('post',`/assessment/evaluations/${row.id}/publish`,otherAdmin)).status).toBe(404);
    const archive=()=>api('post',`/assessment/groups/${group.id}/archive`,admin);
    expect((await archive()).status).toBe(409);
    const drafts=await models.Evaluation.findAll({where:{group_id:group.id}});
    for(const draft of drafts) expect((await api('post',`/assessment/evaluations/${draft.id}/publish`,admin)).status).toBe(200);
    expect((await api('get','/evaluations',leader)).body.data.map(e=>e.id)).toContain(row.id);
    expect((await api('put',`/evaluations/${row.id}`,mentor).send({total_score:1})).status).toBe(409);
    expect((await archive()).body.archive.record.evaluations).toHaveLength(drafts.length);
    expect((await archive()).status).toBe(200);
    expect((await api('get',`/groups/${group.id}/workspace`,leader)).body.group.status).toBe('archived');
  });

  test('institution invitations bind the account and invalidate older sessions on redemption', async()=>{
    const applicant=await models.User.create({role:'student',name:'Applicant',email:'applicant-'+tag+'@example.org'});
    const token=issue(applicant);
    expect((await api('get','/groups',applicant)).status).toBe(403);
    const create=()=>api('post','/academic/invitations',admin).send({email:applicant.email});
    const first=await create(), second=await create();
    expect(second.status).toBe(201);
    const redeem=(actor,code)=>api('post','/auth/enroll',actor).send({code});
    expect((await redeem(applicant,first.body.code)).status).toBe(400);
    const stranger=await models.User.create({role:'student',name:'Other applicant',email:'second-'+tag+'@example.org'});
    expect((await redeem(stranger,second.body.code)).status).toBe(400);
    expect((await redeem(applicant,second.body.code)).status).toBe(204);
    expect((await http(app).get('/api/groups').set('Authorization','Bearer '+token)).status).toBe(401);
    await applicant.reload();
    expect(applicant.institution_id).toBe(admin.institution_id);
    expect((await api('get','/groups',applicant)).status).toBe(200);
    expect((await redeem(applicant,second.body.code)).status).toBe(409);
  });

  test('analysis worker retries and persists versioned evidence without changing the decision', async()=>{
    const job=await models.Topic.create({title:'Worker contract',group_id:otherGroup.id,abstract:'Verify the persisted analysis contract.',
      analysis_state:'queued',analysis_due:new Date(0),status:'submitted'});
    const scores={overall:10,impact:20,feasibility:30,uniqueness:40};
    let calls=0,receivedToken;
    const server=require('node:http').createServer((req,res)=>{
      receivedToken=req.headers['x-internal-token'];
      res.writeHead(++calls===1?503:200,{'content-type':'application/json'});
      res.end(JSON.stringify({model_version:'contract-test',scores,ai_suggestions:{},similar_projects:[],warnings:[]}));
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const oldUrl=process.env.AI_MODEL_SERVICE_URL, oldSecret=process.env.AI_INTERNAL_SECRET;
    try{
      process.env.AI_MODEL_SERVICE_URL='http://127.0.0.1:'+server.address().port;
      process.env.AI_INTERNAL_SECRET='local-test-credential';
      const {processTopic}=require('../src/services/topicAnalysis');
      expect(await processTopic()).toBe(true);
      await job.reload();
      expect([job.analysis_state,job.analysis_attempt,job.analysis_claim]).toEqual(['queued',1,null]);
      await job.update({analysis_due:new Date(0)});
      expect(await processTopic()).toBe(true);
      await job.reload();
      expect([job.analysis_state,job.status,job.analysis_attempt]).toEqual(['complete','submitted',2]);
      expect(job.analysis_evidence.model_version).toBe('contract-test');
      expect(job.ai_scores).toEqual(scores);
      expect(receivedToken).toBe('local-test-credential');
    }finally{
      if(oldUrl===undefined)delete process.env.AI_MODEL_SERVICE_URL;else process.env.AI_MODEL_SERVICE_URL=oldUrl;
      if(oldSecret===undefined)delete process.env.AI_INTERNAL_SECRET;else process.env.AI_INTERNAL_SECRET=oldSecret;
      server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
    }
  });

  test('recommendation writes require measured scores and a version from the inference service',async()=>{
    const infer=jest.spyOn(require('axios'),'post');
    const title='Report '+tag;
    const analyze=()=>api('post','/problem/analyze',leader).send({title,problem_statement:'Measure accessibility of campus facilities.'});
    try{
      infer.mockResolvedValueOnce({data:{scores:{}}});
      expect((await analyze()).status).toBe(502);
      expect(await models.ProblemStatement.count({where:{title}})).toBe(0);
      infer.mockResolvedValue({data:{model_version:'contract-test',scores:{overall:10,impact:20,feasibility:30,uniqueness:40}}});
      const reports=await Promise.all([analyze(),analyze()]);
      expect(reports.map(r=>r.status)).toEqual([200,200]);
      expect(reports.map(r=>r.body.version).sort()).toEqual([1,2]);
      expect(reports[0].body.recommendation_id).toBe(reports[1].body.recommendation_id);
      expect(await models.RecommendationHistory.count({where:{recommendation_id:reports[0].body.recommendation_id}})).toBe(2);
    }finally{infer.mockRestore();}
  });

  test('metrics require a scrape credential and traces correlate with API responses',async()=>{
    const previousRevision=process.env.RENDER_GIT_COMMIT;
    process.env.RENDER_GIT_COMMIT='a'.repeat(40);
    const previous=process.env.METRICS_TOKEN;
    process.env.METRICS_TOKEN=tag;
    try{
      expect((await http(app).get('/api/ready')).body.revision).toBe('a'.repeat(40));
      const trace='a'.repeat(32);
      const health=await http(app).get('/api/health').set('traceparent','00-'+trace+'-'+'b'.repeat(16)+'-01');
      expect(health.headers.traceparent.split('-')[1]).toBe(trace);
      expect(health.headers['x-request-id']).toBeTruthy();
      expect((await http(app).get('/metrics')).status).toBe(404);
      const measured=await http(app).get('/metrics').set('Authorization','Bearer '+tag);
      expect(measured.status).toBe(200);
      expect(measured.text).toContain('capstonex_http_duration_seconds_count');
    }finally{
      if(previous===undefined)delete process.env.METRICS_TOKEN;else process.env.METRICS_TOKEN=previous;
      if(previousRevision===undefined)delete process.env.RENDER_GIT_COMMIT;else process.env.RENDER_GIT_COMMIT=previousRevision;
    }
  });

  test('team policy snapshots apply to future groups within one institution',async()=>{
    const change=policy=>api('put','/academic/team-policy',admin).send(policy);
    expect((await change({minimum:4,default_capacity:3})).status).toBe(400);
    expect((await change({minimum:1,default_capacity:3})).status).toBe(200);
    expect((await api('get','/academic',otherAdmin)).body.team_policy.minimum).toBe(2);
    const member=await models.User.create({name:'Solo',email:'policy-'+tag+'@example.org',role:'student',institution_id:admin.institution_id});
    const team=(await api('post','/groups',member).send({name:'Policy team'})).body.group;
    expect([team.min_members,team.max_members]).toEqual([1,3]);
    await change({minimum:3,default_capacity:4});
    expect((await api('post','/groups/'+team.id+'/lock',member)).status).toBe(200);
    expect((await models.Group.findByPk(group.id)).min_members).toBe(2);
  });

  test('profile edits persist for the authenticated identity and exclude discarded fields from audit',async()=>{
    const bio='Academic project reviewer.';
    expect((await api('put','/users/profile',mentor).send({bio,id:outsider.id})).status).toBe(200);
    expect((await api('get','/auth/profile',mentor)).body.user.bio).toBe(bio);
    expect((await api('get','/auth/profile',outsider)).body.user.bio).toBeNull();
    const audit=await models.AuditLog.findOne({where:{user_id:mentor.id,action:'user.profile_updated'}});
    expect(audit.metadata_json).toEqual({fields:['bio']});
    expect((await api('put','/users/profile',mentor).send({bio:'x'.repeat(2001)})).status).toBe(400);
  });

  test('deactivation, reactivation and logout invalidate older local credentials', async () => {
    const token = issue(leader);
    const refresh = require('../src/utils/jwt').generateRefreshToken(leader);
    const profile = () => http(app).get('/api/auth/profile').set('Authorization', `Bearer ${token}`);
    expect((await api('put',`/users/${leader.id}`,otherAdmin).send({ is_active: false })).status).toBe(404);
    expect((await api('put',`/users/${leader.id}`,admin).send({ is_active: false })).status).toBe(200);
    expect([401,403]).toContain((await profile()).status);
    await api('put',`/users/${leader.id}`,admin).send({ is_active: true });
    expect((await profile()).status).toBe(401);
    expect((await http(app).post('/api/auth/refresh').set('Cookie',`refreshToken=${refresh}`)).status).toBe(401);
    await leader.reload();
    expect((await api('post','/auth/logout',leader)).status).toBe(200);
    expect((await api('get','/auth/profile',leader)).status).toBe(401);
  });
});
