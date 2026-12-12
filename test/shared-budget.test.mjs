import './helpers/offline.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../_worker.js';
import { sqliteD1 } from './helpers/d1.mjs';

test('missing shared D1 closes the paid route and releases its local success slot', async t => {
  const input = 'https://www.douyin.com/video/7300000000000000001';
  let paid = 0;
  t.mock.method(Date, 'now', () => Date.parse('2026-12-01T08:00:00+08:00'));
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url) === input) return new Response('', {status:404});
    if (new URL(url).hostname === 'redfox.hk') paid++;
    throw Error('Unregistered external fetch');
  });
  const request = new Request('https://douyinqushuiyin.pages.dev/api/parse?url=' + encodeURIComponent(input), {
    headers:{'CF-Connecting-IP':'192.0.2.10','Idempotency-Key':'offline-test'}
  });
  const env = {PARSE_DB:sqliteD1(), TURNSTILE_DISABLED:'1', REDFOX_API_KEY:'mock',
    REDFOX_SHARED_BUDGET:'1', REDFOX_NETWORK_SECRET:'simulation'};
  const response = await worker.fetch(request,env,{waitUntil(){}});
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/共享上游保护/);
  assert.equal(paid,0);
  assert.equal(env.PARSE_DB.db.prepare('SELECT sum(n) n FROM rate_counter').get().n,0);
});
