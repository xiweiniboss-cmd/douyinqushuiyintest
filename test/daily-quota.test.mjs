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

test('短链只取跳转，不拉作品页。慢 KV 不阻塞结果，成功额度先确认', async t => {
  const db = sqliteD1();
  t.after(() => db.db.close());
  const pending = Promise.withResolvers();
  const jobs = [], writes = [], calls = [];
  const env = {PARSE_DB:db, TURNSTILE_DISABLED:'1', ...permitted, REDFOX_API_KEY:'test',
    FEEDBACK_KV:{get:() => pending.promise, async put(key){ writes.push(key); }}};
  const short = 'https://v.douyin.com/example/';
  const media = 'https://v26.douyinvod.com/a.mp4';
  let cancelled = false;
  t.mock.method(globalThis,'fetch',async target => {
    const url = new URL(target);
    calls.push(url.hostname);
    if (url.href === short) return new Response(new ReadableStream({cancel(){cancelled = true;}}),
      {status:302,headers:{location:link}});
    if (url.hostname === 'redfox.hk') return Response.json({code:2000,data:{video_url:media}});
    if (url.href === media) return new Response('x',{status:206,headers:{'content-range':'bytes 0-0/4096'}});
    throw new Error('Unexpected fetch');
  });
  const request = path => worker.fetch(new Request(origin+path, {headers:{'cf-connecting-ip':ip}}),env,{waitUntil:p=>jobs.push(p)});
  const timer = setTimeout(()=>pending.resolve(null),2000);
  try {
    const result = await (await request('/api/parse?url='+encodeURIComponent(short))).json();
    assert.deepEqual(result.sizes,[4096]);
    assert.deepEqual(calls,['v.douyin.com','redfox.hk','v26.douyinvod.com']);
    assert.equal(cancelled,true);
    assert.equal((await (await request(quotaPath)).json()).used,1);
    assert.deepEqual(writes,[]);
  } finally {
    clearTimeout(timer);
    pending.resolve(null);
    while (jobs.length) await jobs.shift();
  }
  assert.deepEqual(writes.sort(),['geoparse_douyin_XX','parsehist_douyin','stats_parse_douyin']);
});
