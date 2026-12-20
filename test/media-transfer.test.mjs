import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../_worker.js';
const dispatch = request => worker.fetch(request,{},{waitUntil(){}});

const source = 'https://v.douyinvod.com/test.mp4';
const url = new URL('https://example.com/api/dl?download=1');
url.searchParams.set('url',source);
const get = (range='bytes=5-8') => dispatch(new Request(url,{
  headers:{Range:range,'If-Range':'"v1"',Cookie:'private=1'}
}));

test('single range and If-Range survive the download proxy without forwarding cookies',async t=>{
  let upstream;
  t.mock.method(globalThis,'fetch', async (_,init)=>{
    upstream = new Headers(init.headers);
    return new Response('test',{status:206,headers:{ETag:'"v1"','Content-Range':'bytes 5-8/9',
      'Content-Type':'video/mp4','Set-Cookie':'should-not-leak=1','Content-Length':'4'}});
  });
  const r = await get();
  assert.equal(r.status,206);
  assert.equal(upstream.get('Range'),'bytes=5-8');
  assert.equal(upstream.get('If-Range'),'"v1"');
  assert.equal(upstream.get('Accept-Encoding'),'identity');
  assert.equal(upstream.has('cookie'),false);
  assert.equal(r.headers.get('ETag'),'"v1"');
  assert.equal(r.headers.get('Content-Range'),'bytes 5-8/9');
  assert.equal(r.headers.has('Set-Cookie'),false);
  assert.equal(await r.text(),'test');
});

test('proxy drops invalid ranges, does not advertise encoded offsets, and handles upstream failures',async t=>{
  let headers;
  t.mock.method(globalThis,'fetch',async (_,init)=>{
    headers = new Headers(init.headers);
    return new Response('test',{headers:{ETag:'"v1"','Content-Encoding':'gzip','Content-Length':'4'}});
  });
  const r = await get('bytes=-');
  assert.equal(r.status,200);
  assert.equal(headers.has('range'),false);
  assert.equal(headers.has('if-range'),false);
  assert.equal(r.headers.has('etag'),false);
  assert.equal(r.headers.has('content-length'),false);
  await r.body.cancel();
  globalThis.fetch.mock.mockImplementation(async ()=>{throw Error('offline');});
  assert.equal((await get()).status,502);
});

test('416 retains valid total size and releases the error body', async t=>{
  let cancelled = false;
  t.mock.method(globalThis,'fetch',async ()=>new Response(new ReadableStream({
    cancel(){cancelled=true;}
  }),{status:416,headers:{'Content-Range':'bytes */2'}}));
  const r = await get();
  assert.equal(r.status,416);
  assert.equal(r.headers.get('content-range'),'bytes */2');
  assert.equal(cancelled,true);
});

test('a known good primary cancels slow probes and keeps unprobed alternatives',async t=>{
  const {readFileSync} = await import('node:fs');
  const src = readFileSync('_worker.js','utf8')+'\nexport {rankVideosBySize};';
  const {rankVideosBySize} = await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  const urls = [source,source+'?2',source+'?3',source+'?4'];
  const pending = [];
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    if (url === source) return new Response(new Uint8Array(1),{status:206,
      headers:{'Content-Range':'bytes 0-0/12345',ETag:'"good"'}});
    pending.push(init.signal);
    return new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(Error('cancel'))));
  });
  const result = await rankVideosBySize(urls);
  assert.deepEqual(result.videos,urls);
  assert.equal(result.sizes[0],12345);
  assert.equal(result.etag,'"good"');
  assert.equal(pending.length,2);
  assert.ok(pending.every(signal=>signal.aborted));
  globalThis.fetch.mock.mockImplementation(async url => url===urls[3] ?
    new Response(new Uint8Array(1),{status:206,headers:{'Content-Range':'bytes 0-0/2222',ETag:'"alt"'}}) :
    new Response('gone',{status:404}));
  const alt=await rankVideosBySize(urls);
  assert.equal(alt.videos[0],urls[3]);
  assert.equal(alt.sizes[0],2222);
  assert.equal(alt.etag,'"alt"');
});
