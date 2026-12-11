import { permitted } from './helpers/permit.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { sqliteD1 } from './helpers/d1.mjs';
import worker from '../_worker.js';

const origin = 'https://douyinqushuiyin.pages.dev';
const ip = '203.0.113.125';
const day = '2026-12-01';
const quotaPath = '/api/parse-quota';
const link = 'https://www.douyin.com/video/7300000000000000001';

test('成功才扣日额度，前 30 次成功，第 31 次拒绝，零点恢复', async (t) => {
  let now = Date.parse(day + 'T12:00:00+08:00');
  let healthy = false;
  let upstreamCalls = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (target) => {
    if (new URL(target).hostname === 'redfox.hk') {
      upstreamCalls++;
      return Response.json(healthy ? { code: 2000, data: { video_url: 'https://v26.douyinvod.com/a.mp4' } } : { code: 4001 });
    }
    return new Response('', { status: 404 });
  });

  const env = { PARSE_DB: sqliteD1(), TURNSTILE_DISABLED: '1', ...permitted, REDFOX_API_KEY: 'test' };
  function call(path) {
    const url = new URL(path, origin);
    if (path === '/api/parse') url.searchParams.set('url', link);
    const request = new Request(url, { headers: { 'cf-connecting-ip': ip } });
    return worker.fetch(request, env, { waitUntil() {} });
  }
  const quota = async () => {
    const data = await (await call(quotaPath)).json();
    return [data.limit, data.used, data.remaining];
  };

  assert.deepEqual(await quota(), [30, 0, 30]);
  let body = await (await call('/api/parse')).json();
  assert.equal(body.ok === true, false);
  assert.ok(upstreamCalls > 0);
  assert.deepEqual(await quota(), [30, 0, 30]);
  const cooling = await call('/api/parse');
  assert.equal(cooling.status, 429);
  assert.equal(cooling.headers.get('Retry-After'), '60');
  healthy = true;
  for (let attempt = 1; attempt <= 30; attempt++) {
    now += 60000;
    const response = await call('/api/parse');
    body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok === true, true, JSON.stringify(body));
    assert.deepEqual(await quota(), [30, attempt, 30 - attempt]);
  }

  now += 60000;
  const calls = upstreamCalls;
  const rejected = await call('/api/parse');
  body = await rejected.json();
  assert.equal(rejected.status, 429);
  assert.match(body.error, /今日解析次数已用完（30 次）/);
  assert.ok(Number(rejected.headers.get('Retry-After')) > 0);
  assert.equal(upstreamCalls, calls);

  now = Date.parse('2026-12-02T00:00:00+08:00');
  assert.deepEqual(await quota(), [30, 0, 30]);
  body = await (await call('/api/parse')).json();
  assert.equal(body.ok === true, true, JSON.stringify(body));
  assert.deepEqual(await quota(), [30, 1, 29]);
});
