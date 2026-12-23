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
  p.context.Blob = Blob;
  p.api.start('/media','v.mp4');
  await flush();
  await p.click('share');
  assert.deepEqual(new Uint8Array(await p.shared[0].arrayBuffer()),bytes);
  assert.equal(stream.locked,false);
});

function mediaPart(from, end, total, etag = '"v1"') {
  const part = response(end-from, [end-from], 206);
  part.headers.set('Content-Range','bytes '+from+'-'+(end-1)+'/'+total);
  part.headers.set('ETag',etag);
  return part;
}

test('interrupted transfer retains prefix and only requests the missing bytes of the same file', async () => {
  const data = Uint8Array.from({length:8192},(_,i)=>i%251);
  const headers = {'Content-Type':'video/mp4','Content-Length':'8192',ETag:'"stable"'};
  const first = new Response(data.subarray(0,8100), {headers});
  const last = new Response(data.subarray(8100), {status:206,headers:{
    ...headers,'Content-Length':'92','Content-Range':'bytes 8100-8191/8192'
  }});
  const p = page(first,last);
  Object.assign(p.context,{Blob,File});
  const file = await p.api.readVideo('/video',new AbortController().signal,()=>{});
  assert.deepEqual(new Uint8Array(await file.arrayBuffer()),data);
  assert.equal(p.requests.length,2);
  assert.equal(p.requests[1].url,'/video');
  assert.equal(p.requests[1].opts.headers.Range,'bytes=8100-8191');
  assert.equal(p.requests[1].opts.headers['If-Range'],'"stable"');
  assert.equal(p.timers.size,0);
});

test('refuse a changed, truncated, wrong or ignored recovery range, never retry it indefinitely', async () => {
  const short = mediaPart(1024,2048,2048);
  short.body = response(1024,[500,'error']).body;
  const encoded = mediaPart(1024,2048,2048);
  encoded.headers.set('Content-Encoding','gzip');
  for (const next of [response(),short,encoded,mediaPart(1024,2048,2048,'"v2"'),
      mediaPart(1024,2048,4096),mediaPart(1023,2048,2048),response(0,[],416)]) {
    const first = response(2048,[1024,'error']);
    first.headers.set('ETag','"v1"');
    const p = page(first,next);
    await assert.rejects(p.api.readVideo('/video',new AbortController().signal,()=>{}));
    assert.equal(p.requests.length,2);
    assert.equal(p.timers.size,0);
    assert.equal(first.state.releases,1);
  }
});

test('idle timeout can resume; cancellation and weak validators never start a recovery', async () => {
  for (const mode of ['timeout','cancel','weak']) {
    const first = response(2048,[1024,'hang']);
    first.headers.set('ETag',mode === 'weak' ? 'W/"v1"' : '"v1"');
    const p = page(first,mediaPart(1024,2048,2048));
    p.api.start('/v','v.mp4');
    await flush();
    if (mode === 'cancel') p.click('close');
    p.tick(45000);
    await flush();
    assert.equal(p.requests.length,mode === 'timeout' ? 2 : 1);
    if (mode === 'timeout') {
      await p.click('share');
      assert.equal(p.shared[0].size,2048);
    }
    assert.equal(p.timers.size,0);
    assert.equal(first.state.releases,1);
  }
});

const size = 12 * 1048576, split = size / 3, hint = {size,etag:'"v1"'};
test('three validated non-overlapping ranges reassemble in order even if the middle finishes last',async()=>{
  const data = new Uint8Array(size);
  data.fill(1,0,split); data.fill(2,split,2*split); data.fill(3,2*split);
  const p = page();
  p.context.Blob = Blob;
  let middle;
  const ranges = [];
  p.context.fetch = async (url,opts)=>{
    const {Range:range,'If-Range':tag} = opts.headers;
    assert.equal(tag,hint.etag);
    ranges.push(range);
    const [,a,b] = range.match(/^bytes=(\d+)-(\d+)$/);
    const part = new Response(data.subarray(+a,+b+1),{status:206,headers:{
      'Content-Type':'video/mp4','Content-Range':'bytes '+a+'-'+b+'/'+size, ETag:tag
    }});
    if (+a === split) await new Promise(resolve=>{middle=resolve;});
    return part;
  };
  let high = 0;
  const job = p.api.readVideo('/video',new AbortController().signal,(n,total)=>{
    assert.ok(n >= high && n <= size);
    assert.equal(total,size);
    high = n;
  },hint);
  await flush();
  assert.deepEqual(ranges,[0,1,2].map(i=>'bytes='+i*split+'-'+((i+1)*split-1)));
  middle();
  const out = await job;
  assert.equal(high,size);
  assert.equal(Buffer.compare(Buffer.from(await out.arrayBuffer()),data),0);
  assert.equal(p.timers.size,0);
});

test('ignored first Range falls back to that one full response; save-data and stale hints never fan out',async()=>{
  for (const mode of ['ignored','weak','saveData','small','crossOrigin']) {
    const p = page(response());
    const options = {...hint};
    if (mode === 'weak') options.etag = 'W/"v1"';
    if (mode === 'saveData') p.context.navigator.connection = {saveData:true};
    if (mode === 'small') options.size = 4096;
    const url = mode === 'crossOrigin' ? 'https://other.example/v' : '/v';
    const result = await p.api.readVideo(url,new AbortController().signal,()=>{},options);
    assert.equal(result.size,2048);
    assert.equal(p.requests.length,1);
    assert.equal(Boolean(p.requests[0].opts.headers.Range),mode === 'ignored');
  }
});

test('failure aborts all readers; a backup URL never inherits the old ETag or partial bytes',async()=>{
  const first = mediaPart(0,split,size), peer = mediaPart(2*split,size,size);
  first.body = response(split,[1024,'hang']).body;
  peer.body = response(split,['hang']).body;
  const p = page(first,mediaPart(split,2*split,size,'"changed"'),peer,response());
  p.api.start(['/v','/next'],'v.mp4',hint);
  await flush();
  assert.equal(p.requests.length,4);
  assert.ok(p.requests.slice(0,3).every(r=>r.opts.signal.aborted));
  assert.equal(p.requests[3].opts.headers.Range,undefined);
  await p.click('share');
  assert.equal(p.shared[0].size,2048);
  assert.equal(p.timers.size,0);
});

for (const skin of ['closure', 'rossi']) {
  test(`${skin}: a new transfer takes over during the previous closing animation`, () => {
    const p = page();
    p.context.document.documentElement = {dataset:{skin}};
    const attrs = new Map();
    const bar = {style:{}, offsetWidth:0, parentElement:{clientWidth:300},
      setAttribute:(k,v)=>attrs.set(k,String(v)), removeAttribute:k=>attrs.delete(k)};
    let hidden = false;
    const hide = () => { hidden = true; };
    p.api.progress(bar, null);
    assert.equal(attrs.has('aria-valuenow'),false);
    p.api.progress(bar, 100, hide);
    assert.equal(attrs.get('data-arriving'),'long');
    assert.equal(bar.style.width,'100%');
    p.api.progress(bar, 42);
    p.tick(1000);
    assert.equal(hidden,false);
    assert.equal(attrs.has('data-arriving'),false);
    assert.equal(attrs.get('aria-valuenow'),'42');
    bar.offsetWidth = 290;
    p.api.progress(bar, 100, hide);
    assert.equal(attrs.get('data-arriving'),'short');
    assert.equal(hidden,false);
    p.tick(1000);
    assert.equal(hidden,true);
    assert.equal(attrs.has('data-arriving'),false);
  });

  test(`${skin}: closing and reopening a saved file does not replay the walk`, async () => {
    const p = page(response());
    p.context.document.documentElement = {dataset:{skin}};
    p.api.start('/file','v.mp4');
    const bar = p.boxes.at(-1).querySelector('.jx-fill');
    Object.assign(bar, {offsetWidth:0, parentElement:{clientWidth:300}});
    await flush();
    assert.equal(p.timers.size,1);
    p.click('close');
    assert.equal(p.timers.size,0);
    p.api.start('/file','v.mp4');
    assert.equal(p.requests.length,1);
    assert.equal(p.boxes.at(-1).querySelector('.jx-fill').style.width,'100%');
    assert.equal(p.boxes.at(-1).querySelector('.jx-track').hidden,false);
    assert.equal(p.timers.size,0);
  });
}

test('other skins and reduced motion have no closing delay', () => {
  for (const skin of ['dark','paper','rossi','closure']) {
    const p = page();
    p.context.document.documentElement = {dataset:{skin}};
    p.context.window.matchMedia = () => ({matches:skin==='closure' || skin==='rossi'});
    const bar = p.get('bar');
    let hidden = false;
    p.api.progress(bar, 12);
    p.api.progress(bar, 100, () => { hidden = true; });
    assert.equal(hidden,true);
    assert.equal(p.timers.size,0);
  }
});
