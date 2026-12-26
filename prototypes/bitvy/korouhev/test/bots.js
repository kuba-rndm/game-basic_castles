// node test/bots.js [seeds] [bots]
const fs=require('fs'),src=fs.readFileSync(__dirname+'/../src/sim.js','utf8').replace(/if \(typeof module.*\n/,'');
const {Worker,isMainThread,workerData,parentPort}=require('worker_threads');
const {makeSim,TUNE}=new Function(src+';return {makeSim,TUNE}')();
// BROWSER
const col=u=>Math.max(1,Math.min(19,u/20|0));
// ride to (u, behind own front by back), hold h seconds, release for r seconds
function cycle(pick,hold,rest,back=22){let st='go',t=0,g=null,n=0;return S=>{const I=S.inp,m=S.lords[0];t-=1/30;
 if(st==='go'){if(!g){g=pick(S,n++);t=6;}const v=g.v!==undefined?g.v:S.sm[0][col(g.u)]-back;I.down=true;I.u=g.u;I.v=v;if(Math.hypot(m.x-g.u,m.y-v)<12||t<0){st='hold';t=g.h||hold;}}
 else if(st==='hold'){I.down=true;I.u=g.u;I.v=g.v!==undefined?g.v:Math.max(20,Math.min(I.v+.4,S.sm[0][col(g.u)]-back));if(t<=0){I.down=false;st='rest';t=g.r||rest;}}
 else if(t<=0){st='go';g=null;}}}
const ownWeak=S=>{let b=10,q=1e9;for(let i=1;i<20;i++){const s=S.cc[0][i]+S.cnt[0][i]/25;if(s<q){q=s;b=i;}}return b;};
const redWeak=S=>{let b=10,q=1e9;for(let i=2;i<19;i++){const s=S.cc[1][i]*1.3+(S.cnt[1][i]+S.cnt[1][i+1]+S.cnt[1][i-1])/45-(S.cnt[0][i]+S.cnt[0][i+1]+S.cnt[0][i-1])/70+(S.T.kind[S.T.idx(i*20+10,S.sm[1][i])]?.3:0)-Math.abs(i-S.col(S.lords[1].x))*.02;if(s<q){q=s;b=i;}}return b;};
const BOTS={nothing:()=>S=>{S.inp.down=false;},
 campCentre:()=>S=>{S.inp.down=true;S.inp.u=210;S.inp.v=S.sm[0][10]-20;},
 pumpCentre:()=>cycle(()=>({u:210}),3.2,3), tapFast:()=>cycle((S,n)=>({u:60+(n*97)%300}),.5,.6),
 fires:()=>cycle(S=>({u:ownWeak(S)*20+10}),2.2,.6), sweep:()=>S=>{S.inp.down=true;S.inp.u=210+170*Math.sin(S.t*.7);S.inp.v=S.sm[0][col(S.inp.u)]-16;},
 rushDuke:()=>S=>{S.inp.down=(S.t%5)<4;S.inp.u=S.lords[1].x;S.inp.v=S.lords[1].y;},
 sensible:()=>{let last=0;return cycle((S,n)=>{const o=ownWeak(S),r=redWeak(S),d=S.lords[1],m=S.lords[0];
   if(S.ai.climax)return{u:d.x,h:2.2,r:3};
   if(S.cc[0][o]<.27&&last!=='f'){last='f';return{u:o*20+10,h:1.6,r:.5};}
   last='a';return{u:r*20+10,h:3,r:3.6};},3,3.2);}};
// BROWSER
function run(name,seed){const S=makeSim(seed);S.started=true;const b=BOTS[name]();while(!S.over&&S.t<360){b(S);S.step();S.ev.length=0;}return[name,S.over,S.t,S.why,S.alive.slice(),S.phase];}
if(!isMainThread){for(const[n,s]of workerData)parentPort.postMessage(run(n,s));}
else if(require.main===module){const N=+process.argv[2]||40,names=process.argv[3]?process.argv[3].split(','):Object.keys(BOTS),jobs=[],R={};for(const n of names)for(let s=1;s<=N;s++)jobs.push([n,s]);let d=0;for(let w=0;w<4;w++)new Worker(__filename,{workerData:jobs.filter((_,i)=>i%4===w)}).on('message',r=>(R[r[0]]||=[]).push(r)).on('exit',()=>{if(++d<4)return;for(const n of names){const a=R[n],w=a.filter(r=>r[1]===1),l=a.filter(r=>r[1]===2),md=x=>x.length?x.map(r=>r[2]).sort((p,q)=>p-q)[x.length>>1].toFixed(0):'-';const y={};a.forEach(r=>y[r[1]+r[3]]=(y[r[1]+r[3]]||0)+1);console.log(n.padEnd(11),'win',(100*w.length/a.length).toFixed(0)+'%','tW',md(w),'tL',md(l),JSON.stringify(y),'alive',a.reduce((s,r)=>s+r[4][0],0)/a.length|0,(a.reduce((s,r)=>s+r[4][0]-r[4][1],0)/a.length).toFixed(2));}})}
