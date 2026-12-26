'use strict';
// ---------- helpers ----------
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c};
const spr=(w,h,f)=>{const c=cv(w,h),g=c.getContext('2d');f(g,w,h);return c};
const px=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x|0,y|0,w|0,h|0)};
const rgb=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const B4=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
const ease=t=>t*t*(3-2*t);
function hash(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function noise(x,y){const X=Math.floor(x),Y=Math.floor(y),u=ease(x-X),v=ease(y-Y);return lerp(lerp(hash(X,Y),hash(X+1,Y),u),lerp(hash(X,Y+1),hash(X+1,Y+1),u),v)}
const pick=(a,r)=>a[Math.floor(r*a.length)%a.length];

// ---------- palette (ramps follow the project's palette.ts) ----------
const C={
 stone:['#4f4f78','#7d7b9c','#aaa6bc','#d4cfd8','#f6f1ea'],
 soil:['#4f3a5c','#7f5560','#b07a5c','#d6a46a','#f0ca8a'],
 wheat:['#8f5f3c','#c08f3a','#e6bd48','#f5df78','#fff4b4'],
 wall:['#6a6690','#9893b6','#c4bfd2','#e8e1dc','#fff7e8'],
 wood:['#46344f','#77484c','#a7674b','#d08f50','#edb96c'],
 red:['#552a50','#8b2f46','#c6403f','#ec6a45','#ffa262'],
 slate:['#2c335e','#41508a','#5c77b0','#88a6d6','#c6daf2'],
 moss:['#163a4f','#277a50','#4fb04b','#83cd45','#c8e86a'],
 grass:['#2f5540','#4a7440','#6c9243','#93ab4b','#bfc662'],
 blue:['#22305f','#2f4f9c','#3f6fc4','#6f9fe6','#bcd8fa'],
 iron:['#2b2a44','#45456a','#6b6e93','#a2a8c4','#e3e8f2'],
 gold:['#7a4a34','#b57a2c','#ffc94a','#ffe48a','#fffbe0'],
 ink:'#2a1f36',skin:'#f2c6a0',skin2:'#c98d72',win:'#ffd36b'
};

// ---------- layout: every number here is in art pixels ----------
const L={W:720,H:450,S:2,dpr:1};
function computeLayout(){
 const cw=Math.max(200,innerWidth),ch=Math.max(200,innerHeight),dpr=Math.min(2,window.devicePixelRatio||1);
 const dw=cw*dpr,dh=ch*dpr,asp=cw/ch;
 L.tall=asp<.92; L.dpr=dpr; L.dw=Math.round(dw); L.dh=Math.round(dh);
 L.S=Math.max(1,Math.round(L.tall?Math.min(dw/250,dh/(asp<.65?440:520)):Math.min(dw/690,dh/405)));
 L.css=L.S/dpr;                       // css px per art px
 const W=L.W=Math.ceil(dw/L.S),H=L.H=Math.ceil(dh/L.S);
 if(L.tall){
  L.fg=clamp(H*.06,24,34)|0; L.drop=clamp(H*.11,46,62)|0;
  L.wallX=Math.round(Math.max(126,W*.47)); L.SX=28; L.SY=clamp(H*.142,64,80)|0; L.TH=30;
  L.base=H-L.fg-L.drop;
  const first=L.SY+15;
  const step=clamp((L.base-first-112)/3,46,67)|0;
  L.lv=[L.base]; for(let k=0;k<4;k++)L.lv.push(L.base-first-k*step);
  const r=L.wallX-L.TH; L.xR=[r,r-1,r-3,r-4,r+6];
 }else{
  L.fg=clamp(H*.105,30,54)|0; L.drop=26;
  L.wallX=Math.round(W*.47); L.SX=35; L.SY=58; L.TH=34;
  L.base=H-L.fg-L.drop;
  const f=clamp(L.base*.215,78,92)|0;
  L.lv=[L.base,L.base-f,L.base-f-clamp((L.base-f-118),56,72)|0];
  const r=L.wallX-L.TH; L.xR=[r,r-20,r-44];
 }
 L.fieldW=W-L.wallX+8; L.row=12; L.rows=6; L.nseg=5;
 L.horizon=L.base-L.SY-(L.tall?14:26);
}
const gy=x=>{const u=x-L.wallX;if(u<=0)return L.base;const t=u/L.fieldW;return L.base+(L.tall?L.drop*(1-Math.pow(1-clamp(t,0,1),1.35)):L.drop*t)};
const slope=x=>x<=L.wallX?0:(gy(x+4)-gy(x))/4;
const SXp=(x,d)=>x+d*L.SX, SYp=(x,d)=>gy(x)-d*L.SY;
const segD=i=>(i+.5)/L.nseg;
