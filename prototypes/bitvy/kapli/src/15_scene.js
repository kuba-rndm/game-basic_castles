// ---------- static layers ----------
const LY={};
function dith(img,W,x,y,c){const i=(y*W+x)*4,d=img.data;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}
const SKIES=[ // top, middle, horizon; source values, the light layer multiplies them later
 ['#5f88c8','#a9bfdc','#ffd9a0'],['#4a5a9e','#c97f8c','#ffae5e'],['#3c437c','#5a5f98','#8a7fae'],['#4a5290','#8f86b8','#f0a890'],['#6f9ad8','#ffc9b0','#ffe9a8']];
function buildScene(){
 const W=L.W,H=L.H,hz=L.horizon;
 // skies
 LY.sky=SKIES.map((s,n)=>spr(W,hz+4,g=>{const im=g.createImageData(W,hz+4),c=s.map(rgb),N=14;
  for(let y=0;y<hz+4;y++){const t0=y/(hz+3);for(let x=0;x<W;x++){let q=(t0*N+B4[(y&3)*4+(x&3)]-.5);q=clamp(Math.round(q)/N,0,1);const a=q<.55?c[0]:c[1],b=q<.55?c[1]:c[2],u=q<.55?q/.55:(q-.55)/.45;dith(im,W,x,y,[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)])}}
  g.putImageData(im,0,0);
  if(n==2||n==3)for(let i=0;i<(n==2?W*.22:W*.05);i++){const x=hash(i,5)*W|0,y=hash(i,9)*hz*.75|0;px(g,x,y,1,1,i%5?'#c9d0ff':'#fff');if(i%17==0){px(g,x-1,y,3,1,'#fff');px(g,x,y-1,1,3,'#fff')}}
  // clouds
  const cl=[['#fff1d6','#f3c9a8','#c99db4'],['#ffcf96','#e8907e','#8f6699'],['#6d73ac','#5a6099','#474d86'],['#f0b8b0','#a790bf','#6f6ba6'],['#fff','#ffdcc0','#e8a8a8']][n];
  for(let k=0;k<(L.tall?4:7);k++){const cx=hash(k,31)*W,cy=16+hash(k,37)*hz*.55,w=26+hash(k,41)*54;for(let y=0;y<9;y++)for(let x=0;x<w;x++){const e=Math.min(x,w-x)/w*2,nn=noise(x*.11+k*20,y*.35+k*9);if(nn+e*.55-Math.abs(y-5)*.12>.72)px(g,cx+x-w/2,cy+y,1,1,cl[y<3?0:y<6?1:2])}}
 }));
 // land behind and field
 LY.bg=spr(W,H,g=>{
  const far=['#8a86b4','#6f79a0','#5b7a78'];
  for(let k=0;k<3;k++)for(let x=0;x<W;x++){const h=[34,22,11][k]*(.55+noise(x*[.012,.02,.045][k]+k*40,3)*.9);px(g,x,hz-h,1,h+4,far[k]);if(k==2){const t=hash(x>>1,7)*5|0;px(g,x,hz-h-t,1,t,'#476a60')}if(hash(x,k)>.6)px(g,x,hz-h+2+hash(x,k+3)*h*.6,2,1,k==2?'#476a60':far[k+1])}
  // enemy camp on the horizon
  const cx0=L.wallX+L.SX+30;for(let i=0;i<(L.tall?4:11);i++){const x=cx0+i*(L.tall?24:29)+hash(i,3)*9,y=hz+3+hash(i,8)*5,s=6+hash(i,4)*4|0;if(x>W+8)break;for(let r=0;r<s*1.4;r++){const w=r*.72;px(g,x-w,y-s*1.4+r,w*2+1,1,i%3?C.red[2]:C.wall[3]);px(g,x+w*.2,y-s*1.4+r,w*.8+1,1,i%3?C.red[3]:C.wall[4])}px(g,x-1,y-3,2,3,C.ink);px(g,x,y-s*1.4-5,1,5,C.wood[2]);px(g,x+1,y-s*1.4-5,4,2,C.red[2])}
  const im=g.getImageData(0,0,W,H),gr=C.grass.map(rgb),so=C.soil.map(rgb),st=C.stone.map(rgb);
  for(let x=0;x<W;x++){for(let y=hz;y<H;y++){
   // which lane is this pixel (x plane solved approximately)
   const u0=x-(gy(x)-y)/L.SY*L.SX,g0=gy(u0),d=(g0-y)/L.SY,bot=g0+7+noise(x*.09,1)*4;
   if(y>bot){ // cut through the soil
    const q=(y-bot)/Math.max(20,L.fg);let c=q<.12?so[0]:so[noise(x*.06,y*.16)+B4[(y&3)*4+(x&3)]*.35>.72?1:0];c=[c[0]*(.92-q*.35),c[1]*(.92-q*.35),c[2]*(1-q*.25)];if(hash(x>>2,y>>1)>.991)c=st[1].map(v=>v*.7);dith(im,W,x,y,c);continue}
   const n=noise(x*.035,y*.07)*.55+noise(x*.12+9,y*.2)*.3+noise(x*.4,y*.6)*.15;
   let lv=clamp(Math.floor((n*1.35-.12+(d>1.1?.12:0))*4+B4[(y&3)*4+(x&3)]-.35),0,3),ramp=gr;
   const near=clamp(1-(u0-L.wallX)/(L.tall?70:110),0,1),road=Math.abs(d-.13+Math.sin(u0*.02)*.03);
   if(road<.105+noise(x*.2,4)*.03){ramp=so;lv=clamp(2+Math.floor(n*2.4+B4[(y&3)*4+(x&3)]-.8),1,4);if(Math.abs(road-.055)<.012)lv=1}
   else if(near>0&&noise(x*.07+3,y*.12)+near*.45+B4[(y&3)*4+(x&3)]*.16>.98){ramp=so;lv=clamp(1+Math.floor(n*2.6),1,3)}
   else if(noise(x*.05+30,y*.1+8)>.8&&(x+y)%2){ramp=so;lv=2}
   if(y>bot-2&&ramp==gr)lv=(x*7%5)<3?3:2;
   dith(im,W,x,y,ramp[lv])}}
  g.putImageData(im,0,0);
  // tufts, stones, flowers, stumps
  for(let i=0;i<W*(L.tall?.8:.55);i++){const u=L.wallX+20+hash(i,2)*(L.fieldW+20),d=hash(i,3)*1.2,x=SXp(u,d),y=SYp(u,d),k=hash(i,4);if(Math.abs(d-.13)<.13)continue;
   if(k<.62){px(g,x,y-2,1,3,C.grass[1]);px(g,x+2,y-3,1,4,C.grass[3]);px(g,x+4,y-1,1,2,C.grass[1])}
   else if(k<.8){px(g,x,y-1,4,2,C.stone[2]);px(g,x+1,y-2,3,1,C.stone[4]);px(g,x-2,y+1,5,1,C.grass[0])}
   else if(k<.95){px(g,x,y-2,1,1,pick(['#fff4b4','#ffb6d6','#bcd8fa','#ffffff'],hash(i,6)));px(g,x,y-1,1,2,C.grass[1])}
   else{px(g,x,y-3,5,4,C.wood[1]);px(g,x,y-3,5,1,C.wood[4]);px(g,x-3,y+1,7,1,C.grass[0])}}
  // things in the soil: a mole's parlour, a chest nobody finds, roots
  const sy=H-Math.min(18,L.fg*.5),mx=L.tall?W-46:W*.72|0;px(g,mx,sy-7,24,12,'#33233f');px(g,mx+2,sy-9,20,2,'#33233f');px(g,mx+3,sy+1,18,4,'#5b3f50');px(g,mx+5,sy-3,6,5,C.iron[1]);px(g,mx+4,sy-1,2,2,'#e9a0a8');px(g,mx+13,sy-2,6,1,C.wood[3]);px(g,mx+15,sy-1,1,3,C.wood[2]);px(g,mx+15,sy-4,1,2,C.win);px(g,mx+14,sy-5,3,1,'#fff4b4');
  const tx=L.tall?22:W*.13|0;px(g,tx,sy-3,13,8,C.wood[2]);px(g,tx,sy-3,13,2,C.wood[3]);px(g,tx+5,sy-1,3,3,C.gold[2]);px(g,tx,sy+1,13,1,C.wood[1]);
 });
 buildCastle();
 LY.decal=cv(W,H);
}
function buildCastle(){
 const W=L.W,H=L.H,lv=L.lv,n=lv.length;
 LY.castle=spr(W,H,g=>{
  const top=lv[n-1],hr=L.xR[n-1];
  // rock behind everything
  for(let y=top-6;y<L.base-10;y++){const t=(y-top)/(L.base-top),r=lerp(hr-4,L.xR[0]+4,Math.pow(clamp(t,0,1),.8))+noise(y*.13,2)*8-4;for(let x=0;x<r;x++){const nn=noise(x*.07,y*.12)+noise(x*.2+8,y*.05)*.5;px(g,x,y,1,1,nn>1.02?'#8b88ab':nn>.7?'#6d6a93':nn>.45?'#5a567f':'#4a466f')}}
  // watchtower, never thrown: the silhouette that always stays
  const tx=L.tall?hr-27:Math.round(hr*.50)-13,tt=Math.max(26,top-(L.tall?72:112));
  masonry(g,tx,tt,26,top-tt+6,C.stone,8,5,5);px(g,tx+20,tt,6,top-tt+6,'rgba(255,240,220,.22)');px(g,tx,tt,4,top-tt+6,'rgba(50,40,90,.35)');
  for(let i=0;i<4;i++)masonry(g,tx-3+i*9,tt-7,6,8,C.stone,6,4,i+2);px(g,tx-3,tt+1,33,3,C.stone[1]);px(g,tx-3,tt+1,33,1,C.stone[4]);
  px(g,tx+10,tt+14,4,9,C.ink);px(g,tx+11,tt+15,2,8,C.win);LY.flagAt=[tx+13,tt-8];px(g,tx+12,tt-30,1,24,C.wood[3]);
  for(let k=n-1;k>=1;k--){ // retaining walls
   const y0=lv[k],y1=k==1?L.base-L.SY+3:lv[k-1]+2,r=L.xR[k];
   masonry(g,0,y0+5,r,y1-y0-5,['#3f3b66','#524e79','#605c88','#706c97','#8480a8'],11,6,k*5);
   for(let x=8;x<r-8;x+=2){const nn=noise(x*.06,k*9);if(nn>.62)for(let j=0;j<(nn-.62)*60;j+=1)px(g,x+(j%3)-1,y0+6+j,2,1,hash(x,j)>.5?C.moss[1]:C.moss[0])}
   for(let x=18+k*9;x<r-14;x+=46){px(g,x,y0+14,6,10,C.ink);px(g,x+1,y0+13,4,1,C.ink);if((x+k)%3){px(g,x+1,y0+15,2,8,'#c98a50');px(g,x+4,y0+15,1,8,'#a7674b')}}
   // buttress on the corner
   masonry(g,r-9,y0+4,11,y1-y0-4,C.stone,8,5,k);px(g,r,y0+4,2,y1-y0-4,C.stone[3]);
   // floor
   px(g,0,y0-1,r+3,2,C.soil[4]);px(g,0,y0+1,r+3,3,C.soil[2]);px(g,0,y0+4,r+3,2,C.stone[0]);for(let x=0;x<r;x+=5)if(hash(x,k)>.5)px(g,x,y0,3,1,C.soil[3]);
   // steps down on the right end
   const sx=r-1;for(let y=y0;y<y1;y+=5){px(g,sx-6,y+3,9,1,C.wood[4]);px(g,sx-6,y+4,9,1,C.wood[1])}px(g,sx-7,y0,1,y1-y0,C.wood[2]);px(g,sx+3,y0,1,y1-y0,C.wood[3]);
  }
  // yard floor, drawn in depth
  const ys=['#6d4d5a','#8d6660','#a87a63','#bb8f6b'].map(rgb),yi=g.getImageData(0,0,W,H);
  for(let y=L.base-L.SY-2;y<L.base+6;y++){const d=(L.base-y)/L.SY,r=L.xR[0]+d*L.SX+3;for(let x=0;x<r&&x<W;x++){const n=noise(x*.05,y*.11)*.6+noise(x*.17+5,y*.3)*.4,c=clamp(Math.floor(n*3.4-.1+B4[(y&3)*4+(x&3)]*.8-(d>.9?.8:0)),0,3);dith(yi,W,x,y,ys[c])}}
  g.putImageData(yi,0,0);
  for(let i=0;i<W*.35;i++){const d=hash(i,51),x=hash(i,52)*L.xR[0]+d*L.SX-3,y=L.base-d*L.SY,w=4+hash(i,53)*4|0;px(g,x,y,w,2,'#7d7b9c');px(g,x,y,w,1,'#aaa6bc');px(g,x,y+2,w,1,'#5d4250')}
  // the cellar under the yard: things nobody has thought of throwing
  {const ch=Math.min(L.fg-12,34),y0=L.base+11,mx=L.xR[0]-10;let x=8;for(let r=0;x+(L.tall?31:44)<mx;r++){const w=L.tall?31:62;px(g,x-3,y0-3,w+6,ch+6,C.stone[0]);masonry(g,x-3,y0-3,w+6,4,C.stone,8,4,r);px(g,x,y0,w,ch,'#33284a');for(let k=0;k<w;k++){const a=Math.round(Math.pow(Math.abs(k/w*2-1),3)*8);px(g,x+k,y0,1,a,C.stone[0])}px(g,x,y0+ch-2,w,2,'#5d4250');const f=y0+ch-2,t=(r+(L.tall?0:1))%3;
    if(t==0){for(let k=0;k<(L.tall?2:3);k++){const bx=x+4+k*12;px(g,bx,f-9,10,9,C.wood[1]);px(g,bx+1,f-10,8,11,C.wood[2]);px(g,bx+3,f-8,3,6,C.wood[1]);px(g,bx+4,f-6,2,2,C.gold[1])}}
    else if(t==1){px(g,x+w-13,f-14,1,6,C.wood[3]);px(g,x+w-14,f-17,3,4,'#ffa262');px(g,x+w-13,f-17,1,2,'#fff4b4');for(let k=0;k<(L.tall?2:4);k++){px(g,x+6+k*6,f-15+(k%2)*2,3,7,C.red[2]);px(g,x+7+k*6,f-17+(k%2)*2,1,2,C.wood[3])}px(g,x+4,f-18,L.tall?20:26,1,C.wood[2]);px(g,x+6,f-3,14,3,C.wheat[1]);px(g,x+8,f-5,8,3,C.stone[1]);px(g,x+15,f-6,3,3,C.skin)}
    else{for(let k=0;k<9;k++)px(g,x+3+(k*7%(w-12)),f-3-(k%3)*3,7,3,C.wheat[1+k%3]);px(g,x+w-11,f-5,5,3,C.stone[2]);px(g,x+w-12,f-6,2,2,C.stone[2])}
    x+=w+9}}
  px(g,0,L.base+4,L.xR[0]+2,3,C.stone[1]);px(g,0,L.base+4,L.xR[0]+2,1,C.stone[3]);
  // evening shadow of the wall over the yard
  g.fillStyle='rgba(60,40,96,.20)';g.beginPath();g.moveTo(L.xR[0],L.base+4);g.lineTo(L.xR[0]-40,L.base+4);g.lineTo(L.xR[0]-40+L.SX,L.base-L.SY);g.lineTo(L.xR[0]+L.SX,L.base-L.SY);g.fill();
 });
}
