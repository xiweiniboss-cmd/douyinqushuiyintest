import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { setImmediate as flush } from 'node:timers/promises';

const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
function section(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from + start.length);
  assert.ok(from >= 0 && to > from, start);
  return source.slice(from, to);
}

// Execute the page's real handlers with isolated DOM, clock and transport.
const code = section('const quotaSync =', '\n})();') + '\n})();' + section('  parseBtn.onclick = function(){', '\n  };') + '\n  };';
const limit = 30;
const counts = used => ({ ok: true, limit, used, remaining: limit - used });
const success = () => Response.json({ ok: true });
const link = 'https://v.douyin.com/abc/';

async function page(t, initial = counts(1), time = '12:00:00') {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.parse('2026-12-01T' + time + '+08:00') });
  const nodes = {}, events = {};
  const listen = (name, fn) => { events[name] = fn; };
  const element = () => ({
    style: { setProperty() {} }, textContent: '', append() {}, replaceChildren() {}, focus() {},
    addEventListener: listen
  });
  const get = id => nodes[id] ??= element();
  const input = get('urlInput');
  input.value = link;
  const document = { getElementById: get, createElement: element, addEventListener: listen, hidden: false };
  const requests = [];
  const state = { snapshot: initial, reply: success, verified: true, rendered: 0 };
  const verify = async () => {
    if (!state.verified) throw new Error('verification failed');
    return 'token';
  };
  const noop = () => {};
  const context = {
    document, window: { addEventListener: listen, showOriginalWork: noop },
    Date, setTimeout, clearTimeout, AbortController, URL, crypto, $: get,
    parseBtn: get('parseBtn'), urlInput: input, resultBox: get('result'), loading: get('loading'),
    hideError: noop, showError: noop, clearMedia() { state.cleared = true; }, resetParseBtn: noop, setParseBtn: noop,
    deviceId: '', jxParseHeaders: headers => headers || {}, renderResult() { state.rendered++; },
    JxTsParse: { token: verify, remove: noop },
    async fetch(url, options = {}) {
      const path = url.split('?')[0];
      const key = (options.method || 'GET') + ' ' + path;
      requests.push(key);
      if (key === 'GET /api/parse-quota') {
        return typeof state.snapshot === 'function' ? state.snapshot(options) : Response.json(state.snapshot);
      }
      if (key === 'GET /api/parse') return state.reply(options);
      throw new Error('unexpected request ' + key);
    }
  };
  runInNewContext(code, context);
  await flush();
  return Object.assign(state, {
    document, requests, input,
    value: () => String(get('quotaCount').textContent),
    note: () => get('quotaNote').textContent,
    gets: () => requests.filter(r => r === 'GET /api/parse-quota').length,
    async submit(reply = success) { state.reply = reply; context.parseBtn.onclick(); await flush(); },
    async tick(ms) { t.mock.timers.tick(ms); await flush(); },
    visibility(hidden) { document.hidden = hidden; events.visibilitychange?.(); },
    restore() { events.pageshow?.({ persisted: true }); }
  });
}

const parseTimeoutMs = 55000;
const getQuota = 'GET /api/parse-quota';
const parse = 'GET /api/parse';
function pending({ signal }) {
  return new Promise((_, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
}

test('one initial GET, one on success, no polling or refresh of a fresh snapshot', async t => {
  const p = await page(t);
  await p.tick(1600);
  p.restore();
  assert.equal(p.value(), String(limit - 1));
  assert.deepEqual(p.requests, [getQuota]);
  p.snapshot = counts(2);
  await p.submit();
  assert.equal(p.value(), String(limit - 2));
  assert.equal(p.note(), '');
  assert.equal(p.rendered, 1);
  await p.tick(120000);
  assert.deepEqual(p.requests, [getQuota, parse, getQuota]);
});

test('empty input and failed verification never submit or refresh', async t => {
  const p = await page(t);
  p.input.value = '';
  const result = p.document.getElementById('result');
  result.style.display = 'block';
  await p.submit();
  assert.equal(result.style.display, 'block');
  assert.equal(p.cleared, undefined);
  p.input.value = link;
  p.verified = false;
  await p.submit();
  await p.tick(60000);
  assert.deepEqual(p.requests, [getQuota]);
});

for (const status of [409, 422, 429, 502, 503, 504]) {
  test('HTTP ' + status + ' refreshes exactly once', async t => {
    const p = await page(t);
    p.snapshot = counts(limit);
    await p.submit(() => Response.json({ ok: false, error: '拒绝', code: -1, msg: '拒绝' }, { status }));
    assert.equal(p.value(), '0');
    assert.equal(/结算.*未确认/.test(p.note()), status === 409 || status >= 500);
    assert.deepEqual(p.requests, [getQuota, parse, getQuota]);
  });
}

for (const [label, reply] of [
  ['offline', () => { throw new TypeError('offline'); }],
  ['non-JSON', () => new Response('<html>')],
  ['body lost after settlement', () => {
    const response = success();
    response.text = response.json = async () => { throw new Error('disconnected'); };
    return response;
  }]
]) {
  test(label + ' keeps settlement separate from a successful snapshot', async t => {
    const p = await page(t);
    p.snapshot = counts(2);
    await p.submit(reply);
    assert.equal(p.value(), String(limit - 2));
    assert.match(p.note(), /结算.*未确认/);
    await p.tick(120000);
    assert.deepEqual(p.requests, [getQuota, parse, getQuota]);
    await p.submit();
    assert.match(p.note(), /结算.*未确认/);
  });
}

for (const outcome of ['release', 'commit']) {
  test('parse timeout with reservation followed by ' + outcome, async t => {
    const p = await page(t);
    p.snapshot = counts(2);
    await p.submit(pending);
    await p.tick(parseTimeoutMs - 1);
    assert.deepEqual(p.requests, [getQuota, parse]);
    await p.tick(1);
    assert.deepEqual(p.requests, [getQuota, parse, getQuota]);
    assert.equal(p.value(), String(limit - 2));
    assert.match(p.note(), /结算.*未确认/);
    await p.tick(30000);
    assert.deepEqual(p.requests, [getQuota, parse, getQuota]);
    const used = outcome === 'release' ? 1 : 2;
    p.snapshot = counts(used);
    p.restore();
    await flush();
    assert.equal(p.value(), String(limit - used));
    assert.match(p.note(), /结算.*未确认/);
    assert.deepEqual(p.requests, [getQuota, parse, getQuota, getQuota]);
  });
}

test('post-parse GET supersedes a still unresolved initial lookup', async t => {
  const old = Promise.withResolvers();
  const p = await page(t, () => old.promise);
  p.snapshot = counts(2);
  await p.submit();
  assert.equal(p.gets(), 2);
  assert.equal(p.value(), String(limit - 2));
  old.resolve(Response.json(counts(1)));
  await flush();
  assert.equal(p.value(), String(limit - 2));
  assert.equal(p.note(), '');
});

test('Beijing midnight during parse, followed by mandatory post-parse GET', async t => {
  const parseReply = Promise.withResolvers();
  const p = await page(t, counts(limit), '23:59:59');
  await p.submit(() => parseReply.promise);
  p.snapshot = counts(0);
  await p.tick(999);
  assert.equal(p.gets(), 1);
  await p.tick(1);
  assert.equal(p.value(), String(limit));
  p.snapshot = counts(1);
  parseReply.resolve(success());
  await flush();
  assert.equal(p.value(), String(limit - 1));
  assert.deepEqual(p.requests, [getQuota, parse, getQuota, getQuota]);
});

test('pre-midnight response cannot replace a failed new-day lookup', async t => {
  const old = Promise.withResolvers();
  const p = await page(t, () => old.promise, '23:59:59');
  p.snapshot = null;
  await p.tick(1000);
  old.resolve(Response.json(counts(2)));
  await flush();
  assert.equal(p.gets(), 2);
  assert.equal(p.value(), '-');
  assert.match(p.note(), /未同步/);
});

for (const event of ['visibilitychange', 'pageshow']) {
  test('hidden midnight then ' + event + ' and 100 repeated restores', async t => {
    const p = await page(t, counts(limit), '23:59:59');
    p.visibility(true);
    await p.tick(1000);
    assert.equal(p.gets(), 1);
    p.snapshot = null;
    p.document.hidden = false;
    if (event === 'pageshow') p.restore();
    else p.visibility(false);
    await flush();
    assert.equal(p.value(), '-');
    assert.equal(p.gets(), 2);
    for (let i = 0; i < 100; i++) { p.visibility(false); p.restore(); await flush(); }
    assert.equal(p.gets(), 2);
    await p.tick(30000);
    p.snapshot = counts(0);
    p.restore();
    await flush();
    assert.equal(p.value(), String(limit));
    assert.equal(p.gets(), 3);
  });
}

test('100 stale-page events share one in-flight GET, timeout retains trusted value', async t => {
  const p = await page(t);
  p.snapshot = pending;
  await p.tick(60000);
  for (let i = 0; i < 100; i++) p.restore();
  assert.equal(p.gets(), 2);
  await p.tick(12000);
  assert.equal(p.value(), String(limit - 1));
  assert.match(p.note(), /未同步/);
  await p.tick(18000);
  p.snapshot = counts(3);
  p.visibility(false);
  await flush();
  assert.equal(p.value(), String(limit - 3));
  assert.equal(p.note(), '');
  assert.equal(p.gets(), 3);
});

test('invalid snapshots and failed GETs never replace trusted counts', async t => {
  const p = await page(t, null);
  assert.equal(p.value(), '-');
  p.snapshot = counts(1);
  await p.submit();
  const valid = counts(2);
  const invalid = [
    { ...valid, ok: 1 }, { ...valid, ok: false }, { ...valid, remaining: limit },
    { ...valid, limit: 0, used: 0, remaining: 0 }, counts(limit + 1),
    () => Response.json(valid, { status: 503 }), () => new Response('invalid'),
    () => { throw new Error('offline'); }
  ];
  for (const field of ['limit', 'used', 'remaining']) {
    for (const value of [-1, 0.5, null, undefined, '1', Number.MAX_SAFE_INTEGER + 1]) {
      invalid.push({ ...valid, [field]: value });
    }
  }
  for (const bad of invalid) {
    p.snapshot = bad;
    await p.tick(60000);
    p.restore();
    await flush();
    assert.equal(p.value(), String(limit - 1));
    assert.match(p.note(), /未同步/);
  }
  p.snapshot = valid;
  await p.submit();
  assert.equal(p.value(), String(limit - 2));
  assert.equal(p.note(), '');
  assert.equal(p.gets(), invalid.length + 3);
});

test('lost response and failed refresh keep separate warnings until recovery', async t => {
  const p = await page(t);
  p.snapshot = null;
  await p.submit(() => { throw new Error('lost'); });
  assert.equal(p.value(), String(limit - 1));
  assert.match(p.note(), /未同步/);
  assert.match(p.note(), /结算.*未确认/);
  p.snapshot = counts(2);
  await p.tick(30000);
  p.visibility(false);
  await flush();
  assert.equal(p.value(), String(limit - 2));
  assert.doesNotMatch(p.note(), /未同步/);
  assert.match(p.note(), /结算.*未确认/);
  assert.deepEqual(p.requests, [getQuota, parse, getQuota, getQuota]);
});

test('old GET finishes while hidden before a new-day GET can start', async t => {
  const old = Promise.withResolvers();
  const p = await page(t, () => old.promise, '23:59:59');
  p.visibility(true);
  await p.tick(1000);
  old.resolve(Response.json(counts(limit)));
  await flush();
  assert.equal(p.value(), '-');
  assert.equal(p.gets(), 1);
  p.snapshot = counts(0);
  p.visibility(false);
  await flush();
  assert.equal(p.value(), String(limit));
  assert.equal(p.gets(), 2);
});

test('slow success before the parse deadline renders once and clears the timer', async t => {
  const p = await page(t);
  const reply = Promise.withResolvers();
  let signal;
  await p.submit(options => {
    signal = options.signal;
    return Promise.race([reply.promise, pending(options)]);
  });
  await p.tick(parseTimeoutMs - 1);
  assert.equal(signal.aborted, false);
  assert.deepEqual(p.requests, [getQuota, parse]);
  p.snapshot = counts(2);
  reply.resolve(success());
  await flush();
  assert.equal(p.rendered, 1);
  assert.equal(p.value(), String(limit - 2));
  assert.equal(p.note(), '');
  await p.tick(1);
  assert.equal(signal.aborted, false);
  assert.deepEqual(p.requests, [getQuota, parse, getQuota]);
});
