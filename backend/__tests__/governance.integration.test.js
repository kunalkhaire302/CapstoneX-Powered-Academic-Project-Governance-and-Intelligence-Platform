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
