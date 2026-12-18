const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../server');
const defaults = require('../../frontend/js/catalog');

const env = {
  NODE_ENV: 'test',
  LOCAL_PREVIEW: 'true',
  ADMIN_EMAIL: 'owner@example.test',
  ADMIN_PASSWORD: randomBytes(32).toString('hex'),
};
const credentials = { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD };
const project = {
  title: 'Sample', category: 'Software', description: 'A draft project.', tech: ['JavaScript'],
  liveUrl: 'https://example.test', githubUrl: 'https://github.com/example/demo',
};

async function start(t, file = ':memory:', overrides = {}) {
  const app = await createApp({ ...env, ...overrides }, file);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  let cookie = '';
  const request = async (url, method = 'GET', body, headers = {}) => {
    const response = await fetch(base + url, {
      method,
      headers: {
        'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest',
        Origin: base, Cookie: cookie, ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const text = await response.text();
    const data = response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : text;
    return { status: response.status, headers: response.headers, data, cookie };
  };
  const close = async () => {
    if (!server.listening) return;
    await new Promise(resolve => server.close(resolve));
    await app.locals.db.close();
  };
  t.after(close);
  return { request, close };
}

test('production fails closed and preview requires private credentials', async () => {
  const prod = { ...env, NODE_ENV: 'production' };
  await assert.rejects(createApp(prod), /LOCAL_PREVIEW/);
  await assert.rejects(createApp({ ...prod, LOCAL_PREVIEW: 'false' }), /MONGODB_URI/);
  await assert.rejects(createApp({ ...prod, LOCAL_PREVIEW: 'false', MONGODB_URI: 'test' }), /PUBLIC_ORIGIN/);
  await assert.rejects(createApp({ ...env, ADMIN_PASSWORD: 'short' }), /ADMIN_PASSWORD/);
});

test('owner sign-in, origin checks, revocation and private files', async t => {
  const { request } = await start(t);
  assert.equal((await request('/api/auth/me')).status, 401);
  for (const resource of ['/.env', '/.local/portfolio.sqlite', '/server.js', '/backend/server.js']) {
    assert.equal((await request(resource)).status, 404);
  }
  const login = '/api/auth/login';
  assert.equal((await request(login, 'POST', credentials, { Origin: 'https://other.example' })).status, 403);
  assert.equal((await request(login, 'POST', credentials, { 'X-Requested-With': '' })).status, 403);
  assert.equal((await request(login, 'POST', { ...credentials, password: 'invalid' })).status, 401);
  const ok = await request(login, 'POST', credentials);
  assert.equal(ok.status, 200);
  assert.deepEqual(ok.data, { user: { email: env.ADMIN_EMAIL } });
  assert.match(ok.headers.get('set-cookie'), /HttpOnly.*SameSite=Strict/);
  assert.equal((await request('/api/auth/me')).data.user.email, env.ADMIN_EMAIL);
  const second = await request(login, 'POST', credentials);
  assert.notEqual(ok.cookie, second.cookie);
  const replay = cookie => request('/api/auth/me', 'GET', undefined, { Cookie: cookie });
  assert.equal((await replay(ok.cookie)).status, 401);
  assert.equal((await request('/api/auth/logout', 'POST')).status, 204);
  assert.equal((await replay(second.cookie)).status, 401);
});

test('failed login attempts are throttled', async t => {
  const { request } = await start(t);
  const attempt = () => request('/api/auth/login', 'POST', {});
  for (let i = 0; i < 8; i++) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
});

test('projects validate fields, preserve user edits and never reseed deleted rows', async t => {
  const scratch = fs.mkdtempSync(path.join(__dirname, 'api-'));
  const file = path.join(scratch, 'test.sqlite');
  const { request, close } = await start(t, file);
  const projects = '/api/projects';
  const initial = (await request(projects)).data.projects;
  assert.deepEqual(initial.map(record => record.title), defaults.map(record => record.title));
  assert.equal((await request(projects, 'POST', project)).status, 401);
  const { cookie } = await request('/api/auth/login', 'POST', credentials);
  for (const bad of [
    { title: ' ' }, { description: { value: 'bad' } }, { visual: 'invalid' }, { tech: [] },
    { githubUrl: 'https://github.com.example.test/a' }, { liveUrl: 'javascript:void(0)' },
    { liveUrl: 'https://user:pass@example.test' }, { liveUrl: 'http://example.test' },
  ]) assert.equal((await request(projects, 'POST', { ...project, ...bad })).status, 400);

  const created = await request(projects, 'POST', project);
  assert.equal(created.status, 201);
  const id = created.data.project._id;
  assert.equal((await request(projects)).data.projects[0]._id, id);
  const url = projects + '/' + id;
  const updated = await request(url, 'PUT', { ...project, title: 'Edited', _id: initial[0]._id });
  assert.equal(updated.data.project.title, 'Edited');
  assert.equal(updated.data.project._id, id);
  assert.equal((await request(projects + '/bad', 'DELETE')).status, 400);
  for (const item of initial) {
    assert.equal((await request(projects + '/' + item._id, 'DELETE')).status, 204);
  }
  await close();
  const restarted = await start(t, file, { ADMIN_PASSWORD: randomBytes(32).toString('hex') });
  assert.deepEqual((await restarted.request(projects)).data.projects.map(item => item.title), ['Edited']);
  assert.equal((await restarted.request('/api/auth/me', 'GET', undefined, { Cookie: cookie })).status, 401);
  await restarted.close();
  fs.unlinkSync(file);
  fs.rmdirSync(scratch);
});

test('inbox stores valid messages, protects visitor data and supports read status and deletion', async t => {
  const { request } = await start(t);
  const inbox = '/api/contact';
  const submission = { name: 'Reader', email: 'reader@example.test', message: 'A question about your work.' };
  const post = fields => request(inbox, 'POST', { ...submission, ...fields });
  assert.equal((await post({ email: 'invalid' })).status, 400);
  assert.equal((await post({ message: 'short' })).status, 400);
  assert.equal((await post({ message: 'x'.repeat(41000) })).status, 413);
  assert.equal((await post({ read: true })).status, 201);
  assert.equal((await request(inbox)).status, 401);
  await request('/api/auth/login', 'POST', credentials);
  const results = await request(inbox);
  assert.equal(results.headers.get('cache-control'), 'no-store');
  const [item] = results.data.messages;
  assert.equal(item.message, submission.message);
  assert.equal(item.read, false);
  const url = inbox + '/' + item._id;
  assert.equal((await request(url, 'PATCH', { read: 'true' })).status, 400);
  assert.equal((await request(url, 'PATCH', { read: true })).data.message.read, true);
  assert.equal((await request(url, 'DELETE')).status, 204);
  assert.equal((await request(url, 'DELETE')).status, 404);
  assert.deepEqual((await request(inbox)).data.messages, []);
});
