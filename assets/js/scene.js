/* The 3D stage: one circuit board (CPU, memory, I/O, three buses), a bus controller chip,
   and a second board with slots for the "physical structure" chapter.
   Everything on screen is a pure function of t (state index + progress), so scrolling scrubs it. */
window.BUS = window.BUS || {};

(function(){
'use strict';

/* ---- shared timeline helpers -------------------------------------------------------- */
function cl(x,a,b){a=a===undefined?0:a;b=b===undefined?1:b;return Math.min(b,Math.max(a,x));}
function ease(x){return x*x*(3-2*x);}
function lerp(a,b,t){return a+(b-a)*t;}
BUS.fx = {
  cl:cl, ease:ease, lerp:lerp,
  /* progress of the move into state k (0 while still at k-1, 1 once state k is at rest) */
  Q:function(t,k){return k<=0?1:cl((t-(k-1)-0.12)/0.8);},
  /* visibility of state k's moving parts: on while entering and at rest, quick fade when leaving */
  A:function(t,k){return t<=k?(t>k-1?1:0):1-cl((t-k)/0.12);},
  /* 1 while t is inside states k0..k1, eased at both ends */
  R:function(t,k0,k1){return ease(cl(t-(k0-1)))*(1-ease(cl(t-k1)));}
};

BUS.COLORS = {board:'#0b0e0d', panel:'#121716', line:'#27312e', silk:'#ece8dd', soft:'#dcd8cd', dim:'#aca89c', copper:'#b98a4a', cell:'#56615c',
              data:'#f5c542', addr:'#4cc9f0', ctrl:'#c58cff', clash:'#ff4a2b'};

BUS.CAMS = {
  wide:{p:[7.5,8.5,15.5],g:[0,0,-0.2]},
  top:{p:[-1.3,19,12],g:[-1.3,0,0.3]},
  left:{p:[-6,9.5,13],g:[-0.4,0,1.3]},
  clash:{p:[7.6,7.2,11.2],g:[3.2,0,2.2]},
  data:{p:[-3.2,5.6,12.6],g:[-2.7,0,2.6]},
  addr:{p:[-2.9,9.4,9.6],g:[-2.9,0,1.1]},
  ctrl:{p:[-1.6,8.8,10.6],g:[-1.6,0,0.4]},
  panel:{p:[0,15,14],g:[0,0,0.6]},
  send:{p:[5,8.2,12],g:[2.8,0,1.6]},
  bp1:{p:[12.5,7.6,-9],g:[0.4,1.2,-24]},
  bp2:{p:[11.5,6.6,-10.5],g:[0.9,1.5,-24]},
  both:{p:[-3.6,9.2,11.6],g:[-2.8,0,2.3]},
  mux:{p:[-3.4,8.2,12.4],g:[-2.8,0,2.6]},
  arb:{p:[-1.2,15.5,10.5],g:[-1.2,0,-0.2]},
  dist:{p:[-2.4,12.5,14.5],g:[-2.2,0,0.2]},
  end:{p:[3.5,11.5,17.5],g:[-1.4,0,0.3]}
};

var T, renderer, scene, cam, root, bp;
var W=1, H=1;
var BPZ=-24;
var MX={cpu:-5.6,mem:0,io:5.6,arb:-2.8}, ZS=-1.0, ZA=-1.55, X0=-8.3, X1=8.3, DZ=0.11, DX=0.07;
var G={ctrl:{n:4,z0:0.5,off:-1.15,col:0xc58cff},addr:{n:16,z0:1.3,off:-0.15,col:0x4cc9f0},data:{n:8,z0:3.4,off:1.0,col:0xf5c542}};
function lineZ(g,i){return G[g].z0+i*DZ;}
function stubX(m,g,i){return MX[m]+(m==='arb'?0:G[g].off)+(i-(G[g].n-1)/2)*DX;}
function C(h){return new T.Color(h).convertSRGBToLinear();}

var pulses=[], pi=0, LED={}, ledA={}, arbParts=[], cards=[], bpLed;
var cData,cAddr,cCtrl,cClash,cOff,cSilk,tmp,tmp2;
var boost={ctrl:0,addr:0,data:0};
var silk, silkTex;
var anchors={}, v3, pos, tgt;
var o={x:0,z:0,az:false};

function box(w,h,d,mat,x,y,z,parent){var m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;(parent||root).add(m);return m;}
function std(col,rough,metal,env){return new T.MeshStandardMaterial({color:C(col),roughness:rough,metalness:metal,envMapIntensity:env===undefined?1:env});}
function textTex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}

function drawSilk(){
  var g=silk.getContext('2d'),SW=2048,SH=1138,U=SW/18;
  function X(x){return (x+9)*U;} function Z(z){return (z+5)/10*SH;}
  g.clearRect(0,0,SW,SH);
  g.fillStyle='rgba(236,232,221,.05)';
  for(var x=-8.5;x<=8.5;x+=0.5)for(var z=-4.5;z<=4.5;z+=0.5){g.beginPath();g.arc(X(x),Z(z),2,0,7);g.fill();}
  g.strokeStyle='rgba(236,232,221,.2)';g.lineWidth=3;g.strokeRect(X(-8.78),Z(-4.78),17.56*U,9.56*U);
  g.setLineDash([16,12]);g.strokeStyle='rgba(236,232,221,.3)';
  ['cpu','mem','io'].forEach(function(k){g.strokeRect(X(MX[k]-1.72),Z(-4.12),3.44*U,3.3*U);});
  g.setLineDash([]);
  var mono='"IBM Plex Mono",ui-monospace,Menlo,monospace';
  g.fillStyle='rgba(236,232,221,.72)';g.font='600 30px '+mono;
  g.fillText('U1  CPU 8080',X(MX.cpu-1.72),Z(-4.26));g.fillText('U2  MEMORY 64K',X(MX.mem-1.72),Z(-4.26));g.fillText('J1  I/O',X(MX.io-1.72),Z(-4.26));
  g.font='500 24px '+mono;g.fillStyle='rgba(236,232,221,.6)';
  g.fillText('CTRL',X(-8.6),Z(0.36));g.fillText('ADDR  A15..A0',X(-8.6),Z(1.16));g.fillText('DATA  D7..D0',X(-8.6),Z(3.26));
  g.fillStyle='rgba(236,232,221,.42)';g.fillText('CS317  LECTURE 4  BUS BOARD  REV 1.0',X(-7.9),Z(4.6));
  silkTex.needsUpdate=true;
}

function build(){
  /* a tiny studio for reflections: dark room, three soft boxes */
  var es=new T.Scene();
  es.add(new T.Mesh(new T.BoxGeometry(40,40,40),new T.MeshBasicMaterial({color:C(0x15191b),side:T.BackSide})));
  function soft(w,h,x,y,z,c){var m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m);}
  soft(16,8,-8,14,6,new T.Color(3,2.8,2.5));soft(10,6,12,8,-8,new T.Color(1.2,1.7,2.2));soft(8,3,0,6,16,new T.Color(1.4,1.3,1.2));
  var pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,0.04).texture;pm.dispose();

  scene.add(new T.HemisphereLight(0xdfe8ff,0x0a0c0b,0.35));
  var sun=new T.DirectionalLight(0xfff0dd,0.9);sun.position.set(-7,13,8);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;
  var sc=sun.shadow.camera;sc.left=-13;sc.right=13;sc.top=13;sc.bottom=-13;sc.near=1;sc.far=40;scene.add(sun);
  var sun2=new T.DirectionalLight(0xfff0dd,0.8);sun2.position.set(6,12,BPZ+8);sun2.target.position.set(0,0,BPZ);scene.add(sun2);scene.add(sun2.target);

  root=new T.Group();scene.add(root);
  var floor=new T.Mesh(new T.PlaneGeometry(80,120),new T.ShadowMaterial({opacity:0.55}));
  floor.rotation.x=-Math.PI/2;floor.position.set(0,-0.26,-15);floor.receiveShadow=true;scene.add(floor);

  var mBoard=std(0x0e1312,0.5,0.35,0.55),mGold=std(0xc9a04e,0.35,0.9,1.1),mDark=std(0x191e1d,0.7,0.2,0.5),mSteel=std(0xc3c8cf,0.26,0.95,1.2),mChip=std(0x070808,0.45,0.3,0.6),mStick=std(0x12241e,0.55,0.25,0.6);
  box(18,0.25,10,mBoard,0,-0.125,0);
  [[-8.4,-4.4],[8.4,-4.4],[-8.4,4.4],[8.4,4.4]].forEach(function(p){var r=new T.Mesh(new T.CylinderGeometry(0.2,0.2,0.02,24),mGold);r.position.set(p[0],0.012,p[1]);root.add(r);});

  silk=document.createElement('canvas');silk.width=2048;silk.height=1138;
  silkTex=new T.CanvasTexture(silk);silkTex.encoding=T.sRGBEncoding;silkTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
  drawSilk();
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(drawSilk);
  var sm=new T.Mesh(new T.PlaneGeometry(18,10),new T.MeshBasicMaterial({map:silkTex,transparent:true,depthWrite:false}));
  sm.rotation.x=-Math.PI/2;sm.position.y=0.003;root.add(sm);

  /* modules */
  box(3.0,0.22,3.0,mDark,MX.cpu,0.11,-2.4);box(2.62,0.03,2.62,mGold,MX.cpu,0.235,-2.4);box(2.2,0.3,2.2,mSteel,MX.cpu,0.4,-2.4);
  var cpuTex=textTex(256,256,function(g){g.fillStyle='rgba(40,46,52,.85)';g.font='700 64px ui-monospace,Menlo,monospace';g.textAlign='center';g.fillText('8080',128,128);
    g.font='500 22px ui-monospace,Menlo,monospace';g.fillText('CPU  16-BIT ADDR',128,168);});
  var cm=new T.Mesh(new T.PlaneGeometry(2.1,2.1),new T.MeshBasicMaterial({map:cpuTex,transparent:true,depthWrite:false}));cm.rotation.x=-Math.PI/2;cm.position.set(MX.cpu,0.553,-2.4);root.add(cm);
  box(3.0,0.18,2.7,mDark,MX.mem,0.09,-2.35);
  for(var j=0;j<4;j++){var zz=-3.35+j*0.55;box(2.7,0.85,0.07,mStick,MX.mem,0.6,zz);box(2.7,0.07,0.085,mGold,MX.mem,0.215,zz);
    for(var c5=0;c5<5;c5++)box(0.38,0.3,0.03,mChip,MX.mem-1.04+c5*0.52,0.66,zz+0.05);}
  box(3.0,0.14,2.9,mDark,MX.io,0.07,-2.4);box(2.7,0.9,1.5,mSteel,MX.io,0.59,-2.6);
  box(1.0,0.46,0.06,mChip,MX.io-0.7,0.6,-1.83);box(0.7,0.3,0.06,mChip,MX.io+0.65,0.56,-1.83);box(0.5,0.18,0.06,mChip,MX.io+0.65,0.9,-1.83);

  /* bus traces, stubs, vias */
  var viaGeo=new T.CylinderGeometry(0.044,0.044,0.055,10);
  Object.keys(G).forEach(function(k){var g=G[k];
    g.c=C(g.col);g.mat=new T.MeshStandardMaterial({color:C(0x8f6c38),roughness:0.4,metalness:0.8,emissive:g.c.clone(),emissiveIntensity:0});
    g.lines=[];g.stubs=[];g.vias=[];g.base=0;
    for(var i=0;i<g.n;i++){
      var geo=new T.BoxGeometry(X1-X0,0.04,0.075);geo.translate((X1-X0)/2,0,0);
      var m=new T.Mesh(geo,g.mat);m.position.set(X0,0.02,lineZ(k,i));root.add(m);g.lines.push(m);
      ['cpu','mem','io'].forEach(function(mk){
        var len=lineZ(k,i)-ZS,sg=new T.BoxGeometry(0.046,0.03,len);sg.translate(0,0,len/2);
        var s=new T.Mesh(sg,g.mat);s.position.set(stubX(mk,k,i),0.016,ZS);root.add(s);g.stubs.push(s);
        var v=new T.Mesh(viaGeo,g.mat);v.position.set(stubX(mk,k,i),0.026,lineZ(k,i));root.add(v);g.vias.push(v);
      });
    }
  });

  /* bus controller (arbiter): hidden until the arbitration chapter */
  var ab=box(1.5,0.2,1.5,mDark,MX.arb,0.1,-2.3);arbParts.push({m:ab,ax:'y'});
  var at=box(1.1,0.16,1.1,mChip,MX.arb,0.28,-2.3);arbParts.push({m:at,ax:'y'});
  var arbTex=textTex(256,256,function(g){g.fillStyle='rgba(197,140,255,.9)';g.font='700 46px ui-monospace,Menlo,monospace';g.textAlign='center';g.fillText('ARBITER',128,140);});
  var am=new T.Mesh(new T.PlaneGeometry(1.05,1.05),new T.MeshBasicMaterial({map:arbTex,transparent:true,depthWrite:false}));am.rotation.x=-Math.PI/2;am.position.set(MX.arb,0.365,-2.3);root.add(am);arbParts.push({m:am,ax:'v'});
  for(var ai=0;ai<4;ai++){var alen=lineZ('ctrl',ai)-ZA,ag=new T.BoxGeometry(0.046,0.03,alen);ag.translate(0,0,alen/2);
    var as=new T.Mesh(ag,G.ctrl.mat);as.position.set(stubX('arb','ctrl',ai),0.016,ZA);root.add(as);arbParts.push({m:as,ax:'z'});}

  /* pulses and LEDs */
  var glowTex=textTex(64,64,function(g){var r=g.createRadialGradient(32,32,0,32,32,32);
    r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(0.3,'rgba(255,255,255,.4)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
  function glow(){return new T.Sprite(new T.SpriteMaterial({map:glowTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:0}));}
  var pGeo=new T.BoxGeometry(0.24,0.055,0.095);
  for(var p=0;p<130;p++){var grp=new T.Group(),pm2=new T.Mesh(pGeo,new T.MeshBasicMaterial({color:0xffffff})),ps=glow();grp.add(pm2);grp.add(ps);grp.visible=false;root.add(grp);pulses.push({g:grp,m:pm2,s:ps});}
  cData=G.data.c;cAddr=G.addr.c;cCtrl=G.ctrl.c;cClash=C(0xff3a22);cOff=C(0x1c2120);cSilk=C(0xece8dd);tmp=new T.Color();tmp2=new T.Color();
  [['cpu',0.25],['mem',0.21],['io',0.17]].forEach(function(d){
    var m=new T.Mesh(new T.BoxGeometry(0.2,0.07,0.2),new T.MeshBasicMaterial({color:cOff.clone()}));m.position.set(MX[d[0]]-1.3,d[1],-1.14);root.add(m);
    var s=glow();s.position.set(MX[d[0]]-1.3,d[1]+0.12,-1.14);s.scale.set(1.3,1.3,1);root.add(s);LED[d[0]]={m:m,s:s};ledA[d[0]]={a:0,c:new T.Color()};
  });

  /* second board: slots and plug-in boards (chapter 06) */
  bp=new T.Group();bp.position.set(0,0,BPZ);scene.add(bp);
  box(13.5,0.25,7.5,mBoard,0,-0.125,0,bp);
  var bpm={ctrl:0xc58cff,addr:0x4cc9f0,data:0xf5c542},zrow=-1.9;
  ['ctrl','addr','data'].forEach(function(k,gi){var n=[2,4,3][gi];
    var mat=new T.MeshStandardMaterial({color:C(0x8f6c38),roughness:0.4,metalness:0.8,emissive:C(bpm[k]),emissiveIntensity:0.5});
    for(var i=0;i<n;i++){box(12.4,0.03,0.08,mat,0,0.018,zrow,bp).castShadow=false;zrow+=0.16;}zrow+=0.75;});
  var mSlot=std(0x2b302f,0.6,0.3,0.6);
  var SLOTX=[-4.5,-2.25,0,2.25,4.5];
  SLOTX.forEach(function(x){box(0.46,0.32,5.6,mSlot,x,0.16,0,bp);box(0.14,0.02,5.3,mGold,x,0.325,0,bp);});
  function card(label,x){
    var g=new T.Group();
    box(0.1,3.4,5.0,mStick,0,0,0,g);box(0.115,0.26,4.7,mGold,0,-1.57,0,g);
    box(0.07,0.9,0.9,mChip,0.06,0.5,-1.3,g);box(0.07,0.6,1.5,mChip,0.06,0.55,0.6,g);box(0.07,0.45,0.45,mChip,0.06,-0.5,-0.4,g);box(0.07,0.45,0.45,mChip,0.06,-0.5,0.5,g);box(0.07,0.3,1.1,mChip,0.06,-0.55,-1.6,g);
    var t=textTex(512,128,function(c){c.fillStyle='rgba(236,232,221,.85)';c.font='600 64px ui-monospace,Menlo,monospace';c.textAlign='left';c.fillText(label,16,84);});
    var pl=new T.Mesh(new T.PlaneGeometry(2.4,0.6),new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));pl.rotation.y=Math.PI/2;pl.position.set(0.056,1.3,0.9);g.add(pl);
    var led=new T.Mesh(new T.BoxGeometry(0.08,0.14,0.14),new T.MeshBasicMaterial({color:cOff.clone()}));led.position.set(0.06,1.45,2.2);g.add(led);
    var gs=glow();gs.position.set(0.2,1.45,2.2);gs.scale.set(1.2,1.2,1);g.add(gs);
    g.position.set(x,9,0);bp.add(g);return {g:g,led:led,glow:gs,x:x};
  }
  cards=[card('CPU',SLOTX[0]),card('MEMORY',SLOTX[1]),card('I/O',SLOTX[2]),card('I/O',SLOTX[2]),card('LAN',SLOTX[3])];

  anchors={
    cpu:new T.Vector3(MX.cpu,0.75,-2.4), mem:new T.Vector3(MX.mem,1.2,-2.6), io:new T.Vector3(MX.io,1.2,-2.6),
    ctrl:new T.Vector3(-2.8,0.1,0.66), addr:new T.Vector3(-1.5,0.1,2.1), data:new T.Vector3(-2.8,0.1,3.8), mux:new T.Vector3(-2.8,0.1,3.8),
    clash:new T.Vector3(3.8,0.35,3.75), arb:new T.Vector3(MX.arb,0.55,-3.5),
    master:new T.Vector3(MX.cpu,0.75,-2.4), slave:new T.Vector3(MX.mem,1.2,-2.6),
    bpbus:new T.Vector3(3.4,0.1,BPZ+0.75), bpslot:new T.Vector3(4.5,0.5,BPZ-2.2), bpnew:new T.Vector3(0,4,BPZ)
  };
  v3=new T.Vector3();pos=new T.Vector3();tgt=new T.Vector3();
}

/* ---- per-frame drawing helpers ------------------------------------------------------ */
function P(x,z,alongZ,col,a,scale){
  if(a<=0.01||pi>=pulses.length)return;
  var p=pulses[pi++];p.g.visible=true;p.g.position.set(x,0.075,z);p.m.rotation.y=alongZ?Math.PI/2:0;
  p.m.material.color.copy(col).multiplyScalar(0.3+0.7*a);
  p.s.material.color.copy(col);p.s.material.opacity=a;p.s.scale.set(scale,scale,1);
}
function travel(g,i,from,to,u){
  var z=lineZ(g,i),xa=stubX(from,g,i),open=(to==='end'||to==='start'),xb=to==='end'?X1:to==='start'?X0:stubX(to,g,i);
  var z0=from==='arb'?ZA:ZS,z1=to==='arb'?ZA:ZS;
  if(u<0.25){o.x=xa;o.z=lerp(z0,z,u/0.25);o.az=true;}
  else if(open){o.x=lerp(xa,xb,(u-0.25)/0.75);o.z=z;o.az=false;}
  else if(u<0.75){o.x=lerp(xa,xb,(u-0.25)/0.5);o.z=z;o.az=false;}
  else{o.x=xb;o.z=lerp(z,z1,(u-0.75)/0.25);o.az=true;}
}
/* one parallel wave of bits from module to module; val's bits choose which lines are bright */
function wave(g,from,to,u,val,col,alpha,dim0,sc){
  if(u<=0||u>=1||alpha<=0)return;
  var n=G[g].n,edge=cl(u/0.04)*cl((1-u)/0.05);
  if(dim0===undefined)dim0=0.28;
  for(var i=0;i<n;i++){
    var bit=(val>>(n-1-i))&1,a=bit?1:dim0;if(a<=0)continue;
    travel(g,i,from,to,u);P(o.x,o.z,o.az,col,a*alpha*edge,sc||0.8);
  }
  boost[g]+=0.6*Math.sin(Math.PI*u)*alpha;
}
function led(k,col,a){var L=ledA[k];if(a>L.a){L.a=a;L.c.copy(col);}}

/* ---- public API ------------------------------------------------------------------ */
BUS.scene = {
  ok:false,
  init:function(canvas){
    T=window.THREE;if(!T)return false;
    try{renderer=new T.WebGLRenderer({canvas:canvas,antialias:true,alpha:true});}catch(e){return false;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.outputEncoding=T.sRGBEncoding;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    scene=new T.Scene();scene.fog=new T.Fog(C(0x0b0e0d),26,60);
    cam=new T.PerspectiveCamera(30,1,0.5,260);
    build();this.ok=true;return true;
  },
  resize:function(w,h){
    W=w;H=h;if(!this.ok)return;
    renderer.setSize(W,H,false);cam.aspect=W/H;
    if(W>=900)cam.setViewOffset(W,H,W*0.24,0,W,H);else cam.setViewOffset(W,H,0,H*0.2,W,H);
    cam.updateProjectionMatrix();
  },
  /* screen position of a tag anchor */
  project:function(id,out){
    var a=anchors[id];if(!a||!this.ok){out.x=-999;out.y=-999;return;}
    v3.copy(a).project(cam);out.x=(v3.x*0.5+0.5)*W;out.y=(-v3.y*0.5+0.5)*H;out.front=v3.z<1;
  },
  update:function(t,time,reduce){
    if(!this.ok)return;
    var fx=BUS.fx,i,k;
    function Q(n){return fx.Q(t,n);} function A(n){return fx.A(t,n);} function R(a,b){return fx.R(t,a,b);}
    pi=0;boost.ctrl=boost.addr=boost.data=0;ledA.cpu.a=ledA.mem.a=ledA.io.a=0;

    /* 01: the bus is drawn, group by group */
    var d=cl((t-0.18)/0.74),addrGone=R(21,21);
    [['ctrl',0],['addr',0.18],['data',0.36]].forEach(function(e){var g=G[e[0]],a=ease(cl((d-e[1])/0.4)),b=ease(cl((d-e[1]-0.3)/0.34));
      if(e[0]==='addr'){a*=1-addrGone;b*=1-addrGone;}
      g.lines.forEach(function(m){m.visible=a>0.002;m.scale.x=Math.max(a,1e-4);});
      g.stubs.forEach(function(m){m.visible=b>0.002;m.scale.z=Math.max(b,1e-4);});
      g.vias.forEach(function(m){m.visible=b>0.6;});
      g.base=0.34*a;});

    /* 01: the CPU sends one byte and everyone receives it */
    var q2=Q(2),a2=A(2);
    if(a2>0&&q2>0&&q2<1){
      for(i=0;i<8;i++){
        var z=lineZ('data',i),xc=stubX('cpu','data',i),al=((0xB2>>(7-i))&1?1:0.3)*a2;
        if(q2<0.3)P(xc,lerp(ZS,z,q2/0.3),true,cData,al,0.8);
        else{var f=(q2-0.3)/0.7;P(lerp(xc,X1,f),z,false,cData,al*cl((1-f)/0.06),0.8);}
        var xm=stubX('mem','data',i),xi=stubX('io','data',i);
        var rm=(q2-(0.3+0.7*(xm-xc)/(X1-xc)))/0.2,ri=(q2-(0.3+0.7*(xi-xc)/(X1-xc)))/0.2;
        if(rm>0&&rm<1)P(xm,lerp(z,ZS,rm),true,cData,al,0.7);
        if(ri>0&&ri<1)P(xi,lerp(z,ZS,ri),true,cData,al,0.7);
      }
      boost.data+=0.75*Math.sin(Math.PI*q2)*a2;led('cpu',cData,a2);
    }
    if(a2>0){led('mem',cData,cl((q2-0.62)/0.1)*a2);led('io',cData,cl((q2-0.9)/0.08)*a2);}

    /* 01: memory and I/O send in the same interval and the signals collide */
    var q3=Q(3),a3=A(3),coll=cl((q3-0.7)/0.08)*a3;
    if(a3>0&&q3>0){
      for(i=0;i<8;i++){
        var z3=lineZ('data',i),m3=stubX('mem','data',i),i3=stubX('io','data',i),mid=(m3+i3)/2;
        var jx=reduce?0:coll*Math.sin(time*37+i*1.7)*0.09,jz=reduce?0:coll*Math.cos(time*41+i*2.3)*0.03;
        var s3=0.8+coll*(0.55+(reduce?0:0.3*Math.sin(time*23+i)));
        var aM=((0xB2>>(7-i))&1?1:0.42)*a3,aI=((0x6D>>(7-i))&1?1:0.42)*a3;
        tmp.copy(cData).lerp(cClash,coll);
        if(q3<0.35){P(m3,lerp(ZS,z3,q3/0.35),true,tmp,aM,s3);P(i3,lerp(ZS,z3,q3/0.35),true,tmp,aI,s3);}
        else{var f3=ease(cl((q3-0.35)/0.35));P(lerp(m3,mid-0.13,f3)+jx,z3+jz,false,tmp,aM,s3);P(lerp(i3,mid+0.13,f3)-jx,z3-jz,false,tmp,aI,s3);}
      }
      boost.data+=0.4*cl(q3/0.35)*a3+coll*(reduce?0.2:0.2+0.35*Math.abs(Math.sin(time*31)*Math.sin(time*13.7)));
      tmp.copy(cData).lerp(cClash,coll);led('mem',tmp,a3);led('io',tmp,a3);
    }

    /* 02: one byte from memory to the processor */
    wave('data','mem','cpu',Q(4)/0.9,0xB2,cData,A(4));
    led('mem',cData,A(4)*(Q(4)<0.9?1:0));led('cpu',cData,A(4)*cl((Q(4)-0.86)/0.06));

    /* 03: the address 2A40 from the processor to memory */
    wave('addr','cpu','mem',Q(7)/0.9,0x2A40,cAddr,A(7));
    led('cpu',cAddr,A(7)*(Q(7)<0.9?1:0));led('mem',cAddr,A(7)*cl((Q(7)-0.86)/0.06));

    /* 04: control lines, one after the other */
    for(i=0;i<4;i++)wave('ctrl','cpu','end',cl(Q(9)*1.55-i*0.18),8>>i,cCtrl,A(9),0);

    /* 05: to send: get the bus, then move the data */
    var q=Q(12),a=A(12);
    if(a>0){
      wave('ctrl','io','cpu',q/0.25,4,cCtrl,a,0);wave('ctrl','cpu','io',(q-0.25)/0.22,2,cCtrl,a,0);
      wave('data','io','mem',(q-0.5)/0.45,0x6D,cData,a);
      led('io',q<0.5?cCtrl:cData,a*(q>0&&q<0.93?1:0));led('cpu',cCtrl,a*(q>0.2&&q<0.47?1:0));led('mem',cData,a*cl((q-0.9)/0.06));
    }
    /* 05: to request: address + read go out, the data comes back */
    q=Q(13);a=A(13);
    if(a>0){
      wave('addr','cpu','mem',q/0.42,0x2A40,cAddr,a);wave('ctrl','cpu','mem',(q-0.06)/0.42,8,cCtrl,a,0);
      wave('data','mem','cpu',(q-0.52)/0.45,0xB2,cData,a);
      led('cpu',q<0.5?cAddr:cData,a*((q>0&&q<0.45)||q>0.94?1:0));led('mem',cData,a*(q>0.4&&q<0.9?1:0));
    }

    /* 09: dedicated lines carry address and data at once */
    q=Q(20);a=A(20);
    wave('addr','cpu','mem',q/0.9,0x2A40,cAddr,a);wave('data','cpu','mem',q/0.9,0xB2,cData,a);
    /* 09: multiplexed lines carry the address first, then the data */
    q=Q(21);a=A(21);
    var muxA=0;
    if(a>0){var ua=(q-0.15)/0.38;wave('data','cpu','mem',ua,0x40,cAddr,a);if(ua>0&&ua<1)muxA=Math.sin(Math.PI*ua)*a;
      wave('data','cpu','mem',(q-0.56)/0.4,0xB2,cData,a);}

    /* 10: two modules ask for the bus */
    q=Q(22);a=A(22);
    if(a>0&&q>0){var bl=reduce?1:0.55+0.45*Math.sin(time*6),ur=Math.min(q/0.5,1)*0.249;
      travel('ctrl',1,'cpu','io',ur);P(o.x,o.z,o.az,cCtrl,a*bl,0.9);travel('ctrl',1,'io','cpu',ur);P(o.x,o.z,o.az,cCtrl,a*bl,0.9);
      led('cpu',cCtrl,a*bl);led('io',cCtrl,a*bl);boost.ctrl+=0.25*a;}
    /* 10: centralized: the controller grants one, then the other */
    var arb=R(23,23);
    q=Q(23);a=A(23);
    if(a>0){
      wave('ctrl','cpu','arb',q/0.3,4,cCtrl,a,0,0.9);wave('ctrl','io','arb',q/0.3,4,cCtrl,a,0,0.9);
      wave('ctrl','arb','cpu',(q-0.33)/0.25,2,cSilk,a,0,0.9);wave('ctrl','arb','io',(q-0.68)/0.27,2,cSilk,a,0,0.9);
      led('cpu',cCtrl,a*(q>0.56&&q<0.7?1:0));led('io',cCtrl,a*cl((q-0.93)/0.04));
    }
    arbParts.forEach(function(pt){var m=pt.m;m.visible=arb>0.01;if(pt.ax==='y')m.scale.y=Math.max(arb,1e-3);else if(pt.ax==='z')m.scale.z=Math.max(arb,1e-4);else m.material.opacity=arb;});
    /* 10: distributed: the modules settle it between themselves */
    q=Q(24);a=A(24);
    if(a>0){wave('ctrl','cpu','io',q/0.42,4,cCtrl,a,0,0.9);wave('ctrl','io','cpu',(q-0.45)/0.42,2,cCtrl,a,0,0.9);
      led('cpu',cCtrl,a*cl((q-0.85)/0.06));led('io',cCtrl,a*(q>0.4&&q<0.8?0.7:0));}

    /* 12: address out, data back */
    q=Q(28);a=A(28);
    wave('addr','cpu','mem',q/0.45,0x2A40,cAddr,a);wave('data','mem','cpu',(q-0.5)/0.45,0xB2,cData,a);

    /* 13: the whole read, on a loop */
    a=A(30)*cl((Q(30)-0.5)/0.3);
    if(a>0){var ph=reduce?0.2:(time%5.2)/5.2;
      wave('addr','cpu','mem',ph/0.3,0x2A40,cAddr,a);wave('ctrl','cpu','mem',(ph-0.04)/0.3,8,cCtrl,a,0);wave('data','mem','cpu',(ph-0.4)/0.32,0xB2,cData,a);
      led('cpu',ph<0.36?cAddr:cData,a*(ph<0.3||(ph>0.68&&ph<0.8)?1:0));led('mem',cData,a*(ph>0.3&&ph<0.66?1:0));}

    for(k=pi;k<pulses.length;k++)pulses[k].g.visible=false;

    /* bus glow: base level, focus on the chapter's bus, plus whatever is travelling */
    var fC=1-0.78*Math.min(1,R(4,6)+R(7,8)+R(20,21)+R(28,28)),fA=1-0.78*Math.min(1,R(4,6)+R(9,11)+R(22,24)),fD=1-0.78*Math.min(1,R(7,8)+R(9,11)+R(22,24));
    G.ctrl.mat.emissiveIntensity=G.ctrl.base*(fC+0.5*(R(9,11)+R(22,24)))+boost.ctrl;
    G.addr.mat.emissiveIntensity=G.addr.base*(fA+0.5*R(7,8))+boost.addr;
    G.data.mat.emissive.copy(cData).lerp(cAddr,muxA).lerp(cClash,coll);
    G.data.mat.emissiveIntensity=G.data.base*(fD+0.5*R(4,6))+boost.data;

    ['cpu','mem','io'].forEach(function(m){var L=LED[m],s=ledA[m];L.m.material.color.copy(cOff).lerp(s.c,s.a);L.s.material.color.copy(s.c);L.s.material.opacity=s.a*0.9;});

    /* 06: boards drop into slots; one fails and is replaced; one more is added */
    var bpOn=t>12.4&&t<16.6;bp.visible=bpOn;
    if(bpOn){
      var q14=Q(14),q15=Q(15),REST=2.02,UP=9;
      function drop(c,u){var e=ease(cl(u));c.g.position.y=lerp(UP,REST,e);c.g.visible=u>0;}
      drop(cards[0],(q14-0.3)/0.32);drop(cards[1],(q14-0.46)/0.32);drop(cards[2],(q14-0.62)/0.36);
      var lift=ease(cl((q15-0.15)/0.3));
      cards[2].g.position.y=lerp(cards[2].g.position.y,UP,lift);cards[2].g.position.x=cards[2].x+lift*1.2;cards[2].g.visible=q14>0.62&&lift<0.98;
      drop(cards[3],(q15-0.5)/0.3);drop(cards[4],(q15-0.72)/0.28);
      var fault=cl((q15-0.03)/0.05)*(1-cl((lift-0.9)/0.1)),fl=reduce?1:0.6+0.4*Math.sin(time*9);
      cards.forEach(function(c,ci){var on=c.g.position.y<REST+0.05?1:0,col=cSilk,aa=on*0.55;
        if(ci===2&&fault>0){col=cClash;aa=fault*fl;}
        c.led.material.color.copy(cOff).lerp(col,aa);c.glow.material.color.copy(col);c.glow.material.opacity=aa*0.8;});
      anchors.bpnew.set(cards[3].g.position.x,cards[3].g.position.y+1.95,BPZ);
    }

    /* camera */
    var S=BUS.STATES,n=S.length,k0=Math.min(n-2,Math.floor(t)),fk=ease(cl(t-k0)),Ca=BUS.CAMS[S[k0].cam],Cb=BUS.CAMS[S[k0+1].cam];
    pos.set(lerp(Ca.p[0],Cb.p[0],fk),lerp(Ca.p[1],Cb.p[1],fk),lerp(Ca.p[2],Cb.p[2],fk));
    tgt.set(lerp(Ca.g[0],Cb.g[0],fk),lerp(Ca.g[1],Cb.g[1],fk),lerp(Ca.g[2],Cb.g[2],fk));
    if(!reduce){if(t<0.6)pos.x+=Math.sin(time*0.3)*0.8*(1-t/0.6);
      var en=cl((t-(n-1.5))/0.5);if(en>0)pos.x+=Math.sin(time*0.22)*2.2*en;}
    /* narrow screens stand further back; push the fog back with them so the board stays lit */
    var fz=cl(2.2/(W/H),1,3.4);scene.fog.near=26*fz;scene.fog.far=60*fz;
    pos.sub(tgt).multiplyScalar(fz).add(tgt);
    cam.position.copy(pos);cam.lookAt(tgt);
    renderer.render(scene,cam);
  }
};
})();
