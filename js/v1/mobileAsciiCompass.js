/* 手机竖屏昼览与夜观：沿用试样的字符罗盘，不接管路由、输入或主题。 */
(() => {
'use strict';
const PI=Math.PI, T=2*PI, R=180, cache=new Map();
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const MONO='Consolas, Menlo, "Courier New", monospace', SONG='"ZQK XiaoWei","STSong", SimSun, serif';
function plane(r,paint){
 const c=document.createElement('canvas');let k=2.5;c.width=c.height=Math.ceil(r*2*k);
 const g=c.getContext('2d');g.translate(c.width/2,c.height/2);g.scale(k,k);g.textAlign='center';g.textBaseline='middle';
 paint(g); return {c,r};
}
function at(g,a,r,txt,col,op=1,phi=a){
 g.save();g.translate(Math.sin(a)*r,-Math.cos(a)*r);g.rotate(phi);g.fillStyle=col;g.globalAlpha=op;g.fillText(txt,0,0);g.restore()
}
function ring(g,r,n,s,size,col,op,offset=0,wt=400){
 g.font=wt+' '+size+'px '+MONO;
 for(let i=0;i<n;i++){const c=s[i%s.length];if(c===' ')continue;const a=i*T/n+offset;at(g,a,r,c,typeof col==='function'?col(i,a):col,typeof op==='function'?op(i,a):op)}
}
const WAIT = Symbol('warmup');
// Cold builds yield after one texture. Never display a stack for the opposite ink.
const ready = new Map(), pending = new Set();
let budget = 0, fontsReady = !document.fonts;
if (document.fonts) {
 Promise.allSettled([document.fonts.ready,document.fonts.load('600 11px "ZQK XiaoWei"', '乾坎艮震巽离坤兑')])
   .then(() => { fontsReady = true; });
}
function active(theme){
 return !document.hidden && document.body.dataset.colorMode === theme && document.body.dataset.viewport === 'mobile' &&
        document.querySelector('#viewPortal.is-active') && !document.body.classList.contains('is-mobile-landscape');
}
function cut(key,fn){
 let v=cache.get(key);
 if(!v){
  if(budget<=0) throw WAIT;
  budget--;
  v=fn();cache.set(key,v);
 }
 return v;
}
function buildStack(theme,data){
 const stack=layers(theme==='night',...data);
 stack.catalog(0);stack.catalog(1);
 ready.set(theme,stack);
}
function warm(theme,data){
 if(ready.has(theme) || pending.has(theme) || !fontsReady) return;
 pending.add(theme);
 const job=()=>{
  pending.delete(theme);
  if(ready.has(theme)||!active(theme))return;
  budget=1;
  try{
   buildStack(theme,data);
  }catch(reason){
   if(reason!==WAIT)throw reason;
   warm(theme,data);
  }finally{budget=0;}
 };
 if(window.requestIdleCallback) requestIdleCallback(job,{timeout:100});
 else window.setTimeout(job,18);
}
const left='const yin = 1 - yang;  phase = atan2(y,x);  hex = (upper << 3) | lower;  return qi(t);  ';
const right='if (shi > 0) { act(); } else { wait(); }  let change = test(plan);  return solve(now);  ';
const bits='101 000 110 111 010 001 100 011 ';
function layers(night,mansions,mountains,gua,zhi,axes,counsel,principles) {
 const ink=night?'#fff9eb':'#281814', red=night?'#ff514c':'#ae281d', earth=night?'#ecd0b8':'#785542', rust=night?'#cd2037':'#92362b';
 const p=night?'N':'D';
 const tint=(i,a)=>Math.cos(a*2+.36)>.58?red:ink;
 const field=cut(p+'type',()=>plane(270,g=>{
 // Uneven radial pages of code. The longest fragments occur around the axis.
 for(let i=0;i<136;i++){
 const a=i*T/136, len=2+Math.floor((.55+.45*Math.cos(a*8))*(4+10*(.5+.5*Math.cos(17*a)))*(1-.6*Math.abs(Math.sin(a))))+(i%17===0?5:0);
 const seq=[left,bits,right][i%3].replaceAll(' ','');
 g.font='6px '+MONO;
 for(let j=0;j<len;j++)at(g,a,191+j*3.5,seq[(i*3+j)%seq.length],i%6===0?ink:(i%2===0?rust:earth),(.06+.30*(1-j/len)**2)*(i%3===0?1:.54),a-PI/2)
 }
 ring(g,199,256,' . +   .  ',6,earth,.25);
 }));
 const rim=cut(p+'rim',()=>plane(192,g=>{
 ring(g,183,256,'...:..|.***.|.:.',7,tint,(i,a)=>.6+.31*Math.sin(a*9),0,600);
 ring(g,176,224,left+right,8.5,tint,.98,0,600);
 ring(g,169,276,'--0:1+1:0--..',6.3,earth,.76);
 }));
 function catalog(m) {
 const seq=m?right:left, names=m?axes:mansions, marks=m?counsel:mountains, body=m?principles.map(v=>v.short):zhi;
 return {
 outer:cut(p+'book'+m+'outer',()=>plane(170,g=>{
  g.font='600 9.3px '+SONG;
  names.forEach((x,i)=>{let a=i*T/names.length;at(g,a,161,x,i%7===0?red:ink,.98);g.save();g.font='6px '+MONO;at(g,a+PI/names.length,161,(i+1).toString(16).padStart(2,'0'),earth,.74);g.restore()});
  ring(g,153,240,seq,6.6,rust,.83,0,600);
  ring(g,147,208,bits,6.4,earth,.70);
 })),
 middle:cut(p+'book'+m+'middle',()=>plane(146,g=>{
  marks.forEach((x,i)=>{let a=i*T/24;g.font='600 11.6px '+SONG;at(g,a,138,x,i%3?ink:red,.98);
   g.font='5.7px '+MONO;at(g,a+.115,138,'0x'+i.toString(16).toUpperCase().padStart(2,'0'),i%3?earth:red,.76,a+PI/2+.115)});
  ring(g,128.5,170,'<'+seq+'> :: '+seq,8,tint,.98,.04,600);
 })),
 trig:cut(p+'book'+m+'trig',()=>plane(127,g=>{
  gua.forEach(({name,lines},i)=>{
   const a=i*T/8;
   g.font='600 11px '+SONG;
   at(g,a,112,m?principles[i].short:name,i%2?ink:red);
   for(let k=0;k<3;k++){
    g.font='600 5.8px '+MONO;
    at(g,a+.228,119-k*6,lines[2-k]?'11111111':'000  000',i%2?red:ink,.96,a+.228)
   }
   g.font='6.5px '+MONO;at(g,a-.225,112,m?'if(x)':'0b'+lines.join(''),earth,.91);
  });
  ring(g,101,154,'+::++:::::::',6.9,earth,.78,0,600);
 })),
 inner:cut(p+'book'+m+'inner',()=>plane(101,g=>{
  body.forEach((x,i)=>{let a=i*T/body.length;g.font='600 9.2px '+SONG;at(g,a,93.5,x,i%3?ink:red,.98);g.font='7px '+MONO;at(g,a+PI/body.length,93,m?' => ':'|:|',earth,.87)});
  ring(g,85,113,seq,7.6,tint,.99,.1,600);
  ring(g,79,150,'01/10:01.',5.6,red,.92);
 }))
 };
 }
 // Both halves of the taiji are printed on curved type baselines, not a bitmap.
 const fish=cut(p+'taiji',()=>plane(81,g=>{
 const h=36;
 for(const side of [-1,1]){
  g.save();g.scale(side,side);
  g.beginPath();g.arc(0,0,h*2,0,PI);g.arc(-h,0,h,PI,0,true);g.arc(h,0,h,PI,0);g.closePath();g.clip();
  g.translate(h,0);
  for(let k=0;k<15;k++){
   let r=10+k*5.5;
   ring(g,r,Math.round(T*r/3.5),side>0?left:right,5.7,side>0?red:ink,(i,a)=>(.3+.36*Math.pow(Math.cos(a/2),2))*(k%3===0?1:.77),k*.5,600)
  }
  g.restore()
 }
 // Clear only the two native label windows, feathering the surrounding code.
 g.save();g.globalCompositeOperation='destination-out';
 for(const x of [-34,34]){
  g.save();g.translate(x,0);g.scale(.99,1.25);const grad=g.createRadialGradient(0,0,23,0,0,40);
  grad.addColorStop(0,'#000');grad.addColorStop(.52,'rgba(0,0,0,.97)');grad.addColorStop(1,'transparent');
  g.fillStyle=grad;g.fillRect(-41,-41,82,82);g.restore()
 }
 g.restore();
 ring(g,73,101,'{ yin: 0, yang: 1 }  =>  dao(1,2,3);  ',7.5,ink,.99,.02,600);
 for(let s of [-1,1]){
  g.save();g.translate(36*s,0);g.font='600 5.6px '+MONO;
  for(let j=1;j<36;j++){
   let a=PI*j/36;
   at(g,s<0?a+PI*.5:a-PI*.5,36,'0110:{}|'.charAt(j%8),s<0?ink:red,.96)
  }g.restore()
 }
 }));
 return {field,rim,catalog,fish,red,ink,earth};
}
function prepare(theme,data,immediate){
 if(ready.has(theme)) return true;
 if(immediate){
  // Reduced motion starts on the final plate, including on a cold visit.
  budget=Infinity;
  try{buildStack(theme,data)}finally{budget=0}
 }else warm(theme,data);
 return ready.has(theme);
}
function render(g,x,y,r,time,pal,state,alpha,phase,entry){
 const theme=pal.isNight?'night':'day';
 const stack=ready.get(theme);
 if(!stack)return null;
 const {field,rim,catalog,fish,red,ink,earth}=stack;
 const m=Math.max(0,Math.min(1,state.domainMorph||0));
 const life=reduce.matches?0:time, pulse=reduce.matches?0:Math.sin(PI*m);
 g.save();g.translate(x,y);g.scale(r/R,r/R);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
 function stamp(tex,a=0,k=1,op=1){
  if(!tex||op<.005)return;
  if(entry){
   const {scale,turn,opacity}=entry.layer(tex.r);
   k*=scale; a+=turn; op*=opacity;
   if(op<.005)return;
  }
  g.save();if(entry)entry.project(g,tex.r);g.globalAlpha=Math.min(1,op*alpha);g.rotate(a);let s=tex.r*k;g.drawImage(tex.c,-s,-s,s*2,s*2);g.restore();
 }
 stamp(field,phase.field,1+.075*pulse);
 stamp(rim,phase.rim,1+pulse*.035);
 function book(i,weight){
  if(weight<=.005)return;
  const b=catalog(i);
  stamp(b.outer,phase.outer,1+pulse*.024,weight);
  stamp(b.middle,phase.middle,1+pulse*.014,weight);
  stamp(b.trig,phase.trig,1-pulse*.012,weight);
  stamp(b.inner,phase.inner,1-pulse*.03,weight);
 }
 book(0,1-m);book(1,m);stamp(fish);
 // Moving red and ivory code fragments flare radially, never over the labels.
 if(!reduce.matches && (!entry || entry.motes>0)){
  for(let j=0;j<13;j++){
   const a=j*T/13+.19*life+.045*Math.cos(life+j),q=(j*.37+life*.32)%1;
   const v=Math.sin(PI*q)**2,rad=79+q*(118+38*pulse);
   g.font='600 6.8px '+MONO;
   for(let k=0;k<7;k++)at(g,a,rad+k*4,'01:=>{}'[k],k===6?ink:red,v*alpha*(entry?entry.motes:1)*(.045+.096*k)*(.48+.52*pulse),a-PI/2);
  }
 }
 if(pulse>.02){
  g.font='600 7px '+MONO;
  for(let j=0;j<64;j++){
   let a=T*j/64+m*.4,rr=77+m*118;
   for(let k=0;k<4;k++)at(g,a,rr+k*4,'0/1#'[k],j%4?red:ink,pulse*alpha*(.29+.11*k),a-PI/2);
  }
 }
 g.restore();return {x,y,r,tianchiR:r*.415,taijiR:r*.3735}
}
function palm(g,theme,data,hand,r,rs,opacity){
 // Reuse only the four engraved bands, with the palm's own radius and clock.
 if(!ready.has(theme)){
  budget=Infinity;
  try{buildStack(theme,data)}finally{budget=0}
 }
 const book=ready.get(theme).catalog(hand==='right'?1:0);
 for(const [tex,angle] of [[book.outer,rs.aOuter],[book.middle,rs.aOuter2],[book.trig,rs.aMid],[book.inner,rs.aInner]]){
  g.save();g.rotate(angle);g.globalAlpha=Math.min(1,opacity);
  const size=tex.r*r/164;
  g.drawImage(tex.c,-size,-size,2*size,2*size);g.restore();
 }
}
(window.ZQK ||= {}).MobileAsciiCompass = {render,prepare,palm};
})();
