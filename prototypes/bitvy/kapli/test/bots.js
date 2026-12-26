const {chromium}=require('/opt/node-tools/node_modules/playwright');
const N=+process.argv[2]||40,which=(process.argv[3]||'all').split(','),modes=(process.argv[4]||'d,m').split(',');
const BOT=(name,seed)=>{const X=window.__game,L=X.L;X.start(seed);const S=X.S;let wait=1.5;let rnd=(()=>{let a=seed*7+3;return()=>{a=(a*16807)%2147483647;return a/2147483647}})();
 const val={log:1,barrel:1,wheel:1,stone:1,statue:1.2,pot:1,throne:2,table:2,goose:3,privy:2.5,chimney:2,tiles:2.6,thatch:2.3,wroof:2,hive:2.4,wall:3.2,beam:3,saint:2.6,bath:4,anvil:5,oven:6.5,bell:6,steeple:4.5,beamH:9};
 const K=X.KD,fin=()=>S.phase!='play';
 const dens=(r,minx)=>{let b=null,bs=0;for(let x=L.wallX+20;x<L.W-L.SX-10;x+=9)for(let d=.1;d<1;d+=.2){let n=0;for(const m of S.men)if((m.st=='walk'||m.st=='mill')&&Math.hypot(m.x-x,(m.d-d)*L.SY*1.15)<r)n++;if(n>bs){bs=n;b=[x,d]}}return{n:bs,p:b}};
 const av=()=>S.pieces.filter(p=>X.avail(p)&&p.st=='on');
 const cheap=(f)=>av().filter(f||(()=>1)).sort((a,b)=>val[a.kind]-val[b.kind])[0];
 const T=(p,x,d)=>p?X.throwAt(p.id,x,d):false;
 let steps=0;
 while(!fin()&&steps++<4000){X.step(.1,true);if(S.hand||(wait-=.1)>0)continue;const R=.55+rnd()*.5;
  if(name=='nothing'){wait=9;continue}
  if(name=='spamrandom'){const a=av();const p=a[rnd()*a.length|0];T(p,L.wallX+20+rnd()*L.fieldW*.6,rnd());wait=.3;continue}
  if(name=='spamfoot'){T(cheap(),L.wallX+16,.15+rnd()*.8);wait=.3;continue}
  if(name=='spamdense'){const q=dens(20);if(q.p)T(cheap(),q.p[0],q.p[1]);wait=.3;continue}
  if(name=='slowfoot'){T(cheap(),L.wallX+16,.15+rnd()*.8);wait=5;continue}
  if(name=='slowdense'){const q=dens(20);if(q.p)T(cheap(),q.p[0],q.p[1]);wait=5;continue}
  if(name=='junkonly'){const l=S.lads.filter(l=>l.st=='up')[0];const p=cheap(p=>p.bid=='junk');if(l&&p){T(p,L.wallX+15,l.d)}wait=1;continue}
  if(name=='opengate'){if(!S.gate.want)X.toggleGate();const q=dens(20);if(q.p)T(cheap(),q.p[0],q.p[1]);wait=3;continue}
  // sensible: junk first, answer each threat with the right thing, keep the beam for the tower
  if(name=='sensible'){
   const err=()=>(rnd()-.5)*10;const tw=S.eng.find(e=>e.k=='tower'&&(e.st=='go'||e.st=='dock'));const keep=S.towerDown?()=>true:p=>p.kind!='beamH'&&p.kind!='steeple';
   const c=S.cart;if(c&&c.st=='wait'&&!S.gate.want&&!S.gate.broken){let n=0;for(const m of S.men)if((m.st=='walk'||m.st=='mill')&&Math.hypot(m.x-L.wallX-10,(m.d-.1)*L.SY)<38)n++;if(n<7||c.t>8&&n<11){X.toggleGate();wait=.4;continue}}
   if(c&&c.st!='wait'&&S.gate.want){X.toggleGate();wait=.3;continue}
   if(tw&&tw.x<L.wallX+L.fieldW*.72){const p=cheap(p=>K[p.kind].tk);if(p){T(p,tw.x,tw.d);wait=R;continue}const q=S.pieces.filter(p=>p.st=='on'&&K[p.kind].tk).map(p=>p.req.find(r=>r.st=='on'&&X.avail(r))).filter(Boolean)[0];if(q){const z=dens(26);T(q,z.p?z.p[0]:tw.x,z.p?z.p[1]:tw.d);wait=R;continue}}
   if(S.gate.broken&&S.gate.plug<1.2){if(T(cheap(p=>keep(p)&&K[p.kind].m>=2.4),L.wallX-14,.1)){wait=R;continue}}
   const hole=S.segs.find(s=>s.i>0&&s.h+s.plug<=2);if(hole){if(T(cheap(p=>keep(p)&&K[p.kind].m>=2.4),L.wallX-14,(hole.i+.5)/5)){wait=R;continue}}
   const e=S.eng.filter(e=>(e.k=='ram'||e.k=='tort')&&(e.st=='go'||e.st=='work')&&!e.soft&&e.x<L.wallX+L.fieldW*.5).sort((a,b)=>a.x-b.x)[0];
   if(e){const p=cheap(p=>keep(p)&&K[p.kind].heavy&&L.wallX+L.fieldW*K[p.kind].rng-L.SX*.5>e.x+15);if(p){T(p,e.x+16+err(),e.d);wait=R+.6;continue}}
   const l=S.lads.filter(l=>l.st=='up'&&S.men.filter(m=>m.lad==l&&m.st=='climb').length>=2)[0];if(l){const p=cheap(p=>keep(p)&&K[p.kind].m>=2&&!['tiles','thatch','goose','hive','saint'].includes(p.kind));if(p){T(p,L.wallX+17+err()*.6,l.d);wait=R+.7;continue}}
   const q=dens(24);const need=S.men.filter(m=>m.st=='walk'||m.st=='mill').length;const spare=S.pieces.filter(p=>p.st=='on').length/Math.max(20,235-S.t);
   if(q.n>=(spare>.2?8:12)){const p=cheap(p=>keep(p)&&['tiles','hive','goose','barrel','wheel','saint','thatch','pot','table','beam'].includes(p.kind));if(p&&p.kind!='beamH'){T(p,q.p[0]+err(),q.p[1]);wait=R+1.6;continue}}
   wait=.3;continue}
 }
 return X.state()};
(async()=>{const b=await chromium.launch();for(const md of modes){const names=['nothing','spamrandom','spamfoot','spamdense','slowfoot','slowdense','junkonly','opengate','sensible'].filter(n=>which[0]=='all'||which.includes(n));
 const pages=await Promise.all([0,1,2].map(async()=>{const c=await b.newContext(md=='m'?{viewport:{width:390,height:844},deviceScaleFactor:2}:{viewport:{width:1440,height:900}});const p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message,e.stack.split('\n')[1]));await p.goto('file://'+require('path').resolve(__dirname,'../../../../public/bitvy/kapli/index.html')+'');await p.evaluate(()=>{window.requestAnimationFrame=()=>0});return p}));
 for(const n of names){const res=[];let k=1;await Promise.all(pages.map(async p=>{while(k<=N){const s=k++;res.push(await p.evaluate(`(${BOT})(${JSON.stringify(n)},${s*101})`))}}));
  const w=res.filter(r=>r.phase=='won'),l=res.filter(r=>r.phase!='won'),av=(a,f)=>a.length?(a.reduce((x,r)=>x+f(r),0)/a.length).toFixed(1):'-';const why={};l.forEach(r=>{const o=Object.entries(r.origin).sort((a,b)=>b[1]-a[1])[0];why[o?o[0]:'?']=(why[o?o[0]:'?']||0)+1});
  console.log(md,n.padEnd(11),'win',(w.length/res.length*100).toFixed(0)+'%','lossT',av(l,r=>r.t),'winT',av(w,r=>r.t),'thrown',av(res,r=>r.thrown),'gone',av(res,r=>r.gone),'tower',res.filter(r=>r.towerDown).length,JSON.stringify(why))}}
 await b.close()})()
