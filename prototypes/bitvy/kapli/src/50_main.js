// ---------- shell: loop, input, screens ----------
let paused=false,hover=null,acc=0,lastT=0,frameMs=0,ptr=null,hintKey='',ended=false,bestT=0;
const $=i=>document.getElementById(i);
function resize(keep){computeLayout();cvs.width=L.dw;cvs.height=L.dh;low=cv(L.W,L.H);g=low.getContext('2d');g.imageSmoothingEnabled=false;A.gateCheek=null;buildSprites();buildScene();decN=0}
function relayout(){ // keep the running battle, move everything to the new geometry
 const o={W:L.W,H:L.H,wallX:L.wallX,F:L.fieldW,SX:L.SX,base:L.base,tall:L.tall};resize();if(!S)return;
 if(S.phase=='title'){newGame(S.seed,'title');return}
 const old=S,st=old.pieces;if(old.hand)old.hand=null;const fx=x=>x<=o.wallX?x+(L.wallX-o.wallX):L.wallX+(x-o.wallX)/o.F*L.fieldW;
 if(o.W==L.W&&o.H==L.H)return;
 const save=st.map(p=>[p.bid,p.sk,p.st,p.burn]);const keep=old;const r=old.r;
 const tmp=newGame(old.seed,'play');const n=tmp.pieces.slice(),b=tmp.bld,ow=tmp.owners;S=keep;S.r=r;const used=new Set();
 S.pieces=n;S.bld=b;S.owners=ow;save.forEach(q=>{const p=n.find(a=>a.bid==q[0]&&a.sk==q[1]&&!used.has(a));if(p){used.add(p);p.st=q[2];p.burn=q[3];if(p.st!='on'&&S.bld[p.bid])S.bld[p.bid].left--}else if(q[2]=='on'&&q[0]=='junk'){const s=A.kind[q[1]];used.add(addPiece('junk',q[1],q[1],L.xR[0]-40+used.size%3*12,L.base-20-s.height))}});
 for(const m of S.men){m.x=fx(m.x);m.tx=fx(m.tx);if(m.bx)m.bx=fx(m.bx)}for(const e of[...S.eng,...S.lads,...S.zones,...S.bod])e.x=fx(e.x);if(S.cart)S.cart.x=fx(S.cart.x);S.proj=[];S.arr=[];S.bub=[];
 for(const d of S.defs){const p=postPos(d);if(d.st!='post'){d.st='post';d.path=null}d.x=p[0];d.y=p[1]}}
function pickAt(x,y,pad){let b=null,bs=1e9;for(const p of S.pieces){if(p.st!='on')continue;const dx=Math.max(p.x-x,0,x-(p.x+p.w)),dy=Math.max(p.y-y,0,y-(p.y+p.h)),D=Math.hypot(dx,dy);if(D>pad)continue;const s=D*10+Math.hypot(x-p.x-p.w/2,y-p.y-p.h/2)*.25+(p.req.some(q=>q.st=='on')?6:0)+Math.sqrt(p.w*p.h)*.08;if(s<bs){bs=s;b=p}}return b}
const toArt=e=>[(e.clientX/L.css),(e.clientY/L.css)];
function gateHit(x,y,pad){return x>L.wallX-L.TH-pad&&x<L.wallX+10+pad&&y>L.base-42-pad&&y<L.base+4+pad}
function onDown(e){if(e.button>0)return;sndInit();const[x,y]=toArt(e);hover=[x,y];if(S.phase=='title'||ended)return;if(paused||S.hand||S.phase!='play')return;const touch=e.pointerType=='touch';
 const waiting=S.cart&&S.cart.st=='wait'||S.gate.want;let p=pickAt(x,y,touch?9:4);const gh=gateHit(x,y,waiting?(touch?16:8):2)||(waiting&&S.cart&&Math.abs(x-S.cart.x-10)<30&&Math.abs(y-L.base+10)<26);
 if(gh&&(waiting||!p||!(x>=p.x&&x<=p.x+p.w&&y>=p.y&&y<=p.y+p.h))){if(toggleGate()){hintDone('gate');return}}
 if(p&&grab(p,x,y)){ptr=e.pointerId;try{cvs.setPointerCapture(ptr)}catch(_){}}}
function onMove(e){const[x,y]=toArt(e);if(e.pointerType!='touch'||S.hand)hover=[x,y];if(S.hand&&e.pointerId===ptr){S.hand.px=x;S.hand.py=y}}
function onUp(e){if(e.pointerId!==ptr)return;ptr=null;if(e.pointerType=='touch'&&!paused)hover=null;if(S.hand){const n=S.thrown.length;const sn=S.hand.snapped;release();if(S.thrown.length>n)hintDone('throw');else if(!sn)S.nosnap=(S.nosnap||0)+1}}
// one short hint at a time
function hintDone(k){(S.hd=S.hd||{})[k]=1}
function hints(){let s='';const d=S.hd||{};if(S.phase=='play'&&!paused){if(S.hand&&!S.hand.snapped&&S.thrown.length<2)s='Táhni dál, dokud to neurveš';else if(S.hand&&S.hand.snapped&&S.thrown.length<2)s='Zamiř přes hradbu a pusť';else if(!d.throw)s=S.t<1?'':'Chytni kus hradu a táhni k nepříteli';
  else if(S.cart&&S.cart.st=='wait'&&!S.carts)s='Ťukni na bránu, vůz veze munici. Vběhnou s ním i oni';
  else if(S.segs.some(q=>q.i>0&&q.h+q.plug<=2)&&!S.plugged)s='Přetáhni něco do díry v hradbě';
  else if(S.thrown.length>=2&&S.t<30&&!d.roof){s='Budovy se rozebírají shora: střecha, trám, zdi';if(S.t>26)d.roof=1}}
 if(s!==hintKey){hintKey=s;const h=$('hint');h.textContent=s;h.className=s?'on':''}}
function show(id,on){$(id).classList.toggle('on',on)}
function start(seed){P.length=0;FXQ.length=0;DECQ.length=0;decN=0;LY.decal.getContext('2d').clearRect(0,0,L.W,L.H);newGame(seed||((Math.random()*1e9)|0),'play');ended=false;paused=false;ptr=null;hintKey=' ';show('title',false);show('end',false);show('hud',true);show('pz',false);sndInit();ev('horn','ram');S.shake=2}
function setPause(v){if(!S||S.phase!='play')return;paused=v;if(v&&S.hand){S.hand=null;ptr=null}show('pz',v);$('bp').innerHTML=v?ICO.play:ICO.pause;$('bp').setAttribute('aria-label',v?'Pokračovat':'Pauza')}
function setMute(v){SND.mute=v;if(SND.m)SND.m.gain.value=v?0:.8;$('bm').innerHTML=v?ICO.mute:ICO.snd;$('bm').setAttribute('aria-label',v?'Zapnout zvuk':'Vypnout zvuk')}
const ICO={pause:'<svg viewBox="0 0 16 16"><path d="M4 3h3v10H4zM9 3h3v10H9z"/></svg>',play:'<svg viewBox="0 0 16 16"><path d="M4 2h2v2h2v2h2v1h2v2h-2v1H8v2H6v2H4z"/></svg>',snd:'<svg viewBox="0 0 16 16"><path d="M2 6h3l3-3v10l-3-3H2zM10 5h1v6h-1zM12 3h1v10h-1z"/></svg>',mute:'<svg viewBox="0 0 16 16"><path d="M2 6h3l3-3v10l-3-3H2zM10 6h1v1h1v1h1V7h1V6h1v1h-1v1h-1v1h1v1h1v1h-1v-1h-1V9h-1v1h-1v1h-1v-1h1V9h1V8h-1V7h-1z"/></svg>'};
const plur=(n,a,b,c)=>n+' '+(n==1?a:n<5&&n>0?b:c);
function endScreen(){ended=true;const w=S.phase=='won',n=S.thrown.length,e=$('end');let h='';
 if(w){const all=leftovers(),pickd=[...all.filter(a=>a.v==1),...all.filter(a=>a.v==2),...all.filter(a=>a.v==0)];const l=[];const mix=[all.filter(a=>a.v==1),all.filter(a=>a.v==0),all.filter(a=>a.v==2)];for(let i=0;l.length<(L.tall?3:4)&&i<12;i++){const q=mix[i%3];if(q.length)l.push(q.splice(Math.floor(Math.random()*q.length),1)[0])}
  h=`<h2>Svítá.</h2><p>${S.reason} Přes hradbu ${n==1?'letěla 1 věc':n<5?'letěly '+n+' věci':'letělo '+n+' věcí'}.</p><h3>Co zbylo z hradu</h3><ul>${l.map(a=>`<li>${a.s}</li>`).join('')}</ul>`}
 else{const lf=S.pieces.filter(p=>p.st=='on').length;h=`<h2>Jsou uvnitř.</h2><p>${S.reason}</p><p class="s">${S.t<80?'Do tmy to nevydrželo.':S.t<150?'Vydrželo to do tmy.':'Do úsvitu chyběl kousek.'} ${lf?'Na hradě ještě '+(lf>1&&lf<5?'zbývaly ':lf==1?'zbývala ':'zbývalo ')+plur(lf,'věc','věci','věcí')+' k hození.':'A na hradě už nebylo co hodit.'}</p>`}
 $('endt').innerHTML=h;show('end',true);e.classList.toggle('win',w);show('hud',false);const b=$('again');b.disabled=true;setTimeout(()=>{b.disabled=false},350)}
function loop(ts){requestAnimationFrame(loop);const dt=Math.min(.05,(ts-lastT)/1000||0);lastT=ts;const t0=performance.now();
 if(!paused){let k=1;if(S.stop>0){S.stop-=dt;k=.05}else if(S.slow>0){S.slow-=dt;k=.45}acc+=dt*k;let n=0;while(acc>=DT&&n++<5){step();acc-=DT}if(n>=5)acc=0;particles(dt*k)}
 flushFx();render();hints();murmur();
 if(!ended&&((S.phase=='won'&&S.wonT>3.6)||(S.phase=='lost'&&S.lostT>3.8)))endScreen();
 frameMs=frameMs*.95+(performance.now()-t0)*.05}
function boot(){cvs=$('c');G2=cvs.getContext('2d');resize();newGame((Math.random()*1e9)|0,'title');
 cvs.addEventListener('pointerdown',onDown);cvs.addEventListener('pointermove',onMove);cvs.addEventListener('pointerup',onUp);cvs.addEventListener('pointercancel',onUp);cvs.addEventListener('pointerleave',()=>{if(!S.hand)hover=null});cvs.addEventListener('contextmenu',e=>e.preventDefault());
 $('go').onclick=()=>start();$('again').onclick=()=>start();$('bp').onclick=()=>setPause(!paused);$('bm').onclick=()=>{sndInit();setMute(!SND.mute)};$('pz').onclick=()=>setPause(false);
 addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k=='m'){sndInit();setMute(!SND.mute)}else if(k=='p'||k=='escape')setPause(!paused);else if((k=='enter'||k==' ')&&e.target.tagName!='BUTTON'){if(S.phase=='title')start();else if(ended)start()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&S.phase=='play')setPause(true)});
 let rz=0;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(relayout,120)});$('bp').innerHTML=ICO.pause;$('bm').innerHTML=ICO.snd;requestAnimationFrame(loop)}
// ---------- for bots and tests ----------
window.__game={L,KD,get S(){return S},ms:()=>frameMs,
 state(){return{phase:S.phase,t:S.t,men:S.men.length,pool:S.pool,gone:S.gone,yard:S.inn||0,defs:S.defs.filter(d=>d.st=='post').length,thrown:S.thrown.length,left:S.pieces.filter(p=>p.st=='on').length,segs:S.segs.map(s=>s.h+s.plug),gate:S.gate.hp,broken:S.gate.broken,origin:S.origin,towerDown:!!S.towerDown,hit:S.stats.hit}},
 start,setPause,step(s,quiet){const v=VIS;if(quiet)VIS=false;for(let i=0,n=Math.round(s/DT);i<n;i++)step();VIS=v;if(quiet){FXQ.length=0;DECQ.length=0}},
 grab,release,toggleGate,avail,
 // full handling time through the same hand: grab, pull until it snaps, aim at (x,d), let go
 throwAt(id,x,d){const p=S.pieces[id];if(!p||p.st!='on'||S.hand)return false;const cx=p.x+p.w/2,cy=p.y+p.h/2,q=grab(p,cx,cy);if(!q)return false;const h=S.hand,ex=x+L.SX*.4,ey=SYp(x,d);h.px=cx+(ex-cx)/GAIN();h.py=cy+(ey-cy)/GAIN();h.bot=1;return q.id}
};
boot();
