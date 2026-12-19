import test from 'node:test';
import assert from 'node:assert/strict';
import { page, response, limit, flush } from './helpers/save-fixture.mjs';

test('cancel, retry inside sheet, close and reopen with the same File', async () => {
  const p = page(response(), response());
  const trigger = p.get('download');
  p.api.start('/one','v.mp4',{trigger});
  await flush();
  await p.click('share');
  await p.click('share');
  assert.equal(p.requests.length,1);
  assert.equal(p.shared[0],p.shared[1]);
  p.click('close');
  p.api.start('/one','v.mp4',{trigger});
  await flush();
  assert.equal(p.requests.length,1);
  await p.click('share');
  assert.equal(p.shared[0],p.shared[2]);
  p.click('close');
  assert.match(trigger.next.textContent,/再次保存/);
  trigger.next.click();
  await p.click('share');
  assert.equal(p.shared[3],p.shared[0]);
  p.click('discard');
  assert.ok(trigger.next.removed);
  p.api.start('/one','v.mp4');
  await flush();
  assert.equal(p.requests.length,2);
});

test('changing source, resetting results and pagehide evict the only pending File', async () => {
  const p = page(...Array.from({length:5},()=>response()));
  for (const url of ['/one','/two','/one','/one','/one']) {
    p.api.start(url,'same.mp4');
    await flush();
    await p.click('share');
    p.click('close');
    if (p.shared.length === 3) p.api.reset();
    if (p.shared.length === 4) p.hide();
  }
  assert.equal(new Set(p.shared).size,5);
});

test('failed sharing allows file save and a new gesture, URLs expire even while open', async () => {
  const p = page(response());
  p.api.start('/file','v.mp4');
  await flush();
  p.context.navigator.share = async () => { throw Error('denied'); };
  await p.click('share');
  p.click('file');
  p.tick(59999);
  assert.deepEqual(p.revoked,[]);
  p.tick(1);
  assert.deepEqual(p.revoked,p.links);
  p.click('file');
  assert.notEqual(p.links[0],p.links[1]);
  let called = false;
  p.context.navigator.share = async () => { called=true; };
  const share = p.click('share');
  assert.ok(called);
  await share;
  assert.match(p.boxes.at(-1).querySelector('#jx-video-info').textContent,/确认/);
  p.click('close');
  p.tick(59999);
  assert.equal(p.revoked.length,1);
  p.tick(1);
  assert.deepEqual(p.revoked,p.links);
  assert.equal(p.requests.length,1);
});

for (const size of [limit+1,null]) test('oversized backup uses its own URL, length '+size, async () => {
  const backup = response(size,[limit,1]);
  const p = page(response(1,[],403),backup);
  assert.equal(p.api.start(['/bad','javascript:alert(1)'],'v.mp4'),false);
  p.api.start(['/bad','/backup?sig=x'],'v.mp4');
  await flush();
  p.click('file');
  assert.deepEqual(p.links,['/backup?sig=x']);
  assert.equal(backup.state.reads,size ? 0 : 2);
  assert.equal(backup.state.cancels,1);
  assert.equal(backup.state.releases,size ? 0 : 1);
  assert.equal(p.timers.size,0);
});

for (const size of [limit,null]) test('exactly 100 MiB completes, length '+size, async () => {
  const media = response(size,[limit-1,1]);
  const p = page(media);
  p.api.start('/ok','v.mp4');
  await flush();
  await p.click('share');
  assert.equal(p.shared[0].size,limit);
  assert.equal(media.state.releases,1);
  assert.equal(p.timers.size,0);
});

test('partial, truncated, interrupted and stalled responses never complete, retry is clean', async () => {
  for (const bad of [response(0,[2048]),response(2048,[2048],206),response(4096,[2048]),response(2048,[2048,'error']),response(null,[2048,'hang'])]) {
    const p = page(bad,response());
    p.api.start('/v','v.mp4');
    await flush();
    p.tick(45000);
    await flush();
    assert.notEqual(p.boxes[0].querySelector('.jx-pct').textContent,'100%');
    assert.equal(p.boxes[0].querySelector('.jx-share').textContent,'重试下载');
    assert.equal(p.timers.size,0);
    assert.ok(p.requests[0].opts.signal.aborted);
    p.click('share');
    await flush();
    await p.click('share');
    assert.equal(p.shared.length,1);
    assert.equal(p.requests.length,2);
    assert.equal(p.timers.size,0);
  }
});

test('cancel stops the reader, never advances to a backup or updates a newer dialog', async () => {
  const hanging = response(null,[2048,'hang']);
  const p = page(hanging,response());
  p.api.start(['/one','/backup'],'v.mp4');
  await flush();
  p.click('close');
  p.api.start('/new','new.mp4');
  await flush();
  assert.equal(hanging.state.cancels,1);
  assert.equal(hanging.state.releases,1);
  assert.equal(p.timers.size,0);
  assert.equal(p.requests.length,2);
  await p.click('share');
  assert.equal(p.shared[0].name,'new.mp4');
});

test('a simulated byte stream produces a byte-identical File',async () => {
  const bytes = new Uint8Array(4117);
  bytes.set([102,116,121,112],4);
  bytes[4116] = 255;
  const stream = new ReadableStream({start(controller) {
    controller.enqueue(bytes.subarray(0,100));
    controller.enqueue(bytes.subarray(100));
    controller.close();
  }});
  const p = page(new Response(stream, {headers:{'content-type':'video/mp4','content-length':String(bytes.length)}}));
  p.context.File = File;
  p.api.start('/media','v.mp4');
  await flush();
  await p.click('share');
  assert.deepEqual(new Uint8Array(await p.shared[0].arrayBuffer()),bytes);
  assert.equal(stream.locked,false);
});
