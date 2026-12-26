// Live illustration. Keep the original CSS artwork until the first frame is ready.
(() => {
  'use strict';
  const root=document.documentElement;
  const host=document.querySelector('.jx-hero') || document.querySelector('.wrap,.page');
  const panel=document.querySelector('#skins');
  const key='jx-motion-v1';
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let selected;
  try { selected=localStorage.getItem(key); } catch {}
  const preferred=()=>['0','1','2'].includes(selected)?Number(selected):(reduce.matches?0:1);
  setupPixelClicks();
  if (!host || !panel || !window.ResizeObserver || !window.IntersectionObserver) return;
  const legacy=!host.matches('.jx-hero');
  const make=(tag,id,parent)=>{
    const el=document.createElement(tag);
    el.id=id;parent.append(el);
    return el;
  };
  const canvas=document.createElement('canvas');
  canvas.id='cl-motion-light';
  let ctx;
  try { ctx=canvas.getContext('2d'); } catch { return; }
  if(!ctx)return;
  const group=make('div','cl-motion-controls',panel);
  group.setAttribute('role','group');
  group.setAttribute('aria-label','人物动效');
  const stage=make('div','cl-motion-stage',host);
  stage.setAttribute('aria-hidden','true');
  let actor=make('canvas','cl-motion-actor',stage);
  stage.append(canvas);
  const dialog=make('dialog','cl-motion-detail',document.body);
  dialog.setAttribute('aria-label','可露希尔动态特写');
  const close=make('button','cl-motion-return',dialog);
  close.type='button';close.textContent='返回';
  close.onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{
    if(failed||dialog.open)return;
    stage.prepend(actor);
    sizeDirty=true;sync();
  });
  const buttons=['静止','自然','灵动','特写'].map((label,i)=>{
    const b=make('button','cl-motion-'+i,group);
    b.textContent=label;b.type='button';
    b.onclick=()=>{
      if(failed)return;
      if(i===3){
        dialog.prepend(actor);
        try { dialog.showModal(); } catch { failedLoad();return; }
        sizeDirty=true;sync();return;
      }
      selected=String(i);
      try{localStorage.setItem(key,selected)}catch{}
      sync();
    };
    return b;
  });
  let render,loading=false,failed=false,visible=false,sizeDirty=true;
  let mode=preferred(),prev=0,time=0,width,height,size,cx,cy,id;
  let view;
  function resize(){
    const phone=matchMedia(legacy?'(max-width:840px)':'(max-width:959px)').matches;
    const ratio=Math.min(devicePixelRatio,1.6);
    width=stage.clientWidth;height=stage.clientHeight;
    size=legacy?(phone?600:Math.min(width*.95,1050)):(phone?590:Math.min(width*.93,1060));
    cx=width/2+(phone?width*.25:legacy?Math.min(width*.21,250):Math.min(.19*width,240));
    cy=height/2;
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const portrait=matchMedia('(max-width:600px)').matches;
    view=dialog.open?(portrait?[257,-35,357,540]:[162,4,490,392]):[-220,-380,1280,1280];
    const w=dialog.open?(portrait?714:1080):Math.min(1400,Math.round(size*ratio*1.14));
    const h=Math.round(w*view[3]/view[2]);
    if(actor.width!==w||actor.height!==h){actor.width=w;actor.height=h;}
    sizeDirty=false;
  }
  function failedLoad(){
    if(failed)return;
    failed=true;stage.classList.remove('cl-live');
    cancelAnimationFrame(id);
    release();
    group.hidden=true;
    if(dialog.open)dialog.close();
    if(actor.parentNode!==stage)stage.prepend(actor);
  }
  canvas.addEventListener('contextlost',failedLoad);
  function lost(event) {
    if (event.target === actor) failedLoad();
  }
  actor.addEventListener('webglcontextlost',lost);
  function release(){
    if(!loading && !render)return;
    const previous=actor;
    previous.removeEventListener('webglcontextlost',lost);
    actor=document.createElement('canvas');
    actor.id='cl-motion-actor';
    actor.addEventListener('webglcontextlost',lost);
    previous.remove();
    stage.prepend(actor);
    loading=false;
    render=null;
    sizeDirty=true;
    canvas.width=canvas.height=1;
    previous.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  async function init(){
    loading=true;
    const target=actor;
    try{
      const draw=await renderer(target);
      if(failed || target!==actor)return;
      if(!draw)return failedLoad();
      render=draw;
      sync();
    }catch{if(target===actor)failedLoad()}
  }
  function sync(){
    if(failed)return;
    cancelAnimationFrame(id);
    const active=root.dataset.skin==='closure';
    if(!active&&dialog.open)dialog.close();
    mode=preferred();
    buttons.slice(0,3).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===mode)));
    if(!active||!mode||dialog.open)stage.classList.remove('cl-live');
    if(!active||(!mode&&!dialog.open)){release();return;}
    if(document.hidden||!(dialog.open||(visible&&mode)))return;
    if(!render){if(!loading)init();return;}
    prev=performance.now()-35;frame(performance.now());
  }
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()}).observe(stage);
  new ResizeObserver(()=>{sizeDirty=true;sync()}).observe(stage);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-skin']});
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('resize',()=>{sizeDirty=true;sync()});
  window.addEventListener('storage',e=>{if(e.key===key){selected=e.newValue;sync()}});
  reduce.addEventListener('change',sync);
  const TAU = Math.PI*2;
  const colors=['#64ffef','#ff6574','#b19aff','#fff6df'];
  const rand=(n)=> Math.abs((Math.sin(n*157.34+19)*9317.33)%1);
  const motes=Array.from({length:48},(_,i)=>({
    x:(rand(i)-.49)*.9, y:rand(i+101), v:.026+rand(i+85)*.065,
    r:rand(i+12)*1.6+.5,c:colors[i%4],s:rand(i+124)*TAU
  }));
  const glowSprites=new Map();
  function halo(x,y,r,color,strength){
    let glow=glowSprites.get(color);
    if(!glow){
      glow=document.createElement('canvas');
      glow.width=glow.height=128;
      const brush=glow.getContext('2d');
      const g=brush.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,color);g.addColorStop(1,color+'00');
      brush.fillStyle=g;
      brush.fillRect(0,0,128,128);
      glowSprites.set(color,glow);
    }
    ctx.globalAlpha=strength;
    ctx.drawImage(glow,x-r,y-r,2*r,2*r);
  }
  function frame(now) {
    if(failed)return;
    try{
      if(now-prev>=32)drawFrame(now);
      if(mode&&!failed)id=requestAnimationFrame(frame);
    }catch{failedLoad()}
  }
  function drawFrame(now){
    time+=Math.min(120,now-prev)/1000;prev=now;
    if(sizeDirty)resize();
    render(time,mode,view);
    if(dialog.open)return;
    const t=time*(mode===2?1.55:1), gain=mode===2?1:.62;
    const pulse=.5+.5*Math.sin(t*1.8);
    ctx.clearRect(0,0,width,height);
    ctx.save();
    ctx.translate(cx,cy);ctx.scale(size/1000,size/1000);
    ctx.globalCompositeOperation='lighter';
    // Light in the sky and instrument markings, independent of the page artwork.
    halo(-6,-216,145,'#ff4259',(.14+.34*pulse)*gain);
    halo(214,-176,115,'#4372ff',(.32-.2*pulse)*gain);
    ctx.save();ctx.translate(-6,-95);
    for (const [radius,rate,color] of [[132,.33,'#ff9a90'],[145,-.31,'#66f8ff'],[175,.105,'#af9bff']]){
      for(let k=0;k<64;k+=2){
        const a=Math.PI+((k/64+t*rate*.12)%1+1)%1*Math.PI;
        const length=k%16===0?.33:k%8===0?.07:.009;
        const fade=Math.min(1,(a-Math.PI)*3,(TAU-a)*3);
        ctx.globalAlpha=gain*fade*(k%8===0?.95:.55);
        ctx.strokeStyle=color;ctx.lineWidth=k%8===0?2.4:1.3;
        ctx.beginPath();ctx.arc(0,0,radius,a,Math.min(TAU,a+length));ctx.stroke();
        if(k%16===0)halo(Math.cos(a)*radius,Math.sin(a)*radius,9,color,.95*gain*fade);
      }
    }
    ctx.restore();
    for (const sign of [-1,1]){
      const u=(t*.54+(sign+1)*.18)%1;
      const x=sign*(128+u*285);
      const beam=ctx.createLinearGradient(x-sign*135,0,x,0);
      beam.addColorStop(0,'#ff335500');beam.addColorStop(1,'#ffb09a');
      ctx.fillStyle=beam;ctx.globalAlpha=Math.sin(u*Math.PI)*gain;
      ctx.fillRect(x,-38,-sign*119,2.5);
      halo(x,-37,18,'#ff404a',Math.sin(u*Math.PI)*gain);
      halo(x,-37,4,'#fff4e4',Math.sin(u*Math.PI)*gain);
      const scan=(t*.22+sign*.13+1)%1;
      const sy=scan*460-220;
      ctx.globalAlpha=gain*.45*Math.sin(scan*Math.PI);
      ctx.fillStyle='#63ecea';
      for(let j=0;j<16;j++){
        ctx.fillRect(sign*(170+13*j),sy+Math.sin(j*.6)*6,sign*(j%5?5:10),j%5?1:2);
      }
    }
    for(const [i,m] of motes.entries()){
      if(mode===1&&i%2)continue;
      let u=(m.y+t*m.v)%1, y=310-u*630;
      let x=m.x*1000+13*Math.sin(u*7+m.s);
      if(x< -275||Math.abs(x)<130&&y>-166) continue;
      const a=Math.sin(u*Math.PI)*(.55+.4*Math.sin(t*2+m.s))*gain;
      halo(x,y,m.r*6,m.c,a*.62);
      ctx.fillStyle=m.c;ctx.globalAlpha=a;ctx.fillRect(x,y,m.r*1.5,m.r*2.5);
    }
    ctx.restore();
    if(!failed)stage.classList.add('cl-live');
  }
  sync();
  async function renderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:false});
 if(!gl||gl.getParameter(gl.MAX_TEXTURE_SIZE)<1024)return;
 function checkGL(){
  if(failed||gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL unavailable');
 }
 const prog=gl.createProgram();
 if(!prog)return;
 function shader(type,code){
  const s=gl.createShader(type);
  if(!s)throw Error('No shader');
  gl.shaderSource(s,code);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
  gl.attachShader(prog,s)
 }
 shader(gl.VERTEX_SHADER,`
 precision highp float;
 attribute vec2 p;
 uniform vec4 view;
 uniform float phase, strength, front;
 varying vec2 uv;
 vec2 rot(vec2 d,float a){float c=cos(a),s=sin(a);return vec2(d.x*c-d.y*s,d.x*s+d.y*c)-d;}
 float ease(float l,float r,float v){return smoothstep(l,r,v);}
 void main(){
   float x=p.x,y=p.y;
   vec2 pos=p;
   uv=(p+vec2(220.,380.))/1280.;
   if(front>0.5){
    float a=phase;
    float lift=sin(2.*a-.85);
    float breath=sin(2.*a-.45)+.24*sin(4.*a+.2);
    float greet=pow(.5+.5*cos(2.*a-2.35),4.);
    float upper=1.-ease(225.,360.,y);
    float head=ease(340.,419.,x)*(1.-ease(493.,515.,x))*(1.-ease(178.,226.,y));
    float hand=ease(501.,519.,x)*(1.-ease(548.,562.,x))*(1.-ease(192.,254.,y));
    float tail=(1.-ease(330.,426.,x))*(1.-ease(125.,183.,y))*ease(283.,317.,x);
    float strand=(1.-ease(43.,110.,y))*ease(370.,404.,x);
    float scarfL=1.-ease(68.,333.,x);
    float scarfR=ease(548.,677.,x)*(1.-ease(169.,263.,y));
    float sleeve=(1.-ease(242.,351.,x))*ease(146.,207.,y);
    float kick=(1.-ease(371.,424.,x))*ease(341.,380.,y)*(1.-ease(411.,438.,y));
    float boot=ease(433.,513.,y);
    vec2 drift=vec2(4.5*sin(a+.6)+1.6*sin(3.*a),-7.3*lift-1.6*sin(3.*a+.34));
    vec2 delta=drift;
    // Spine, rib cage, neck
    delta+=rot(p-vec2(433.,335.),.025*sin(a-.65)+.014*sin(2.*a+.45))*upper;
    delta.y-=upper*(2.15*breath+2.3*greet);
    delta+=vec2(x-436.,y-302.)*vec2(.020,.012)*breath*ease(326.,401.,x)*(1.-ease(462.,512.,x))*ease(182.,233.,y)*(1.-ease(260.,345.,y));
    float tilt=.049*sin(a-.4)-.097*greet+.015*sin(4.*a-.7);
    delta+=head*(rot(p-vec2(451.,198.),tilt)+vec2(0.,1.65*cos(4.*a)*greet));
    // Peace sign: forearm follows the shoulder, then the wrist catches up
    float flick=sin(12.*a-1.0);
    delta+=hand*(rot(p-vec2(523.,247.),.04*sin(2.*a)+greet*(.092+.055*sin(12.*a-.35)))+vec2(0.,-5.5*greet));
    delta+=hand*(1.-ease(183.,216.,y))*rot(p-vec2(524.,194.),.052*sin(3.*a)+greet*(.218*flick-.032));
    // Hair, ribbons, loose jacket and extended arm
    delta+=tail*vec2(6.*sin(2.*a+1.6+x*.023),12.*sin(3.*a+x*.024)+4.*sin(5.*a+x*.015));
    delta+=strand*vec2(9.*sin(3.*a+y*.029),3.*sin(4.*a));
    delta+=scarfL*vec2(5.*sin(2.*a+x*.019),18.*sin(2.*a+x*.018)+6.*sin(4.*a+x*.021));
    delta+=scarfR*vec2(4.*sin(3.*a-x*.021),21.*sin(2.*a-x*.018+.35)+6.*sin(5.*a-x*.02));
    delta+=sleeve*vec2(-2.*sin(2.*a+.5),5.7*sin(2.*a+.1));
    delta+=ease(462.,554.,x)*ease(222.,297.,y)*(1.-ease(311.,345.,y))*vec2(5.*sin(2.*a+y*.018),3.*sin(3.*a));
    delta+=kick*rot(p-vec2(427.,424.),.16*sin(2.*a-1.5)+.046*sin(3.*a));
    delta+=boot*rot(p-vec2(444.,429.),.105*sin(2.*a-.1)+.040*sin(a));
    pos+=strength*delta;
   }
   gl_Position=vec4(((pos-view.xy)/view.zw-.5)*vec2(2.,-2.),0.,1.);
 }`);
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 varying vec2 uv;
 uniform sampler2D img;
 uniform float blink;
 void main(){
   vec4 col=texture2D(img,uv);
   if(blink>0. && abs(uv.x-.5248)<.0098 && abs(uv.y-.427)<.0068){
     vec4 shut=texture2D(img,uv-vec2(0.,950./2392.));
     col=mix(col,shut,blink);
   }
   gl_FragColor=col;
 }`);
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const uniforms=new Map();
 const loc=x=>{
  if(!uniforms.has(x))uniforms.set(x,gl.getUniformLocation(prog,x));
  return uniforms.get(x);
 };
 const set=(x,v)=>gl.uniform1f(loc(x),v);
 const p=gl.getAttribLocation(prog,'p');
 gl.enableVertexAttribArray(p);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 function part(im,left,top,w,h,n,m){
  const xy=[],tri=[];
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   xy.push(left+w*i/n,top+h*j/m);
   if(i<n&&j<m){let k=j*(n+1)+i;tri.push(k,k+1,k+n+1,k+n+1,k+1,k+n+2)}
  }
  let v=gl.createBuffer(),f=gl.createBuffer(),tex=gl.createTexture();
  if(!v||!f||!tex)throw Error('WebGL allocation failed');
  gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(xy),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,f);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri),gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  checkGL();
  return ()=>{gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,f);gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)}
 }
 checkGL();
 const [bg,fg]=await Promise.all(['/closure-plate.webp','/closure-actor.webp'].map(async url=>{
  const im=new Image(); im.src=url; await im.decode();return im;
 }));
 checkGL();
 const plate=part(bg,-220,-380,1280,1280,1,1),actor=part(fg,0,0,720,560,32,24);
 return (t,level=1,view=[-220,-380,1280,1280])=>{
  gl.viewport(0,0,canvas.width,canvas.height);

  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform4fv(loc('view'),view);set('phase',Math.PI*.25*(t%8));set('strength',[0,1,1.42][level]);
  set('front',0);set('blink',0);plate();
  const d=Math.min(...[1.45,4.04,4.36,6.97].map(at=>Math.abs(t%8-at)));
  let b=Math.min(1,Math.max(0,(.127-d)/.086));
  set('front',1);set('blink',level?b*b*(3-2*b):0);actor();

 };
  }

  // Keep click sprites independent of the WebGL portrait and its fallback.
  function setupPixelClicks() {
    const duration=780, halfX=84, halfY=76, anchor=60;
    const active=[];
    const density=()=>Math.min(2,Math.max(1,window.devicePixelRatio||1));
    let atlas, ticker;
    const enabled=()=>root.dataset.skin==='closure' && !reduce.matches && preferred()!==0 && !document.hidden;

    // Snap the eight poses to one shared grid, with the same hairline in each.
    // Render once per display density. No resampling during the hop.
    const walk=new Image();
    walk.onload=()=>{if(enabled())atlas=prepare(density());};
    walk.src='/closure-walk.svg';
    function prepare(scale) {
      const w=Math.round(54*scale), h=Math.round(65*scale);
      const rim=Math.round(1.6*scale);
      const width=w+rim*2, height=h+rim*2;
      // Render the vector at 2×, then take one sharp sample per output pixel.
      const source=document.createElement('canvas');
      source.width=walk.naturalWidth*2;
      source.height=walk.naturalHeight*2;
      const full=source.getContext('2d');
      if(!full)return;
      full.drawImage(walk,0,0,source.width,source.height);
      const poses=document.createElement('canvas');
      poses.width=width*8; poses.height=height;
      const pixels=poses.getContext('2d');
      if(!pixels)return;
      pixels.imageSmoothingEnabled=false;
      for(let i=0;i<8;i++){
        pixels.drawImage(source,i*240,[4,8,2,0][i%4],240,288,i*width+rim,rim,w,h);
      }
      const sheet=poses.cloneNode();
      const ink=sheet.getContext('2d');
      if(!ink)return;
      const diag=Math.round(rim*Math.SQRT1_2);
      for(const [x,y] of [[-rim,0],[rim,0],[0,-rim],[0,rim],
                          [-diag,-diag],[-diag,diag],[diag,-diag],[diag,diag]]){
        ink.drawImage(poses,x,y);
      }
      ink.globalCompositeOperation='source-in';
      ink.fillStyle='#a5caff';
      ink.fillRect(0,0,sheet.width,sheet.height);
      ink.globalCompositeOperation='source-over';
      ink.drawImage(poses,0,0);
      return {sheet,width,height,scale};
    }

    const stars=[[-37,-6,'#6afff1'],[35,10,'#ff82aa'],[25,-26,'#fff0a0'],[-29,21,'#b899ff']];
    function draw({ctx,above,sprite},t) {
      const {sheet,width,height,scale}=sprite;
      ctx.clearRect(-ctx.canvas.width/2,-ctx.canvas.height/2,ctx.canvas.width,ctx.canvas.height);
      const x=Math.round(28*t*scale)-Math.floor(width/2);
      const hop=Math.round((136*t*(1-t)+10*t)*scale);
      const edge=Math.round(anchor*scale)-hop;
      const y=above?edge-height:-edge;
      const fade=Math.min(1,(1-t)*3.5);
      ctx.globalAlpha=fade;
      const frame=Math.floor(t*8);
      ctx.drawImage(sheet,frame*width,0,width,height,x,y,width,height);
      const u=Math.round(2*scale);
      for(const [i,[dx,dy,color]] of stars.entries()){
        const phase=t*1.25-i*.1;
        if(phase<=0 || phase>=1)continue;
        const px=x+Math.round(width/2+dx*(.82+phase*.45)*scale);
        const py=y+Math.round(height/2+(dy-phase*18)*scale);
        const r=Math.round(2*Math.sin(phase*Math.PI));
        ctx.globalAlpha=fade*Math.sin(phase*Math.PI);
        ctx.fillStyle=color;
        ctx.fillRect(px-r*u,py,(r*2+1)*u,u);
        ctx.fillRect(px,py-r*u,u,(r*2+1)*u);
        ctx.fillStyle='#fff';
        ctx.fillRect(px,py,u,u);
      }
    }
    function clear(){
      cancelAnimationFrame(ticker);
      for(const {ctx} of active)ctx.canvas.remove();
      active.length=0;
    }
    function tick(now){
      if(!enabled())return clear();
      while(active.length && now-active[0].start>=duration)active.shift().ctx.canvas.remove();
      for(const item of active)draw(item,Math.max(0,now-item.start)/duration);
      if(active.length)ticker=requestAnimationFrame(tick);
    }
    // WebKit needs an element listener for taps on text and backgrounds.
    root.addEventListener('click',event=>{
      // One native click covers touch and mouse. Ignore keyboard and forwarded clicks.
      if(!event.detail || event.button!==0 || !enabled() || !walk.complete || !walk.naturalWidth)return;
      // A move between monitors or browser zoom can change the pixel grid.
      const scale=density();
      if(atlas?.scale!==scale)atlas=prepare(scale);
      if(!atlas)return;
      const c=document.createElement('canvas');
      c.width=2*Math.round(halfX*scale); c.height=2*Math.round(halfY*scale);
      const ctx=c.getContext('2d');
      if(!ctx)return;
      const x=Math.min(innerWidth-32,Math.max(32,event.clientX));
      const above=event.clientY>=116;
      c.className='cl-pixel-click';
      c.setAttribute('aria-hidden','true');
      Object.assign(c.style,{
        position:'fixed',pointerEvents:'none',userSelect:'none',zIndex:'2147483647',
        imageRendering:'pixelated',width:halfX*2+'px',height:halfY*2+'px',
        left:Math.round(x-halfX)+'px',top:Math.round(event.clientY-halfY+(above?-anchor:anchor))+'px'
      });
      ctx.imageSmoothingEnabled=false;
      ctx.translate(c.width/2,c.height/2);
      ctx.scale(x>innerWidth/2?-1:1,1);
      const modal=event.composedPath().find(el=>el.localName==='dialog' && el.open);
      (modal || document.body).append(c);
      if(active.length>=6)active.shift().ctx.canvas.remove();
      active.push({ctx,above,sprite:atlas,start:performance.now()});
      if(active.length===1)ticker=requestAnimationFrame(tick);
    },{capture:true,passive:true});
    document.addEventListener('visibilitychange',clear);
    window.addEventListener('pagehide',clear);
  }
})();
