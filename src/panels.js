// 2D panels drawn on a white sheet beside the text: counters, schematics and timing diagrams.
// Each panel is a function of q (0..1), the progress of the move into its state.
import BUS from './content.js';
import { TONE, cl, io as ease, mix as lerp } from './kit.js';

// ink and paper for the panels; the three signal colours are the same ones the board uses
const K = { silk: '#0c1d16', soft: '#34473d', dim: '#63776c', cell: '#b9c8bf', panel: '#ffffff', tint: '#fdf0f5', copper: '#0b6a47',
  data: TONE.data, addr: TONE.addr, ctrl: TONE.ctrl, clash: TONE.clash };
const L = BUS.L;
var BODY='"IBM Plex Sans Arabic","Segoe UI",Tahoma,sans-serif',MONO='"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace',
    DISP='"Alexandria","IBM Plex Sans Arabic",sans-serif',LEDF='"Handjet","IBM Plex Mono",monospace';
var c,w,h,u,lang,DIR,time,reduce;

function T(o){return typeof o==='string'?o:o[lang];}
function tx(s,x,y,size,o){
  o=o||{};c.font=(o.w||500)+' '+Math.max(o.min||11,size).toFixed(1)+'px '+(o.f||BODY);
  c.fillStyle=o.c||K.silk;c.globalAlpha=o.a===undefined?1:o.a;c.textAlign=o.al||'left';c.textBaseline=o.bl||'middle';
  c.direction=o.dir||(o.f===MONO||o.f===LEDF?'ltr':DIR);c.fillText(s,x,y);c.globalAlpha=1;
}
function rect(x,y,ww,hh,fill,stroke,a,lw){
  c.globalAlpha=a===undefined?1:a;
  if(fill){c.fillStyle=fill;c.fillRect(x,y,ww,hh);}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.strokeRect(x+0.5,y+0.5,ww-1,hh-1);}
  c.globalAlpha=1;
}
function line(x1,y1,x2,y2,col,lw,a,dash){c.globalAlpha=a===undefined?1:a;c.strokeStyle=col;c.lineWidth=lw||1;c.setLineDash(dash||[]);c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.setLineDash([]);c.globalAlpha=1;}

/* ---- 02: bus width ---------------------------------------------------------------- */
function width(q){
  var rows=[8,16,32,64,128],lab=w*0.12,cs=(w*0.84-lab)/128,x0=w*0.06+lab,top=h*0.12,gap=(h*0.7)/rows.length,cur=8,cg=cs>4?1.5:0.7;
  rows.forEach(function(n,r){
    var y=top+r*gap,p=cl((q-r*0.16)/0.28),fill=Math.round(n*p),ch=Math.min(gap*0.42,22*u);
    if(p>0)cur=n;
    tx(String(n),x0-lab*0.2,y+ch/2,24*u,{f:MONO,w:600,al:'right',a:p>0?1:0.35});
    for(var i=0;i<n;i++){
      var x=x0+i*cs;
      if(i<fill)rect(x+0.3,y,cs-cg,ch,K.data,null,1);else rect(x+0.3,y,cs-cg,ch,null,K.cell,1);
    }
  });
  tx(T(L.parallel),DIR==='rtl'?w*0.94:w*0.06,h*0.9,17*u,{c:K.dim,al:DIR==='rtl'?'right':'left'});
  return 'WIDTH '+cur;
}

/* ---- 02: a 64-bit instruction over a 32-line bus ---------------------------------- */
function trips(q){
  var cs=(w*0.86)/64,x0=w*0.07,ch=Math.min(h*0.085,cs*3),yT=h*0.2,yM=h*0.5,yB=h*0.8,half=32*cs,xc=w/2-half/2;
  var side=DIR==='rtl'?'right':'left',lx=DIR==='rtl'?w*0.93:w*0.07;
  tx(T(L.instr),lx,yT-ch*1.1,17*u,{c:K.dim,al:side});
  tx(T(L.inCpu),lx,yB-ch*1.1,17*u,{c:K.dim,al:side});
  tx(T(L.dbus32),lx,yM-ch*1.5,17*u,{c:K.dim,al:side});
  /* the bus: a channel exactly 32 cells wide */
  line(xc-6,yM-ch*0.9,xc-6,yM+ch*0.9,K.copper,2);line(xc+half+6,yM-ch*0.9,xc+half+6,yM+ch*0.9,K.copper,2);
  line(xc-6,yM-ch*0.9,xc+half+6,yM-ch*0.9,K.cell,1);line(xc-6,yM+ch*0.9,xc+half+6,yM+ch*0.9,K.cell,1);
  var trip=0;
  [0,1].forEach(function(k){
    var p=cl((q-k*0.5)/0.44),sx=x0+k*(half+cs*0.0),bx,by,arrived=p>=1,started=p>0;
    if(started)trip=k+1;
    /* source and destination outlines */
    /* reading copies: the instruction stays in memory */
    for(var i=0;i<32;i++){rect(sx+i*cs+0.5,yT-ch/2,cs-1.5,ch,K.data,null,1);
      rect(sx+i*cs+0.5,yB-ch/2,cs-1.5,ch,arrived?K.data:null,arrived?null:K.cell,1);}
    if(started&&!arrived){
      if(p<0.4){var e=ease(p/0.4);bx=lerp(sx,xc,e);by=lerp(yT,yM,e);}
      else if(p<0.6){bx=xc;by=yM;}
      else{var e2=ease((p-0.6)/0.4);bx=lerp(xc,sx,e2);by=lerp(yM,yB,e2);}
      for(var j=0;j<32;j++)rect(bx+j*cs+0.5,by-ch/2,cs-1.5,ch,K.data,null,1);
    }
  });
  var ax=DIR==='rtl'?w*0.07:w*0.93,al=DIR==='rtl'?'left':'right';
  tx(String(trip),ax,yM,54*u,{f:LEDF,al:al});
  tx(T(L.accesses),ax,yM+ch*1.7,15*u,{c:K.dim,al:al});
  return 'TRIP '+Math.max(1,trip);
}

/* ---- 03: 2^n locations ---------------------------------------------------------------- */
function pow2(q){
  var n=1+Math.floor(cl(q)*15.999),bx=w*0.05,bw=w*0.42,tw=bw/16,ty=h*0.2,th=h*0.16;
  tx(T(L.alines),DIR==='rtl'?bx+bw:bx,ty-th*0.35,17*u,{c:K.dim,al:DIR==='rtl'?'right':'left'});
  for(var i=0;i<16;i++){var on=i<n;rect(bx+i*tw+tw*0.28,ty,tw*0.44,th,on?K.addr:null,on?null:K.cell,1);}
  tx('A'+(n-1)+'..A0',bx,ty+th*1.35,16*u,{f:MONO,c:K.addr});
  tx('2',bx,h*0.6,40*u,{f:MONO,w:500,c:K.dim});
  tx(String(n),bx+26*u,h*0.6-20*u,22*u,{f:MONO,w:600,c:K.addr});
  tx('=',bx+62*u,h*0.6,34*u,{f:MONO,c:K.dim});
  tx(Math.pow(2,n).toLocaleString('en-US'),bx,h*0.76,62*u,{f:LEDF});
  tx(T(L.locations)+(n===16?'  =  64K':''),DIR==='rtl'?bx+bw:bx,h*0.9,17*u,{c:n===16?K.silk:K.dim,al:DIR==='rtl'?'right':'left',w:n===16?600:500});
  /* memory map: 16 x 16 squares of 256 locations each */
  var gs=Math.min(w*0.42,h*0.7),gx=w*0.95-gs,gy=h*0.16,cs=gs/16,cells=Math.pow(2,n)/256;
  for(var r=0;r<16;r++)for(var k=0;k<16;k++){var idx=r*16+k,x=gx+k*cs,y=gy+r*cs;
    if(idx<Math.floor(cells)||(idx===0&&cells<1))rect(x+0.5,y+0.5,cs-1.5,cs-1.5,K.addr,null,cells<1?0.15+0.6*cells:0.55);
    else rect(x+0.5,y+0.5,cs-1.5,cs-1.5,null,K.cell,1);}
  if(n===16){var tr=2,tk=10,hx=gx+tk*cs,hy=gy+tr*cs;rect(hx-1,hy-1,cs+1,cs+1,K.silk,null,1);
    line(hx+cs/2,hy-1,hx+cs/2,gy-14*u,K.silk,1);tx('2A40',hx+cs/2,gy-24*u,18*u,{f:MONO,w:600,al:'center'});}
  tx(T(L.memmap),gx+gs,gy+gs+18*u,14*u,{c:K.dim,al:'right'});
  return '2^'+n;
}

/* ---- 04: control signals -------------------------------------------------------------- */
function signals(list,q,settle){
  var n=list.length,rh=Math.min(h*0.94/n,96*u),top=(h-rh*n)/2,act=q>=1?-1:Math.min(n-1,Math.floor(q/(settle>=0?0.82:1)*n));
  var done=settle>=0&&q>0.86,rtl=DIR==='rtl',post='CONTROL';
  list.forEach(function(s,i){
    var y=top+i*rh+rh/2,seen=q>=1||i<=act,cur=done?i===settle:(i===act),a=done?(cur?1:0.4):(seen?1:0.4),led=rh*0.3;
    var lx=rtl?w*0.94-led:w*0.06;
    if(cur){rect(w*0.04,y-rh*0.44,w*0.92,rh*0.88,K.tint,K.ctrl,1,2);post=s.c;}
    rect(lx,y-led/2,led,led,seen?K.ctrl:null,seen?null:K.dim,seen?(cur||q>=1?1:0.55):0.5);
    var txp=rtl?lx-led*0.7:lx+led*1.7,al=rtl?'right':'left',two=seen&&rh>46*u;
    tx(T(s),txp,two?y-rh*0.17:y,19*u,{w:600,al:al,a:a});
    if(two)tx(T(s.d),txp,y+rh*0.2,14.5*u,{c:K.dim,al:al,a:a});
    if(rtl)tx(s.en,w*0.07,two?y-rh*0.17:y,14*u,{f:MONO,c:K.ctrl,a:a*0.9});
  });
  return post==='CONTROL'&&settle<0?'7 SIGNALS':post;
}

/* ---- 07: one bus, more and more devices ----------------------------------------------- */
function single(q,jam){
  var N=10,n=jam?N:Math.min(N,3+Math.floor(cl(q)*7.999)),xs=function(i){return w*(0.09+0.82*i/(N-1));},by=h*0.56,bw=w*0.068,bh=h*0.1;
  var xa=xs(0)-bw*0.7,xb=xs(n-1)+bw*0.7,press=jam?cl((q-0.45)/0.45):0;
  /* bus bar */
  c.globalAlpha=1;c.fillStyle=K.copper;c.fillRect(xa,by-3*u,xb-xa,6*u);
  if(press>0){c.globalAlpha=press;c.fillStyle=K.clash;c.fillRect(xa,by-3*u,xb-xa,6*u);c.globalAlpha=1;}
  tx(T(L.b.single),DIR==='rtl'?xb:xa,by+16*u,14*u,{c:K.dim,al:DIR==='rtl'?'right':'left'});
  for(var i=0;i<n;i++){
    var x=xs(i),up=i%2===0,y=up?by-h*0.2:by+h*0.2,name=i===0?'CPU':i===1?'MEM':'I/O';
    line(x,by,x,y,K.dim,1.5);
    rect(x-bw/2,y-bh/2,bw,bh,K.panel,K.silk,1,1.5);
    tx(name,x,y,13.5*u,{f:MONO,w:600,al:'center'});
    if(jam){var cnt=Math.floor(cl(q)*(2.2+((i*37)%5)*0.7));
      for(var k=0;k<cnt;k++){var dy=(up?-1:1)*(bh/2+9*u+k*11*u);rect(x-4*u,y+dy-4*u,8*u,8*u,press>0.6?K.clash:K.silk,null,0.9);}}
  }
  if(!jam){
    /* a signal crossing the whole bus: the longer the bus, the longer the trip */
    var len=xb-xa,sp=w*0.5,tt=reduce?0.5:((time*sp)%(len*2))/len,px=xa+len*(tt<1?tt:2-tt);
    rect(px-7*u,by-6*u,14*u,12*u,K.silk,null,1);
    var dy2=h*0.93;line(xa,dy2,xb,dy2,K.dim,1.5);line(xa,dy2-6*u,xa,dy2+6*u,K.dim,1.5);line(xb,dy2-6*u,xb,dy2+6*u,K.dim,1.5);
    tx(T(L.delay),(xa+xb)/2,dy2-14*u,16*u,{al:'center'});
    tx(String(n),DIR==='rtl'?w*0.95:w*0.05,h*0.1,46*u,{f:LEDF,al:DIR==='rtl'?'right':'left'});
    tx(T(L.devices),DIR==='rtl'?w*0.95-56*u:w*0.05+56*u,h*0.1,16*u,{c:K.dim,al:DIR==='rtl'?'right':'left'});
    return n+' DEVICES';
  }
  /* demand rising towards the fixed capacity of the bus */
  var gx=w*0.08,gw=w*0.6,gy=h*0.06,dem=cl(q/0.9);
  line(gx,gy,gx+gw,gy,K.silk,2,1,[6,5]);line(gx+gw,gy-7*u,gx+gw,gy+7*u,K.silk,2);
  tx(T(L.capacity),gx+gw+10*u,gy,15*u,{al:'left',dir:DIR});
  line(gx,gy+28*u,gx+gw*dem,gy+28*u,press>0.6?K.clash:K.silk,5*u);
  tx(T(L.demand),gx+gw+10*u,gy+28*u,15*u,{c:K.dim,al:'left',dir:DIR});
  if(q>0.88)tx(T(L.bottleneck),w/2,h*0.94,30*u,{f:DISP,w:800,c:K.clash,al:'center'});
  return q>0.88?'BOTTLENECK':'BUSY';
}

/* ---- 08: traditional and high-performance architectures --------------------------------- */
var NODES={
  cpu:{A:[0.16,0.09],B:[0.16,0.07],w:0.15,g:1,l:'cpu'},
  cache:{A:[0.50,0.09],B:[0.50,0.07],w:0.22,g:1,l:'cache',lB:'bridge'},
  lio:{A:[0.31,0.36],w:0.27,g:2,l:'lio'},
  mem:{A:[0.82,0.36],B:[0.82,0.215],w:0.2,g:2,l:'mem'},
  xif:{A:[0.50,0.67],B:[0.50,0.735],w:0.27,g:3,l:'xif'},
  net:{A:[0.14,0.93],B:[0.80,0.47],w:0.13,g:3,l:'net',lB:'lan'},
  scsi:{A:[0.38,0.93],B:[0.10,0.47],w:0.13,g:3,l:'scsi'},
  modem:{A:[0.62,0.93],B:[0.50,0.95],w:0.13,g:3,l:'modem'},
  serial:{A:[0.86,0.93],B:[0.80,0.95],w:0.13,g:3,l:'serial'},
  fw:{B:[0.25,0.47],w:0.13,l:'fw'},gfx:{B:[0.40,0.47],w:0.13,l:'gfx'},video:{B:[0.64,0.47],w:0.13,l:'video'},fax:{B:[0.20,0.95],w:0.13,l:'fax'}
};
var BUSES={
  local:{A:[0.08,0.60,0.225],B:[0.08,0.60,0.19],g:1},
  system:{A:[0.08,0.92,0.50],B:[0.44,0.92,0.335],g:2},
  hs:{B:[0.04,0.96,0.60],hi:true},
  exp:{A:[0.06,0.94,0.80],B:[0.10,0.90,0.845],g:3}
};
var LINKS_A=[['cpu','local'],['cache','local'],['lio','local'],['cache','system'],['mem','system'],['xif','system'],['xif','exp'],['net','exp'],['scsi','exp'],['modem','exp'],['serial','exp']];
var LINKS_B=[['cpu','local'],['cache','local'],['cache','hs'],['mem','system'],['scsi','hs'],['fw','hs'],['gfx','hs'],['video','hs'],['net','hs'],['xif','hs'],['xif','exp'],['fax','exp'],['modem','exp'],['serial','exp']];
/* local and system buses in the board's greens, the new high-speed bus in violet, the slow expansion bus in grey.
   (Not the three signal colours: those mean control, address and data everywhere else in the show.) */
var TIER={local:'#0b6a47',system:'#0c1d16',hs:'#7c3aed',exp:'#7d8d84'},PACE={local:0.5,system:0.32,hs:0.75,exp:0.09};
var TA={cpu:'local',cache:'local',lio:'local',mem:'system',xif:'exp',net:'exp',scsi:'exp',modem:'exp',serial:'exp'};
var TB={cpu:'local',cache:'local',mem:'system',xif:'exp',net:'hs',scsi:'hs',fw:'hs',gfx:'hs',video:'hs',fax:'exp',modem:'exp',serial:'exp'};
function rrect(x,y,ww,hh,r){r=Math.min(r,ww/2,hh/2);c.beginPath();c.moveTo(x+r,y);c.lineTo(x+ww-r,y);c.arcTo(x+ww,y,x+ww,y+r,r);c.lineTo(x+ww,y+hh-r);c.arcTo(x+ww,y+hh,x+ww-r,y+hh,r);c.lineTo(x+r,y+hh);c.arcTo(x,y+hh,x,y+hh-r,r);c.lineTo(x,y+r);c.arcTo(x,y,x+r,y,r);c.closePath();}
function multi(q,morph){
  var m=morph?ease(cl(q/0.85)):0,grp=[0,cl(q/0.25),cl((q-0.28)/0.25),cl((q-0.58)/0.3)];
  if(morph)grp=[0,1,1,1];
  var P={},Bz={},k,nh=h*0.085;
  for(k in NODES){var nd=NODES[k],a=nd.A,b=nd.B,al,xy;
    if(a&&b){xy=[lerp(a[0],b[0],m),lerp(a[1],b[1],m)];al=grp[nd.g];}
    else if(a){xy=a;al=grp[nd.g]*(1-cl(m/0.4));}
    else{xy=b;al=cl((m-0.5)/0.4);}
    P[k]={x:xy[0]*w,y:xy[1]*h,a:al,w:nd.w*w};}
  for(k in BUSES){var bs=BUSES[k],A=bs.A||[BUSES.system.A[0],BUSES.system.A[1],BUSES.system.A[2]],B=bs.B,ba;
    if(bs.A&&bs.B)ba=grp[bs.g];else ba=cl((m-0.35)/0.4);
    Bz[k]={x0:lerp(A[0],B[0],m)*w,x1:lerp(A[1],B[1],m)*w,y:lerp(A[2],B[2],m)*h,a:ba,hi:bs.hi};}
  /* Each bus has its own tint and its own pace of traffic; a part is outlined in the tint of the bus it hangs on. */
  function links(list,alpha){list.forEach(function(l){var p=P[l[0]],b=Bz[l[1]],a=Math.min(p.a,b.a)*alpha;if(a<=0.01)return;
    line(p.x,p.y,p.x,b.y,TIER[l[1]],2*u,a);c.globalAlpha=a;c.fillStyle=TIER[l[1]];c.beginPath();c.arc(p.x,b.y,4*u,0,6.2832);c.fill();c.globalAlpha=1;});}
  links(LINKS_A,1-m);links(LINKS_B,m);
  for(k in Bz){var z=Bz[k];if(z.a<=0.01)continue;
    var bh=(k==='exp'?7:k==='hs'?11:9)*u,len=z.x1-z.x0,col=TIER[k],n=k==='exp'?3:k==='local'?2:5,ps=bh*0.56;
    c.globalAlpha=z.a;c.fillStyle=col;rrect(z.x0,z.y-bh/2,len,bh,bh/2);c.fill();
    for(var j=0;j<n;j++){var f=((reduce?0.31:time*PACE[k]*(w/len)*0.5)+j/n)%1,px=z.x0+bh+f*(len-bh*2),fa=Math.min(1,f*9,(1-f)*9);
      c.globalAlpha=z.a*fa*0.95;c.fillStyle='#fff';rrect(px-ps/2,z.y-ps/2,ps,ps,ps*0.28);c.fill();}
    c.globalAlpha=1;
    var name=T(L.b[k]),fs=Math.max(11,12.5*u);c.font='600 '+fs.toFixed(1)+'px '+BODY;var tw=c.measureText(name).width+16*u,lx=DIR==='rtl'?z.x1-tw:z.x0,ly=z.y+bh/2+6*u;
    c.globalAlpha=z.a;c.fillStyle=col;rrect(lx,ly,tw,fs*1.7,fs*0.85);c.fill();c.globalAlpha=1;
    tx(name,lx+tw/2,ly+fs*0.83,12.5*u,{al:'center',c:'#fff',a:z.a,w:600});}
  for(k in P){var p=P[k],nd2=NODES[k];if(p.a<=0.01)continue;
    var ta=TIER[TA[k]||TB[k]],tb=TIER[TB[k]||TA[k]],edge=m<0.5?ta:tb,r=9*u,x=p.x-p.w/2,y=p.y-nh/2;
    c.globalAlpha=p.a*0.13;c.fillStyle=K.silk;rrect(x+2*u,y+5*u,p.w,nh,r);c.fill();
    c.globalAlpha=p.a;c.fillStyle=K.panel;rrect(x,y,p.w,nh,r);c.fill();c.strokeStyle=edge;c.lineWidth=2.2*Math.max(0.8,u);c.stroke();
    c.globalAlpha=1;
    if(nd2.lB&&m>0&&m<1){tx(T(L.n[nd2.l]),p.x,p.y,14*u,{al:'center',a:p.a*(1-m),w:600});tx(T(L.n[nd2.lB]),p.x,p.y,14*u,{al:'center',a:p.a*m,w:600});}
    else tx(T(L.n[nd2.lB&&m>=1?nd2.lB:nd2.l]),p.x,p.y,14*u,{al:'center',a:p.a,w:600});}
  return morph?(m>0.5?'4 BUSES':'3 BUSES'):(q<0.28?'LOCAL BUS':q<0.58?'2 BUSES':'3 BUSES');
}

/* ---- 11: timing diagrams ---------------------------------------------------------------- */
function timing(title,rows,arrows,q,cycles){
  var lw=w*0.25,x0=lw+w*0.03,x1=w*0.97,ww=x1-x0,top=h*0.17,rh=(h*0.8)/rows.length,amp=Math.min(rh*0.3,26*u),sl=ww*0.012;
  function X(f){return x0+ww*f;}
  tx(T(title),DIR==='rtl'?x1:w*0.03,h*0.05,18*u,{w:600,al:DIR==='rtl'?'right':'left'});
  if(cycles){for(var k=0;k<=cycles;k++)line(X(k/cycles),top-rh*0.2,X(k/cycles),top+rh*rows.length-rh*0.3,K.cell,1,1,[4,5]);
    for(k=0;k<cycles;k++)tx('T'+(k+1),X((k+0.5)/cycles),top-rh*0.32,15*u,{f:MONO,c:K.dim,al:'center'});}
  var Y=[];
  rows.forEach(function(r,i){var y=top+i*rh+rh*0.45;Y.push(y);
    var lab=T(r.label),lx=lw;tx(lab,lx,y,16*u,{al:'right',w:500});
    if(r.kind==='low'){c.font='500 '+Math.max(11,16*u).toFixed(1)+'px '+BODY;var mw=c.measureText(lab).width;line(lx-mw,y-12*u,lx,y-12*u,K.silk,1.2);}
  });
  c.save();c.beginPath();c.rect(x0-2,0,ww*cl(q)+2,h);c.clip();
  rows.forEach(function(r,i){var y=Y[i],hi=y-amp,lo=y+amp,col=K[r.color],a=r.win?r.win[0]:0,b=r.win?r.win[1]:0;
    c.strokeStyle=col;c.lineWidth=2.2*Math.max(0.8,u);c.lineJoin='round';c.beginPath();
    if(r.kind==='clock'){c.moveTo(X(0),lo);for(var k=0;k<cycles;k++){var s=k/cycles,md=(k+0.5)/cycles,e=(k+1)/cycles;
        c.lineTo(X(s)+sl,hi);c.lineTo(X(md)-sl,hi);c.lineTo(X(md),lo);c.lineTo(X(e)-sl,lo);if(k<cycles-1)c.lineTo(X(e),lo);}
      c.stroke();}
    else if(r.kind==='bus'){
      c.moveTo(X(0),y);c.lineTo(X(a),y);c.stroke();
      c.beginPath();c.moveTo(X(a),y);c.lineTo(X(a)+sl,hi);c.lineTo(X(b)-sl,hi);c.lineTo(X(b),y);c.lineTo(X(b)-sl,lo);c.lineTo(X(a)+sl,lo);c.closePath();
      c.globalAlpha=0.16;c.fillStyle=col;c.fill();c.globalAlpha=1;c.stroke();
      c.beginPath();c.moveTo(X(b),y);c.lineTo(X(1),y);c.stroke();
      if(r.text)tx(T(r.text),X((a+b)/2),y,14.5*u,{al:'center',w:600,f:r.mono?MONO:BODY});}
    else{var base=r.kind==='low'?hi:lo,act=r.kind==='low'?lo:hi;
      c.moveTo(X(0),base);c.lineTo(X(a),base);c.lineTo(X(a)+sl,act);c.lineTo(X(b),act);c.lineTo(X(b)+sl,base);c.lineTo(X(1),base);c.stroke();}
  });
  c.restore();
  (arrows||[]).forEach(function(ar){ /* [fromRow, fromX, toRow, toX]: this edge causes that one */
    if(q<ar[3]+0.02)return;var xa=X(ar[1])+sl/2,ya=Y[ar[0]],xb=X(ar[3]),yb=Y[ar[2]],down=yb>ya,ye=yb-(down?1:-1)*amp*1.3;
    /* downward: drop first, then run across; upward: run across first, then climb */
    var cx=down?xa:xb,cy=down?ye:ya,ang=Math.atan2(ye-cy,xb-cx),hl=9*u;
    c.strokeStyle=K.silk;c.fillStyle=K.silk;c.lineWidth=1.3;c.globalAlpha=0.8;c.beginPath();c.moveTo(xa,ya);c.quadraticCurveTo(cx,cy,xb,ye);c.stroke();
    c.beginPath();c.moveTo(xb,ye);c.lineTo(xb-hl*Math.cos(ang-0.42),ye-hl*Math.sin(ang-0.42));c.lineTo(xb-hl*Math.cos(ang+0.42),ye-hl*Math.sin(ang+0.42));c.closePath();c.fill();c.globalAlpha=1;});
  if(q>0&&q<1)line(X(q),top-rh*0.2,X(q),top+rh*rows.length-rh*0.3,K.silk,1,0.6);
}
function sync(q){
  timing(L.t.sync,[
    {label:L.t.clock,kind:'clock',color:'ctrl'},
    {label:L.t.status,kind:'bus',color:'ctrl',win:[0.05,0.96],text:L.t.statusV},
    {label:L.t.address,kind:'bus',color:'addr',win:[0.07,0.96],text:L.t.addrV},
    {label:L.t.aen,kind:'high',color:'ctrl',win:[0.14,0.37]},
    {label:L.t.read,kind:'high',color:'ctrl',win:[0.34,0.95]},
    {label:L.t.dataL,kind:'bus',color:'data',win:[0.70,0.95],text:L.t.dataV}
  ],null,q,3);
  return 'CLOCK T'+Math.min(3,1+Math.floor(cl(q)*3));
}
function aread(q){
  timing(L.t.aread,[
    {label:L.t.status,kind:'bus',color:'ctrl',win:[0.05,0.95],text:L.t.statusV},
    {label:L.t.address,kind:'bus',color:'addr',win:[0.07,0.95],text:L.t.addrV},
    {label:L.t.read,kind:'low',color:'ctrl',win:[0.22,0.72]},
    {label:L.t.dataL,kind:'bus',color:'data',win:[0.44,0.80],text:L.t.dataV},
    {label:L.t.ack,kind:'low',color:'ctrl',win:[0.56,0.86]}
  ],[[2,0.22,3,0.44],[3,0.44,4,0.56],[4,0.56,2,0.72]],q,0);
  return q<0.22?'ADDR 2A40':q<0.44?'READ':q<0.56?'DATA B2':q<0.72?'ACK':'DONE';
}
function awrite(q){
  timing(L.t.awrite,[
    {label:L.t.status,kind:'bus',color:'ctrl',win:[0.05,0.95],text:L.t.statusV},
    {label:L.t.address,kind:'bus',color:'addr',win:[0.07,0.95],text:L.t.addrV},
    {label:L.t.dataL,kind:'bus',color:'data',win:[0.10,0.84],text:L.t.dataV},
    {label:L.t.write,kind:'low',color:'ctrl',win:[0.30,0.70]},
    {label:L.t.ack,kind:'low',color:'ctrl',win:[0.50,0.82]}
  ],[[3,0.30,4,0.50],[4,0.50,3,0.70]],q,0);
  return q<0.30?'ADDR + DATA':q<0.50?'WRITE':q<0.70?'ACK':'DONE';
}

/* ---- 12: five transfer types -------------------------------------------------------- */
function types(q){
  var rows=[[['a',1],['w',0.8],['dr',1]],[['a',1],['dw',1]],[['a',1],['dr',1],['dw',1]],[['a',1],['dw',1],['dr',1]],[['a',1],['dd',1],['dd',1],['dd',1]]];
  var lw=w*0.33,x0=lw+w*0.03,uw=(w*0.97-x0)/4,rh=(h*0.8)/rows.length,top=h*0.05,bh=Math.min(rh*0.56,50*u),shown=0;
  rows.forEach(function(r,i){var y=top+i*rh+rh/2,p=cl((q-i*0.17)/0.26),x=x0;if(p>0)shown=i+1;
    tx(T(L.x.rows[i]),lw,y,17*u,{al:'right',w:600,a:p>0?1:0.35});
    r.forEach(function(b,j){var bw=uw*b[1],bp=cl(p*r.length-j),col=b[0]==='a'?K.addr:K.data,name=b[0]==='a'?L.x.addr:b[0]==='dr'?L.x.dr:b[0]==='dw'?L.x.dw:b[0]==='w'?L.x.wait:L.x.dd;
      if(bp>0){
        if(b[0]==='w'){line(x+4,y,x+bw-4,y,K.dim,1.5,bp,[5,5]);tx(T(name),x+bw/2,y-12*u,12.5*u,{c:K.dim,al:'center',a:bp});}
        else{c.globalAlpha=0.2*bp;c.fillStyle=col;c.fillRect(x+2,y-bh/2,bw-4,bh);c.globalAlpha=1;rect(x+2,y-bh/2,bw-4,bh,null,col,bp,1.8);
          tx(T(name),x+bw/2,y,14.5*u,{al:'center',w:600,a:bp});}
      }
      x+=bw;});
  });
  var ty=h*0.93;line(x0,ty,w*0.97,ty,K.dim,1.2);c.fillStyle=K.dim;c.beginPath();c.moveTo(w*0.97,ty);c.lineTo(w*0.97-9*u,ty-4.5*u);c.lineTo(w*0.97-9*u,ty+4.5*u);c.closePath();c.fill();
  tx(T(L.x.time),lw,ty,14*u,{c:K.dim,al:'right'});
  return shown+' / 5';
}

var MAP={5:function(q){return width(q);},6:function(q){return trips(q);},8:function(q){return pow2(q);},
  10:function(q){return signals(L.sig4,q,1);},11:function(q){return signals(L.sig7,q,-1);},
  16:function(q){return single(q,false);},17:function(q){return single(q,true);},
  18:function(q){return multi(q,false);},19:function(q){return multi(q,true);},
  25:sync,26:aread,27:awrite,29:types};

var since6=null;
export const panels = {
  has:function(k){return !!MAP[k];},
  /* draws state k at progress q; returns the bus read-out text for that moment */
  draw:function(ctx,cw,chh,k,q,tm,lg,red){
    c=ctx;w=cw;h=chh;lang=lg;DIR=lg==='ar'?'rtl':'ltr';time=tm;reduce=red;u=Math.max(0.5,Math.min(w/640,h/440));
    c.clearRect(0,0,w,h);
    /* 07: the two trips play again and again while the slide is up */
    if(k===6&&q>=1&&!red){if(since6===null)since6=tm;var cy=(tm-since6)%5.2;q=cy<1.4?1:(cy-1.4)/3.8;}else if(q<1)since6=null;
    return MAP[k]?MAP[k](q):'';
  }
};
