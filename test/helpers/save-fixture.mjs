import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
export { setImmediate as flush } from 'node:timers/promises';

export const limit = 104857600;
// Model large chunks without allocating a 100 MiB buffer in every suite.
class Media {
  constructor(parts, opts) {
    this.size = parts.reduce((n, part) => n + (part.byteLength ?? part.size), 0);
    this.type = opts.type;
  }
  slice() { return { text: async () => 'ftyp' }; }
}
class File extends Media {
  constructor(parts, name, opts) { super(parts, opts); this.name = name; }
}

export function response(length = 2048, sizes = [length], status = 200) {
  const headers = new Headers({'Content-Type': 'video/mp4'});
  if (length !== null) headers.set('Content-Length', length);
  const state = { reads: 0, cancels: 0, releases: 0 };
  let unblock;
  const reader = {
    async read() {
      const size = sizes[state.reads++];
      if (size === 'hang') return new Promise(resolve => { unblock = resolve; });
      if (size === 'error') throw Error('offline');
      return size === undefined ? {done:true} : {value:{byteLength:size}};
    },
    cancel() { state.cancels++; unblock?.({done:true}); return Promise.resolve(); },
    releaseLock() { state.releases++; }
  };
  return {state, headers, status, ok:status === 200 || status === 206,
    body:{getReader:()=>reader, cancel:reader.cancel}};
}

export function page(...responses) {
  const links = [], revoked = [], requests = [], shared = [], boxes = [], events = {};
  const timers = new Map(), nodes = {};
  let now = 0, id = 0;
  function element(tag) {
    const children = {};
    return {
      style:{}, textContent:'', focus(){}, scrollIntoView(){}, removeAttribute(){}, setAttribute(){},
      querySelector(key) { return children[key] ??= element(key); },
      click() { if (tag === 'a') links.push(this.href); return this.onclick?.(); },
      after(el) { this.next = el; }, remove(){ this.removed = true; },
      showModal(){this.open = true;}, close(){this.open = false;}
    };
  }
  const get = key => nodes[key] ??= element(key);
  const document = {createElement:element, getElementById:get, head:{append(){}},
    body:{append(el){ if (el.id === 'jx-video-save') boxes.push(el); }, appendChild(){}, removeChild(){}}};
  const navigator = {userAgent:'iPhone', canShare:()=>true,
    async share({files}) { shared.push(files[0]); throw new DOMException('cancel','AbortError'); }};
  const window = {File, AbortController, addEventListener(k, fn){ (events[k] ??= []).push(fn); }};
  const context = {document, navigator, window, File, Blob:Media, AbortController, location:{href:'https://site.test/'},
    URL:class extends URL {
      static createObjectURL(){ return 'blob:' + ++id; }
      static revokeObjectURL(url){ revoked.push(url); }
    },
    Date:{now:()=>now}, setTimeout(fn,ms){ timers.set(++id,{fn,time:now+ms}); return id; },
    clearTimeout(key){ timers.delete(key); },
    async fetch(url,opts){ requests.push({url,opts}); return responses.shift(); }};
  const path = existsSync('video-save.js') ? 'video-save.js' : 'public/video-save.js';
  runInNewContext(readFileSync(path,'utf8'), context);
  return {api:window.JxVideoSave, get, context, shared, links, revoked, requests, timers, boxes,
    click:key=>boxes.at(-1).querySelector('.jx-'+key).click(),
    hide(){ for (const f of events.pagehide || []) f({}); },
    tick(ms){ now+=ms; for (const [key,t] of timers) if (t.time<=now) { timers.delete(key); t.fn(); } }};
}
