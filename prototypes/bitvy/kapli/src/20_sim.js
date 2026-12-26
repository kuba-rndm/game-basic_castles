// ---------- simulation (fixed step, seeded, no drawing) ----------
const DT=1/60, G=430, DAWN=235, TOTAL=300;const total=()=>L.tall?300:380;
// kind: m weight, res seconds of pulling, r radius of the ring, rng how far it can go (share of field)
const KD={
 log:{m:3,res:.42,r:15,rng:1,roll:1,n:'Poleno'},barrel:{m:2,res:.3,r:13,rng:1,roll:1,n:'Sud'},wheel:{m:1.6,res:.25,r:11,rng:1,roll:1,n:'Kolo'},
 statue:{m:5,res:.7,r:17,rng:.8,heavy:1,n:'Socha'},saint:{m:4,res:.7,r:44,rng:.8,n:'Svatý'},hive:{m:1.5,res:.3,r:36,rng:1,n:'Úl'},goose:{m:1,res:.2,r:26,rng:1,n:'Husa'},
 privy:{m:4,res:.8,r:36,rng:.85,n:'Prevét'},anvil:{m:8,res:1.15,r:17,rng:.55,heavy:1,n:'Kovadlina'},oven:{m:8,res:1.3,r:20,rng:.55,heavy:1,n:'Pec'},chimney:{m:4,res:.55,r:17,rng:.85,heavy:1,n:'Komín'},
 bath:{m:7,res:1,r:34,rng:.6,heavy:1,n:'Vana'},bell:{m:7,res:1.1,r:44,rng:.75,heavy:1,n:'Zvon'},steeple:{m:9,res:1.7,r:30,rng:.8,heavy:1,tk:1,n:'Věž kaple'},table:{m:4,res:.5,r:20,rng:1,roll:1,n:'Stůl'},
 throne:{m:4,res:.55,r:15,rng:.9,heavy:1,n:'Trůn'},stone:{m:4,res:.35,r:16,rng:.9,heavy:1,n:'Kámen'},pot:{m:3,res:.35,r:26,rng:.9,n:'Kaše'},
 tiles:{m:2.5,res:.55,r:32,rng:1,n:'Tašky'},thatch:{m:1.5,res:.45,r:24,rng:.8,n:'Došky'},wall:{m:5,res:.75,r:19,rng:.8,heavy:1,n:'Zeď'},
 beam:{m:5,res:.8,r:22,rng:1,heavy:1,roll:1,n:'Trám'},beamH:{m:9,res:1.6,r:34,rng:.9,heavy:1,roll:1,tk:1,n:'Trám ze sálu'},wroof:{m:3,res:.5,r:18,rng:1,n:'Stříška'}
};
const BD={
 hall:{w:98,n:'Velký sál',job:'odtud chodí obránci na hradbu',own:'lady',ox:.42,key:['beamH'],
  p:[['hrL','tiles',0,-66],['hrR','tiles',49,-66],['trussH','beamH',0,-66,['hrL','hrR'],'beamH'],['whL','wall',2,-38,['trussH']],['whR','wall',79,-38,['trussH']],['table','table',21,-14],['throne','throne',62,-24]],
  say:{tiles:['Do sálu bude pršet!','Zase průvan!'],beamH:['Na tom trámu drží celý sál!'],wall:['A kde se bude tančit?'],table:['Ještě jsme nedojedli!'],throne:['A na čem bude pán vládnout?']}},
 chapel:{w:69,n:'Kaple',job:'zvon drží obráncům odvahu',own:'priest',ox:.12,key:['bell'],
  p:[['crL','tiles',0,-52],['wcL','wall',1,-30,['crL']],['wcR','wall',27,-30,['crL']],['saint','saint',14,-24],['bell','bell',46,-42,['steeple']],['steeple','steeple',41,-68]],
  say:{tiles:['Nahoře si toho všimnou.'],wall:['To se bude těžko vysvětlovat.'],saint:['Promiň, svatý Prokope.'],bell:['Zvonit se má, ne házet!'],steeple:['Jen kapli ne! No tak dobře.']}},
 bakery:{w:66,n:'Pekárna',job:'krmí a hojí obránce',own:'baker',ox:.93,key:['oven'],
  p:[['chimney','chimney',45,-62],['cottL','tiles',0,-48],['cottR','tiles',32,-48],['trussC','beam',1,-48,['cottL','cottR'],'beamC'],['wtL','wall',2,-28,['trussC']],['wtR','wall',50,-28,['trussC']],['oven','oven',17,-26]],
  say:{chimney:['A kouř půjde kudy?'],tiles:['Do těsta mi prší!','To je moje střecha!'],beam:['Na tom trámu suším houby!'],wall:['Aspoň zaklepej!'],oven:['Pec ne! Kyne mi těsto!']}},
 smithy:{w:64,n:'Kovárna',job:'spravuje bránu',own:'smith',ox:.08,key:['anvil'],
  p:[['thL','thatch',0,-44],['thR','thatch',31,-44],['trussC','beam',0,-46,['thL','thR'],'beamC'],['wsL','wall',2,-26,['trussC']],['wsR','wall',49,-26,['trussC']],['anvil','anvil',23,-17]],
  say:{thatch:['Zase já?','Aspoň uvidím na práci.'],beam:['Ten trám jsem kreslil sám.'],wall:['Beztak byla křivá.'],anvil:['Kovadlinu po dědovi?!']}},
 well:{w:29,n:'Studna',job:'hasí požáry',own:'boy',ox:1.1,key:['wellring'],p:[['wellroof','wroof',1,-36],['wellring','stone',1,-14,['wellroof']]],say:{wroof:['Do vody napadá listí.'],stone:['A pít budeme co?']}},
 privy:{w:21,n:'Prevét',job:'bez něj obránci odbíhají',own:null,ox:.5,key:['privy'],p:[['privy','privy',0,-34]],say:{privy:['Obsazeno!']}},
 hives:{w:17,n:'Úl',job:'med hojí',own:'bee',ox:1.25,key:['hive'],p:[['hive','hive',0,-17]],say:{hive:['Moje holky!','Ony si to budou pamatovat!']}},
 bath:{w:33,n:'Pánova vana',job:'pán z ní velí střelbě',own:'lord',ox:.5,key:['bath'],p:[['bath','bath',0,-19]],say:{bath:['Ještě nejsem umytý!']}},
 geese:{w:48,n:'Husy',job:'včas hlásí nepřítele',own:'goose',ox:1.08,key:['goose'],multi:1,p:[['goose','goose',0,-13],['goose','goose',15,-14],['goose','goose',30,-13]],say:{goose:['Husy za nic nemůžou!','Ta je na Martina!','Vrať mi ji!']}},
 junk:{w:0,n:'Dvorek',job:'',own:null,p:[],say:{log:['A čím budeme topit?'],barrel:['Ten byl plný!'],wheel:['To jsem hledal.'],statue:['To je můj pradědeček!'],stone:['Kámen. Konečně něco normálního.'],hive:['Pozor, bzučí to.'],pot:['Kaše! Stejně se připálila.']}}
};
let S=null, VIS=true; // VIS off = bots, skip cosmetic work
const FXQ=[];         // events for sound and particles
const ev=(t,a,b,c,d)=>{if(VIS&&FXQ.length<400)FXQ.push([t,a,b,c,d])};
function newGame(seed,phase){
 const r=mulberry(seed||1);
 S={seed,r,phase:phase||'play',t:0,T:0,men:[],defs:[],lads:[],eng:[],proj:[],bod:[],zones:[],pieces:[],owners:[],bub:[],segs:[],bld:{},gate:{hp:10,open:0,want:0,ot:0,broken:false,plug:0,items:[]},
  cart:null,courage:1,pool:total(),gone:0,thrown:[],origin:{},hand:null,next:0,spawnAcc:0,fire:0,seen:{},hint:0,resT:6,healT:4,bellT:5,lostT:0,wonT:0,reason:'',warn:[],shake:0,fell:0,tickR:0,entr:[],stats:{hit:0},best:0};
 for(let i=0;i<L.nseg;i++)S.segs.push({i,h:L.rows,dmg:0,plug:0,items:[],wob:0,def:0});
 placeCastle(r);
 // defenders
 for(let i=0;i<20;i++){addDef(1+(i%4),i,false)} addDef(0,1,false);addDef(0,2,false);
 // attackers already at the wall
 const n0=L.tall?92:132;for(let i=0;i<n0;i++){const u=L.wallX+34+Math.pow(r(),1.3)*L.fieldW*.95;spawnMan(u,true)}
 makePlan(r);
 return S}
function placeCastle(r){
 const sh=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const rows=L.tall?[null,sh(['smithy','privy']),sh(['bakery','hives']),sh(['chapel','statue']),['hall']]:[null,sh(['bakery','smithy',r()<.5?'hives':'privy',r()<.5?'hives2':'geese']),sh(['hall','chapel','bath'])];
 if(!L.tall){const has=rows[1];for(const b of['hives','hives2','privy','geese'])if(!has.includes(b))(S.later=S.later||[]).push(b)}else S.later=['bath','geese'];
 const wd=b=>b=='statue'?14:b=='geese'&&L.tall?31:BD[b.replace('2','')].w;
 rows.forEach((row,k)=>{if(!row)return;const tot=row.reduce((a,b)=>a+wd(b),0),av=L.xR[k]-(k==rows.length-1&&L.tall?0:9),gap=Math.max(0,(av-tot)/(row.length+1));let x=gap;for(const b of row){if(b=='statue')addPiece('junk','statue','statue',Math.round(x),L.lv[k]-26);else putBld(b,Math.round(x),L.lv[k],k);x+=wd(b)+gap}});
 // yard, two rows
 const back=sh(['well',...(L.tall?[]:['statue']),...S.later]);let tot=0;back.forEach(b=>tot+=wd(b));
 const yb=L.base-Math.round(L.SY*.62),x0=6,av=L.xR[0]+L.SX*.3-10;let gap=Math.max(1,(av-tot)/(back.length+.5)),x=x0+gap*.3;if(gap<=1){gap=(av-tot)/(back.length-1);x=2}
 for(const b of back){if(b=='statue')addPiece('junk','statue','statue',Math.round(x),yb-26);else putBld(b,Math.round(x),yb,0);x+=wd(b)+gap}
 const front=sh(['logs','barrel','wheel','barrel','stone']);const fw={logs:44,barrel:15,wheel:18,stone:16};tot=front.reduce((a,b)=>a+fw[b],0);const yf=L.base-4;gap=Math.max(-6,(L.xR[0]-12-tot)/(front.length+.4));if(gap>26)gap=26;x=Math.max(2,L.xR[0]-14-tot-gap*(front.length-1));
 for(const b of front){if(b=='logs'){addPiece('junk','log','log',x|0,yf-8);addPiece('junk','log','log',(x+17)|0,yf-7);addPiece('junk','log','log',(x+9)|0,yf-14)}else{const s=A.kind[b];addPiece('junk',b,b,x|0,yf-s.height+1)}x+=fw[b]+gap}
}
function putBld(id,x,y,lev){const b=id.replace('2',''),D=BD[b];S.bld[id]={id,b,x,y,lev,n:D.p.length,left:D.p.length,fire:0};
 const made={};for(const q of D.p){if(L.tall&&b=='geese'&&q[2]>20){S.bld[id].n--;S.bld[id].left--;continue}const pc=addPiece(id,q[0],q[1],x+q[2],y+q[3]+1);made[q[0]]=pc;pc.reqN=q[4]||[];pc.flyS=q[5]||q[0]}
 for(const pc of S.pieces)if(pc.bid==id)pc.req=pc.reqN.map(n=>made[n]);
 if(D.own)S.owners.push({k:D.own,bid:id,x:x+D.w*D.ox,y,hx:x+D.w*D.ox,st:'idle',t:r01()*3})}
const r01=()=>S.r();
function addPiece(bid,sk,kind,x,y){const s=A.kind[sk],p={id:S.pieces.length,bid,sk,flyS:sk,kind,x,y,w:s.width,h:s.height,req:[],reqN:[],st:'on',prog:0,loose:bid=='junk'?1:0,burn:0,wob:0,wx:0,wy:0};S.pieces.push(p);return p}
const avail=p=>p.st=='on'&&p.req.every(q=>q.st!='on');
function eff(id){const b=S.bld[id];if(!b)return 0;const D=BD[b.b];let on=0,key=0,kn=0;for(const p of S.pieces)if(p.bid==id){if(p.st=='on')on++;if(D.key.includes(p.kind)||D.key.includes(p.sk)){kn++;if(p.st=='on'&&!p.burn)key++}}return key?(.45*key/kn+.55*on/b.n):0}
function makePlan(r){
 // the evening's programme; the seed shuffles who comes when
 const P=[];const lad=(t,seg)=>P.push({t,k:'lad',seg});const sg=()=>1+Math.floor(r()*4);
 lad(0,2);lad(.2,4);lad(9,sg());
 const mid=r()<.5?['ram','tort']:['tort','ram'];
 let t=18;P.push({t:24+r()*4,k:mid[0]});
 lad(33,sg());lad(44+r()*4,sg());P.push({t:41+r()*8,k:'cart'});
 P.push({t:60+r()*5,k:mid[1]});lad(66,sg());lad(71,sg());
 P.push({t:80+r()*5,k:r()<.5?'ram':'tort'});P.push({t:88+r()*8,k:'cart'});
 lad(94,sg());lad(97,sg());lad(100,sg());
 P.push({t:112+r()*6,k:'ram'});P.push({t:119+r()*4,k:'tort'});lad(124,sg());lad(130,sg());
 P.push({t:134+r()*8,k:'cart'});P.push({t:146,k:'tower'});
 lad(152,sg());lad(160,sg());P.push({t:166+r()*4,k:'tort'});lad(174,sg());P.push({t:184,k:r()<.5?'ram':'tort'});
 lad(190,sg());lad(194,sg());lad(200,sg());P.push({t:204,k:'ram'});lad(214,sg());
 P.sort((a,b)=>a.t-b.t);S.plan=P}
// ---------- people ----------
function spawnMan(x,start){const r=S.r,q=r(),type=q<.36?0:q<.62?1:q<.76?2:q<.86?3:4;const m={x,d:r()*.96+.02,z:0,vx:0,vz:0,type:type,st:'walk',tx:0,td:0,sp:(14+r()*6),ph:r()*9,t:r()*.6,hp:1,face:0,rot:0,ent:null,job:null,cd:r()*5,side:0};
 if(!L.tall)m.sp*=1.35; if(S.t>95&&r()<.22)m.type=5; frontSpot(m); if(start){m.x=x;m.tx=x}S.men.push(m);S.pool--;return m}
function frontSpot(m){m.tx=L.wallX+26+Math.pow(S.r(),1.5)*L.fieldW*(L.tall?.62:.5);if(m.type==2)m.tx=L.wallX+L.fieldW*(.38+S.r()*.35);m.td=clamp(m.d+(S.r()-.5)*.3,.02,.98)}
function addDef(seg,i,inside){const d={st:'post',seg,off:(i*7+S.r()*3)%20-9,cd:S.r()*4,hp:1,type:i%4==3?2:(i%2),t:0,x:0,y:0,path:null,nx:null,ph:S.r()*5,fear:S.r()*.35};
 const p=postPos(d);d.x=p[0];d.y=p[1];if(inside){const h=S.bld.hall;d.x=h.x+48;d.y=h.y;walkTo(d,'post')}S.defs.push(d);return d}
function postPos(d){const s=S.segs[d.seg],dd=segD(d.seg)+d.off*.004;return[L.wallX-18+dd*L.SX+(d.off%6),L.base-dd*L.SY-Math.max(0,segTop(d.seg))*L.row]}
const segTop=i=>Math.max(0,S.segs[i].h);
// path over ledges down to the yard and up the wall
function levelOf(y){let k=0;for(let i=0;i<L.lv.length;i++)if(y<=L.lv[i]+4)k=i;return k}
function walkTo(d,goal){const P=[];const k=levelOf(d.y);for(let i=k;i>=1;i--){P.push([L.xR[i]-3,L.lv[i]]);P.push([L.xR[i]-3,i>1?L.lv[i-1]:L.base-L.SY*.55])}
 if(goal=='post'){P.push([L.xR[0]+4,L.base-L.SY*.4]);d.path=P;d.st='path';d.after='post'}else{d.path=P.concat([goal]);d.st='path';d.after=goal[2]||'wound'}}
function bubble(x,y,s,who,pri){if(!VIS)return;const b=S.bub;if(b.some(q=>q.s==s))return;if(b.length>1&&!pri)return;if(b.length>2)b.shift();b.push({x,y,s,t:pri?3.2:2.3,who,pri})}
function hit(m,pow,vx,vz,far){
 if(m.st=='tumb'||m.gone)return false;if(m.st=='yard')S.fell++;
 m.hp-=pow;m.st='tumb';m.vx=vx;m.vz=vz;m.rot=0;m.job=null;m.ent=null;m.z=Math.max(m.z,1);S.stats.hit++;ev('oof',m.x+m.d*L.SX,SYp(m.x,m.d)-m.z);return true}
const dist=(m,x,d)=>{const a=m.x-x,b=(m.d-d)*L.SY*1.15;return Math.sqrt(a*a+b*b)};
function area(x,d,r,pow,push,max,cov){let n=0;if(L.tall){r*=.88;max=Math.ceil((max||99)*.72)}const q=[];for(const m of S.men){if(m.st=='tumb'||m.st=='flee'&&m.hp<=0)continue;if(x>L.wallX&&(m.st=='yard'||m.st=='top'||m.st=='over'))continue;if(m.st=='climb')continue;if(cov&&m.job&&m.job.k=='tort')continue;const D=dist(m,x,d);if(D<r)q.push([D,m])}
 q.sort((a,b)=>a[0]-b[0]);for(const[D,m]of q){if(n>=(max||99))break;const k=1-D/r*.6,s=m.x>=x?1:-1;hit(m,pow,s*push*k*(.6+S.r()*.6),(55+S.r()*60)*k+push*.35);n++}return n}
function dropLad(l,vx){if(l.st=='down')return;const was=l.st;l.st='down';l.t=0;l.vx=vx||20;ev('crack',l.x+l.d*L.SX,SYp(l.x,l.d)-30);for(const m of S.men)if(m.lad==l&&(m.st=='climb'||m.job==l)){const c=m.c||0;const cl=m.st=='climb';if(cl){m.x=L.wallX+20*(1-c)+4;m.z=c*L.rows*L.row*.9;m.job=null;hit(m,.8,30+S.r()*60,20+S.r()*40)}else{m.job=null;m.lad=null;m.st='walk'}m.lad=null}}
function hitLads(x,d,r,force){let n=0;for(const l of S.lads){if(l.st=='down')continue;const lx=l.st=='carry'?l.x:L.wallX+12;if(Math.abs(lx-x)<r+12&&Math.abs(l.d-d)*L.SY<r+7){dropLad(l,30+S.r()*30);n++}}return n}
function hitEng(x,d,r,pow,tk){let n=0;for(const e of S.eng){if(e.st=='dead')continue;const w=e.k=='tower'?18:22;if(e.k=='tower'&&tk&&(Math.abs(e.x-x)>24||Math.abs(e.d-d)>.24))continue;if(Math.abs(e.x+ (e.k=='tower'?0:20)-x)>r*.7+w||Math.abs(e.d-d)*L.SY>r*.8+11)continue;n++;
  if(e.k=='tower'){if(tk)fellTower(e);else{e.stall=Math.max(e.stall,pow>=2?1.8:.4);e.rock=1;ev('clonk',e.x+e.d*L.SX,SYp(e.x,e.d)-40);if(pow>=2)for(const m of S.men)if(m.job==e&&S.r()<.4)hit(m,.5,40+S.r()*30,60)}}
  else{if(e.k=='tort'&&pow<2)pow=0;e.hp-=pow;e.rock=1;if(e.hp<=0)killEng(e);else ev('clonk',e.x+e.d*L.SX,SYp(e.x,e.d)-20)}}return n}
function killEng(e){e.st='dead';e.t=0;ev('wreck',e.x+e.d*L.SX+20,SYp(e.x,e.d)-10,e.k);S.shake=Math.max(S.shake,5);for(const m of S.men)if(m.job==e){m.job=null;hit(m,.9,30+S.r()*70,60+S.r()*70)}
 if(!S.seen['k'+e.k]){S.seen['k'+e.k]=1;cheer(2)}}
function fellTower(e){e.st='fall';e.t=0;S.shake=9;S.slow=.9;ev('towerfall',e.x+e.d*L.SX,SYp(e.x,e.d)-60);for(const m of S.men)if(m.job==e||m.tow==e){m.job=null;m.tow=null}
 for(let i=0;i<5;i++){if(S.pool<=0)break;const m=spawnMan(e.x-10+i*6,true);m.d=clamp(e.d+(S.r()-.5)*.2,0,1);m.z=100;hit(m,1.2,35+S.r()*75,60+S.r()*60)}}
function cheer(t){S.cheer=Math.max(S.cheer||0,t);ev('cheer');S.courage=Math.min(1,S.courage+.15)}
// ---------- throwing ----------
const GAIN=()=>L.tall?1.75:1.45;
function grab(p,x,y){if(!p)return null;let q=p,g=0;while(!avail(q)&&g++<6){const b=q.req.filter(a=>a.st=='on');if(!b.length)return null;b.sort((a,c)=>Math.hypot(a.x+a.w/2-x,a.y+a.h/2-y)-Math.hypot(c.x+c.w/2-x,c.y+c.h/2-y));q=b[0]}
 if(q.st!='on')return null;S.hand={p:q,ox:x,oy:y,px:x,py:y,snapped:false,hx:0,hy:0,vx:0,vy:0,rot:0,T:null,d:.4,creak:0,said:false,t:0,len:0};
 ev('touch',x,y);return q}
function owner(bid){return S.owners.find(o=>o.bid==bid)}
function protest(p){const b=S.bld[p.bid],D=BD[b?b.b:'junk'];let a=D.say[p.kind]||D.say[p.sk];if(!a)a=BD.junk.say[p.kind];if(!a)return;const o=b&&owner(p.bid);const s=pick(a,Math.random());bubble(o?o.x:p.x+p.w/2,o?o.y-20:p.y-6,s,'own');if(o){o.st='mad';o.t=3}}
function aimAt(h){const p=h.p,k=KD[p.kind],gx=h.ox+(h.px-h.ox)*GAIN(),gyy=h.oy+(h.py-h.oy)*GAIN();
 if(h.px-h.ox<10&&gx<L.wallX-L.TH+6)return null;
 let x=gx-L.SX*.4,d=null;const maxX=L.wallX+L.fieldW*k.rng-(L.SX*.5);
 // the wall itself: plug the lowest place, or drop at the foot
 if(x>L.wallX-L.TH-8&&x<L.wallX+15){const holes=S.segs.filter(s=>s.i>0&&s.h+s.plug<4),gt=(S.gate.broken&&S.gate.plug<3)||S.gate.jam;
  if(x<L.wallX+11&&(holes.length||gt)){let s=holes.sort((a,b)=>(a.h+a.plug)-(b.h+b.plug))[0];if(gt&&(!s||s.h+s.plug>=2))return{x:L.wallX-14,d:.1,plug:0};if(s)return{x:L.wallX-14,d:segD(s.i),plug:s.i}}
  x=L.wallX+15}
 if(x<L.wallX-L.TH-8){const inn=S.men.filter(m=>m.st=='yard');if(!inn.length&&gx<L.wallX-L.TH-20)return null;return{x:clamp(x,14,L.wallX-L.TH-10),d:.35,yard:1}}
 if(k.tk){const e=S.eng.find(e=>e.k=='tower'&&(e.st=='go'||e.st=='dock'));if(e&&Math.abs(e.x-x)<(L.tall?34:52)&&e.x<=maxX+8)return{x:e.x,d:e.d,tow:e}}
 x=Math.min(x,maxX);const over=gx-L.SX*.4>maxX+12;
 // depth: follow the finger inside the field band, otherwise help towards the best lane
 const y=gyy,yf=gy(x),dd=(yf-y)/L.SY;
 if(dd>-.15&&dd<1.15)d=clamp(dd,.05,.95);
 else{let bs=-1;for(let i=0;i<10;i++){const q=.05+i*.1;let s=0;for(const m of S.men){if(m.st=='tumb'||m.st=='yard'||m.st=='flee')continue;if(dist(m,x,q)<k.r)s+=1}
   if(k.m>=2)for(const l of S.lads)if(l.st!='down'&&Math.abs((l.st=='carry'?l.x:L.wallX+12)-x)<k.r+10&&Math.abs(l.d-q)*L.SY<k.r+4)s+=7;
   for(const e of S.eng)if(e.st!='dead'&&Math.abs(e.x+12-x)<k.r+18&&Math.abs(e.d-q)<.12)s+=(k.heavy?16:e.k=='ram'?6:0);
   if(k.tk)for(const e of S.eng)if(e.k=='tower'&&Math.abs(e.d-q)<.12)s+=30;
   s-=Math.abs(q-h.d)*2.5;if(s>bs){bs=s;d=q}}}
 return{x,d,over}}
function handStart(h){const p=h.p;return[p.x+p.w/2+h.hx,p.y+p.h/2+h.hy]}
function solve(sx,sy,T,m){ // ballistic arc in screen space that clears the wall
 const ex=T.x+T.d*L.SX,ey=(T.plug!=null?L.base-T.d*L.SY-6:SYp(T.x,T.d))-3;const topY=L.base-T.d*L.SY-L.rows*L.row-14;
 let ap=Math.min(sy,ey)-(30-m*2.2)-Math.max(0,(ex-sx))*.05;
 for(let k=0;k<30;k++){const vy=-Math.sqrt(2*G*Math.max(4,sy-ap)),tf=-vy/G+Math.sqrt(2*Math.max(1,ey-ap)/G),vx=(ex-sx)/tf;let ok=true;
  if(!T.yard)for(const wx of[L.wallX-L.TH+T.d*L.SX-3,L.wallX+T.d*L.SX+2]){if(wx<sx||wx>ex-4)continue;const t=(wx-sx)/vx,y=sy+vy*t+G*t*t/2;if(y>topY){ok=false;break}}
  if(T.plug!=null){ok=ap<topY-10}
  if(ok||k==29)return{vx,vy,tf,ex,ey};ap-=7}}
function release(){const h=S.hand;if(!h)return;S.hand=null;const p=h.p;if(!h.snapped){p.wob=1;if(h.prog>.3)ev('spring',p.x,p.y);return}
 const T=h.T;if(!T){p.loose=1;p.prog=0;p.wob=1;ev('thud',p.x+p.w/2,p.y+p.h,1);return}
 launch(p,h,T)}
function launch(p,h,T){const[sx,sy]=handStart(h),K=KD[p.kind],v=solve(sx,sy,T,K.m);p.st='gone';p.at=S.t;S.thrown.push(p);S.lastThrow=S.t;S.proj.push({p,k:p.kind,K,x:sx,y:sy,vx:v.vx,vy:v.vy,tf:v.tf,t:0,T,rot:h.rot,vr:(K.m>6?1.4:3.2)*(S.r()<.8?1:-1)+(p.kind=='log'?3:0),burn:p.burn,spr:p.flyS,sx,sy});
 const b=S.bld[p.bid];if(b){b.left--;const o=owner(p.bid);if(o){o.st='mad';o.t=3.5}}
 for(const q of S.pieces)if(q.bid==p.bid&&q.st=='on')q.wob=Math.min(1,.35+K.m*.07);
 ev('whoosh',sx,sy,K.m);S.shake=Math.max(S.shake,K.m*.28)}
function impact(o){const T=o.T,k=o.k,K=o.K,x=T.x,d=T.d,sx=x+d*L.SX,sy=SYp(x,d),r=S.r;
 if(T.plug!=null){const s=S.segs[T.plug],v=K.m>=7?2.6:K.m>=4?1.8:K.m>=2.4?1.2:.7;const it={spr:o.spr,rot:(r()-.5)*1.2,x:(r()-.5)*14,y:0};if(T.plug==0&&!S.gate.broken){S.gate.jam=0;for(const m of S.men)if(m.st=='over'&&!m.s)hit(m,1,40,50);S.shake=5;ev('impact',sx,sy,K.m,k);return}if(T.plug==0){S.gate.plug=Math.min(4,S.gate.plug+v);S.gate.items.push(it)}else{s.plug=Math.min(5,s.plug+v);s.items.push(it)}
  for(const m of S.men)if(m.st=='over'&&Math.abs(m.d-d)<.14)hit(m,1,50,60);S.shake=Math.max(S.shake,3+K.m*.4);ev('impact',sx,sy,K.m,k);S.plugged=(S.plugged||0)+1;return}
 if(T.yard){area(x,d,K.r+6,1,40,14);ev('impact',sx,sy,K.m,k);return}
 S.shake=Math.max(S.shake,1.5+K.m*.75);if(K.m>=7)S.stop=.07;
 ev('impact',sx,sy,K.m,k);const h0=S.stats.hit;
 const body=(vx,o2)=>S.bod.push(Object.assign({k,spr:o.spr,x,d,z:0,vx,vz:0,rot:o.rot,vr:vx/7,t:0,n:0,mode:'roll',m:K.m,burn:o.burn},o2||{}));
 if(o.burn)S.zones.push({k:'fire',x,d,r:22,t:7});
 switch(k){
  case'tiles':{for(let i=0;i<16;i++)S.bod.push({k:'shard',x:x-8,d:clamp(d+(r()-.5)*.3,0,1),z:14+r()*10,vx:(r()-.35)*92,vz:r()*70,rot:0,vr:9,t:0,mode:'shard',m:.4,col:o.spr[0]=='c'&&o.spr[1]=='r'?1:0});area(x,d,14,.7,40,5,1);break}
  case'thatch':area(x,d,14,.3,12,3,1);S.zones.push({k:'hay',x,d,r:K.r,t:6});if(S.t>95||S.zones.some(z=>z.k=='fire'&&dist({x:z.x,d:z.d},x,d)<30))S.zones.push({k:'fire',x,d,r:24,t:8});break;
  case'log':case'barrel':case'wheel':case'table':case'beam':case'beamH':
   area(x,d,K.r,K.heavy?1.1:.8,60+K.m*4,K.heavy?9:4,!K.heavy);if(K.m>=2)hitLads(x,d,K.r);hitEng(x,d,K.r,k=='beamH'?5:k=='beam'?3:k=='log'?.7:k=='table'?1:.35,K.tk);
   body({log:78,barrel:112,wheel:140,table:60,beam:74,beamH:96}[k]*(L.tall?.8:1));break;
  case'hive':S.zones.push({k:'bees',x,d,r:K.r,t:10});area(x,d,8,.5,20,2);ev('bees',sx,sy);break;
  case'goose':S.zones.push({k:'goose',x,d,r:K.r,t:12,vx:0,dir:1});break;
  case'privy':area(x,d,15,.8,40,6);hitLads(x,d,14);hitEng(x,d,14,1);S.zones.push({k:'stink',x,d,r:K.r,t:19});break;
  case'saint':area(x,d,10,.8,40,4);S.zones.push({k:'awe',x,d,r:K.r,t:7});S.bod.push({k:'rest',spr:o.spr,x,d,z:0,mode:'rest',t:0,rot:0});break;
  case'pot':area(x,d,9,.6,30,3);S.zones.push({k:'goo',x,d,r:K.r,t:14});body(50);break;
  case'bath':area(x,d,15,1.2,70,8);hitLads(x,d,18);hitEng(x,d,K.r*.7,3);S.zones.push({k:'wet',x,d,r:K.r,t:9});body(24,{mode:'bounce',vz:60});break;
  case'oven':area(x,d,K.r,1.2,80,12);hitLads(x,d,K.r);hitEng(x,d,K.r,3.5);S.zones.push({k:'fire',x:x+8,d,r:20,t:8});break;
  case'bell':area(x,d,15,1.2,70,8);hitLads(x,d,18);hitEng(x,d,18,3);toll(x,d,46);body(64*(L.tall?.8:1),{mode:'bounce',vz:105,n:0});break;
  case'steeple':area(x,d,K.r,1.3,100,22);hitLads(x,d,K.r);hitEng(x,d,K.r,5,true);for(let i=0;i<12;i++)S.bod.push({k:'shard',x,d:clamp(d+(r()-.5)*.3,0,1),z:20,vx:(r()-.3)*120,vz:r()*90,rot:0,vr:9,t:0,mode:'shard',m:.4,col:1});break;
  default:area(x,d,K.r,1.1,75,k=='stone'||k=='throne'?7:9);hitLads(x,d,K.r);hitEng(x,d,K.r,K.heavy?2:1);body(46+r()*20,{mode:'bounce',vz:70+r()*25});
 }
 S.combo={n:0,h:h0,t:1.4,x:sx,y:sy}}
function toll(x,d,r){ev('bell',x+d*L.SX,SYp(x,d),1);S.zones.push({k:'ring',x,d,r,t:.6});for(const m of S.men){if(m.st=='walk'||m.st=='mill'||m.st=='climb'){if(m.st!='climb'&&dist(m,x,d)<r){m.st='daze';m.t=3.4+S.r()*2;m.job=null;m.deaf=1}}}}
function flyStep(o){o.t+=DT;o.vy+=G*DT;o.x+=o.vx*DT;o.y+=o.vy*DT;o.rot+=o.vr*DT;
 if(!o.T.yard&&o.T.plug==null&&o.x>L.wallX+20){for(const e of S.eng)if(e.k=='tower'&&(e.st=='go'||e.st=='dock')){const ex=e.x+e.d*L.SX,ey=SYp(e.x,e.d);if(o.x>ex-20&&o.x<ex+20&&o.y>ey-104&&Math.abs(o.T.d-e.d)<.34){o.T={x:e.x-(o.K.tk?0:16),d:e.d};if(o.K.tk){impact(o);return true}o.vx*=-.15;o.vy*=.2;e.rock=1;ev('clonk',o.x,o.y);o.T.x=Math.max(L.wallX+14,e.x-22);o.tf=o.t+.35;hitEng(e.x,e.d,10,o.K.m>=4?2:1);o.bounced=1}}}
 if(o.t>=o.tf||(o.bounced&&o.y>=SYp(o.T.x,o.T.d))){o.t=o.tf;impact(o);return true}return false}
function bodyStep(b){b.t+=DT;const r=S.r;
 if(b.mode=='shard'){b.vz-=G*DT;b.x+=b.vx*DT;b.z+=b.vz*DT;b.rot+=b.vr*DT;if(b.z<=0){for(const m of S.men){if(m.st=='tumb'||m.st=='climb'||m.st=='yard'||m.st=='top')continue;if(m.job&&m.job.k=='tort'){continue}if(dist(m,b.x,b.d)<7.5){hit(m,.62,b.vx*.5+10,60+r()*30);break}}for(const m of S.men)if(m.st=='climb'&&b.x<L.wallX+24&&Math.abs(m.d-b.d)<.1&&r()<.6){m.z=m.c*60;hit(m,.7,30,30);break}ev('clink',b.x+b.d*L.SX,SYp(b.x,b.d));decal(b);return true}return false}
 if(b.mode=='rest'){return b.t>7?(decal(b),true):false}
 const sl=slope(b.x);b.vx+=(sl*150-(b.mode=='roll'?({wheel:7,barrel:11}[b.k]||26):30))*DT;b.x+=b.vx*DT;
 if(b.mode=='bounce'){b.vz-=G*DT;b.z+=b.vz*DT;if(b.z<=0){b.z=0;b.n++;if(b.k=='bell'){if(b.n<=5)toll(b.x,b.d,40-b.n*2)}else ev('thud',b.x+b.d*L.SX,SYp(b.x,b.d),b.m);area(b.x,b.d,11,.8,50,4);hitEng(b.x,b.d,8,1);b.vz=Math.max(0,-b.vz*.62);if(b.vz<16)b.mode='roll'}}
 else{b.z=Math.abs(Math.sin(b.x*.16))*Math.min(3,b.vx*.03);if(b.burn&&r()<.05)S.zones.push({k:'fire',x:b.x,d:b.d,r:10,t:3})}
 b.rot+=b.vx/(b.k=='beam'||b.k=='beamH'||b.k=='log'||b.k=='table'?16:7)*DT;
 const rad=b.k=='beamH'?15:b.k=='beam'?13:b.k=='log'?11:9;if(b.vx>20)for(const m of S.men){if(m.st=='tumb'||m.st=='climb'||m.st=='yard'||m.st=='top'||m.st=='over')continue;if(m.job&&m.job.k=='tort')continue;if(dist(m,b.x,b.d)<rad){hit(m,b.m>=5?1:.75,b.vx*.9,50+r()*50);b.vx*=1-.07/Math.sqrt(b.m)}}
 if(b.vx>20)for(const l of S.lads)if(l.st=='carry'&&Math.abs(l.x-b.x)<14&&Math.abs(l.d-b.d)*L.SY<12)dropLad(l,b.vx);
 if(b.vx<14||b.x>L.W+30){if(b.k=='barrel'&&b.x<L.W-L.SX){S.zones.push({k:'beer',x:b.x,d:b.d,r:26,t:9});ev('crack',b.x+b.d*L.SX,SYp(b.x,b.d))}decal(b);return true}return false}
const DECQ=[];function decal(b){if(VIS)DECQ.push(b)}
// ---------- zones that change how men behave ----------
function zoneStep(z){z.t-=DT;if(z.k=='ring')return z.t<=0;
 if(z.k=='bees'||z.k=='goose'){let b=null,bd=90;for(const m of S.men){if(m.st!='walk'&&m.st!='mill')continue;const D=dist(m,z.x,z.d);if(D<bd){bd=D;b=m}}if(b&&bd>5){const s=(z.k=='bees'?13:34)*DT;z.x+=clamp(b.x-z.x,-1,1)*s;z.d=clamp(z.d+clamp(b.d-z.d,-.1,.1)*s*.15,0,1);z.dir=b.x>z.x?1:-1}if(z.x<L.wallX+18)z.x=L.wallX+18}
 z.tk=(z.tk||0)-DT;if(z.tk>0)return z.t<=0;z.tk=.12;const r=S.r;
 for(const m of S.men){if(m.st=='tumb'||m.st=='yard'||m.st=='top'||m.st=='over'||m.st=='flee'||m.st=='climb')continue;const D=dist(m,z.x,z.d);if(D>z.r)continue;const cov=m.job&&(m.job.k=='tort');
  if(z.k=='bees'){if(cov&&r()<.6)continue;if(m.st!='bees'&&(m.nb||0)<2&&r()<.3){m.st='bees';m.t=4+r()*4;m.bx=m.x;m.bd=m.d;m.job=null;m.nb=(m.nb||0)+1}}
  else if(z.k=='goose'){if(D<12&&r()<.55){m.st='flee';m.t=2.2+r()*2;m.job=null;m.hp-=.34;ev('honk',m.x+m.d*L.SX,SYp(m.x,m.d))}}
  else if(z.k=='stink'){if(cov||m.job&&m.job.k=='tower')continue;m.st='flee';m.t=1.2+r();m.job=null;m.hp-=.06;m.stk=1}
  else if(z.k=='awe'){if(m.st!='kneel'&&!m.awed){m.st='kneel';m.t=z.t+r()*2;m.job=null;m.awed=1}}
  else if(z.k=='beer'){if((m.st=='walk'||m.st=='mill')&&!m.job&&!m.beer&&r()<.25){m.st='kneel';m.sit=1;m.t=5+r()*4;m.beer=1}}
  else if(z.k=='fire'){if(!cov){m.st='flee';m.t=2.5+r()*2;m.hp-=.3;m.job=null;m.hot=1}}
  else if(z.k=='wet'){if(r()<.22)hit(m,.35,(r()-.4)*50,45)}
  else if(z.k=='goo'){m.slow=.5}
  else if(z.k=='hay'){if(m.st!='kneel'&&r()<.2){m.st='daze';m.t=2+r()*2;m.job=null;m.hay=1}}}
 return z.t<=0}
