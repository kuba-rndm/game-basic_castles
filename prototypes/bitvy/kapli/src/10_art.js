// ---------- art: everything is painted by code ----------
const A={men:{},own:{},kind:{},fx:{}};
function outline(c,col){const o=cv(c.width+2,c.height+2),g=o.getContext('2d');const s=cv(c.width,c.height),q=s.getContext('2d');q.drawImage(c,0,0);q.globalCompositeOperation='source-in';q.fillStyle=col||C.ink;q.fillRect(0,0,c.width,c.height);
 for(const[a,b]of[[0,1],[2,1],[1,0],[1,2]])g.drawImage(s,a,b);g.drawImage(c,1,1);return o}
const POSES=['w0','w1','w2','w3','st','f0','f1','c0','c1','up0','up1','sit','kn','lie','push0','push1','look'];
function paintMan(o,pose,flip){
 // 18x20 cell, feet at (9,18), facing left unless flip
 const c=spr(18,20,g=>{
  if(flip){g.translate(18,0);g.scale(-1,1)}
  const x=9;let y=18;const P=(a,b,w,h,cc)=>px(g,x+a,y+b,w,h,cc);
  const T=o.t,H=o.h,sk=C.skin,leg=o.leg||C.wood[1];
  if(pose=='lie'){P(-6,-3,3,3,sk);P(-6,-4,2,1,H[1]);P(-3,-3,5,3,T[1]);P(-3,-3,5,1,T[2]);P(2,-2,4,2,leg);return}
  if(pose=='sit'){y-=0;P(-1,-9,4,3,sk);P(-2,-11,6,2,H[1]);P(-1,-12,4,1,H[2]);P(-2,-6,5,4,T[1]);P(2,-6,1,4,T[2]);P(-6,-2,8,2,leg);P(-7,-3,2,2,C.wood[0]);P(-1,-7,1,1,C.ink);return}
  const kn=pose=='kn',dy=kn?3:0;y+=0;
  // legs
  if(kn){P(-2,-3,4,2,leg);P(-1,-1,5,1,leg)}
  else if(pose[0]=='w'||pose.startsWith('push')){const f=pose[0]=='w'?+pose[1]:(pose[4]=='0'?0:2);
   const q=[[-3,2],[-1,0],[2,-3],[0,-1]][f];P(q[0],-4,2,4,leg);P(q[1],-4,2,4,leg);P(q[0]-1,-1,3,1,C.wood[0]);P(q[1]-1,-1,3,1,C.wood[0])}
  else if(pose[0]=='c'){const a=pose=='c0'?1:0;P(-2,-4-a*2,2,3,leg);P(1,-5+a*2,2,4,leg)}
  else{P(-2,-4,2,4,leg);P(1,-4,2,4,leg);P(-3,-1,3,1,C.wood[0]);P(1,-1,2,1,C.wood[0])}
  y+=dy;const bob=(pose=='w1'||pose=='w3')?-1:0;y+=bob;
  // body
  P(-3,-9,6,5,T[1]);P(1,-9,2,5,T[2]);P(-3,-5,6,1,T[0]);P(-2,-8,2,3,o.badge||T[3]);
  // head
  P(-2,-12,4,3,sk);P(-2,-11,1,1,C.ink);P(1,-12,1,3,C.skin2);
  if(o.hat=='kettle'){P(-4,-13,8,1,H[2]);P(-2,-15,4,2,H[2]);P(1,-15,1,2,H[3]);P(-4,-13,3,1,H[1])}
  else if(o.hat=='hood'){P(-3,-14,5,2,H[1]);P(1,-14,2,5,H[1]);P(-2,-15,3,1,H[2])}
  else if(o.hat=='helm'){P(-3,-15,6,4,H[2]);P(1,-15,2,4,H[3]);P(-3,-12,3,1,C.ink);P(-1,-16,2,1,H[3])}
  else if(o.hat=='tall'){P(-3,-15,6,2,'#fff7e8');P(-3,-18,6,3,'#fff7e8');P(-3,-14,6,1,C.wall[2])}
  else if(o.hat=='crown'){P(-2,-14,5,1,C.gold[2]);P(-2,-15,1,1,C.gold[3]);P(0,-16,1,2,C.gold[3]);P(2,-15,1,1,C.gold[3])}
  else if(o.hat=='bald'){P(-2,-13,4,1,sk);P(-2,-13,1,2,C.wood[1]);P(1,-13,1,3,C.wood[1])}
  else if(o.hat=='scarf'){P(-2,-14,5,2,H[2]);P(1,-13,2,4,H[1])}
  if(o.beard)P(-2,-10,3,2,o.beard);
  // arms and weapon
  const arm=T[2];
  if(pose=='up0'||pose=='up1'||pose=='look'){const k=pose=='up1'?1:0;P(-5,-13-k,2,5,arm);P(3,-13+k,2,5,arm);P(-5,-14-k,2,1,sk);P(3,-14+k,2,1,sk);if(pose!='look'&&o.w=='spear')P(4,-18+k,1,9,C.wood[3])}
  else if(pose=='c0'||pose=='c1'){const a=pose=='c0'?1:0;P(-4,-10-a*2,2,3,arm);P(2,-9-(1-a)*2,2,3,arm)}
  else if(pose.startsWith('push')){P(-6,-9,4,2,arm);P(-7,-9,1,2,sk)}
  else if(pose=='f0'){P(1,-12,3,3,arm);if(o.w=='bow'){P(-6,-9,4,1,arm);P(-7,-12,1,7,C.wood[3]);P(-6,-13,1,1,C.wood[3]);P(-6,-5,1,1,C.wood[3])}else{P(3,-17,1,6,C.iron[3]);P(2,-12,3,1,C.wood[2])}}
  else if(pose=='f1'){P(-6,-9,4,2,arm);if(o.w=='bow'){P(-7,-12,1,7,C.wood[3]);P(-4,-12,1,7,C.wall[2]);P(-8,-9,5,1,C.wood[4])}else{P(-12,-8,6,1,C.iron[4]);P(-7,-9,1,3,C.wood[2])}}
  else if(pose=='kn'){P(-4,-8,3,1,arm);P(-5,-9,2,2,sk)}
  else{P(-4,-8,2,4,arm);P(-4,-4,1,1,sk);
   if(o.w=='spear'){P(-5,-17,1,16,C.wood[3]);P(-5,-19,1,2,C.iron[4])}
   else if(o.w=='axe'){P(-5,-13,1,10,C.wood[2]);P(-7,-13,2,3,C.iron[3])}
   else if(o.w=='bow'){P(-6,-11,1,8,C.wood[3]);P(-5,-12,1,1,C.wood[3]);P(-5,-3,1,1,C.wood[3])}
   else if(o.w=='torch'){P(-5,-13,1,8,C.wood[2]);P(-6,-16,3,3,'#ffa262');P(-5,-17,1,2,'#fff4b4')}
   else if(o.w=='sword'){P(-6,-12,1,7,C.iron[4]);P(-7,-6,3,1,C.gold[1])}}
  if(o.sh&&pose!='sit'){const s=pose=='f1'?-3:-1;P(s-3,-9,4,6,o.sh[1]);P(s-2,-8,2,4,o.sh[3]);P(s-2,-3,2,1,o.sh[1])}
 });return outline(c)}
function manSet(o){const s={};for(const p of POSES)s[p]=[paintMan(o,p,false),paintMan(o,p,true)];return s}
function buildMen(){
 const R=C.red,r2=['#46233f','#7a2a3c','#a8343c','#d65548','#f08a60'],r3=['#5b2b3a','#a03a34','#d85a3a','#f58a4e','#ffc07c'];
 A.men.red=[
  manSet({t:R,h:C.iron,hat:'kettle',w:'spear'}),manSet({t:r2,h:C.red,hat:'hood',w:'axe'}),manSet({t:R,h:C.wood,hat:'hood',w:'bow'}),
  manSet({t:r3,h:C.iron,hat:'helm',w:'sword',sh:C.red}),manSet({t:r3,h:C.iron,hat:'kettle',w:'axe',beard:C.wood[2]}),manSet({t:r2,h:C.iron,hat:'kettle',w:'torch'})];
 const b=C.blue,b2=['#25406b','#2f66a8','#4a8ad2','#86b6ee','#d6e8fc'];
 A.men.blue=[manSet({t:b,h:C.iron,hat:'kettle',w:'bow',badge:C.gold[3]}),manSet({t:b2,h:C.wood,hat:'hood',w:'bow',badge:C.gold[3]}),manSet({t:b,h:C.iron,hat:'helm',w:'sword',sh:C.blue,badge:C.gold[3]})];
 const W=C.wall,m=(t,o)=>manSet(Object.assign({t,h:C.wood,hat:'hood',w:'',badge:t[2]},o));
 A.own.baker=m(W,{hat:'tall'});A.own.smith=m(C.wood,{hat:'bald',beard:C.wood[1]});A.own.priest=m(['#1d1a30','#322d4a','#4a4468','#6d668c','#a7a0c0'],{hat:'bald',badge:C.gold[3]});
 A.own.bee=m(C.wheat,{hat:'kettle',h:C.wheat});A.own.goose=m(C.moss,{hat:'scarf',h:C.red});A.own.lady=m(['#4b2a5c','#7a3f86','#a45fae','#cf92d2','#f0cdf0'],{hat:'scarf',h:C.wall});
 A.own.lord=m([C.wall[1],C.wall[3],C.wall[4],C.wall[4],C.wall[4]],{hat:'crown',beard:C.wood[2],leg:C.skin,badge:C.wall[2]});A.own.boy=m(C.moss,{hat:'hood',h:C.wood});A.own.carter=m(C.soil,{hat:'kettle',h:C.wheat});A.own.cook=m(W,{hat:'scarf',h:C.wall});
 // cavalier shadow used for everybody (sun low on the right, then on the left)
 A.fx.sh=[0,1].map(f=>spr(24,5,g=>{if(f){g.translate(24,0);g.scale(-1,1)}px(g,16,1,7,2,'#241638');px(g,8,2,11,2,'#241638');px(g,2,3,9,2,'#241638');px(g,0,3,3,1,'#241638')}));
}
// --- roofs, walls, things ---
function roof(w,h,side,ramp,type){const ins=Math.round(h*.62);return outline(spr(w,h,g=>{
 for(let y=0;y<h;y++){const t=y/(h-1),k=Math.round((1-t)*ins),a=side=='L'||side=='C'?k:0,b=side=='R'||side=='C'?w-k:w;
  for(let x=a;x<b;x++){let c;const lit=side=='R'?1:0;
   if(type=='thatch'){const n=hash(x>>1,y*3+x*7);c=y%6==5?1:n<.25?1:n<.7?2:3;if(y>h-3)c=(x+y)%2?1:0}
   else{const r=y%4,off=(y>>2)%2*2,cx=(x+off)%4;c=r==3?(cx==0?0:1):r==0?(cx==3?1:3):(cx==3?1:2);if(hash((x+off)>>2,(y>>2)+w)<.14)c=Math.max(1,c-1);if(hash((x+off)>>2,(y>>2)+w+9)>.9)c=Math.min(4,c+1)}
   if(!lit&&c>1&&type!='thatch'&&(x+y)%2==0&&t>.5)c--; if(lit&&c>1&&c<4&&hash(x>>2,y>>2)>.7)c++;
   px(g,x,y,1,1,ramp[c])}
  if(y<2)px(g,a,y,b-a,1,ramp[y?3:4]);if(y==h-1)px(g,a,y,b-a,1,ramp[0])}
}))}
function truss(w,h){return outline(spr(w,h,g=>{const ins=Math.round(h*.62);
 for(const u of[0,.33,.66,1]){for(let y=2;y<h;y++){const k=(1-y/h)*ins;const x=u==0?k:u==1?w-3-k:u*w;px(g,x,y,2,1,C.wood[u==1?3:2])}}
 px(g,0,h-3,w,3,C.wood[2]);px(g,0,h-3,w,1,C.wood[3]);
 px(g,ins-2,0,w-2*ins+4,4,C.wood[3]);px(g,ins-2,0,w-2*ins+4,1,C.wood[4]);px(g,ins-2,3,w-2*ins+4,1,C.wood[1]);
 }))}
function beam(w,h,fat){return outline(spr(w,h,g=>{px(g,0,0,w,h,C.wood[2]);px(g,0,0,w,1,C.wood[4]);px(g,0,1,w,1,C.wood[3]);px(g,0,h-1,w,1,C.wood[0]);for(let x=3;x<w-3;x+=5)px(g,x,2+(x*7%Math.max(1,h-3)),3,1,C.wood[1]);px(g,0,0,2,h,C.wood[4]);px(g,0,1,1,h-2,C.wood[2]);px(g,w-2,0,2,h,C.wood[1]);if(fat){for(const x of[w*.2|0,w*.78|0]){px(g,x,0,3,h,C.iron[1]);px(g,x,0,3,1,C.iron[3])}}}))}
function masonry(g,x,y,w,h,ramp,bw,bh,seed){for(let r=0;r*bh<h;r++){const off=r%2?bw>>1:0;for(let c=-1;c*bw<w+bw;c++){const X=x+c*bw+off,Y=y+r*bh,n=hash(c+seed,r+seed*3);const m=n<.18?1:n>.86?3:2;
  const x0=Math.max(x,X),x1=Math.min(x+w,X+bw),y1=Math.min(y+h,Y+bh);if(x1<=x0)continue;px(g,x0,Y,x1-x0,y1-Y,ramp[m]);px(g,x0,Y,x1-x0,1,ramp[Math.min(4,m+1)]);px(g,x0,y1-1,x1-x0,1,ramp[Math.max(0,m-1)]);if(X>=x)px(g,X,Y,1,y1-Y,ramp[Math.max(0,m-1)])}}}
function panel(w,h,type,flip){return outline(spr(w,h,g=>{if(flip){g.translate(w,0);g.scale(-1,1)}
 if(type=='timber'){px(g,0,0,w,h,C.wall[3]);for(let i=0;i<w*h/9;i++)px(g,hash(i,w)*w,hash(i,h)*h,1,1,C.wall[i%2?2:4]);px(g,0,0,w,3,C.wood[2]);px(g,0,h-3,w,3,C.wood[1]);px(g,0,0,3,h,C.wood[2]);px(g,0,0,1,h,C.wood[3]);px(g,w-3,0,3,h,C.wood[1]);for(let i=0;i<Math.min(w-6,h-6);i++)px(g,3+i,h-4-i,2,1,C.wood[2])}
 else if(type=='stone'){masonry(g,0,0,w,h,C.wall,7,5,w);const wx=(w>>1)-2,wy=6;px(g,wx,wy+2,5,h>28?13:8,C.ink);px(g,wx+1,wy,3,3,C.ink);px(g,wx+1,wy+2,1,h>28?12:7,C.win);px(g,wx+3,wy+3,1,h>28?11:6,'#d08f50')}
 else{masonry(g,0,0,w,h,C.stone,6,4,w+3);px(g,0,0,w,2,C.wood[2]);px(g,0,0,w,1,C.wood[3])}
 }))}
const K_ART={
 log:()=>outline(spr(24,6,g=>{px(g,1,0,22,6,C.wood[2]);px(g,1,0,22,1,C.wood[4]);px(g,1,1,22,1,C.wood[3]);px(g,1,5,22,1,C.wood[0]);px(g,6,3,4,1,C.wood[1]);px(g,13,2,5,1,C.wood[1]);px(g,21,0,3,6,C.wheat[3]);px(g,22,2,1,2,C.wood[2]);px(g,0,1,1,4,C.wood[1])})),
 barrel:()=>outline(spr(13,14,g=>{px(g,1,0,11,14,C.wood[2]);px(g,0,3,13,8,C.wood[2]);px(g,9,1,2,12,C.wood[4]);px(g,6,1,2,12,C.wood[3]);px(g,1,1,2,12,C.wood[1]);for(const y of[2,10]){px(g,0,y,13,2,C.iron[1]);px(g,8,y,3,1,C.iron[3])}px(g,4,6,4,2,C.gold[2])})),
 wheel:()=>outline(spr(16,16,g=>{for(let y=0;y<16;y++)for(let x=0;x<16;x++){const r=Math.hypot(x-7.5,y-7.5);if(r<8&&r>5.4)px(g,x,y,1,1,C.wood[r>7?1:x>8?4:3]);else if(r<2.2)px(g,x,y,1,1,C.iron[3]);else if(r<8&&(Math.abs(x-7.5)<1||Math.abs(y-7.5)<1||Math.abs(Math.abs(x-7.5)-Math.abs(y-7.5))<.8))px(g,x,y,1,1,C.wood[2])}})),
 statue:()=>outline(spr(12,24,g=>{const s=C.stone;px(g,0,20,12,4,s[2]);px(g,0,20,12,1,s[4]);px(g,3,9,6,11,s[2]);px(g,7,9,2,11,s[3]);px(g,3,4,6,5,s[3]);px(g,3,2,6,2,s[2]);px(g,2,3,1,3,s[2]);px(g,4,6,1,1,s[0]);px(g,1,10,2,6,s[2]);px(g,9,8,2,2,s[3]);px(g,10,1,1,12,s[3]);px(g,3,8,4,3,s[4]);px(g,3,13,6,1,s[1])})),
 saint:()=>outline(spr(13,24,g=>{px(g,2,20,9,4,C.stone[2]);px(g,2,20,9,1,C.stone[4]);px(g,3,8,7,12,C.slate[2]);px(g,7,8,3,12,C.slate[3]);px(g,4,4,5,4,C.skin);px(g,4,4,1,1,C.ink);px(g,4,3,5,1,C.wood[1]);px(g,1,0,11,1,C.gold[2]);px(g,1,0,1,4,C.gold[2]);px(g,11,0,1,4,C.gold[2]);px(g,3,11,4,2,C.skin);px(g,5,8,1,12,C.gold[2])})),
 hive:()=>outline(spr(15,16,g=>{for(let y=0;y<13;y++){const w=Math.round(Math.sin((y+2)/15*Math.PI)*7);px(g,7-w,y,w*2+1,1,C.wheat[y%3==2?0:y%3?2:3]);px(g,7+w-2,y,2,1,C.wheat[y%3==2?1:4])}px(g,5,8,4,3,C.ink);px(g,0,13,15,3,C.wood[2]);px(g,0,13,15,1,C.wood[4])})),
 goose:()=>outline(spr(15,13,g=>{px(g,4,6,9,5,'#fff7e8');px(g,5,10,7,1,C.wall[2]);px(g,12,5,2,3,'#fff7e8');px(g,3,1,2,7,'#fff7e8');px(g,2,0,4,3,'#fff7e8');px(g,0,1,2,2,'#ec8a35');px(g,3,1,1,1,C.ink);px(g,7,7,5,2,C.wall[2]);px(g,6,11,1,2,'#ec8a35');px(g,9,11,1,2,'#ec8a35')})),
 privy:()=>outline(spr(19,33,g=>{px(g,2,6,15,27,C.wood[2]);for(let x=2;x<17;x+=3)px(g,x,6,1,27,C.wood[1]);px(g,14,6,3,27,C.wood[3]);px(g,5,11,8,21,C.wood[1]);px(g,5,11,8,1,C.wood[3]);px(g,12,20,1,2,C.gold[2]);px(g,7,14,4,3,C.ink);px(g,8,13,2,1,C.ink);px(g,7,17,1,1,C.ink);px(g,10,17,1,1,C.ink);for(let y=0;y<7;y++)px(g,(6-y)*.6,y,19-(6-y)*1.2,1,C.wood[y%3==2?1:y<1?4:3])})),
 anvil:()=>outline(spr(20,17,g=>{const i=C.iron;px(g,3,0,17,4,i[2]);px(g,3,0,17,1,i[4]);px(g,0,1,4,2,i[2]);px(g,7,4,8,3,i[1]);px(g,5,7,12,2,i[2]);px(g,4,9,14,8,C.wood[2]);px(g,4,9,14,1,C.wood[4]);px(g,14,9,3,8,C.wood[3]);px(g,4,13,14,1,C.iron[1])})),
 oven:()=>outline(spr(31,26,g=>{for(let y=0;y<26;y++){const w=y<14?Math.round(Math.sqrt(1-Math.pow((14-y)/14.5,2))*15):15;px(g,15-w,y,w*2+1,1,y%5==4?C.red[1]:C.red[2]);for(let x=15-w+((y/5|0)%2)*3;x<15+w;x+=6)px(g,x,y,1,1,C.red[1]);px(g,15+w-3,y,2,1,C.red[3])}px(g,8,11,14,10,C.ink);px(g,9,10,12,1,C.ink);px(g,9,16,12,5,'#ec6a45');px(g,11,14,8,4,'#ffa262');px(g,13,16,5,3,'#fff4b4');px(g,7,21,17,2,C.stone[2])})),
 chimney:()=>outline(spr(11,26,g=>{masonry(g,1,3,9,23,C.red,5,3,4);px(g,0,0,11,3,C.stone[2]);px(g,0,0,11,1,C.stone[4])})),
 bath:()=>outline(spr(31,18,g=>{px(g,2,4,27,12,C.wood[2]);for(let x=2;x<29;x+=4)px(g,x,4,1,12,C.wood[1]);px(g,24,4,4,12,C.wood[3]);px(g,1,6,29,2,C.gold[1]);px(g,1,13,29,2,C.gold[1]);px(g,20,6,6,1,C.gold[3]);px(g,2,2,27,3,'#a8dcee');px(g,4,1,6,2,'#fff');px(g,9,0,6,3,'#eef7fb');px(g,21,1,5,2,'#fff');px(g,4,16,3,2,C.gold[1]);px(g,24,16,3,2,C.gold[1])})),
 bell:()=>outline(spr(18,18,g=>{const q=C.gold;const ws=[2,3,4,5,5,5,6,6,6,6,7,7,8,9,9];ws.forEach((w,y)=>{px(g,9-w,y+1,w*2,1,q[1]);px(g,9-w+1,y+1,w,1,y>12?'#8a5a28':'#c98d30');px(g,9+w-4,y+1,3,1,q[2]);px(g,9+w-3,y+1,1,1,q[3])});px(g,7,0,4,1,C.iron[2]);px(g,0,13,18,1,q[2]);px(g,7,16,4,2,C.iron[1])})),
 steeple:()=>outline(spr(27,46,g=>{const s=C.slate;for(let y=6;y<32;y++){const w=Math.round((y-5)/27*13);for(let x=13-w;x<=13+w;x++){const r=y%4;px(g,x,y,1,1,r==3?s[0]:x>13+w*.25?s[r?3:4]:s[(x+y)%4?2:1])}}px(g,12,0,2,8,C.gold[2]);px(g,10,2,6,2,C.gold[2]);masonry(g,3,32,21,14,C.wall,6,4,3);g.clearRect(9,34,9,12);g.clearRect(10,33,7,1)})),
 table:()=>outline(spr(38,14,g=>{px(g,0,3,38,3,C.wood[3]);px(g,0,3,38,1,C.wood[4]);px(g,4,6,3,8,C.wood[1]);px(g,31,6,3,8,C.wood[1]);px(g,7,9,24,2,C.wood[1]);px(g,6,1,5,2,C.wall[3]);px(g,14,0,6,3,C.wheat[1]);px(g,15,0,3,1,C.wheat[3]);px(g,25,0,3,3,C.gold[2]);px(g,30,1,4,2,C.red[2])})),
 throne:()=>outline(spr(15,24,g=>{px(g,2,3,10,21,C.wood[1]);px(g,3,5,8,10,C.red[2]);px(g,9,5,2,10,C.red[3]);px(g,2,0,2,4,C.gold[2]);px(g,10,0,2,4,C.gold[2]);px(g,6,1,2,3,C.gold[2]);px(g,0,13,15,3,C.gold[1]);px(g,0,13,15,1,C.gold[3]);px(g,1,16,2,8,C.wood[2]);px(g,12,16,2,8,C.wood[3]);px(g,3,15,9,2,C.red[1])})),
 wellroof:()=>outline(spr(27,24,g=>{for(let y=0;y<10;y++){const w=4+y;px(g,13-w,y,w*2+1,1,C.red[y%3==2?1:2]);px(g,13+(w>>1),y,(w>>1)+1,1,C.red[y%3==2?2:3])}px(g,3,10,3,14,C.wood[2]);px(g,21,10,3,14,C.wood[3]);px(g,4,14,20,2,C.wood[1]);px(g,12,16,1,4,C.wheat[3]);px(g,10,19,6,5,C.wood[2]);px(g,10,20,6,1,C.iron[2])})),
 wellring:()=>outline(spr(27,14,g=>{masonry(g,0,2,27,12,C.stone,7,4,8);px(g,0,0,27,3,C.stone[3]);px(g,3,0,21,2,C.ink);px(g,19,3,8,1,C.stone[4])})),
 stone:()=>outline(spr(14,12,g=>{px(g,2,0,9,12,C.stone[2]);px(g,0,3,14,7,C.stone[2]);px(g,8,1,4,8,C.stone[3]);px(g,3,1,6,2,C.stone[4]);px(g,1,8,8,3,C.stone[1])})),
 pot:()=>outline(spr(17,16,g=>{px(g,1,4,15,8,C.iron[1]);px(g,3,12,11,2,C.iron[1]);px(g,11,5,3,7,C.iron[2]);px(g,0,3,17,2,C.iron[3]);px(g,2,1,13,3,C.wheat[4]);px(g,4,0,5,2,C.wheat[3]);px(g,3,14,2,2,C.iron[0]);px(g,12,14,2,2,C.iron[0])})),
};
function buildSprites(){
 buildMen();
 for(const k in K_ART)A.kind[k]=K_ART[k]();
 const K=A.kind;
 K.cottL=roof(33,20,'L',C.red);K.cottR=roof(33,20,'R',C.red);K.thL=roof(32,18,'L',C.wheat,'thatch');K.thR=roof(32,18,'R',C.wheat,'thatch');
 K.trussC=truss(64,20);K.beamC=beam(46,5);
 K.wtL=panel(13,28,'timber');K.wtR=panel(13,28,'timber',1);K.wsL=panel(13,26,'rough');K.wsR=panel(13,26,'rough');
 K.hrL=roof(50,28,'L',C.red);K.hrR=roof(50,28,'R',C.red);K.trussH=truss(98,28);K.beamH=beam(78,8,1);
 K.whL=panel(17,38,'stone');K.whR=panel(17,38,'stone');
 K.crL=roof(41,22,'C',C.slate);K.wcL=panel(13,30,'stone');K.wcR=panel(13,30,'stone');
 // wall unit: one row of one depth segment (near face + outer face + top)
 const TH=L.TH,rh=L.row,sx=L.SX/L.nseg,sy=L.SY/L.nseg,o=Math.ceil(sy);A.wallO=o;
 A.block=[0,1,2,3].map(v=>spr(TH+Math.ceil(sx)+1,rh+o+1,g=>{

  masonry(g,0,o,TH,rh,C.wall,9,6,v*7+1);
  for(let k=0;k<=sx;k++){const up=Math.round(k/sx*sy);for(let y=0;y<rh;y++){const c=(y%6>=4||((k+(((y+v*rh)/6|0)%2)*3)%6==0&&y%6<4))?2:3;px(g,TH+k,o-up+y,1,1,C.wall[c])}}
  for(let k=0;k<=o;k++){const s=Math.round(k/sy*sx);px(g,s,o-k,TH,1,k%4==3?C.wall[1]:C.wall[(k>>2)%2?2:3])}
 }));
 {const mw=6,mh=8,md=Math.max(3,Math.round(sx*.62)),mu=Math.round(md/sx*sy);A.merlon=spr(mw+md+2,mh+mu+2,g=>{for(let k=0;k<=md;k++){const u=Math.round(k/md*mu);px(g,mw+k,mu-u,1,mh+1,k==md?C.wall[1]:C.wall[4])}for(let k=0;k<=mu;k++)px(g,Math.round(k/mu*md),mu-k,mw,1,C.wall[3]);masonry(g,0,mu,mw,mh+1,C.wall,5,4,3);px(g,0,mu,mw,1,C.wall[4]);px(g,0,mu,1,mh+1,C.wall[1])});A.merU=mu}
 // glow
 A.glow=[14,30,54].map(r=>spr(r*2,r*2,g=>{for(let y=0;y<r*2;y++)for(let x=0;x<r*2;x++){const q=1-Math.hypot(x-r+.5,y-r+.5)/r;if(q<=0)continue;const v=Math.floor(q*6+B4[(y&3)*4+(x&3)])/6;if(v>0)px(g,x,y,1,1,`rgba(255,${150+v*70|0},${70+v*70|0},${v*.42})`)}}));
 A.fx.fire=[0,1,2].map(f=>spr(11,14,g=>{for(let y=0;y<14;y++){const w=Math.max(0,Math.round(Math.sin(Math.min(1,(y+2)/14)*2.6)*5-hash(y,f*7)*2.2));const s=Math.round(Math.sin(y*.8+f*2)*(1-y/14)*2);px(g,5-w+s,y,w*2+1,1,'#ec6a45');if(w>1)px(g,5-w+1+s,y+1,w*2-1,1,'#ffa262');if(w>2&&y>5)px(g,5-w+2+s,y+1,w*2-3,1,'#fff4b4')}}));
 // engines
 A.ram=outline(spr(54,34,g=>{for(let y=0;y<12;y++){const k=(11-y)*.7;px(g,6+k,y,46-k*2,1,y%4==3?C.wood[0]:C.wood[y<2?4:2]);}for(let i=0;i<9;i++)px(g,10+i*5,3+(i%3)*2,3,3,C.red[i%2?1:2]);px(g,9,12,3,17,C.wood[2]);px(g,45,12,3,17,C.wood[3]);px(g,27,12,2,14,C.wood[1]);px(g,6,26,46,3,C.wood[2]);px(g,6,26,46,1,C.wood[4]);for(const x of[8,25,41]){px(g,x+1,26,7,8,C.wood[1]);px(g,x,28,9,4,C.wood[1]);px(g,x+2,28,5,4,C.wood[3]);px(g,x+4,29,1,2,C.iron[3])}}));
 A.ramlog=outline(spr(56,7,g=>{px(g,7,1,48,5,C.wood[2]);px(g,7,1,48,1,C.wood[4]);px(g,7,5,48,1,C.wood[0]);px(g,0,0,9,7,C.iron[2]);px(g,0,0,9,2,C.iron[3]);px(g,2,3,2,1,C.ink)}));
 A.tort=outline(spr(46,14,g=>{for(let i=0;i<6;i++){const x=i*7.4|0,y=i%2;px(g,x,y+1,9,9,C.red[1]);px(g,x+1,y+1,7,3,C.red[3]);px(g,x+1,y+4,7,4,C.red[2]);px(g,x+3,y+3,3,3,C.iron[3]);px(g,x+1,y+10,7,1,C.red[0])}px(g,0,11,46,2,C.wood[1])}));
 A.tower=outline(spr(46,112,g=>{const w=C.wood;for(let y=0;y<104;y++){const k=Math.round((1-y/104)*5);px(g,3+k,y,40-k*2,1,(y%13==12)?w[0]:w[y%13<2?3:2])}
  for(let y=0;y<104;y+=13)for(let x=9+((y/13)%2)*2;x<40;x+=6)px(g,x,y+1,1,11,w[1]);
  for(let y=14;y<96;y+=26)for(let i=0;i<9;i++){px(g,9+i*2.6,y+i*2.6,3,2,w[3]);px(g,33-i*2.6,y+i*2.6,3,2,w[1])}
  for(let y=22;y<90;y+=22)for(let i=0;i<4;i++){px(g,12+i*6,y,5,7,C.red[i%2?1:2]);px(g,13+i*6,y+1,3,2,C.red[3])}
  px(g,16,60,5,7,C.ink);px(g,26,38,5,7,C.ink);px(g,7,0,33,3,w[4]);px(g,5,96,38,4,w[1]);
  for(const x of[5,29]){px(g,x+2,98,9,14,w[1]);px(g,x,101,13,8,w[1]);px(g,x+3,101,7,8,w[3]);px(g,x+5,103,3,3,C.iron[3])}
  for(let i=0;i<5;i++)px(g,8+i*7,-1+0,4,3,w[3]);}));
 A.bridge=outline(spr(32,5,g=>{px(g,0,0,32,4,C.wood[3]);for(let x=0;x<32;x+=4)px(g,x,0,1,4,C.wood[1]);px(g,0,0,32,1,C.wood[4])}));
 A.cart=outline(spr(34,22,g=>{px(g,4,8,26,7,C.wood[2]);px(g,4,8,26,1,C.wood[4]);for(let x=7;x<30;x+=5)px(g,x,8,1,7,C.wood[1]);px(g,0,11,5,2,C.wood[3]);for(const x of[5,20]){px(g,x+1,13,8,9,C.wood[1]);px(g,x,15,10,5,C.wood[1]);px(g,x+2,15,6,5,C.wood[4]);px(g,x+4,17,2,2,C.iron[2])}}));
 A.cabb=spr(26,8,g=>{for(let i=0;i<5;i++){px(g,i*5+1,2+i%2,5,5,C.moss[2]);px(g,i*5+3,2+i%2,3,2,C.moss[4]);px(g,i*5+1,6,5,1,C.moss[1])}});
 A.donkey=outline(spr(20,17,g=>{const s=C.stone;px(g,5,5,12,6,s[1]);px(g,5,5,12,1,s[2]);px(g,1,3,6,4,s[1]);px(g,0,5,3,3,s[3]);px(g,5,0,2,4,s[1]);px(g,3,4,1,1,C.ink);px(g,6,11,2,6,s[0]);px(g,14,11,2,6,s[0]);px(g,17,6,2,5,s[0])}));
 A.flag=[0,1,2,3].map(f=>spr(22,14,g=>{for(let x=0;x<22;x++){const y=2+Math.round(Math.sin(x*.5-f*1.57)*1.4*Math.min(1,x/5)),n=x>15?x-15:0;for(let k=0;k<10;k++){if(n&&Math.abs(k-4.5)<n*.7)continue;const q=((x>>2)+(k/5|0))%2;px(g,x,y+k,1,1,q?C.gold[k%5==4?1:2]:C.blue[k%5==4?1:2])}}}));
 A.rflag=[0,1,2,3].map(f=>spr(16,10,g=>{for(let x=0;x<16;x++){const y=1+Math.round(Math.sin(x*.55-f*1.57)*1.2*Math.min(1,x/5));px(g,x,y,1,7-(x>10?(x-10)*.8:0),C.red[x%7<3?2:3])}}));
}
