// ---------- sound, all synthesised ----------
const SND={ctx:null,mute:false};
function sndInit(){if(SND.ctx){if(SND.ctx.state=='suspended')SND.ctx.resume();return}try{const X=window.AudioContext||window.webkitAudioContext;if(!X)return;const c=SND.ctx=new X();
 const m=SND.m=c.createGain();m.gain.value=SND.mute?0:.8;const cp=c.createDynamicsCompressor();cp.threshold.value=-16;cp.ratio.value=5;m.connect(cp);cp.connect(c.destination);
 const nb=SND.nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const br=c.createBuffer(1,c.sampleRate*4,c.sampleRate),b=br.getChannelData(0);let l=0;for(let i=0;i<b.length;i++){l=(l+.02*(Math.random()*2-1))/1.02;b[i]=l*3.2*(.7+.3*Math.sin(i/c.sampleRate*TAU*.5))}
 // crowd murmur: two filtered layers, their level follows the battle
 const s=c.createBufferSource();s.buffer=br;s.loop=true;const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=420;f.Q.value=.7;const g=SND.crowd=c.createGain();g.gain.value=0;s.connect(f);f.connect(g);g.connect(m);s.start();SND.crowdF=f;
 const s2=c.createBufferSource();s2.buffer=nb;s2.loop=true;const f2=c.createBiquadFilter();f2.type='bandpass';f2.frequency.value=950;f2.Q.value=1.6;const g2=SND.crowd2=c.createGain();g2.gain.value=0;const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=3.1;lg.gain.value=.004;lfo.connect(lg);lg.connect(g2.gain);lfo.start();s2.connect(f2);f2.connect(g2);g2.connect(m);s2.start();
 }catch(e){SND.ctx=null}}
const last={};
function lim(k,gap){const n=performance.now();if(last[k]&&n-last[k]<gap)return true;last[k]=n;return false}
function pan(x){const c=SND.ctx;if(!c.createStereoPanner||x==null)return SND.m;const p=c.createStereoPanner();p.pan.value=clamp((x/L.W-.5)*1.4,-.8,.8);p.connect(SND.m);return p}
function nz(v,t,type,f0,f1,q,x,del){const c=SND.ctx,n=c.currentTime+(del||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=SND.nb;f.type=type;f.frequency.setValueAtTime(f0,n);f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),n+t);f.Q.value=q||.8;g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.0008,n+t);s.connect(f);f.connect(g);g.connect(pan(x));s.start(n,Math.random()*1.5);s.stop(n+t+.02)}
function tone(v,t,type,f0,f1,x,del,att){const c=SND.ctx,n=c.currentTime+(del||0),o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,n);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),n+t);g.gain.setValueAtTime(.0008,n);g.gain.exponentialRampToValueAtTime(v,n+(att||.006));g.gain.exponentialRampToValueAtTime(.0008,n+t);o.connect(g);g.connect(pan(x));o.start(n);o.stop(n+t+.02)}
function bellS(v,f,x,t){[[1,1,1],[2,.55,.8],[2.4,.4,.65],[3,.25,.5],[4.2,.2,.35],[5.4,.12,.2],[.5,.5,1.2]].forEach(a=>tone(v*a[1],t*a[2],'sine',f*a[0],f*a[0]*.998,x,0,.004))}
function voice(v,f,t,x,del){const c=SND.ctx,n=c.currentTime+(del||0),o=c.createOscillator(),b=c.createBiquadFilter(),g=c.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f*1.25,n);o.frequency.exponentialRampToValueAtTime(f*.7,n+t);b.type='bandpass';b.frequency.setValueAtTime(750,n);b.frequency.linearRampToValueAtTime(430,n+t);b.Q.value=3;g.gain.setValueAtTime(.001,n);g.gain.linearRampToValueAtTime(v,n+.03);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(b);b.connect(g);g.connect(pan(x));o.start(n);o.stop(n+t+.02)}
function horn(f,v){[0,.38].forEach((d,i)=>{const c=SND.ctx,n=c.currentTime+d,o=c.createOscillator(),l=c.createBiquadFilter(),g=c.createGain();o.type='sawtooth';o.frequency.setValueAtTime(f*.94,n);o.frequency.linearRampToValueAtTime(f*(i?1.5:1),n+.09);l.type='lowpass';l.frequency.setValueAtTime(300,n);l.frequency.linearRampToValueAtTime(1100,n+.2);g.gain.setValueAtTime(.001,n);g.gain.linearRampToValueAtTime(v,n+.08);g.gain.setValueAtTime(v,n+(i?.75:.28));g.gain.exponentialRampToValueAtTime(.001,n+(i?1.2:.38));o.connect(l);l.connect(g);g.connect(SND.m);o.start(n);o.stop(n+1.3)})}
function sound(e){if(!SND.ctx||SND.mute)return;const[k,x,y,a,b]=e;switch(k){
 case'touch':tone(.12,.05,'square',210,120,x);break;
 case'creak':{const c=SND.ctx,n=c.currentTime,o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain(),t=.1+a*.12;o.type='sawtooth';const f0=(62+a*95)*(1.25-b*.05);o.frequency.setValueAtTime(f0,n);o.frequency.linearRampToValueAtTime(f0*(1.1+Math.random()*.35),n+t);f.type='bandpass';f.frequency.value=600+a*900;f.Q.value=5;g.gain.setValueAtTime(.001,n);g.gain.linearRampToValueAtTime(.16+a*.22,n+.02);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(f);f.connect(g);g.connect(pan(x));o.start(n);o.stop(n+t);if(a>.5)nz(.12*a,.03,'highpass',2200,1400,1,x);break}
 case'snap':nz(.55,.09,'highpass',1500,700,.7,x);nz(.5,.24,'bandpass',900-a*50,180,1,x,.01);tone(.45,.16,'triangle',240-a*10,52,x);if(b=='tiles'||b=='steeple')for(let i=0;i<6;i++)tone(.05,.05,'square',1500+Math.random()*1900,900,x,.03+i*.03);break;
 case'spring':tone(.12,.14,'triangle',160,90,x);break;
 case'whoosh':nz(.2+a*.02,.42,'bandpass',300+900/a,900+900/a,1.4,x);break;
 case'impact':tone(.35+a*.075,.22+a*.05,'sine',150-a*7,32,x);nz(.28+a*.045,.16+a*.04,'lowpass',1500,120,.7,x);if(b=='tiles')for(let i=0;i<9;i++)tone(.05,.06,'square',1300+Math.random()*2400,700,x,i*.025);if(['log','beam','beamH','table','barrel','wheel','privy'].includes(b))[0,.09,.2].forEach((d,i)=>tone(.2/(i+1),.09,'triangle',260-i*30,110,x,d));if(b=='anvil')bellS(.12,880,x,.7);if(b=='bath')nz(.4,.6,'bandpass',1200,400,.6,x,.03);if(a>=7)nz(.35,.7,'lowpass',300,50,.6,x,.05);break;
 case'thud':if(lim('th',50))break;tone(.25,.14,'sine',120,45,x);nz(.12,.08,'lowpass',700,150,.7,x);break;
 case'clonk':if(lim('cl',60))break;tone(.25,.12,'triangle',190,95,x);tone(.1,.1,'square',420,300,x);break;
 case'clink':if(lim('ck',28))break;tone(.045,.05,'square',1400+Math.random()*1800,900,x);break;
 case'crack':nz(.3,.18,'bandpass',1300,300,1,x);tone(.2,.1,'triangle',300,90,x);tone(.12,.1,'triangle',220,80,x,.12);break;
 case'wreck':nz(.5,.5,'bandpass',900,130,.7,x);tone(.45,.35,'sine',110,34,x);for(let i=0;i<5;i++)tone(.14,.09,'triangle',340-i*36,90,x,i*.06);break;
 case'towerfall':for(let i=0;i<9;i++)tone(.13,.2,'sawtooth',70+i*13,90+i*20,x,i*.15);break;
 case'towercrash':tone(.95,1,'sine',95,24,x);nz(.8,1.2,'lowpass',1600,60,.6,x);for(let i=0;i<10;i++)tone(.15,.1,'triangle',400*Math.random()+110,70,x,i*.07);break;
 case'oof':if(lim('oof',55))break;voice(.13,150+Math.random()*130,.16+Math.random()*.14,x);break;
 case'honk':if(lim('hk',120))break;voice(.35,430,.13,x);voice(.3,470,.16,x,.16);break;
 case'bees':for(let i=0;i<5;i++)tone(.07,2.4,'sawtooth',205+i*9,190+i*12,x,i*.05,.3);break;
 case'bell':bellS(.34,310,x,2.2);break;case'chapel':bellS(.12,392,x,2.6);break;
 case'chunk':nz(.5,.4,'lowpass',1300,90,.7,x);tone(.4,.3,'sine',100,36,x);for(let i=0;i<4;i++)nz(.14,.07,'bandpass',800,400,2,x,.1+i*.07);break;
 case'ram':tone(.7,.3,'sine',105,36,x);nz(.35,.12,'lowpass',900,140,.8,x);tone(.18,.16,'triangle',170,80,x);break;
 case'gatebreak':nz(.7,.6,'bandpass',1000,160,.6,x);tone(.6,.5,'sine',120,30,x);break;
 case'gateup':for(let i=0;i<6;i++)tone(.09,.04,'square',330+i*22,240,x,i*.06);break;case'gatedown':nz(.25,.2,'lowpass',900,100,.7,x,.22);tone(.4,.2,'sine',120,45,x,.24);break;
 case'bow':if(lim('bow',90))break;nz(.05,.11,'bandpass',2600,900,2,x);break;case'sword':if(lim('sw',90))break;tone(.05,.1,'square',1900,1700,x);nz(.05,.05,'highpass',4000,3000,1,x);break;
 case'horn':horn(x=='tower'?98:x=='ram'?147:131,.17);break;case'cheer':if(lim('ch',400))break;for(let i=0;i<9;i++)voice(.09,190+Math.random()*160,.5+Math.random()*.4,L.wallX,Math.random()*.3);break;
 case'dawn':horn(220,.13);bellS(.1,392,0,3);break;case'lost':horn(82,.22);break;
 case'knock':[0,.13,.26].forEach(d=>tone(.25,.07,'triangle',190,120,x,d));break;case'unload':nz(.25,.25,'lowpass',800,150,.7,x);break;
 case'hiss':nz(.18,.7,'highpass',2500,5000,.7,x);break;case'burnt':nz(.35,.5,'bandpass',700,150,.7,x);break;case'heal':tone(.05,.12,'sine',660,880,x);break;case'bridge':tone(.6,.3,'sine',90,36,x);nz(.3,.2,'lowpass',900,120,.7,x);break;}}
function murmur(){if(!SND.ctx)return;const n=S.men.length,run=S.men.reduce((a,m)=>a+(m.st=='flee'?1:0),0),p=S.phase;let v=paused?0:.12+n*.0022+(S.inn||0)*.02,f=360+(S.inn||0)*18+run*3;if(p=='title')v=.12;if(p=='won')v=.1;const t=SND.ctx.currentTime;SND.crowd.gain.setTargetAtTime(v,t,.4);SND.crowdF.frequency.setTargetAtTime(f,t,.6);SND.crowd2.gain.setTargetAtTime(paused?0:n*.00007+run*.0005,t,.3)}
