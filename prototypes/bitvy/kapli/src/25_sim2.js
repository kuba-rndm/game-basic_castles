// ---------- the attack, the defence, the clock ----------
function entrances(){const E=[];for(const l of S.lads)if(l.st=='up')E.push({k:'lad',l,x:L.wallX+22,d:l.d,q:l.q||0,cap:7});
 for(const s of S.segs)if(s.i>0&&s.h+s.plug<=2.01)E.push({k:'hole',s,x:L.wallX+10,d:segD(s.i),q:0,cap:26});
 if((S.gate.broken&&S.gate.plug<=0)||S.gate.open>.6)E.push({k:'gate',x:L.wallX+4,d:.1,q:0,cap:60,op:!S.gate.broken});
 for(const e of S.eng)if(e.k=='tower'&&e.st=='dock')E.push({k:'tow',e,x:e.x+18,d:e.d,q:0,cap:34});return E}
function stinkAt(x,d){for(const z of S.zones)if((z.k=='stink'||z.k=='fire')&&dist({x,d},z.x,z.d)<z.r+2)return z;return null}
function menStep(){const r=S.r,men=S.men,cell=9,gw=Math.ceil(L.fieldW/cell)+8,grid=S.grid||(S.grid=new Map());grid.clear();
 S.tickR-=DT;if(S.tickR<=0){S.tickR=.3;S.entr=entrances();for(const l of S.lads)l.q=0;for(const m of men)if(m.ent){const e=S.entr.find(q=>q.k==m.ent.k&&q.l==m.ent.l&&q.s==m.ent.s&&q.e==m.ent.e);if(!e){m.ent=null;m.t=Math.min(m.t,.3)}else{e.q++;m.ent=e;if(e.l)e.l.q++}}}
 for(let i=0;i<men.length;i++){const m=men[i];
  if(m.x>L.wallX&&(m.st=='walk'||m.st=='mill'||m.st=='daze')){const k=((m.x-L.wallX)/cell|0)+gw*((m.d*L.SY/7)|0);const o=grid.get(k);if(o!==undefined){const n=men[o];const dx=m.x-n.x,s=dx>=0?1:-1;m.x+=s*7*DT;n.x-=s*7*DT;const e=(m.d>=n.d?1:-1)*.12*DT;m.d=clamp(m.d+e,.01,.99);n.d=clamp(n.d-e,.01,.99)}else grid.set(k,i)}
  switch(m.st){
  case'walk':case'mill':{
   m.t-=DT;if(m.t<=0){m.t=.5+r()*.8;think(m)}
   if(m.job){jobMove(m);break}
   const dx=m.tx-m.x,dd=(m.td-m.d)*L.SY,D=Math.hypot(dx,dd),sp=m.sp*(m.slow||1)*(m.ent?1.25:1);m.slow=1;
   if(D>2){m.st='walk';m.x+=dx/D*sp*DT;m.d+=dd/D*sp*DT/L.SY;m.ph+=DT*sp*.42;m.face=dx>3?1:0}
   else if(m.ent){enter(m)}else{m.st='mill';m.ph+=DT;m.face=0;
     if(m.type==2||m.type==5){m.cd-=DT;if(m.cd<=0){m.cd=4+r()*5;m.sho=.5;const t=pick(S.defs.filter(d=>d.st=='post'),r());ev('bow',m.x+m.d*L.SX,SYp(m.x,m.d));if(t){arrow(m.x+m.d*L.SX,SYp(m.x,m.d)-9,t.x,t.y-8,1);if(r()<.05)wound(t)}}}}
   break}
  case'climb':{m.c+=DT/(L.tall?3.6:3.9);m.ph+=DT*6;const l=m.lad;if(!l||l.st!='up'){m.st='tumb';m.vx=20;m.vz=0;break}
   if(m.c>=1){const foe=nearDef(l.seg);m.c=1;if(foe){m.st='top';m.t=.55+r()*.5;m.foe=foe;foe.fight=1}else goIn(m,'ladder')}break}
  case'top':{m.t-=DT;m.ph+=DT*8;if(m.t<=0){const f=m.foe;if(!f||f.st!='post'){goIn(m,m.via||'ladder');break}const p=(L.tall?.46:.53)+.24*S.courage+(f.type==2?.08:0)-(m.type==3?.12:0)-(m.via?.24:0)+(S.t<38?.16:0);if(r()<p){m.z=L.rows*L.row*.95;m.x=L.wallX+8;hit(m,.75,35+r()*35,50);f.fight=0;ev('sword',m.x+m.d*L.SX,SYp(m.x,m.d)-70)}else{ev('sword',f.x,f.y);wound(f);m.t=.6+r()*.4;m.foe=nearDef(f.seg);if(!m.foe)goIn(m,m.via||'ladder')}}break}
  case'over':{m.ph+=DT*8;m.x-=m.sp*.62*DT;const s=m.s;const top=s?(s.h+s.plug)*L.row:0,u=(L.wallX+8-m.x)/(L.TH+10);m.z=Math.sin(clamp(u,0,1)*Math.PI)*top;
   m.t-=DT;if(m.t<=0){m.t=.8;const f=s?nearDef(s.i,1):S.defs.find(d=>d.st=='yard');if(f&&r()<.36+.12*S.courage){hit(m,.75,40,50);break}if(f&&r()<.12)wound(f)}
   if(s&&s.h+s.plug>2.2){hit(m,.6,40,40);break}
   if(m.x<L.wallX-L.TH-4){m.z=0;goIn(m,s?'breach':m.op?'opened':'gate')}break}
  case'yard':{m.ph+=DT*m.sp*.5;const dx=m.tx-m.x;if(Math.abs(dx)>3){m.x+=Math.sign(dx)*m.sp*1.15*DT;m.face=dx>0?1:0}else{m.tx=12+r()*(L.xR[0]-30);m.t2=0}
   m.d+=(m.td-m.d)*DT;m.t-=DT;if(m.t<=0){m.t=1;if(r()<.18){const v=S.pieces.filter(p=>p.bid!='junk'&&p.st=='on'&&p.burn==0&&S.bld[p.bid]&&S.bld[p.bid].lev==0);}}break}
  case'tumb':{m.vz-=G*.8*DT;m.x+=m.vx*DT;m.z+=m.vz*DT;m.rot+=DT*(7+Math.abs(m.vx)*.04);if(m.x<L.wallX+4&&m.x>L.wallX-L.TH&&m.z<L.row*4)m.x=L.wallX+4;if(m.z<=0){m.z=0;if(m.vz<-95&&!m.b){m.b=1;m.vz*=-.3;m.vx*=.5;ev('puff',m.x+m.d*L.SX,SYp(m.x,m.d))}else{m.b=0;const inY=m.x<L.wallX-L.TH;m.vx=0;m.st='daze';m.t=m.hp<=0?.5+r()*.9:1.6+r()*1.8;m.job=null;if(inY&&m.hp>0){m.st='yard';m.tx=20+r()*60;m.t=1}}}break}
  case'daze':m.t-=DT;if(m.t<=0){m.hay=0;m.deaf=0;if(m.hp<=0){m.st='flee';m.t=99}else{m.st='walk';m.t=0;frontSpot(m)}}break;
  case'kneel':m.t-=DT;if(m.t<=0){m.st='walk';m.sit=0;m.t=0;frontSpot(m);if(m.beer&&r()<.35){m.hp=0;m.st='flee';m.t=99}}break;
  case'bees':{m.t-=DT;m.ph+=DT*16;const a=S.t*5+m.sp;m.x=m.bx+Math.cos(a)*11+Math.sin(a*.7)*4;m.d=clamp(m.bd+Math.sin(a)*.13,.01,.99);m.face=Math.sin(a)>0?0:1;if(m.x<L.wallX+6)m.x=L.wallX+6;if(m.t<=0){m.hp-=.55;if(m.hp<=0||r()<.45){m.st='flee';m.t=99;m.hp=0}else{m.st='walk';frontSpot(m)}}break}
  case'flee':{m.t-=DT;m.ph+=DT*15;m.face=1;if(m.x<L.wallX-L.TH+2){m.face=0;m.st='sur';m.t=9;break}m.x+=(m.sp*1.9+10)*DT;if(m.hp<=0){m.t=99}if(m.t<=0){m.st='walk';m.hot=0;frontSpot(m)}if(m.x>L.W+14){m.gone=1;if(m.hp>0){m.gone=0;m.st='walk';frontSpot(m);m.x=L.W+8}else{if(S.phase=='play'&&r()<(L.tall?.55:.45)){S.pool++;S.rally=(S.rally||0)+1;S.back=(S.back||0)+1}S.gone++}}break}
  case'sur':m.t-=DT;break;
  }}
 for(let i=men.length-1;i>=0;i--)if(men[i].gone||(men[i].st=='sur'&&men[i].t<=0)){if(!men[i].gone)S.gone++;men[i]=men[men.length-1];men.pop()}
}
function think(m){const r=S.r;if(S.phase=='won'){m.st='flee';m.hp=0;m.t=99;m.job=null;return}
 if(m.job||m.type==2)return;
 if(m.ent){return}
 let best=null,bs=1e9;for(const e of S.entr){if(e.q>=e.cap)continue;const z=stinkAt(e.x+4,e.d);if(z)continue;const s=Math.abs(e.x-m.x)*.6+Math.abs(e.d-m.d)*50+e.q*5-(e.k!='lad'?30:0)-(e.op?170:0)+r()*20;if(s<bs){bs=s;best=e}}
 if(best&&bs<(best.k=='lad'?95:best.op?150:200)&&r()<(best.op?.95:.75)){m.ent=best;best.q++;m.tx=best.x+r()*4;m.td=clamp(best.d+(r()-.5)*(best.k=='lad'?.04:.12),0.01,.99);return}
 if(m.st=='mill'&&r()<.25)frontSpot(m);const z=stinkAt(m.tx,m.td);if(z){m.tx=clamp(z.x+(z.r+8)*(r()<.8?1:-1),L.wallX+24,L.W);m.td=r()}}
function enter(m){const e=m.ent,r=S.r;if(e.k=='lad'){const l=e.l;if(l.st!='up'){m.ent=null;return}if(S.t-(l.last||-9)<(L.tall?.72:.95))return;l.last=S.t;m.st='climb';m.c=0;m.lad=l;m.d=l.d;m.x=L.wallX+20;m.ent=null}
 else if(e.k=='hole'){if(S.t-(e.s.last||-9)<.5)return;e.s.last=S.t;m.st='over';m.s=e.s;m.t=.5;m.ent=null}
 else if(e.k=='gate'){if(S.t-(S.gate.last||-9)<(e.op?(L.tall?.08:.14):.34))return;S.gate.last=S.t;m.st='over';m.s=null;m.op=e.op;m.d=.06+r()*.1;m.t=.4;m.ent=null}
 else if(e.k=='tow'){if(S.t-(e.e.last||-9)<.34)return;e.e.last=S.t;const f=nearDef(e.e.seg);m.lad=null;m.via='tower';m.d=e.d;m.x=L.wallX;m.ent=null;if(f){m.st='top';m.t=.6;m.foe=f}else goIn(m,'tower')}}
function goIn(m,via){m.st='yard';m.z=0;m.lad=null;m.foe=null;m.x=Math.min(m.x,L.wallX-L.TH-6);m.d=Math.min(.6,m.d);m.td=.08+S.r()*.4;m.tx=14+S.r()*(L.xR[0]-40);m.t=1;S.origin[via]=(S.origin[via]||0)+1;if(!S.seen.inn){S.seen.inn=1;bubble(L.xR[0]-20,L.base-60,'Jsou uvnitř!','def',1)}}
function nearDef(seg,wide){let b=null,q=9;for(const d of S.defs){if(d.st!='post')continue;const a=Math.abs(d.seg-seg);if(a<=(wide?1:1)&&a+(d.fight?.5:0)<q&&d.cow<=0){q=a+(d.fight?.5:0);b=d}}return b}
function wound(d){if(d.st=='wound')return;d.fight=0;d.hp=0;S.courage=Math.max(0,S.courage-.045);const bk=S.bld.bakery;ev('oof',d.x,d.y);walkTo(d,[bk.x-2+S.r()*bk.x*0+S.r()*66,bk.y,'wound']);const k=levelOf(d.y);
 // carried down from the wall, then up to the bakery
 const P=[[L.xR[0]+4,L.base-L.SY*.4]];for(let i=1;i<=bk.lev;i++){P.push([L.xR[i]-3,i>1?L.lv[i-1]:L.base-L.SY*.55]);P.push([L.xR[i]-3,L.lv[i]])}P.push([bk.x+S.r()*64,bk.y]);d.path=P;d.after='wound'}
function arrow(x,y,tx,ty,foe,fire){if(!VIS&&!fire)return;const D=Math.hypot(tx-x,ty-y),tf=clamp(D/190,.35,1.5);S.arr=S.arr||[];S.arr.push({x,y,vx:(tx-x)/tf,vy:(ty-y)/tf-120*tf*.5*2,g:240,t:tf,foe,fire})}
function defStep(){const r=S.r,lord=eff('bath'),priv=eff('privy');
 for(const d of S.defs){d.ph+=DT;d.cow=(d.cow||0)-DT;
  if(d.st=='post'){const p=postPos(d);d.x+=(p[0]-d.x)*Math.min(1,DT*6);d.y+=(p[1]-d.y)*Math.min(1,DT*8);
   if(d.cow>0)continue;d.cd-=DT*(lord?1.25:1);
   if(S.courage<.34-d.fear*.5&&r()<DT*.25){d.cow=3+r()*3;ev('fear',d.x,d.y)}
   if(!priv&&r()<DT*.012){d.cow=6;d.pee=1;if(S.t-(S.peeT||-99)>40){S.peeT=S.t;bubble(d.x,d.y-16,'Musím si odskočit.','def')}}
   if(d.cd<=0&&!d.fight){d.cd=3.6+r()*2.6;d.sho=.5;let t=null,bs=1e9;for(let i=0;i<8;i++){const m=S.men[Math.floor(r()*S.men.length)];if(!m||m.st=='flee'||m.st=='tumb'||m.st=='yard'||m.x<L.wallX)continue;const s=Math.abs(m.x-L.wallX-60)+(m.st=='climb'?-60:0)+(m.job&&m.job.k!='tort'?-20:0);if(s<bs){bs=s;t=m}}
     if(t){const cov=t.job&&(t.job.k=='tort'||t.job.k=='tower')||t.type==3;arrow(d.x,d.y-9,t.x+t.d*L.SX,SYp(t.x,t.d)-7,0);ev('bow',d.x,d.y);if(r()<(cov?.04:.2)){t.ahit=.45}}}
   if(d.sho>0)d.sho-=DT;d.fight=S.men.some(m=>m.st=='top'&&m.foe==d)?1:0}
  else if(d.st=='path'){const q=d.path[0];if(!q){d.st=d.after;if(d.after=='post'){let c=[0,0,0,0,0];for(const o of S.defs)if(o.st=='post'||o.after=='post'&&o.st=='path')c[o.seg]++;let b=1;for(let i=1;i<5;i++)if(c[i]<c[b])b=i;if(c[0]<2)b=0;d.seg=b;d.hp=1}continue}
   const dx=q[0]-d.x,dy=q[1]-d.y,D=Math.hypot(dx,dy),sp=(d.after=='wound'?34:52)*DT;d.face=dx>0?1:0;if(D<=sp){d.x=q[0];d.y=q[1];d.path.shift()}else{d.x+=dx/D*sp;d.y+=dy/D*sp}}
  else if(d.st=='yard'){const m=d.tg;if(!m||m.st!='yard'){d.tg=null;d.st='path';d.path=[[L.xR[0]+4,L.base-L.SY*.4]];d.after='post';continue}const mx=m.x+m.d*L.SX+7,my=L.base-m.d*L.SY,dx=mx-d.x,dy=my-d.y,D=Math.hypot(dx,dy);d.face=dx>0?1:0;if(D>4){d.x+=dx/D*54*DT;d.y+=dy/D*54*DT;d.t=.6}else{d.t-=DT;d.fgt=1;m.tx=m.x;if(d.t<=0){d.t=.7;ev('sword',d.x,d.y);if(r()<(L.tall&&S.gate.open>.5?.46:.6)){hit(m,1.1,-20+r()*40,60);m.st='tumb'}else if(r()<.35)wound(d)}}}
 }
 for(const m of S.men)if(m.ahit>0){m.ahit-=DT;if(m.ahit<=0&&m.st!='tumb'&&m.st!='flee'&&m.st!='yard'){if(m.st=='climb')m.z=m.c*66;hit(m,.55,12+r()*14,28)}}
 // the men from the yard meet intruders
 const inn=S.men.filter(m=>m.st=='yard');if(inn.length){for(const m of inn){if(S.defs.some(d=>d.tg==m&&d.st=='yard'))continue;let b=null,bd=1e9;for(const d of S.defs){if(d.st=='yard'&&!d.tg||d.st=='path'&&d.after=='post'||(d.st=='post'&&!d.fight&&d.cow<=0&&(d.seg<1||d.type==2||inn.length>4))){const q=Math.hypot(d.x-m.x,d.y-L.base);if(q<bd){bd=q;b=d}}}if(b&&r()<DT*(b.st=='post'?1:3)){b.tg=m;b.st='yard';b.t=.6;b.path=null}}}
 // reserves from the hall, healing in the bakery
 const h=eff('hall');S.resT-=DT*(h>.05?h:0);if(S.resT<=0){S.resT=8;if(S.defs.length<24)addDef(1,Math.floor(r()*9),true)}
 const bk=eff('bakery')+.25*(eff('hives')+eff('hives2'));S.healT-=DT*bk;if(S.healT<=0){S.healT=3.6;const w=S.defs.find(d=>d.st=='wound');if(w){w.hp=1;walkTo(w,'post');ev('heal',w.x,w.y)}}
 for(let i=S.defs.length-1;i>=0;i--){const d=S.defs[i];if(d.st=='wound'){d.wt=(d.wt||0)+DT*(bk>.05?.0:1);if(d.wt>16){S.defs.splice(i,1)}}}
 const ch=eff('chapel');S.courage=clamp(S.courage+DT*(ch>0?.012+.02*ch:-.004),0,1);if(ch>0){S.bellT-=DT;if(S.bellT<=0){S.bellT=11;ev('chapel',S.bld.chapel.x+55,S.bld.chapel.y-34);S.bellSw=2}}S.bellSw=Math.max(0,(S.bellSw||0)-DT);
}
function jobMove(m){const e=m.job,dx=e.x+m.jx-m.x,dd=(clamp(e.d+m.jd,0,1)-m.d)*L.SY,D=Math.hypot(dx,dd);const sp=D>7?m.sp*1.9:e.v||0;m.on=D<9;if(D>1.2){m.x+=dx/D*Math.min(D/DT*.5,Math.max(sp,9))*DT;m.d+=dd/D*Math.min(D/DT*.5,Math.max(sp,9))*DT/L.SY}m.ph+=DT*(D>3?6:(e.v>1?4:.01));m.face=0;m.st='walk'}
function recruit(e,n,slot){let have=0;for(const m of S.men)if(m.job==e)have++;if(have>=n)return have;let b=null,bd=1e9;for(const m of S.men){if(m.job||m.ent||m.type==2||(m.st!='walk'&&m.st!='mill'))continue;const D=dist(m,e.x+16,e.d);if(D<bd){bd=D;b=m}}if(b&&bd<150){b.job=e;const s=slot(have);b.jx=s[0];b.jd=s[1];b.ent=null}return have}
function crewOn(e){let n=0;for(const m of S.men)if(m.job==e&&m.on)n++;return n}
function addLad(seg,close){const d=segD(seg)+(S.r()-.5)*.05,l={k:'lad',x:close?L.wallX+46+S.r()*20:L.W-L.SX*.5,d,seg,st:'carry',t:0,rt:0,v:0,a:0};S.lads.push(l);return l}
function ladStep(){for(let i=S.lads.length-1;i>=0;i--){const l=S.lads[i];l.t+=DT;
  if(l.st=='carry'){l.rt-=DT;if(l.rt<=0){l.rt=.25;recruit(l,4,k=>[k*9-8,.01])}const n=crewOn(l),sp=(L.tall?15:25)*Math.min(1,n/3);l.v=n>=2?sp:0;l.x-=l.v*DT;if(stinkAt(l.x-6,l.d))l.v=0,l.x+=sp*DT;if(l.x<=L.wallX+24){l.x=L.wallX+24;l.st='raise';l.t=0;for(const m of S.men)if(m.job==l){m.job=null;m.t=0}if(!S.seen.lad){S.seen.lad=1;guard('Žebříky! Shoď na ně, co je po ruce!')}}if(S.phase=='won'){dropLad(l,10)}}
  else if(l.st=='raise'){l.a=Math.min(1,l.t/1.1);if(l.a>=1){l.st='up';l.t=0;ev('knock',L.wallX+l.d*L.SX,L.base-l.d*L.SY-60)}}
  else if(l.st=='up'){if(S.segs[l.seg].h<4)dropLad(l,20);if(S.phase=='won'||(S.r()<DT*.012&&nearDef(l.seg)&&!S.men.some(m=>m.st=='top'&&m.lad==l)))dropLad(l,18)}
  else if(l.t>2.2){decal({k:'lad',x:L.wallX+40,d:l.d,rot:0});S.lads.splice(i,1)}}}
function guard(s){const d=S.defs.find(q=>q.st=='post'&&q.seg==1)||S.defs[0];bubble(L.wallX+L.SX+(L.tall?26:10),L.base-L.SY-L.rows*L.row-14,s,'def',1)}
function addEng(k){const e={k,x:L.W+(k=='tower'?16:4),d:k=='ram'?.12:.5,hp:{ram:2,tort:2,tower:99}[k],st:'go',t:0,rt:0,v:0,stall:0,rock:0,sw:0,seg:1};if(k=='tort'){const c=S.segs.filter(s=>s.i>0).sort((a,b)=>(a.h+a.plug)-(b.h+b.plug)+(S.r()-.5)*3);e.seg=c[0].i;e.d=segD(e.seg)}if(k=='tower'){e.seg=2;e.d=segD(2)}
 if(k=='ram'&&S.gate.broken&&S.gate.plug<=0){e.k='tort';e.hp=2;e.seg=1+Math.floor(S.r()*4);e.d=segD(e.seg)}
 S.eng.push(e);ev('horn',e.k);
 const g=eff('geese');S.warn.push({k:e.k,t:g>0?6:3,early:g>0});if(g>0)ev('honk',S.bld.geese.x+20,S.bld.geese.y);
 return e}
const CREW={ram:[6,k=>[8+k%3*17,k<3?.07:-.07]],tort:[7,k=>[4+k*6,(k%2?.03:-.03)]],tower:[10,k=>[24+(k%4)*6,(k%3-1)*.09]]};
function engStep(){for(let i=S.eng.length-1;i>=0;i--){const e=S.eng[i];e.t+=DT;e.rock=Math.max(0,e.rock-DT*1.6);e.stall=Math.max(0,e.stall-DT);
  if(e.st=='dead'){if(e.t>9){S.eng.splice(i,1)}continue}
  if(e.st=='fall'){if(e.t>1.15&&!e.done){e.done=1;S.shake=12;S.stop=.1;ev('towercrash',e.x+e.d*L.SX+50,SYp(e.x+40,e.d));for(const m of S.men){if(m.st=='climb'||m.st=='yard'||m.st=='tumb')continue;if(m.x>e.x-14&&m.x<e.x+112&&Math.abs(m.d-e.d)*L.SY<19)hit(m,1.5,(m.x-e.x)*.8+20,90+S.r()*70)}cheer(5);S.towerDown=1}if(e.t>16)S.eng.splice(i,1);continue}
  if(S.phase=='won')continue;
  const[n,slot]=CREW[e.k];e.rt-=DT;if(e.rt<=0&&e.st!='dock'){e.rt=e.k=='tower'?.35:.5;recruit(e,n,slot)}const c=crewOn(e);
  const goal=L.wallX+(e.k=='ram'?16:e.k=='tort'?4:26);
  if(!S.seen[e.k]&&e.x<L.W-22){S.seen[e.k]=1;guard({ram:'Beranidlo! Chce to něco těžkého.',tort:'Štíty nad hlavou! Tašky po nich sklouznou.',tower:'Věž! Porazí ji jen trám ze sálu. Nebo věž kaple.'}[e.k])}
  if(e.st=='go'){const F=L.fieldW/380;const sp={ram:17,tort:14,tower:12}[e.k]*(L.tall?Math.max(.52,F*1.25):1)*Math.min(1,c/(n*.55));e.v=e.stall>0||c<2?0:sp;if(stinkAt(e.x-4,e.d)&&e.k!='tower')e.v*=.35;e.x-=e.v*DT;if(e.x<=goal){e.x=goal;e.st=e.k=='tower'?'dock':'work';e.t=0;e.v=0;if(e.k=='tower'){for(const m of S.men)if(m.job==e){m.job=null;m.t=0}ev('bridge',L.wallX,L.base-90);S.shake=4}}}
  else if(e.st=='work'){e.v=0;if(c>=2&&!e.stall)e.sw+=DT*(.5+.5*Math.min(1,c/n));if(e.k=='ram'){if(e.sw>=2.3){e.sw=0;if(!S.gate.broken){S.gate.hp-=L.tall?1.05:.78;S.gate.jolt=1;S.shake=Math.max(S.shake,3);ev('ram',L.wallX+4,L.base-20);if(S.gate.hp<=0){S.gate.broken=true;S.gate.plug=0;ev('gatebreak',L.wallX,L.base-20);S.shake=8;guard('Brána je pryč! Zacpi ji něčím!')}}else if(S.gate.plug>0){S.gate.plug-=.45;S.gate.jolt=1;ev('ram',L.wallX+4,L.base-20);if(S.gate.plug<=0){S.gate.items=[]}}}
     if(S.gate.broken&&S.gate.plug<=0&&e.t>4)killSoft(e)}
   else{const s=S.segs[e.seg];s.wob=.5;if(e.sw>=(L.tall?4.6:6.2)){e.sw=0;chip(s)}if(s.h+s.plug<=1.2)killSoft(e)}}
  else if(e.st=='dock'){if(S.segs[e.seg].h<3)e.st='dock'}
 }}
function killSoft(e){e.st='dead';e.t=0;e.soft=1;for(const m of S.men)if(m.job==e){m.job=null;m.t=0}}
function chip(s){ev('chunk',L.wallX+segD(s.i)*L.SX,L.base-segD(s.i)*L.SY-8,s.h);S.shake=Math.max(S.shake,4);if(s.plug>0){s.plug=Math.max(0,s.plug-1);if(s.plug<=0)s.items=[];return}s.h=Math.max(0,s.h-1);s.drop=1;if(s.h==3)guard('Hradba se sype! Zacpi díru čímkoli.')}
function cartStep(){const c=S.cart;if(!c)return;c.t+=DT;
 if(c.st=='go'){c.x-=(L.tall?19:34)*DT;c.ph+=DT*8;if(c.x<=L.wallX+20){c.st='wait';c.t=0;bubble(c.x+20,SYp(c.x,.1)-30,pick(['Vezu haraburdí! Otevři!','Dovoz! Ťukni na bránu!'],S.r()),'cart',1);ev('knock',c.x,L.base)}}
 else if(c.st=='wait'){if(S.gate.open>.8||S.gate.broken&&S.gate.plug<=0){c.st='in';c.t=0}else if(c.t>12){c.st='lost';c.t=0;bubble(c.x+20,SYp(c.x,.1)-30,'Tak nic. Čau.','cart',1)}}
 else if(c.st=='in'){c.x-=40*DT;c.ph+=DT*8;if(c.x<L.wallX-L.TH-44){c.st='unl';c.t=0;let x=Math.max(8,L.xR[0]-78);for(const k of c.load){const s=A.kind[k];addPiece('junk',k,k,x|0,L.base-Math.round(L.SY*.3)-s.height+2);x+=s.width+3}ev('unload',c.x,L.base-20);S.carts=(S.carts||0)+1}}
 else if(c.st=='unl'){if(c.t>1){c.st='done'}}
 else if(c.st=='lost'){c.x+=40*DT;if(c.x>L.W+40)S.cart=null}
 if(c&&c.st=='done'){S.cart=null}}
function toggleGate(){const g=S.gate;if(g.broken)return false;g.want=g.want?0:1;g.ot=4.5;ev(g.want?'gateup':'gatedown',L.wallX-10,L.base-30);return true}
function gateStep(){const g=S.gate;if(g.broken){g.open=0;return}if(g.want){g.ot-=DT;if(g.ot<=0){g.want=0;ev('gatedown',L.wallX-10,L.base-30)}}const jam=!g.want&&g.open>.5&&S.men.some(m=>m.st=='over'&&!m.s);if(jam&&!g.jam){g.jam=1;guard('Drží nám vrata! Hoď něco do brány!')}if(!jam)g.jam=0;g.open=clamp(g.open+(g.want?DT*2.6:jam?0:-DT*3.6),0,1);g.jolt=Math.max(0,(g.jolt||0)-DT*3);
 const s=eff('smithy');if(s>0&&g.hp<10&&!S.eng.some(e=>e.k=='ram'&&e.st=='work'))g.hp=Math.min(10,g.hp+DT*.42*s);else if(s>0&&g.hp<10)g.hp+=DT*.1*s;}
function fireStep(){if(S.t<95||S.phase!='play'&&S.phase!='lost')return;S.fire-=DT;if(S.fire<=0&&S.phase=='play'){S.fire=8.5+S.r()*5;const c=S.pieces.filter(p=>p.st=='on'&&!p.burn&&S.bld[p.bid]&&['tiles','thatch','beam','beamH','privy','hive'].includes(p.kind)&&avail(p));if(c.length){const p=pick(c,S.r());const x=L.W-30;arrow(x,gy(x)-40,p.x+p.w/2,p.y+4,1,p)}}
 const w=eff('well');for(const p of S.pieces){if(!p.burn)continue;if(p.st!='on'){p.burn=0;continue}p.burn+=DT;if(w>0&&!(S.hand&&S.hand.p==p)){p.wet=(p.wet||0)+DT*w;if(p.wet>3.2){p.burn=0;p.wet=0;ev('hiss',p.x+p.w/2,p.y+5);continue}}
  if(p.burn>13&&!(S.hand&&S.hand.p==p)){p.st='gone';p.burnt=1;p.burn=0;S.bld[p.bid].left--;ev('burnt',p.x+p.w/2,p.y+p.h/2);const nb=S.pieces.filter(q=>q.bid==p.bid&&q.st=='on'&&!q.burn&&q.kind!='oven'&&q.kind!='anvil');if(nb.length&&S.r()<.45)pick(nb,S.r()).burn=.1}}}
function handStep(){const h=S.hand;if(!h)return;h.t+=DT;const p=h.p,K=KD[p.kind];if(p.st!='on'){S.hand=null;return}
 const dx=h.px-h.ox,dy=h.py-h.oy,len=Math.hypot(dx,dy);h.len=len;
 if(!h.snapped){const f=clamp((len-5)/30,0,1.25);p.prog=clamp(p.prog+DT*(f>0?f/(p.loose?.12:K.res):-.25),0,1);h.prog=p.prog;const st=Math.min(len*.22,4+p.prog*5);h.hx=lerp(h.hx,dx/(len||1)*st,.25);h.hy=lerp(h.hy,dy/(len||1)*st-(p.prog*2),.25);h.rot=lerp(h.rot,clamp(dx*.0022*p.prog,-.16,.2),.2);
  if(f>0){h.creak-=DT*(1+p.prog*3);if(h.creak<=0){h.creak=.16+.1*K.m*.2;ev('creak',p.x+p.w/2,p.y+p.h,p.prog,K.m)}if(!h.said&&(p.prog>.2)){h.said=true;protest(p)}}
  if(p.prog>=1){h.snapped=true;h.st=0;h.vy=-70;ev('snap',p.x+p.w/2,p.y+p.h/2,K.m,p.kind);S.shake=Math.max(S.shake,1+K.m*.45);for(const q of S.pieces)if(q.bid==p.bid&&q!=p&&q.st=='on')q.wob=.6}}
 else{h.st+=DT;const tx=dx*.42,ty=dy*.42-9,w=15/(1+K.m*.13),ax=(tx-h.hx)*w*w-h.vx*w*1.35,ay=(ty-h.hy)*w*w-h.vy*w*1.35;h.vx+=ax*DT;h.vy+=ay*DT;h.hx+=h.vx*DT;h.hy+=h.vy*DT;h.rot=lerp(h.rot,clamp(h.vx*.0035,-.5,.5)+Math.sin(S.t*3)*.03,.12)}
 h.T=aimAt(h);if(h.T){h.d=h.T.d=h.T.plug!=null?h.T.d:lerp(h.d,h.T.d,.25)}
 if(h.bot&&h.snapped&&h.st>.18)release()}
function step(){const r=S.r;S.t+=DT;const t=S.t;
 if(S.phase=='title'){titleStep();return}
 // programme
 if(S.phase=='play'){while(S.plan.length&&S.plan[0].t<=t){const e=S.plan.shift();if(e.k=='lad'){addLad(e.seg,e.t<1)}else if(e.k=='cart'){if(!S.cart)S.cart={x:L.W+10,d:.1,st:'go',t:0,ph:0,load:cartLoad()}}else{if(e.k=='tower'){const need=(L.tall?72:74)-S.pool;if(need>0){S.pool+=need;S.rally=(S.rally||0)+need}}addEng(e.k)}}
  const want=(L.tall?.9:1.1)*(t<60?lerp(88,112,t/60):t<150?lerp(112,140,(t-60)/90):160);S.spawnAcc+=DT*(S.men.length<want?4.2:0);const n0=L.tall?92:132,cap=(total()-n0)*Math.min(1,.06+t/205)+(S.rally||0);while(S.spawnAcc>1){S.spawnAcc--;if(S.pool>0&&(S.came||0)<cap){S.came=(S.came||0)+1;spawnMan(L.W+4+r()*20)}}
 }
 handStep();for(let i=S.proj.length-1;i>=0;i--)if(flyStep(S.proj[i]))S.proj.splice(i,1);
 for(let i=S.bod.length-1;i>=0;i--)if(bodyStep(S.bod[i]))S.bod.splice(i,1);
 for(let i=S.zones.length-1;i>=0;i--)if(zoneStep(S.zones[i]))S.zones.splice(i,1);
 menStep();defStep();ladStep();engStep();cartStep();gateStep();fireStep();misc();
 if(S.phase=='play'){const inn=S.men.filter(m=>m.st=='yard').length;S.inn=inn;const cap=13;
  if(inn>=cap)lose();
  else if(t>=DAWN||(S.pool<=0&&S.men.length<6&&t>205))win()}
 else if(S.phase=='lost')loseStep();else if(S.phase=='won'){S.wonT+=DT;if(S.wonT<4&&r()<DT*2)cheer(1)}
}
function cartLoad(){const r=S.r,a=['barrel','stone','hive','log','pot','goose','stone','barrel','wheel'];const n=3;return Array.from({length:n},()=>pick(a,r()))}
function misc(){S.shake=Math.max(0,S.shake-S.shake*DT*5-DT*2);S.cheer=Math.max(0,(S.cheer||0)-DT);for(const p of S.pieces)if(p.wob>0)p.wob=Math.max(0,p.wob-DT*1.5);for(const s of S.segs){s.wob=Math.max(0,s.wob-DT);if(s.drop)s.drop=Math.max(0,s.drop-DT*3.5)}
 for(let i=S.bub.length-1;i>=0;i--){S.bub[i].t-=DT;if(S.bub[i].t<=0)S.bub.splice(i,1)}for(let i=S.warn.length-1;i>=0;i--){S.warn[i].t-=DT;if(S.warn[i].t<=0)S.warn.splice(i,1)}
 for(const o of S.owners){o.t-=DT;if(o.t<=0){if(o.st=='mad')o.st='idle';o.t=2+S.r()*3;o.x=o.hx+(S.r()-.5)*5}}
 if(S.arr)for(let i=S.arr.length-1;i>=0;i--){const a=S.arr[i];a.t-=DT;a.vy+=a.g*DT;a.x+=a.vx*DT;a.y+=a.vy*DT;if(a.t<=0){if(a.fire&&a.fire.st=='on'&&S.phase!='won'){a.fire.burn=.1;a.fire.wet=0;if(!S.seen.fire){S.seen.fire=1;bubble(a.x,a.y-10,eff('well')?'Hoří! Studna to snad zvládne.':'Hoří! A studna je pryč. Tak to hoď!','own',1)}}S.arr.splice(i,1)}}
 if(S.combo){S.combo.t-=DT;S.combo.n=S.stats.hit-S.combo.h;if(S.combo.t<=0){S.best=Math.max(S.best,S.combo.n);if(S.combo.n>=11)cheer(1.6);S.combo=null}}}
function win(){S.phase='won';S.wonT=0;S.hand=null;S.cheer=8;ev('dawn');for(const m of S.men){if(m.st=='yard')m.st='sur',m.t=99;else if(m.st!='tumb'){m.job=null;if(m.st=='climb'||m.st=='top'){m.z=40;m.st='tumb';m.hp=0;m.vx=30;m.vz=20}else{m.st='flee';m.t=99;m.hp=0}}else m.hp=0}for(const p of S.pieces)p.burn=0;S.reason=S.t<DAWN-2?'Utekli. Došlo jim, že tady létá úplně všechno.':'Slunce vyšlo a oni si to rozmysleli.'}
function lose(){S.phase='lost';S.lostT=0;S.hand=null;ev('lost');let b='ladder',n=0;for(const k in S.origin)if(S.origin[k]>n){n=S.origin[k];b=k}S.why=b;
 S.reason={ladder:'Přelezli to po žebřících a nahoře už je neměl kdo shodit.',gate:'Beranidlo vyrazilo bránu a zůstala otevřená.',opened:'Otevřel jsi vozu s haraburdím. Půl vojska přišlo s ním.',breach:'Podkopali hradbu a dírou přišli jako na trh.',tower:'Obléhací věž dojela až k hradbě. Trám ze sálu by ji porazil.'}[b]}
function loseStep(){S.lostT+=DT;const k=Math.floor(S.lostT/.32);if(k>(S.lk||0)){S.lk=k;const c=S.segs.filter(s=>s.h>0||s.plug>0);if(c.length){const s=c[Math.floor(S.r()*c.length)];s.plug=0;s.items=[];s.h=Math.max(0,s.h-1-Math.floor(S.r()*2));s.drop=1;ev('chunk',L.wallX+segD(s.i)*L.SX,L.base-segD(s.i)*L.SY-20,s.h);S.shake=7;if(s.i==0&&s.h<4)S.gate.broken=true}
  for(const d of S.defs)if(d.st=='post'&&segTop(d.seg)<4&&S.r()<.6){d.st='path';d.path=[[L.xR[0]-10,L.base-10],[8,L.base-8]];d.after='run'}
  S.gate.broken=true;S.gate.plug=0}
 for(const m of S.men)if((m.st=='walk'||m.st=='mill')&&S.lostT>.8){m.job=null;if(m.x<L.wallX+14){goIn(m,'end')}else if(m.tx>L.wallX){m.tx=L.wallX+8;m.td=S.r();m.ent=null;m.t=99;m.sp=Math.max(m.sp,26)}}
}
function titleStep(){const r=S.r;for(const m of S.men){m.ph+=DT;m.t-=DT;if(m.t<=0)m.t=1+r()*2;m.st='mill'}defStep2();misc();handStep()}
function defStep2(){for(const d of S.defs){d.ph+=DT;d.cd-=DT;const p=postPos(d);d.x=p[0];d.y=p[1];if(d.cd<=0){d.cd=5+S.r()*6;d.sho=.5}if(d.sho>0)d.sho-=DT}}
// ---------- what is left in the morning ----------
function leftovers(){const o=[],on=(b)=>S.pieces.filter(p=>p.bid==b&&p.st=='on'),B=(id,full,part,none)=>{if(!S.bld[id])return;const a=on(id).length,n=S.bld[id].n;o.push({v:a==n?0:a?1:2,s:a==n?full:a?part:none})};
 const has=(b,k)=>S.pieces.some(p=>p.bid==b&&p.kind==k&&p.st=='on');
 B('chapel','Kaple stojí celá. Zázrak.',has('chapel','bell')?(has('chapel','steeple')?'Kaple bez kousku, zvon zvoní dál.':'Kaple bez věže, zvon je na sluníčku.'):'Kaple, kde se zvoní na hrnec.','Po kapli zbylo jen pěkné místo na kapli.');
 B('hall','Velký sál, ani taška nechybí.',has('hall','beamH')?'Sál s průvanem, ale stojí.':'Sál bez stropu. Aspoň je vidět na hvězdy.','Velký sál je teď velký dvůr.');
 B('bakery','Pekárna. Chleba bude v šest.',has('bakery','oven')?'Pec pod širým nebem, chleba bude.':'Pekárna bez pece, tedy zeď.','Pekař s válečkem a bez pekárny.');
 B('smithy','Kovárna celá, kovář podezřívavý.',has('smithy','anvil')?'Kovadlina a kovář kolem ní.':'Kovář bez kovadliny. Nemluví s tebou.','Z kovárny zbyl kovář.');
 B('bath','Vana i s pánem.','','Pán v ručníku. Vana je venku.');
 const g=on('geese').length;o.push({v:g==S.bld.geese.n?0:g?1:2,s:g==3?'Tři husy, všechny uražené.':g==S.bld.geese.n?'Obě husy, obě uražené.':g==2?'Dvě husy a jedna ve službě.':g==1?'Jedna husa. Teď je to generál.':'Husy odešly bojovat a nevrátily se.'});
 B('privy','Prevét. Fronta je až ke studni.','','Prevét chybí. Všem.');B('well','Studna celá.','Studna bez stříšky, prší do vody.','Díra, kde byla studna.');
 return o}
