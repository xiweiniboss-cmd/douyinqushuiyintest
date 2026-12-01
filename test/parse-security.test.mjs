import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../_worker.js';
import { sqliteD1 } from './helpers/d1.mjs';

const hostname = 'douyinqushuiyin.pages.dev';
const ip = '203.0.113.11';
const video = 'https://www.douyin.com/video/7300000000000000001';
function call(env, path, deviceId = 'first') {
  const url = new URL(path, 'https://' + hostname);
  url.searchParams.set('deviceId', deviceId);
  if (url.pathname === '/api/parse') url.searchParams.set('url', video);
  return worker.fetch(new Request(url, { headers: { 'cf-connecting-ip': ip } }), env, { waitUntil() {} });
}

test('Siteverify 拒绝时保留额度，通过本站验证后才访问上游', async (t) => {
  const env = { PARSE_DB: sqliteD1(), TURNSTILE_SECRET_KEY: 'test', REDFOX_API_KEY: 'test' };
  let verdict;
  let verifyStatus = 200;
  let upstream = 0;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).endsWith('/siteverify')) return Response.json(verdict, { status: verifyStatus });
    upstream++;
    return Response.json({ code: 4001, msg: 'private diagnostic' });
  });
  const parse = () => call(env, '/api/parse?turnstile=test');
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
  assert.equal(await quota(), 1);
  const limited = await call(env, '/api/parse?turnstile=test', 'second');
  assert.equal(limited.status, 429);
  const retry = Number(limited.headers.get('Retry-After'));
  assert.ok(retry >= 1 && retry <= 60);
});

test('日额度用尽时 Retry-After 指向北京时间次日零点', async (t) => {
  const now = Date.parse('2026-12-01T23:59:42+08:00');
  t.mock.method(Date, 'now', () => now);
  const db = sqliteD1();
  db.db.prepare('INSERT INTO rate_counter VALUES (?,20,?,?)')
    .run('douyin:' + ip + ':2026-12-01', now, now + 86400000);
  const res = await call({ PARSE_DB: db, TURNSTILE_DISABLED: '1', REDFOX_API_KEY: 'test' }, '/api/parse');
  assert.equal(res.status, 429);
  assert.equal(res.headers.get('Retry-After'), '18');
});
