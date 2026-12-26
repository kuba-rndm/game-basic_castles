// ---------- drawing ----------
let cvs,G2,low,g,scr,P=[],decN=0;
const RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const FL=v=>Math.round(v);
function puff(x,y,n,c,sp,up,life,grav,sz){for(let i=0;i<n&&P.length<900;i++)P.push({x:x+(Math.random()-.5)*6,y:y+(Math.random()-.5)*4,vx:(Math.random()-.5)*sp*2,vy:-Math.random()*up,t:life*(.5+Math.random()*.7),c:pick(c,Math.random()),g:grav==null?40:grav,s:sz||(Math.random()<.4?2:1),l:life})}
const DUST=['#d6a46a','#f0ca8a','#b07a5c','#c4bfd2'],WD=[C.wood[2],C.wood[3],C.wood[4]],ST=[C.wall[2],C.wall[3],C.stone[1],C.stone[2]],TL=[C.red[2],C.red[3],C.red[1]];
const matOf=k=>({tiles:TL,steeple:[...ST,...C.slate.slice(1,4)],thatch:C.wheat.slice(1,4),wall:ST,chimney:TL,oven:TL,stone:ST,statue:ST,bath:['#a8dcee','#fff',C.wood[2]],bell:C.gold.slice(1,4),hive:C.wheat.slice(1,4),goose:['#fff','#e8e1dc'],anvil:C.iron.slice(1,4)}[k]||WD);
function visual(e){const[k,x,y,a,b]=e;switch(k){
 case'creak':puff(x+(Math.random()-.5)*26,y-8,1+a*3|0,DUST,10,8,.7,90);break;
 case'snap':puff(x,y+8,14+a*3,[...matOf(b),...DUST],36+a*3,50+a*4,.8,170);S.flash={x,y,t:.09,r:8+a*2};break;
 case'whoosh':puff(x,y,4,DUST,14,10,.6,20);break;
 case'impact':puff(x,y,12+a*5,DUST,30+a*6,22+a*6,1,28,2);puff(x,y-4,8+a*2,matOf(b),50+a*5,80+a*8,1,260);if(b=='bath')puff(x,y-5,60,['#a8dcee','#fff','#7fc4e0'],80,120,1,280);if(b=='oven')puff(x,y-5,26,['#ffa262','#fff4b4','#ec6a45'],60,110,1,220);P.push({ring:1,x,y,t:.28,l:.28,r:12+a*4});break;
 case'thud':puff(x,y,5,DUST,20,16,.7,30);break;case'puff':puff(x,y,3,DUST,12,10,.6,20);break;case'clonk':puff(x,y,6,[...WD,'#fff4b4'],40,40,.5,200);break;
 case'clink':puff(x,y,2,[C.red[2],C.red[3],DUST[0]],16,22,.4,120,1);break;case'crack':puff(x,y,12,WD,40,40,.9,220);break;
 case'wreck':puff(x,y,46,[...WD,...DUST,C.red[2]],80,110,1.2,240);puff(x,y+6,24,DUST,50,30,1.3,15,3);break;
 case'towercrash':for(let i=0;i<7;i++){puff(x-46+i*16,y-2,16,DUST,46,46,1.7,14,3);puff(x-46+i*16,y-6,10,WD,60,110,1.4,240)}break;
 case'chunk':puff(x+6,y,22,ST,46,40,1.2,220,2);puff(x+4,y+4,16,['#d4cfd8','#aaa6bc','#d6a46a'],34,24,1.5,12,3);break;
 case'ram':puff(x,y,9,[...WD,...DUST],24,24,.7,120);break;case'gatebreak':puff(x,y,50,[...WD,C.iron[2]],70,90,1.2,240);break;
 case'hiss':puff(x,y,18,['#e8e1dc','#c4bfd2'],12,40,1.3,-20,2);break;case'burnt':puff(x,y,30,['#2a1f36','#4f3a5c','#ffa262'],30,30,1.3,60,2);break;
 case'heal':puff(x,y-8,6,[C.wheat[3],C.wheat[4]],10,26,.8,-10,1);break;case'fear':puff(x,y-12,2,['#bcd8fa'],8,14,.7,60,1);break;case'unload':puff(x,y,14,DUST,26,20,.9,30,2);break;
 case'knock':puff(x,y,4,DUST,14,12,.5,40);break;}}
function flushFx(){for(const e of FXQ){visual(e);sound(e)}FXQ.length=0;
 const q=LY.decal.getContext('2d');for(const b of DECQ){if(b.x<L.wallX+4)continue;const x=b.x+b.d*L.SX,y=SYp(b.x,b.d);if(++decN>900)continue;
  if(b.k=='shard'){px(q,x,y-1,2,1,b.col?C.slate[2+(decN&1)]:C.red[2+(decN&1)]);px(q,x,y,2,1,'rgba(40,25,60,.4)')}
  else if(b.k=='lad'){q.save();q.translate(FL(x),FL(y));q.rotate(.08);px(q,-16,-3,40,1,C.wood[2]);px(q,-16,1,40,1,C.wood[2]);for(let i=0;i<9;i++)px(q,-14+i*4,-2,1,3,C.wood[3]);q.restore()}
  else if(b.spr){const s=A.kind[b.spr];if(!s)continue;q.save();q.imageSmoothingEnabled=false;q.globalAlpha=.32;px(q,x-s.width/2,y,s.width,2,'#241638');q.globalAlpha=1;q.translate(FL(x),FL(y-Math.min(s.width,s.height)*.32));const long=s.width>s.height*1.6;q.rotate(long?(b.rot%.3)*.6:b.rot);if(b.k=='barrel'){for(let i=0;i<7;i++)px(q,-8+i*3,-2+hash(i,decN)*6,5,2,C.wood[2+i%2])}else q.drawImage(s,-s.width>>1,-s.height>>1);q.restore()}}
 DECQ.length=0}
// light keyframes: t, multiply colour, night 0..1, sky index
const LIT=[[0,[255,240,214],0,0],[45,[255,222,182],.05,0],[85,[250,178,150],.35,1],[112,[176,158,204],.85,2],[128,[158,158,214],1,2],[196,[160,160,216],1,2],[218,[196,170,196],.55,3],[236,[255,222,190],.08,4],[260,[255,240,214],0,4]];
function light(t){let i=0;while(i<LIT.length-2&&LIT[i+1][0]<=t)i++;const a=LIT[i],b=LIT[i+1],u=clamp((t-a[0])/(b[0]-a[0]),0,1);return{c:a[1].map((v,k)=>lerp(v,b[1][k],u)|0),n:lerp(a[2],b[2],u),s0:a[3],s1:b[3],u}}
const glows=[],fires=[];const fireAt=(f,x,y)=>fires.push([f,x,y]);const glow=(x,y,s,a)=>glows.push([x,y,s,a==null?1:a]);
function rotSpr(q,s,x,y,rot){q.save();q.translate(FL(x),FL(y));q.rotate(Math.round(rot*12)/12);q.drawImage(s,-s.width>>1,-s.height>>1);q.restore()}
function drawMan(set,pose,fl,x,y,sun){const s=set[pose][fl?1:0];if(sun>=0){g.globalAlpha=.30;g.drawImage(A.fx.sh[sun],FL(x)-(sun?2:21),FL(y)-3);g.globalAlpha=1}g.drawImage(s,FL(x)-10,FL(y)-19)}
function menPose(m,t){switch(m.st){
 case'walk':case'flee':if(m.st=='flee')return m.hp<=0&&(m.ph*.3|0)%2?'w'+((m.ph|0)&3):'up'+((m.ph*.5|0)&1);if(m.job){return m.on?(m.job.v>1?'push'+((m.ph*.5|0)&1):'push0'):'w'+((m.ph|0)&3)}return'w'+((m.ph|0)&3);
 case'mill':if(m.sho>0)return m.type==5?'f0':'f1';{const k=(m.ph*1.6+m.sp*7)%9;return S.phase=='title'||k<2.4?(k%.8<.4?'up0':'up1'):'st'}
 case'climb':return'c'+((m.ph|0)&1);case'top':return'f'+((m.ph*.7|0)&1);case'over':case'yard':return(m.st=='yard'&&Math.abs(m.tx-m.x)<4)?'f'+((m.ph*.6|0)&1):'w'+((m.ph|0)&3);
 case'daze':case'sur':return m.st=='sur'?'kn':m.deaf?'up'+((t*5+m.sp|0)&1):'sit';case'kneel':return m.sit?'sit':'kn';case'bees':return'up'+((m.ph|0)&1);}return'st'}
const threat=[];
function fallScan(){threat.length=0;for(const o of S.proj)if(o.tf-o.t<.42&&!o.T.yard)threat.push(o.T.x,o.T.d,o.K.r+8)}
function drawRed(m,t,sun){let x=m.x+m.d*L.SX,y=SYp(m.x,m.d);const set=A.men.red[m.type];
 if(m.st=='climb'||m.st=='top'){const c=m.st=='top'?1:m.c;x=L.wallX+lerp(24,m.st=='top'&&m.via?-4:1,c)+m.d*L.SX;const h=segTop(m.lad?m.lad.seg:2)*L.row+4;y=lerp(SYp(L.wallX+24,m.d),L.base-m.d*L.SY-h,c);drawMan(set,menPose(m,t),false,x,y,-1);return}
 if(m.st=='tumb'){g.globalAlpha=.25;px(g,x-4,y-1,8,2,'#241638');g.globalAlpha=1;rotSpr(g,set.up0[0],x,y-m.z-7,m.rot);return}
 y-=m.z;let pose=menPose(m,t);if(threat.length&&(m.st=='walk'||m.st=='mill'))for(let i=0;i<threat.length;i+=3)if(dist(m,threat[i],threat[i+1])<threat[i+2]){pose='look';x+=(m.sp*10&1)?1:-1;break}
 drawMan(set,pose,m.face,x,y,sun);
 if(m.st=='daze'){const a=t*6+m.sp;for(let i=0;i<3;i++)px(g,x+Math.cos(a+i*2.1)*5,y-(pose=='sit'?14:18)+Math.sin(a+i*2.1)*1.6,1,1,'#ffe48a')}
 if(m.hay&&m.st=='daze')px(g,x-4,y-13,8,4,C.wheat[2]);
 if(m.type==5&&m.st!='daze'&&S.t>80&&m.st!='flee')glow(x-4,y-15,0,.55);
 if(m.sit&&m.beer)px(g,x-9,y-6,3,4,C.gold[2]);
 if(m.stk)if((t*3+m.sp|0)%7==0)px(g,x+3,y-17,2,1,C.moss[3])}
function drawSeg(i){const s=S.segs[i],dx=i*L.SX/L.nseg,dy=i*L.SY/L.nseg,x=L.wallX-L.TH+dx,y=L.base-dy,o=A.wallO,w=s.wob>0?FL(Math.sin(S.t*50)*1):0,dr=s.drop?Math.round(s.drop*s.drop*L.row):0;
 if(i==0){drawGate(x,y);return}
 // the plug lies at the bottom, blocks sit above it
 if(s.h<3||s.plug>0){for(let k=0;k<7;k++){const a=hash(k,i*7);px(g,x-7+a*(L.TH+18),y-3-hash(k,i)*4,6,4,C.wall[1+k%3]);px(g,x-7+a*(L.TH+18),y-3-hash(k,i)*4,6,1,C.wall[4])}}
 const base=y;for(let r=0;r<s.h;r++){const off=(r>=0?dr:0);g.drawImage(A.block[(i*3+r)%4],FL(x+w*(r%2?1:-1)),FL(base-(r+1)*L.row-o-off))}
 if(s.plug>0){let yy=y-s.h*L.row;for(const it of s.items.slice(-6)){const sp=A.kind[it.spr];rotSpr(g,sp,x+L.TH/2+4+it.x*.6,yy-Math.min(sp.height,sp.width)*.32-2,it.rot);yy-=Math.min(9,sp.height*.36)}}
 if(s.h>=5){const ty=y-s.h*L.row-dr;g.drawImage(A.merlon,FL(x+L.TH-5),FL(ty-8-A.merU));}
}
function drawGate(x,y){const s=S.segs[0],gt=S.gate,o=A.wallO,dr=s.drop?Math.round(s.drop*s.drop*L.row):0,ph=36;
 for(let r=0;r<s.h;r++){if(r<3&&s.h>=4){continue}g.drawImage(A.block[(r+1)%4],FL(x),FL(y-(r+1)*L.row-o-dr))}
 if(s.h>=4){ // passage seen in section
  const j=(gt.jolt||0)>.5?-2:0;px(g,x,y-ph-1,L.TH+1,ph+1,'#33284a');for(let k=0;k<L.TH;k+=6)px(g,x+k,y-ph,1,ph,'#3f3357');px(g,x,y-ph,L.TH,3,'#241a36');px(g,x,y-2,L.TH,2,C.soil[1]);
  // far cheek of the passage plus outer face
  g.drawImage(A.gateCheek||(A.gateCheek=spr(Math.ceil(L.SX/L.nseg)+1,ph+A.wallO+2,q=>{const sx=L.SX/L.nseg,sy=L.SY/L.nseg;for(let k=0;k<=sx;k++){const up=Math.round(k/sx*sy);for(let yy=0;yy<ph;yy++)px(q,k,A.wallO-up+yy,1,1,C.wall[yy%6==5?1:3])}})),FL(x+L.TH),FL(y-ph-A.wallO));
  px(g,x-1,y-ph,3,ph,C.stone[2]);px(g,x-1,y-ph,1,ph,C.stone[3]);
  const lift=Math.round(ease(gt.open)*(ph-5));
  if(!gt.broken){const dh=ph-lift-1;if(dh>0){px(g,x+L.TH-8+j,y-ph+1,7,dh,C.wood[2]);px(g,x+L.TH-8+j,y-ph+1,1,dh,C.wood[4]);px(g,x+L.TH-2+j,y-ph+1,1,dh,C.wood[1]);for(let k=4;k<dh;k+=8)px(g,x+L.TH-9+j,y-ph+k,9,2,C.iron[2]);
     const dmg=Math.floor((10-gt.hp)*1.2);for(let k=0;k<dmg;k++)px(g,x+L.TH-7+j+hash(k,3)*5,y-3-hash(k,8)*26,2,1+hash(k,2)*3,C.ink)}
   for(let k=0;k<4;k++)px(g,x+4+k*6,y-ph+1,2,Math.max(2,6+ (1-gt.open)*2),C.iron[2])}
  else{for(let k=0;k<5;k++){px(g,x+6+k*6,y-4-k%2*3,7,2,C.wood[2+k%2])}px(g,x+L.TH-7,y-ph+1,4,8,C.wood[1]);
   if(gt.plug>0){let yy=y;for(const it of gt.items.slice(-5)){const sp=A.kind[it.spr];rotSpr(g,sp,x+L.TH/2+it.x*.5,yy-Math.min(sp.height,sp.width)*.32-2,it.rot);yy-=Math.min(8,sp.height*.34)}}}
  if(S.cart&&S.cart.st=='wait'){const p=.5+.5*Math.sin(S.t*7);g.globalAlpha=.35+.5*p;g.strokeStyle=C.gold[3];g.lineWidth=2;g.strokeRect(FL(x-3)+.0,FL(y-ph-4),L.TH+8,ph+7);g.globalAlpha=1}
  if(!gt.broken&&gt.hp<9.5&&eff('smithy')>0){drawMan(A.own.smith,(S.t*3|0)%2?'f1':'f0',true,x+13,y-1,-1);if((S.t*3|0)%2&&Math.random()<.2)puff(x+L.TH-10,y-14,2,['#ffe48a','#ffa262'],20,20,.3,100,1)}
 }
 if(s.h>=5)g.drawImage(A.merlon,FL(x+L.TH-5),FL(y-s.h*L.row-dr-8-A.merU));
}
function ladLine(l){const bx=L.wallX+24+l.d*L.SX,by=SYp(L.wallX+24,l.d),h=L.rows*L.row+6,len=Math.hypot(23,h);let a=Math.atan2(h,-23);if(l.st=='raise')a=lerp(.05,a,ease(l.a));if(l.st=='down')a=Math.max(.03,a-(l.t*l.t*2.6));return[bx,by,a,len]}
function drawLad(l){let bx,by,a,len;if(l.st=='carry'){bx=l.x+l.d*L.SX-24;by=SYp(l.x,l.d)-9;a=.02;len=72}else[bx,by,a,len]=ladLine(l);const c=Math.cos(a),s=Math.sin(a);
 for(let i=0;i<=len;i++){const x=bx+c*i,y=by-s*i;const nx=s*2.5,ny=c*2.5;px(g,x-nx,y-ny,1,1,C.wood[1]);px(g,x+nx,y+ny,2,1,C.wood[4]);if(i%5==2)for(let k=-2;k<=2;k++)px(g,x+nx*k/2.5,y+ny*k/2.5,1,1,C.wood[3])}}
function drawEng(e,t){const x=e.x+e.d*L.SX,y=SYp(e.x,e.d),rk=e.rock>0?Math.sin(t*34)*e.rock*2:0;
 if(e.soft){return}
 if(e.k=='ram'){if(e.st=='dead'){const k=Math.min(1,e.t*3);g.save();g.translate(FL(x+22),FL(y));g.globalAlpha=clamp((9-e.t),0,1);g.rotate(.12*k);g.drawImage(A.ram,0,20*k,56,36-20*k,-28,-(36-20*k)+2,56,36-20*k);g.restore();return}
  const sw=e.st=='work'?(e.sw>2?-(1-(e.sw-2)/.3)*0+lerp(12,-7,clamp((e.sw-2)/.3,0,1)):lerp(-7,12,ease(clamp(e.sw/2,0,1)))):Math.sin(t*3)*1.5;
  g.globalAlpha=.3;px(g,x-6,y-1,56,3,'#241638');g.globalAlpha=1;g.drawImage(A.ramlog,FL(x-12+sw+rk),FL(y-21));g.drawImage(A.ram,FL(x-3+rk),FL(y-34))}
 else if(e.k=='tort'){if(e.st=='dead'){for(let i=0;i<6;i++)px(g,x+i*8-4+hash(i,3)*6,y-3+hash(i,5)*5,8,3,C.red[1+i%3]);return}
  const b=e.v>1?FL(Math.sin(t*9)):0;g.drawImage(A.tort,FL(x-5+rk),FL(y-25+b));if(e.st=='work'&&e.sw%0.8<.4)puff(x-4,y-6,1,ST,16,14,.5,80,1)}
 else{let a=0;if(e.st=='fall'){a=Math.min(1.5,Math.pow(Math.max(0,e.t-.12)/1.03,2.2)*1.52)+(e.t<.12?Math.sin(e.t*60)*.02:0)}
  g.save();g.translate(FL(x+(a>0?20:0)),FL(y+2));g.rotate(a+rk*.012);g.drawImage(A.tower,a>0?-44:-24,-114);if(a==0){const f=A.rflag[(t*6|0)&3];px(g,-1,-132,1,20,C.wood[3]);g.drawImage(f,0,-132)}g.restore();
  if(a==0){for(let i=0;i<4;i++)drawMan(A.men.red[(i*3+1)%5],e.rock>0?'up'+((t*6+i|0)&1):e.st=='dock'?'f'+((t*4+i|0)&1):((t*2+i*.7)%3<1?'up1':'st'),false,x-12+i*8,y-110,-1);
   if(e.st=='dock'){const k=ease(clamp(e.t/.6,0,1));g.save();g.translate(FL(x-20),FL(y-86));g.rotate(lerp(1.5,-.05,k));g.drawImage(A.bridge,-31,-3);g.restore()}else px(g,x-21,y-112,3,28,C.wood[3])}}}
function drawBack(b){ // interior behind the front pieces: what you see once the walls are gone
 const D=BD[b.b],x=b.x,y=b.y;const h={hall:38,chapel:30,bakery:28,smithy:26}[b.b];if(!h){return}
 const on=k=>S.pieces.some(p=>p.bid==b.id&&p.sk==k&&p.st=='on');const wl=on('whL')||on('wcL')||on('wtL')||on('wsL'),wr=on('whR')||on('wcR')||on('wtR')||on('wsR');
 const w=b.b=='chapel'?41:D.w-2,col={hall:['#5b4468','#6c5278'],chapel:['#4b5078','#5d6390'],bakery:['#6f4c55','#82595c'],smithy:['#443a56','#524766']}[b.b];
 for(let i=0;i<w;i+=2){const u=i/w,e=wl&&wr?1:wl?(u<.42?1:0):wr?(u>.58?1:0):0;const hh=Math.round(h*(e>=1?1:.12+Math.floor(hash(i>>3,b.b.length)*4)*.1+(Math.abs(u-.36)<.07?.34:0)));px(g,x+1+i,y-hh,2,hh,(i>>1)%5==0?col[0]:col[1]);if(e<1)px(g,x+1+i,y-hh,2,1,C.wall[2])}
 if(b.b=='hall'&&wl&&wr){px(g,x+22,y-34,8,12,C.blue[2]);px(g,x+23,y-34,3,12,C.gold[2]);px(g,x+66,y-34,8,12,C.red[2]);px(g,x+67,y-30,6,3,C.gold[2]);px(g,x+40,y-31,18,1,C.gold[1]);for(let i=0;i<4;i++)px(g,x+41+i*5,y-34,1,3,'#fff4b4');glow(x+49,y-30,1,.7)}
 if(b.b=='bakery'){px(g,x+50-14,y-24,0,0,'#000');for(let i=0;i<3;i++){px(g,x+15+i*0,y-26+i*5,2,1,C.wood[3])}glow(x+33,y-10,1,on('oven')?.9:0)}
 if(b.b=='smithy'){px(g,x+42,y-9,7,9,C.stone[1]);px(g,x+43,y-10,5,3,'#ffa262');px(g,x+44,y-11,2,2,'#fff4b4');px(g,x+16,y-22,1,6,C.iron[3]);px(g,x+19,y-22,1,8,C.iron[3]);glow(x+45,y-10,1,.8)}
 if(b.b=='chapel'){masonry(g,x+42,y-23,25,23,C.wall,6,5,7);px(g,x+42,y-23,25,1,C.wall[4]);px(g,x+50,y-13,8,13,C.ink);px(g,x+51,y-14,6,2,C.ink);if(wl&&wr){px(g,x+15,y-27,1,6,'#fff4b4');px(g,x+26,y-27,1,6,'#fff4b4');glow(x+20,y-24,0,.7)}}
}
function drawPiece(p){const s=A.kind[p.sk];let x=p.x,y=p.y,r=0;if(S.hand&&S.hand.p==p)return;
 if(p.kind=='bell'){const k=S.bellSw>0?Math.sin(S.bellSw*9)*.32*Math.min(1,S.bellSw):0;if(k||S.bellSw>0){g.save();g.translate(x+s.width/2,y+1);g.rotate(k);g.drawImage(s,-s.width>>1,-1);g.restore();return}}
 if(p.wob>0)x+=Math.sin(S.t*42+p.id)*p.wob*1.6;
 if(p.kind=='goose'){const k=(S.t*.8+p.id*1.7)%5;x+=Math.sin(S.t*.5+p.id)*3;if(k<.5)y-=1}
 if(p.prog>0&&!p.loose){r=p.prog*.05}
 if(r){g.save();g.translate(FL(x+s.width/2),FL(y+s.height));g.rotate(r);g.drawImage(s,-s.width>>1,-s.height);g.restore()}else g.drawImage(s,FL(x),FL(y));
 if(p.kind=='bath'){drawMan(A.own.lord,((S.t+3)%7<1.2)?'up'+((S.t*4|0)&1):'st',true,p.x+12,p.y+15,-1);g.drawImage(s,0,5,s.width,s.height-5,FL(x),FL(y+5),s.width,s.height-5)}
 if(p.burn)drawBurn(p,x,y)}
function drawBurn(p,x,y){const n=Math.min(5,1+p.burn*.6|0),w=p.w;for(let i=0;i<n;i++){const f=A.fx.fire[(S.t*9+i*1.3|0)%3];fireAt(f,FL(x+w*(i+.5)/n-5),FL(y+p.h*.35-12+(i%2)*4))}glow(x+w/2,y+4,1,1);if(Math.random()<.3)puff(x+w/2,y-6,1,['#4f3a5c','#6a6690'],10,26,1.6,-16,2)}
function drawOwners(lev){for(const o of S.owners){const b=S.bld[o.bid];if(b.lev!=lev)continue;if(o.k=='lord'){if(S.pieces.some(p=>p.bid==o.bid&&p.st=='on'&&!(S.hand&&S.hand.p==p&&S.hand.snapped)))continue}
  const mad=o.st=='mad';drawMan(A.own[o.k],mad?'up'+((S.t*7|0)&1):(S.cheer>0?'up'+((S.t*4|0)&1):'st'),o.x<b.x+BD[b.b].w/2,o.x,o.y,-1)}}
function drawDef(d,sun){const set=A.men.blue[d.type];let pose='st',fl=true;if(d.st=='post'){pose=d.cow>0?(d.pee?'w'+((d.ph*4|0)&3):'kn'):d.fight?'f'+((d.ph*5|0)&1):S.cheer>0?'up'+((d.ph*5|0)&1):d.sho>0&&d.type!=2?'f1':'st';if(d.cow<=0)d.pee=0}else if(d.st=='path'){pose=d.after=='wound'?'w'+((d.ph*6|0)&3):'w'+((d.ph*9|0)&3);fl=d.face}else if(d.st=='wound')pose='sit';else if(d.st=='yard'){pose=d.fgt&&d.t<.7&&d.tg?'f'+((d.ph*5|0)&1):'w'+((d.ph*9|0)&3);fl=d.face;d.fgt=0}
 drawMan(set,pose,fl,d.x,d.y,-1)}
function drawZone(z){const x=z.x+z.d*L.SX,y=SYp(z.x,z.d),t=S.t;
 if(z.k=='bees'){const f=Math.min(1,z.t);for(let i=0;i<46*f;i++){const a=t*(3+hash(i,1)*5)+i,r=z.r*(.25+hash(i,2)*.75);px(g,x+Math.cos(a)*r,y-9+Math.sin(a*1.3+i)*r*.45,i%3?1:2,1,i%4?C.ink:C.gold[2])}}
 else if(z.k=='goose'){const s=A.kind.goose,b=Math.abs(Math.sin(t*14))*5;g.save();g.translate(FL(x),FL(y-7-b));if(z.dir>0)g.scale(-1,1);g.drawImage(s,-7,-7);px(g,-1,-5-((t*16|0)&1)*4,7,4,'#fff');g.restore();if(Math.random()<.2)puff(x,y-8,1,['#fff'],20,20,.8,20,1)}
 else if(z.k=='stink'){const f=Math.min(1,z.t/2);g.globalAlpha=.75*f;for(let i=0;i<8;i++){const a=hash(i,4)*TAU,r=z.r*hash(i,5)*.9,bx=x+Math.cos(a)*r,by=y+Math.sin(a)*r*.42,h=(t*12+i*13)%22;for(let k=0;k<7;k++)px(g,bx+Math.sin((h+k)*.6)*2,by-h-k,1,1,k%3?C.moss[3]:C.moss[4])}g.globalAlpha=.3*f;px(g,x-7,y-1,14,3,C.wood[0]);g.globalAlpha=1}
 else if(z.k=='awe'){g.globalAlpha=.10+.06*Math.sin(t*5);g.fillStyle='#fff4b4';g.beginPath();g.moveTo(x-7,y-90);g.lineTo(x+7,y-90);g.lineTo(x+z.r*.8,y+6);g.lineTo(x-z.r*.8,y+6);g.fill();g.globalAlpha=1;glow(x,y-14,1,.8)}
 else if(z.k=='beer'||z.k=='wet'||z.k=='goo'){const c=z.k=='beer'?['#c98d30','#ffe48a']:z.k=='wet'?['#7fc4e0','#dff4fb']:['#e6cf98','#fff4d0'];g.globalAlpha=Math.min(.8,z.t*.4);for(let i=0;i<16;i++){const a=hash(i,7)*TAU,r=z.r*.75*Math.sqrt(hash(i,8));px(g,x+Math.cos(a)*r-4,y+Math.sin(a)*r*.4,7+hash(i,9)*6,2,c[0]);if(i%3==0)px(g,x+Math.cos(a)*r-2,y+Math.sin(a)*r*.4,3,1,c[1])}g.globalAlpha=1}
 else if(z.k=='fire'){const f=Math.min(1,z.t/1.5);for(let i=0;i<9;i++){if(hash(i,6)>f)continue;const a=i/9*TAU,r=z.r*(.2+hash(i,11)*.6);fireAt(A.fx.fire[(t*9+i|0)%3],FL(x+Math.cos(a)*r-5),FL(y+Math.sin(a)*r*.4-12))}glow(x,y-6,2,f)}
 else if(z.k=='hay'){g.globalAlpha=Math.min(1,z.t);for(let i=0;i<26;i++){const a=hash(i,7)*TAU,r=z.r*Math.sqrt(hash(i,8));px(g,x+Math.cos(a)*r-3,y+Math.sin(a)*r*.4-1,6,2,C.wheat[1+i%3])}g.globalAlpha=1}
 else if(z.k=='ring'){const u=1-z.t/.6;g.globalAlpha=1-u;g.strokeStyle='#ffe48a';g.lineWidth=2;for(const q of[1,.6]){g.beginPath();g.ellipse(FL(x),FL(y-6),z.r*u*q,z.r*u*q*.5,0,0,TAU);g.stroke()}g.globalAlpha=1}}
function drawCart(c){const x=c.x+c.d*L.SX,y=SYp(c.x,c.d)+2,b=c.st!='wait'?FL(Math.sin(c.ph))*.5:0;g.drawImage(A.donkey,FL(x-22),FL(y-17-b));g.drawImage(A.cart,FL(x-2),FL(y-22));if(c.st!='unl'){let i=0;for(const k of c.load){const s=A.kind[k];g.drawImage(s,FL(x+2+i*8),FL(y-13-s.height+(i%2)*3));i++}g.drawImage(A.cabb,FL(x+2),FL(y-20))}drawMan(A.own.carter,c.st=='wait'?'up'+((S.t*5|0)&1):'w'+((c.ph*.5|0)&3),c.st=='lost',x-27,y,-1)}
function drawArc(h){const T=h.T,p=h.p,K=KD[p.kind];if(!T)return;const a=h.snapped?1:clamp(p.prog*1.2,0,.6);if(a<.08)return;const[sx,sy]=handStart(h),v=solve(sx,sy,T,K.m),n=Math.max(10,v.tf*30|0);
 g.globalAlpha=a;for(let i=1;i<=n;i++){const u=((i-1+(S.t*7)%1)/n)*v.tf;if(u>v.tf)continue;const x=sx+v.vx*u,y=sy+v.vy*u+G*u*u/2,q=i%3?2:3;px(g,x-1,y-1,q+1,q+1,'rgba(42,31,54,.6)');px(g,x-1,y-1,q,q,T.over?'#ff9d76':'#fff7e8')}
 const x=v.ex,y=v.ey+3,r=T.plug!=null?17:K.r,ry=Math.max(6,r*.45),pu=1+Math.sin(S.t*9)*.04;g.lineWidth=1;
 const col=T.plug!=null?'#ffe48a':T.over?'#ff9d76':'#fff7e8';for(let i=0;i<40;i++){const an=i/40*TAU+S.t*1.2;if(i%4==3)continue;const X=x+Math.cos(an)*r*pu,Y=y+Math.sin(an)*ry*pu;px(g,X,Y+1,2,1,'rgba(42,31,54,.7)');px(g,X,Y,2,1,col)}
 px(g,x-3,y,7,1,col);px(g,x,y-2,1,5,col);
 if(K.roll&&T.plug==null&&!T.yard){for(let i=0;i<3;i++){const X=x+r+5+i*7+((S.t*12)%7);px(g,X,gy(T.x+r+i*7)-T.d*L.SY-2,1,5,col);px(g,X+1,gy(T.x+r+i*7)-T.d*L.SY-1,1,3,col);px(g,X+2,gy(T.x+r+i*7)-T.d*L.SY,1,1,col)}}g.globalAlpha=1}
let camX=0,camY=0;
function render(){const t=S.t,li=light(S.phase=='won'?Math.max(DAWN,DAWN+S.wonT*3):S.phase=='title'?20:t),W=L.W,H=L.H,sun=li.n>.7?-1:(S.phase=='won'||t>205)?1:0;
 glows.length=0;fires.length=0;fallScan();g.setTransform(1,0,0,1,0,0);
 const sh=RM?0:S.shake;camX=FL((Math.sin(t*61)+Math.sin(t*37))*sh*.4);camY=FL(Math.sin(t*53)*sh*.5);
 g.globalAlpha=1;g.drawImage(LY.sky[li.s0],0,0);if(li.s1!=li.s0){g.globalAlpha=li.u;g.drawImage(LY.sky[li.s1],0,0);g.globalAlpha=1}
 g.translate(camX,camY);
 // sun goes down over the enemy camp, comes up behind the castle
 {const tt=S.phase=='title'?20:t;let sx=-99,sy=0;if(tt<105){sx=W*.86;sy=lerp(L.horizon-70,L.horizon+6,tt/105)}else if(tt>205){const u=(Math.min(DAWN,tt)-205)/30+(S.wonT||0)*.12;sx=L.xR[0]+L.SX+(L.tall?-2:26);sy=L.horizon-4-u*34}
  if(sx>0){for(let r=11;r>0;r-=3){const c=['#fff4b4','#ffe48a','#ffc070','#ff9a5a'][(r/3)|0];for(let y=-r;y<=r;y++){const w=Math.sqrt(r*r-y*y)|0;px(g,sx-w,sy+y,w*2,1,r>10?'#ffb066':r>7?'#ffd36b':r>4?'#ffe48a':'#fff4b4')}}glow(sx,sy,2,.8)}
  if(tt>108&&tt<212){const u=(tt-108)/104,mx=lerp(W*.95,L.wallX,u),my=lerp(70,34,Math.sin(u*Math.PI));for(let y=-7;y<=7;y++){const w=Math.sqrt(49-y*y)|0;px(g,mx-w,my+y,w*2,1,'#f6f1ea')}px(g,mx-3,my-2,3,2,'#d4cfd8');px(g,mx+2,my+2,2,2,'#d4cfd8');glow(mx,my,1,.35)}}
 g.drawImage(LY.bg,0,0);g.drawImage(LY.decal,0,0);
 for(let i=0;i<(L.tall?3:7);i++){const x=L.wallX+L.SX+40+i*47+hash(i,2)*20;if(x<W)glow(x,L.horizon+2,0,li.n*.5)}
 g.drawImage(LY.castle,0,0);
 {const f=A.flag[(t*5|0)&3];g.drawImage(f,LY.flagAt[0],LY.flagAt[1]-22)}
 // castle, far to near
 for(let k=L.lv.length-1;k>=0;k--){for(const id in S.bld){const b=S.bld[id];if(b.lev==k){drawBack(b)}}
  for(const id in S.bld){const b=S.bld[id];if(b.lev!=k)continue;const q=S.pieces.filter(p=>p.bid==id&&p.st=='on');const z=p=>p.kind=='bell'?0:/table|throne|oven|anvil|saint/.test(p.kind)?1:p.kind=='chimney'?2:/^w/.test(p.sk)?3:p.sk=='trussH'||p.sk=='trussC'?4:5;q.sort((a,c)=>z(a)-z(c));for(const p of q)drawPiece(p);
   if(b.b=='bakery'&&eff(id)>0&&Math.random()<.10)puff(b.x+50,b.y-62,1,['#e8e1dc','#c4bfd2'],6,16,2.2,-8,2);
   if(b.b=='smithy'&&eff(id)>0&&Math.random()<.03)puff(b.x+30,b.y-15,4,['#ffe48a','#ffa262'],24,30,.4,120,1)}
  for(const p of S.pieces)if(k>0&&p.bid=='junk'&&p.st=='on'&&levelOf(p.y+p.h-4)==k)drawPiece(p);
  drawOwners(k);for(const d of S.defs)if(d.st!='post'&&d.st!='yard'&&levelOf(d.y)==k&&k>0)drawDef(d,sun)}
 // depth buckets
 const N=L.nseg,B=Array.from({length:N},()=>[]);const bi=d=>clamp(Math.floor(d*N),0,N-1);
 for(const m of S.men)B[bi(m.d)].push([m.d,0,m]);for(const l of S.lads)B[bi(l.d)].push([l.d+.03,1,l]);for(const e of S.eng)B[bi(e.d)].push([e.d+(e.k=='tower'?.02:-.02),2,e]);
 for(const b of S.bod)B[bi(b.d)].push([b.d,3,b]);for(const z of S.zones)if(z.k!='ring'&&z.k!='bees')B[bi(z.d)].push([/beer|wet|goo|hay/.test(z.k)?z.d+.1:z.d,4,z]);if(S.cart)B[0].push([.1,5,S.cart]);
 for(const p of S.pieces)if(p.st=='on'&&p.bid=='junk'&&levelOf(p.y+p.h-4)==0){const d=clamp((L.base-(p.y+p.h))/L.SY,0,.99);B[bi(d)].push([d,6,p])}
 for(const d of S.defs)if(d.st=='yard'||(d.st!='post'&&levelOf(d.y)==0)){const q=clamp((L.base-d.y)/L.SY,0,.99);B[bi(q)].push([q,7,d])}
 for(let i=N-1;i>=0;i--){drawSeg(i);for(const d of S.defs)if(d.st=='post'&&d.seg==i)drawDef(d,-1);
  B[i].sort((a,b)=>b[0]-a[0]);for(const[,k,o]of B[i]){if(k==0)drawRed(o,t,sun);else if(k==1)drawLad(o);else if(k==2)drawEng(o,t);else if(k==3){if(o.mode=='shard')px(g,o.x+o.d*L.SX,SYp(o.x,o.d)-o.z,3,2,o.col?C.slate[2+((o.rot|0)&1)]:C.red[2+((o.rot|0)&1)]);else{const s=A.kind[o.spr],x=o.x+o.d*L.SX,y=SYp(o.x,o.d);g.globalAlpha=.3;px(g,x-s.width*.4,y,s.width*.8,2,'#241638');g.globalAlpha=1;rotSpr(g,s,x,y-o.z-Math.min(s.width,s.height)*.42,o.mode=='rest'?0:o.rot);if(o.burn){fireAt(A.fx.fire[(t*9|0)%3],FL(x-5),FL(y-16));glow(x,y-8,1)}}}else if(k==4)drawZone(o);else if(k==5)drawCart(o);else if(k==6)drawPiece(o);else drawDef(o,-1)}
  if(i>0&&i%2==1&&S.segs[i].h>=5){const tx=L.wallX-L.TH/2+segD(i)*L.SX+12,ty=L.base-segD(i)*L.SY-S.segs[i].h*L.row;if(li.n>.3){px(g,tx,ty-9,1,9,C.wood[2]);px(g,tx-1,ty-12-((t*8|0)&1),3,4,'#ffa262');px(g,tx,ty-11,1,2,'#fff4b4');glow(tx,ty-10,1,li.n)}}}
 for(const z of S.zones)if(z.k=='ring'||z.k=='bees')drawZone(z);
 // arrows
 if(S.arr)for(const a of S.arr){const q=Math.hypot(a.vx,a.vy)||1;for(let i=0;i<5;i++)px(g,a.x-a.vx/q*i,a.y-a.vy/q*i,1,1,a.fire?(i<2?'#fff4b4':'#ff9a5a'):i==0?C.iron[4]:C.wood[i>3?4:0]);if(a.fire){fireAt(A.fx.fire[(t*12|0)%3],FL(a.x-5),FL(a.y-9));glow(a.x,a.y,0)}}
 // water to the fire
 const w=S.bld.well;if(eff('well')>0)for(const p of S.pieces)if(p.burn>.6&&p.st=='on'){const x0=w.x+14,y0=w.y-12,x1=p.x+p.w/2,y1=p.y+4;for(let i=0;i<14;i++){const u=((i/14)+t*.9)%1;px(g,lerp(x0,x1,u),lerp(y0,y1,u)-Math.sin(u*Math.PI)*26,2,2,i%3?'#7fc4e0':'#dff4fb')}}
 // things in the air
 for(const o of S.proj){const x=lerp(o.sx,o.T.x+o.T.d*L.SX,o.t/o.tf),gyv=SYp(Math.max(o.x-o.T.d*L.SX,L.wallX),o.T.d);if(o.x>L.wallX+10){g.globalAlpha=.32;const s=clamp(16-(gyv-o.y)*.05,5,16);px(g,o.x-s,gyv,s*2,2,'#241638');g.globalAlpha=1}rotSpr(g,A.kind[o.spr],o.x,o.y,o.rot);if(o.burn){fireAt(A.fx.fire[(t*12|0)%3],FL(o.x-5),FL(o.y-12));glow(o.x,o.y,1)}if(Math.random()<.5)puff(o.x,o.y,1,matOf(o.k),8,2,.5,60,1)}
 for(let i=P.length-1;i>=0;i--){const p=P[i];if(p.ring){const u=1-p.t/p.l;g.globalAlpha=(1-u)*.7;g.strokeStyle='#fff7e8';g.lineWidth=1;g.beginPath();g.ellipse(FL(p.x),FL(p.y),p.r*(.3+u),p.r*(.3+u)*.42,0,0,TAU);g.stroke();g.globalAlpha=1}else{g.globalAlpha=clamp(p.t/p.l*2,0,1);px(g,p.x,p.y,p.s,p.s,p.c)}}g.globalAlpha=1;
 // the thing in your hand
 const h=S.hand;if(h){const p=h.p,s=A.kind[h.snapped?p.flyS:p.sk],[x,y]=handStart(h);
  if(!h.snapped){const sx=Math.sin(t*70)*p.prog*1.6;g.save();g.translate(FL(x+sx),FL(y));g.rotate(h.rot+Math.sin(t*55)*p.prog*.02);g.drawImage(s,-s.width>>1,-s.height>>1);g.restore();
   // cracks open at the foot of the piece
   const n=Math.floor(p.prog*9);for(let i=0;i<n;i++){const cx=p.x+hash(i,p.id)*p.w,cy=p.y+p.h-1;px(g,cx,cy-hash(i,9)*4,1,3,'#fff4b4');px(g,cx+1,cy-hash(i,9)*4,1,3,C.ink)}}
  else{if(p.kind=='bath'){}rotSpr(g,s,x,y,h.rot)}
  if(p.burn)drawBurn(p,x-p.w/2,y-p.h/2)}
 // light
 g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='multiply';g.fillStyle=`rgb(${li.c})`;g.fillRect(0,0,W,H);
 g.globalCompositeOperation='source-over';for(const[f,x,y]of fires)g.drawImage(f,x+camX,y+camY);g.globalCompositeOperation='lighter';const nn=.12+li.n*.88;for(const[x,y,s,a]of glows){const q=A.glow[s];g.globalAlpha=clamp(a*nn*(.85+Math.random()*.15),0,1);g.drawImage(q,FL(x+camX-q.width/2),FL(y+camY-q.height/2))}
 if(S.flash&&S.flash.t>0){g.globalAlpha=.8;px(g,S.flash.x-S.flash.r,S.flash.y-1,S.flash.r*2,2,'#fff4b4');px(g,S.flash.x-1,S.flash.y-S.flash.r*.7,2,S.flash.r*1.4,'#fff4b4')}
 g.globalAlpha=1;g.globalCompositeOperation='source-over';if(h){g.translate(camX,camY);drawArc(h);g.setTransform(1,0,0,1,0,0)}
 // a line leads to the thing in your hand from your finger
 if(h){const[x,y]=handStart(h);g.globalAlpha=.65;const D=Math.hypot(h.px-x,h.py-y);for(let i=6;i<D;i+=5)px(g,lerp(x,h.px,i/D),lerp(y,h.py,i/D),1,1,'#ffe48a');g.globalAlpha=1;px(g,h.px-2,h.py-2,5,5,'#2a1f36');px(g,h.px-1,h.py-1,3,3,'#ffe48a')}
 else if(hover&&S.phase!='lost'&&S.phase!='won'){const q=pickAt(hover[0],hover[1],3);if(q){const w=q.w,hh=q.h,x=q.x+camX,y=q.y+camY;const c='#fff4b4';for(const[a,b,u,v]of[[0,0,1,1],[w,0,-1,1],[0,hh,1,-1],[w,hh,-1,-1]]){px(g,x+a-(u<0?4:0),y+b-(v<0?1:0),4,1,c);px(g,x+a-(u<0?1:0),y+b-(v<0?4:0),1,4,c)}}}
 G2.imageSmoothingEnabled=false;G2.drawImage(low,0,0,L.W*L.S,L.H*L.S);textLayer(li)}
function particles(dt){for(let i=P.length-1;i>=0;i--){const p=P[i];p.t-=dt;if(p.t<=0){P[i]=P[P.length-1];P.pop();continue}if(p.ring)continue;p.vy+=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=1-dt*1.5}if(S.flash){S.flash.t-=dt}}
// ---------- crisp text over the pixels ----------
function rr(q,x,y,w,h,r){q.beginPath();q.moveTo(x+r,y);q.arcTo(x+w,y,x+w,y+h,r);q.arcTo(x+w,y+h,x,y+h,r);q.arcTo(x,y+h,x,y,r);q.arcTo(x,y,x+w,y,r);q.closePath()}
function textLayer(li){const q=G2,k=L.dpr,s=L.S,used=[];q.textBaseline='middle';q.textAlign='center';const fs=(innerWidth<500?13:15)*k;
 const box=(x,y,txt,bg,fg,bold,tail)=>{q.font=`${bold?600:500} ${fs}px system-ui,-apple-system,"Segoe UI",sans-serif`;const w=q.measureText(txt).width+16*k,h=fs+11*k;let X=clamp(x*s-w/2,6*k,L.dw-w-6*k),Y=clamp(y*s-h-7*k,8*k,L.dh-h-8*k);for(const u of used)if(X<u[0]+u[2]&&X+w>u[0]&&Y<u[1]+u[3]&&Y+h>u[1])Y=u[1]-h-3*k;used.push([X,Y,w,h]);q.fillStyle='rgba(30,18,44,.35)';rr(q,X,Y+2*k,w,h,5*k);q.fill();q.fillStyle=bg;rr(q,X,Y,w,h,5*k);q.fill();if(tail){const tx=clamp(x*s,X+9*k,X+w-9*k);q.beginPath();q.moveTo(tx-5*k,Y+h-1);q.lineTo(tx+5*k,Y+h-1);q.lineTo(tx,Y+h+6*k);q.fill()}q.fillStyle=fg;q.fillText(txt,X+w/2,Y+h/2+.5*k)};
 if(S.phase!='title')for(const b of S.bub)box(b.x,b.y,b.s,b.who=='def'?'#dfeafc':b.who=='cart'?'#ffe9ae':'#fff7e8','#2a1f36',b.pri,1);
 // which thing is this and what is it good for
 const h=S.hand;if(h&&!h.snapped&&h.t>.05||(paused&&hover)){const p=h?h.p:pickAt(hover[0],hover[1],3);if(p){const b=S.bld[p.bid],job=b&&BD[b.b].job;box(p.x+p.w/2,L.tall?p.y-4:p.y-4,KD[p.kind].n+(b?(BD[b.b].n.split(' ').pop()==KD[p.kind].n?'':' · '+BD[b.b].n):'')+(paused&&job?': '+job:''),'rgba(42,31,54,.86)','#ffe9ae',0,0)}}
 if(S.hand&&S.hand.snapped&&S.hand.T&&S.hand.T.tow)box(S.hand.T.tow.x+S.hand.T.tow.d*L.SX,SYp(S.hand.T.tow.x,S.hand.T.tow.d)-136,'Tohle ji porazí','#ffe48a','#2a1f36',1);
 if(S.hand&&S.hand.snapped&&S.hand.T&&S.hand.T.plug!=null)box(L.wallX+4,L.base-L.SY-34,'Zacpat díru','#ffe48a','#2a1f36',1);
 // who is coming, at the edge he comes from
 if(S.phase=='play')for(const w of S.warn){const nm={ram:'Beranidlo',tort:'Štíty',tower:'Věž'}[w.k];if(Math.sin(S.t*8)>-.6)box(L.W-26,L.base-L.SY-(w.k=='tower'?96:44),nm+' →'.replace('→',''),'#c6403f','#fff7e8',1)}
 if(S.phase=='play'||S.phase=='lost'){ // the night as a line from sunset to sunrise
  const W=Math.min(230*k,L.dw*.42),x0=L.dw<560*k?20*k:L.dw/2-W/2,y=30*k,u=clamp(S.t/DAWN,0,1);q.lineWidth=3*k;q.lineCap='round';q.strokeStyle='rgba(30,18,44,.45)';q.beginPath();q.moveTo(x0,y);q.lineTo(x0+W,y);q.stroke();q.strokeStyle='#ffd36b';q.beginPath();q.moveTo(x0,y);q.lineTo(x0+W*u,y);q.stroke();
  const X=x0+W*u;q.fillStyle=li.n>.6?'#f6f1ea':'#ffd36b';q.beginPath();q.arc(X,y,8*k,0,TAU);q.fill();if(li.n>.6){q.fillStyle='rgba(42,31,54,.8)';q.beginPath();q.arc(X+3.5*k,y-2*k,6.5*k,0,TAU);q.fill()}
  q.font=`600 ${12*k}px system-ui,sans-serif`;q.fillStyle='#fff7e8';q.shadowColor='rgba(30,18,44,.9)';q.shadowBlur=4*k;q.textAlign='left';q.fillText('úsvit',x0+W+10*k,y);q.textAlign='center';q.shadowBlur=0}
}
