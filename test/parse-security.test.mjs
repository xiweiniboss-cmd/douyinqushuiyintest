import { permitted } from './helpers/permit.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../_worker.js';
import { sqliteD1 } from './helpers/d1.mjs';

const hostname = 'douyinqushuiyin.pages.dev';
const ip = '203.0.113.11';
const video = 'https://www.douyin.com/video/7300000000000000001';
function call(env, path, deviceId = 'first', headers = {}) {
  const url = new URL(path, 'https://' + hostname);
  url.searchParams.set('deviceId', deviceId);
  if (url.pathname === '/api/parse') url.searchParams.set('url', video);
  return worker.fetch(new Request(url, { headers: { 'cf-connecting-ip': ip, ...headers } }), env, { waitUntil() {} });
}

test('Siteverify 拒绝时保留额度，通过本站验证后才访问上游', async (t) => {
  const env = { PARSE_DB: sqliteD1(), TURNSTILE_SECRET_KEY: 'test', ...permitted, REDFOX_API_KEY: 'test' };
  let verdict;
  let verifyStatus = 200;
  let upstream = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).endsWith('/siteverify')) {
      assert.equal(options.body.get('response'), 'test');
      return Response.json(verdict, { status: verifyStatus });
    }
    upstream++;
    return Response.json({ code: 4001, msg: 'private diagnostic' });
  });
  assert.equal((await call(env, '/api/parse?turnstile=legacy')).status, 400);
  assert.equal((await call(env, '/api/parse')).status, 400);
  const parse = (device) => call(env, '/api/parse', device, { 'X-Turnstile-Token': 'test' });
  const quota = async () => (await (await call(env, '/api/parse-quota', 'second')).json()).used;
  for (verdict of [{ success: true }, { success: true, hostname: 'other.example' },
    { success: false, hostname, 'error-codes': ['timeout-or-duplicate'] }]) {
    assert.equal((await parse()).status, 403);
  }
  verdict = { success: true, hostname };
  verifyStatus = 503;
  assert.equal((await parse()).status, 403);
  assert.equal(await quota(), 0);
  assert.equal(upstream, 0);
  verifyStatus = 200;
  const failed = await parse();
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text(), /private diagnostic|RedFoxHub/);
  assert.ok(upstream > 0);
  assert.equal(await quota(), 0);
  const limited = await parse('second');
  assert.equal(limited.status, 429);
  const retry = Number(limited.headers.get('Retry-After'));
  assert.ok(retry >= 1 && retry <= 60);
});

test('日额度用尽时 Retry-After 指向北京时间次日零点', async (t) => {
  const now = Date.parse('2026-12-01T23:59:42+08:00');
  t.mock.method(Date, 'now', () => now);
  const db = sqliteD1();
  db.db.prepare('INSERT INTO rate_counter VALUES (?,30,?,?)')
    .run('douyin:' + ip + ':2026-12-01', now - 60000, now + 86400000);
  const res = await call({ PARSE_DB: db, TURNSTILE_DISABLED: '1', ...permitted, REDFOX_API_KEY: 'test' }, '/api/parse');
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('Retry-After'), '18');
});

test('两个设备在同一 IP 下共用最后一次额度', async (t) => {
  let now = Date.parse('2026-12-01T12:00:00+08:00');
  t.mock.method(Date, 'now', () => now);
  const db = sqliteD1();
  db.db.prepare('INSERT INTO rate_counter VALUES (?,29,?,?)')
    .run('douyin:' + ip + ':2026-12-01', now - 60000, now + 86400000);
  const env = { PARSE_DB: db, TURNSTILE_SECRET_KEY: 'test', ...permitted, REDFOX_API_KEY: 'test' };
  let paidCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).endsWith('/siteverify')) return Response.json({ success: true, hostname });
    if (!String(url).includes('/story/api/')) return new Response(null, { status: 404 });
    paidCalls++;
    return Response.json({ code: 2000, data: { resources: [{ type: 'image', url: 'https://cdn.example/image.jpg' }] } });
  });
  function parseAs(device, fp) {
    return call(env, '/api/parse', device, {
      'X-Device-Id': device, 'X-Device-Fp': fp, 'X-Turnstile-Token': 'fixture',
    });
  }
  const first = await parseAs('11111111-1111-4111-8111-111111111111', '1'.repeat(32));
  assert.equal(first.status, 200);
  assert.equal((await first.json()).ok, true);
  now += 61000;
  const second = await parseAs('22222222-2222-4222-8222-222222222222', '2'.repeat(32));
  assert.equal(second.status, 429);
  assert.equal((await (await call(env, '/api/parse-quota', 'second')).json()).remaining, 0);
  assert.equal(paidCalls, 1);
});

test('日额度在零点重置，60 秒冷却连续计算', async (t) => {
  let now = Date.parse('2026-12-01T23:59:50+08:00');
  t.mock.method(Date, 'now', () => now);
  const db = sqliteD1();
  db.db.prepare('INSERT INTO rate_counter VALUES (?,30,?,?)')
    .run('douyin:' + ip + ':2026-12-01', now, now + 86400000);
  const env = { PARSE_DB: db, TURNSTILE_DISABLED: '1', ...permitted, REDFOX_API_KEY: 'test' };
  assert.equal((await call(env, '/api/parse')).headers.get('Retry-After'), '60');
  now += 10000;
  assert.equal((await (await call(env, '/api/parse-quota')).json()).remaining, 30);
  const blocked = await call(env, '/api/parse');
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('Retry-After'), '50');
  now += 50000;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ code: 4001 }));
  assert.equal((await call(env, '/api/parse')).status, 502);
  assert.equal((await (await call(env, '/api/parse-quota')).json()).used, 0);
});
