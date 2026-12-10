/* Engine: builds the text steps, maps scroll to a state index t, and drives the stage, the panel and the bars. */
(function(){
'use strict';
var S=BUS.STATES,N=S.length,fx=BUS.fx,cl=fx.cl,ease=fx.ease,UI=BUS.UI;
var reduce=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
var lang='ar';
try{var saved=localStorage.getItem('bus-lang');if(saved==='en'||saved==='ar')lang=saved;}catch(e){}

var story=document.getElementById('story'),elPost=document.getElementById('post'),elNo=document.getElementById('chapNo'),
    elName=document.getElementById('chapName'),elWho=document.getElementById('who'),elLang=document.getElementById('lang'),
    elTicks=document.getElementById('ticks'),elDim=document.getElementById('dim'),labels=document.getElementById('labels'),
    panel=document.getElementById('panel'),pctx=panel.getContext('2d');
var W=window.innerWidth,H=window.innerHeight,centers=[],steps=[],pw=1,ph=1;

function tr(o){return typeof o==='string'?o:(o?o[lang]:'');}
function pad(n){return (n<10?'0':'')+n;}

/* ---- text steps ---------------------------------------------------------------------- */
function render(){
  var html='<span id="top"></span>';
  S.forEach(function(s,i){
    html+='<section class="step'+(s.hero?' hero':'')+'" data-i="'+i+'"><div class="card">';
    if(s.hero)html+='<div class="kicker"><span>'+tr(UI.course)+'</span><span class="ltr">CS317</span></div><h1>'+tr(s.h)+'</h1>';
    else html+='<h2>'+tr(s.h)+'</h2>';
    html+='<p>'+tr(s.p)+'</p>';
    if(s.extra)html+=tr(s.extra);
    if(s.hero)html+='<p class="hint"><kbd>Space</kbd><span>'+tr(UI.hint)+'</span></p>';
    if(s.last)html+='<button class="again" type="button" id="again">'+tr(UI.again)+'</button>';
    html+='</div></section>';
  });
  story.innerHTML=html;
  steps=[].slice.call(story.querySelectorAll('.step'));
  document.getElementById('again').addEventListener('click',function(){go(0);});
  document.documentElement.lang=lang;
  document.body.classList.toggle('en',lang==='en');
  document.title=tr(UI.site);
  document.querySelector('.mark strong').textContent=tr(UI.site);
  elLang.textContent=tr(UI.langBtn);
  TAGS.forEach(function(o){var d=BUS.TAGS[o.id];o.el.innerHTML='<b>'+tr(d)+'</b>'+(d.lat?'<span class="ltr">'+d.lat+'</span>':'');});
  lastHud='';
}

/* ---- tags pinned to points of the 3D stage ------------------------------------------- */
var TAGS=Object.keys(BUS.TAGS).map(function(id){
  var el=document.createElement('div');el.className='tag'+(BUS.TAGS[id].cls?' '+BUS.TAGS[id].cls:'');labels.appendChild(el);
  return {id:id,el:el,on:false};
});
var pt={x:0,y:0,front:true};
function tags(t,dim){
  var kr=Math.round(t),list=dim>0.3?[]:(S[kr].tags||[]),d=cl((t-0.18)/0.74);
  TAGS.forEach(function(o){
    var on=list.indexOf(o.id)>=0;
    if(on&&kr===1){if(o.id==='ctrl')on=d>0.45;else if(o.id==='addr')on=d>0.65;else if(o.id==='data')on=d>0.85;}
    if(on&&o.id==='clash')on=fx.Q(t,3)>0.76;
    if(on&&o.id==='bpnew')on=fx.Q(t,15)>0.6;
    if(on&&(o.id==='master'||o.id==='slave'))on=fx.Q(t,24)>0.88;
    if(on){BUS.scene.project(o.id,pt);on=pt.front;
      if(on)o.el.style.transform='translate('+pt.x.toFixed(1)+'px,'+(pt.y-18).toFixed(1)+'px) translate(-50%,-100%)';}
    if(o.on!==on){o.on=on;o.el.classList.toggle('on',on);}
  });
}

/* ---- scroll position -> state index --------------------------------------------------- */
function measure(){
  W=window.innerWidth;H=window.innerHeight;
  centers=steps.map(function(s){var r=s.getBoundingClientRect();return r.top+window.scrollY+r.height/2;});
}
function rawT(){
  var y=window.scrollY+H/2;
  if(y<=centers[0])return 0;
  for(var k=0;k<N-1;k++)if(y<=centers[k+1])return k+(y-centers[k])/(centers[k+1]-centers[k]);
  return N-1;
}
function go(i,instant){
  i=Math.max(0,Math.min(N-1,i));
  window.scrollTo({top:centers[i]-H/2,behavior:(instant||reduce)?'auto':'smooth'});
}
/* Space and the arrows move one state at a time, so a presenter talks over a still frame. */
window.addEventListener('keydown',function(e){
  if(e.target&&e.target.closest&&e.target.closest('button,a,input,textarea'))if(e.code==='Space'||e.key==='Enter')return;
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  var fwd=(e.code==='Space'&&!e.shiftKey)||e.key==='ArrowDown'||e.key==='PageDown'||e.key==='ArrowLeft';
  var back=(e.code==='Space'&&e.shiftKey)||e.key==='ArrowUp'||e.key==='PageUp'||e.key==='ArrowRight';
  if(e.key==='Home'){e.preventDefault();go(0);return;}
  if(e.key==='End'){e.preventDefault();go(N-1);return;}
  if(!fwd&&!back)return;
  e.preventDefault();
  /* count from the state we are heading to, so quick presses each advance one state */
  var now=performance.now(),base=(navI!==null&&now-navAt<1500)?navI:Math.round(rawT());
  navI=Math.max(0,Math.min(N-1,base+(fwd?1:-1)));navAt=now;go(navI);
});
var navI=null,navAt=0;
document.getElementById('home').addEventListener('click',function(e){e.preventDefault();go(0);});
elLang.addEventListener('click',function(){
  var k=Math.round(ts);
  lang=lang==='ar'?'en':'ar';
  try{localStorage.setItem('bus-lang',lang);}catch(e){}
  render();measure();go(k,true);elLang.blur();
});

/* ---- bars ------------------------------------------------------------------------------ */
var lastHud='';
elTicks.innerHTML=BUS.CHAPTERS.map(function(){return '<i></i>';}).join('');
var tickEls=[].slice.call(elTicks.children);
function post3d(k,q,time){
  switch(k){
    case 0:return 'NO BUS';
    case 1:return q<0.3?'NO BUS':'IDLE';
    case 2:return q>=1?'RECEIVED':q>0?'CPU > ALL':'IDLE';
    case 3:return q>=0.7?'COLLISION':q>0?'MEM + I/O':'IDLE';
    case 4:return q>=0.9?'DATA B2':'MEM > CPU';
    case 7:return 'ADDR 2A40';
    case 9:return 'CONTROL';
    case 12:return q<0.25?'BUS REQ':q<0.5?'BUS GRANT':q<0.95?'I/O > MEM':'DONE';
    case 13:return q<0.45?'ADDR 2A40':q<0.52?'MEM READ':'DATA B2';
    case 14:return q<0.5?'SLOTS':q<0.68?'1 BOARD':q<0.86?'2 BOARDS':'3 BOARDS';
    case 15:return q<0.05?'3 BOARDS':q<0.2?'FAULT':q<0.5?'PULL':q<0.82?'REPLACED':'4 BOARDS';
    case 20:return 'DEDICATED';
    case 21:return q<0.15?'MULTIPLEXED':q<0.55?'MUX: ADDR':'MUX: DATA';
    case 22:return '2 REQUESTS';
    case 23:return q<0.33?'2 REQUESTS':q<0.68?'GRANT CPU':'GRANT I/O';
    case 24:return q<0.87?'NEGOTIATE':'MASTER CPU';
    case 28:return q<0.5?'ADDR 16':'DATA 8';
    case 30:var p=reduce?0.2:(time%5.2)/5.2;return p<0.34?'ADDR 2A40':p<0.4?'MEM READ':p<0.72?'DATA B2':'IDLE';
  }
  return 'IDLE';
}
function hud(t,post){
  var kr=Math.round(t),s=S[kr],key=post+'|'+kr+'|'+lang;
  if(key===lastHud)return;lastHud=key;
  elPost.textContent=post;
  elPost.className=(post==='COLLISION'||post==='FAULT'||post==='BOTTLENECK')?'clash':'';
  elNo.textContent=pad(s.ch)+' / '+pad(BUS.CHAPTERS.length-1);
  elName.textContent=tr(BUS.CHAPTERS[s.ch]);
  elWho.textContent=tr(UI.presents)+' '+tr(BUS.WHO[s.who]);
  tickEls.forEach(function(el,i){el.className=i===s.ch?'on':'';});
}

/* ---- sizes ----------------------------------------------------------------------------- */
function resize(){
  measure();
  BUS.scene.resize(W,H);
  var r=panel.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  pw=Math.max(10,r.width);ph=Math.max(10,r.height);
  panel.width=Math.round(pw*dpr);panel.height=Math.round(ph*dpr);pctx.setTransform(dpr,0,0,dpr,0,0);
}

/* ---- frame ----------------------------------------------------------------------------- */
var ts=0,last=performance.now(),panelShown=false;
function frame(now){
  requestAnimationFrame(frame);
  var dt=Math.min(0.05,(now-last)/1000);last=now;
  var trg=rawT();ts+=(trg-ts)*(reduce?1:1-Math.exp(-dt*3.2));if(Math.abs(trg-ts)<0.0004)ts=trg;
  var t=ts,time=now/1000;
  var k=Math.min(N-1,Math.floor(t)),f=t-k,kn=Math.min(N-1,k+1);
  var early=f<0.12||k===N-1,kc=early?k:kn,qc=early?1:fx.Q(t,kn);
  var pk=BUS.panels.has(k),pn=BUS.panels.has(kn),alpha=0;
  if(early){if(pk)alpha=(pn&&S[kn].morph)?1:1-f/0.12;if(k===N-1)alpha=pk?1:0;}
  else if(pn)alpha=S[kn].morph?1:cl((f-0.12)/0.15);

  BUS.scene.update(t,time,reduce);
  var dim=(pk&&pn)?1:pn?ease(cl(f/0.3)):pk?1-ease(cl((f-0.08)/0.35)):0;if(k===N-1)dim=pk?1:0;
  elDim.style.opacity=(0.92*dim).toFixed(3);

  var post;
  if(alpha>0.01){post=BUS.panels.draw(pctx,pw,ph,kc,qc,time,lang,reduce);panel.style.opacity=alpha.toFixed(3);panelShown=true;}
  else{if(panelShown){panel.style.opacity='0';pctx.clearRect(0,0,pw,ph);panelShown=false;}post=post3d(kc,qc,time);}
  tags(t,dim);
  hud(t,post);
}

render();
if(!BUS.scene.init(document.getElementById('gl')))document.documentElement.className+=' no-gl';
resize();
window.addEventListener('resize',resize);
window.addEventListener('load',resize);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(resize);
requestAnimationFrame(frame);
})();
