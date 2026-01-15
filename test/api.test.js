const request = require('supertest');
const { createApp } = require('../src/server');
const { connect, client } = require('../src/lib/redis');
const { expect } = require('chai');

describe('Auth API (integration)', function () {
  let app;

  before(async () => {
    await connect();
    app = createApp();
  });

  beforeEach(async () => {
    await client.flushDb();
  });

  after(async () => {
    try { await client.flushDb(); } catch (e) {}
    await client.quit();
  });

  it('creates user successfully', async () => {
    const res = await request(app)
      .post('/register')
      .send({ username: 'alice', password: 'Str0ng!Pass' });
    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('username', 'alice');

    const raw = await client.get('user:alice');
    const obj = JSON.parse(raw);
    expect(obj).to.have.property('passwordHash');
    expect(obj.passwordHash).to.not.equal('Str0ng!Pass');
  });

  it('rejects duplicate username', async () => {
    await request(app).post('/register').send({ username: 'bob', password: 'Str0ng!Pass' });
    const res = await request(app).post('/register').send({ username: 'bob', password: 'Another1!' });
    expect(res.status).to.equal(400);
    expect(res.body).to.have.property('error');
  });

  it('rejects invalid username', async () => {
    const res = await request(app).post('/register').send({ username: 'ab', password: 'Str0ng!Pass' });
    expect(res.status).to.equal(400);
  });

  it('rejects weak password', async () => {
    const res = await request(app).post('/register').send({ username: 'carl', password: 'weakpass' });
    expect(res.status).to.equal(400);
  });

  it('authenticates valid credentials', async () => {
    await request(app).post('/register').send({ username: 'dave', password: 'Str0ng!Pass' });
    const res = await request(app).post('/login').send({ username: 'dave', password: 'Str0ng!Pass' });
    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('accessToken');
    expect(res.body).to.have.property('expiresIn');
  });

  it('rejects wrong password', async () => {
    await request(app).post('/register').send({ username: 'eve', password: 'Str0ng!Pass' });
    const res = await request(app).post('/login').send({ username: 'eve', password: 'Wrong1!!' });
    expect(res.status).to.equal(401);
  });

  it('rejects non-existent user', async () => {
    const res = await request(app).post('/login').send({ username: 'noone', password: 'Whatever1!' });
    expect(res.status).to.equal(401);
  });

  it('returns 400 on invalid JSON payload', async () => {
    const res = await request(app).post('/register').set('Content-Type', 'application/json').send('notjson');
    expect(res.status).to.equal(400);
  });

  it('returns 404 for unknown route', async () => {
    const res = await request(app).get('/no-route');
    expect(res.status).to.equal(404);
  });

  it('verify-token accepts valid token and returns claims', async () => {
    await request(app).post('/register').send({ username: 'vtuser', password: 'Str0ng!Pass' });
    const login = await request(app).post('/login').send({ username: 'vtuser', password: 'Str0ng!Pass' });
    expect(login.status).to.equal(200);
    const token = login.body.accessToken;
    expect(token).to.be.a('string');

    const res = await request(app).get('/verify-token').set('Authorization', `Bearer ${token}`);
    expect(res.status).to.equal(200);
    expect(res.body).to.have.property('valid', true);
    expect(res.body).to.have.property('payload');
    expect(res.body.payload).to.have.property('sub', 'vtuser');
  });

  it('verify-token rejects invalid token', async () => {
    const res = await request(app).get('/verify-token').set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).to.equal(401);
    expect(res.body).to.have.property('error');
  });
});
