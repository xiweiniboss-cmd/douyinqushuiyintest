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

const douyinCDN = 'https://v5-hl-mly-ov.zjcdn.com/sign/time/video/tos/cn/clip/?mime_type=video_mp4&sig=a%2Bb';
const mediaRequest = (src,inline=false) => {
  const link = new URL(url);
  link.searchParams.set('url',src);
  if (inline) link.searchParams.set('inline','1');
  return dispatch(new Request(link,inline ? {headers:{Range:'bytes=0-1'}} : {}));
};

test('Douyin ZJ CDN works for size probing, preview, and full downloads',async t=>{
  const {readFileSync} = await import('node:fs');
  const src = readFileSync('_worker.js','utf8')+'\nexport {rankVideosBySize};';
  const {rankVideosBySize} = await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
  const requests = [];
  t.mock.method(globalThis,'fetch',async (href,init)=>{
    const range = new Headers(init.headers).get('Range');
    requests.push([href,range]);
    const end = range === 'bytes=0-0' ? 0 : range ? 1 : 2047;
    return new Response(new Uint8Array(end+1),{status:range ? 206 : 200, headers:{
      'Content-Type':'video/mp4', 'Content-Length':String(end+1),
      ...(range ? {'Content-Range':'bytes 0-'+end+'/2048'} : {})
    }});
  });
  assert.deepEqual((await rankVideosBySize([douyinCDN])).sizes,[2048]);
  const preview = await mediaRequest(douyinCDN,true);
  assert.equal(preview.status,206);
  assert.equal(preview.headers.get('content-range'),'bytes 0-1/2048');
  assert.match(preview.headers.get('content-disposition'),/^inline/);
  const download = await mediaRequest(douyinCDN);
  assert.equal(download.status,200);
  assert.equal((await download.arrayBuffer()).byteLength,2048);
  assert.deepEqual(requests, ['bytes=0-0','bytes=0-1',null].map(range=>[douyinCDN,range]));
});

test('ZJ CDN eligibility is checked on direct requests and redirects',async t=>{
  let redirect;
  const calls=[];
  t.mock.method(globalThis,'fetch',async href=>{
    calls.push(href);
    return href===source ? Response.redirect(redirect) : new Response('ok');
  });
  for(const invalid of [
    'https://www.ixigua.com/video/tos/cn/test',
    'https://v3-dy-a-x.ixigua.com.invalid/video/tos/cn/test',
    'https://v3-dy-a-x.ixigua.com/other',
    'https://v3-chameleon.usergrowth.com.cn/info',
    'https://other.usergrowth.com.cn/video/tos/cn/test',
    douyinCDN.replace('https:', 'http:'), douyinCDN.replace('zjcdn.com','zjcdn.com.invalid'),
    douyinCDN.replace('v5-hl-mly-ov','other'), douyinCDN.replace('video/tos','unrelated'),
    douyinCDN.replace('.com/','.com:8080/'),douyinCDN.replace('//v5','//user@v5')
  ]) {
    calls.length=0;
    redirect=invalid;
    assert.equal((await mediaRequest(invalid)).status,400);
    assert.equal((await mediaRequest(source)).status,400);
    assert.deepEqual(calls,[source]);
  }
  for (const host of ['v5-hl-mly-ov.zjcdn.com','v3-dy-a-x.ixigua.com','v3-chameleon.usergrowth.com.cn']) {
    redirect = douyinCDN.replace('v5-hl-mly-ov.zjcdn.com',host);
    assert.equal((await mediaRequest(source)).status,200);
    assert.equal((await mediaRequest(redirect)).status,200);
  }
});

test('partial media must match the requested offset and identify the exact bytes', async t => {
  let cancelled = 0;
  const fetch = t.mock.method(globalThis, 'fetch');
  for (const headers of [
    { 'Content-Range': 'bytes 5-8/9', 'Content-Encoding': 'gzip' },
    { 'Content-Range': 'bytes 4-7/9' },
    { 'Content-Range': 'bytes 5-8/9', 'Content-Length': '3' },
    { 'Content-Range': 'bytes 5-9/9' },
    {},
  ]) {
    fetch.mock.mockImplementation(async () => new Response(new ReadableStream({
      cancel() { cancelled++; },
    }), { status: 206, headers: { 'Content-Type': 'video/mp4', ...headers } }));
    const response = await get('bytes=5-8');
    if (response.status !== 502) await response.body?.cancel();
    assert.equal(response.status, 502);
    assert.equal(response.headers.has('content-range'), false);
  }
  assert.equal(cancelled, 5);
  fetch.mock.mockImplementation(async () => new Response('test', {status:206, headers:{
    'Content-Range':'bytes 5-8/9', 'Content-Type':'video/mp4', 'Content-Length':'4',
  }}));
  const suffix = await get('bytes=-4');
  assert.equal(suffix.status, 206);
  assert.equal(await suffix.text(), 'test');
});
