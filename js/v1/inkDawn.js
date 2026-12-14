/* 算了 · 万象错页。Only the live home canvas and its own animation clock. */
(() => {
  'use strict';
  const root = document.documentElement, app = window.ZQK;
  if (!root.dataset.inkEntry) return;
  const portal = document.querySelector('#viewPortal.is-active');
  const bar = document.querySelector('.global-topbar');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phoneFrame = new URL(location.href).searchParams.get('phone') === '1';
  if (document.hidden || !app?.HandArtV1 || !app.MobileAsciiCompass || !portal || !bar || portal.inert ||
      document.body.dataset.viewport !== 'mobile' || reduce.matches) {
    delete root.dataset.inkEntry;
    return;
  }


  // 万象错页 | ATAN2(Y,X)
  // Score in seconds. One sixteenth on the 100 bpm escapement is 150 ms.
  const {PI,cos,sin,abs,pow,round,ceil,max,min,floor,exp,hypot,atan2}=Math,TAU=PI*2;
  const clamp=n=>min(1,max(0,n));
  const lerp=(a,b,t)=>a+(b-a)*t;
  const smooth=x=>x*x*x*(10+x*(6*x-15));
  const ease=(a,b,t)=>smooth(clamp((t-a)/(b-a)));
  const bell=(x,at,d)=>exp(-(((x-at)/d)**2));
  const roll=(t,a,b)=>ease(a,b,t)+.043*bell(t,b-.022,.068)-.045*bell(t,b+.063,.061);
  const mono=' Consolas,Menlo,"Courier New",monospace';
  const seeded=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  const TA='const yin = 1 - yang;  phase = atan2(y,x);  hex = (upper << 3) | lower;  return qi(t);  ';
  const TB='if (shi > 0) { act(); } else { wait(); }  let change = test(plan);  return solve(now);  ';
  const mark=';',serial=TA+TB,redIndex=217,redAngle=TAU*(redIndex-224)/224;
  const zeroPhase={rim:0,outer:0,middle:0,trig:0,inner:0,field:0,fish:0};
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  const rot=a=>atan2(sin(a),cos(a));
  function lab(g,x,y,txt,sz,col,op=1,wt=600){
    g.fillStyle=col;g.globalAlpha=clamp(op);g.font=wt+' '+sz+'px'+mono;
    g.textAlign='center';g.textBaseline='middle';g.fillText(txt,x,y);
  }
  let bank=null;
  function makeBank(night){
    const c=night?['#191715','#faf1db','#ff5b45','#a99279','#6c6056','#b84532']:
      ['#f3efe4','#211c19','#b7291b','#805b46','#a39980','#913124'];
    return {c,night,macro:new Map(),city:null,far:null,order:null,spool:null,texture:null};
  }
  // Punctuation is itself composed of smaller type. The vector silhouettes
  // are read only on a detached mask, never painted on the visible page.
  function block(ch,red=false){
    const key=ch+(red?'!':'.'),cache=bank.macro;
    if(cache.has(key))return cache.get(key);
    const clip=canvas(110,130),u=clip.getContext('2d',{willReadFrequently:true});
    const leading=ch===mark && red;
    if(leading){
      u.fill(new Path2D('M56 10 C68 10 76 18 76 28 C76 39 68 45 56 45 C44 45 36 39 36 28 C36 17 44 10 56 10 Z M56 58 C69 58 78 66 77 77 C75 99 56 114 34 121 L29 115 C43 105 51 97 53 88 C41 91 34 84 35 76 C35 66 44 58 56 58 Z'));
    }else{
      u.font='bold 132px '+mono;u.textAlign='center';u.textBaseline='middle';
      u.fillText(ch,55,62);
    }
    const n=clip.width,h=clip.height,mask=u.getImageData(0,0,n,h).data;
    const tile=canvas(n*4,h*4),g=tile.getContext('2d'),rng=seeded(730+ch.charCodeAt(0));
    const shade=bank.c[red?2:1],set=leading?';#%0|1:;;':ch+'#|;01:<>%='+ch;
    g.textAlign='center';g.textBaseline='middle';
    g.font='700 8.6px'+mono;
    for(let j=0;j<h;j+=2)for(let i=0;i<n;i++){
      const a=mask[(j*n+i)*4+3]/255;
      if(a<.045)continue;
      const k=(j*7+i*5+floor(rng()*4))%set.length;
      const q=1-.14*abs(cos(j*.58+i*.09))-.06*abs(sin(j*.22-i*.52));
      g.globalAlpha=a*q*(.88+.12*rng());g.fillStyle=shade;
      g.fillText(set[k],i*4+2,j*4+4);
      g.globalAlpha=a*(leading?.86:.46)*q;
      g.fillText(set[k],i*4+3.12,j*4+4.72);
      if(leading)g.fillText(set[k],i*4+1.21,j*4+5.47);
    }
    cache.set(key,tile);return tile;
  }
  function letter(g,ch,x,y,h,red=false,angle=0,op=1){
    const tile=block(ch,red),w=h*110/130;
    g.save();g.translate(x,y);g.rotate(angle);g.globalAlpha=clamp(op);
    g.drawImage(tile,-w/2,-h/2,w,h);
    if(ch===mark&&red&&h<115){
      g.globalAlpha*=1-ease(51,115,h);
      g.drawImage(tile,-w/2,-h/2,w,h);
    }
    g.restore();
  }
  function spool(){
    const rows=[];
    const lines=['][01] ><  [-1]  []  0101  001 000 1 01 111 001 >   [ ]',
      '{hex}   | 0 : 1 |  01 / 10 |  << 3 >>  / + :::  ',
      '==/ 0x16   % %   ::   01   << 03    ; ;  [<<]   ',
      '||=    >code:   1 [0]  0101    --::   - - / 0 /   '];
    for(let j=0;j<8;j++){
      const file=canvas(1800,240),p=file.getContext('2d');p.scale(2,2);
      const phrase=lines[j%4]+serial.substr(3*j,70);
      const clr=bank.c[j===5?5:1];
      const rand=seeded(j+2574);
      for(let y=5;y<118;y+=7.4){
        const h=6.9+.88*rand(),o=j%3===2?.46:.31;
        p.textAlign='left';p.textBaseline='middle';p.font='500 '+h+'px'+mono;
        for(let x=0;x<900;x+=42){
          p.fillStyle=rand()<.034?bank.c[2]:clr;
          p.globalAlpha=(.52+.46*rand())*o;
          const idx=floor(rand()*44);
          p.fillText(phrase.slice(idx,idx+floor(4+5*rand())),x,y);
        }
      }
      if(j%3!==1){
        const phrase2=['010/10[  ]{1}',']_|/; =>  <::','0xA1: .. / 0','+ [ 1 ] : :: '][j%4];
        for(let i=0;i<12;i++){
          const ch=phrase2[i%phrase2.length];
          if(ch===' ')continue;
          letter(p,ch,34+72*i,58,113,i===4&&j===2,0,.80);
        }
      }
      rows.push(file);
    }
    return rows;
  }
  function cross(g,x,y,sz,col,o){
    lab(g,x,y,'+',sz,col,o,400);
  }
  function marks(g,t,cam){
    const [paper,ink,red,earth]=bank.c;
    const dist=54,walk=.445*cam,ap=1-ease(2.08,3.02,t);
    for(let s of [-1,1]){
      let yy=s*316-41;
      for(let i=-7;i<=7;i++){
        const xx=(i*dist+walk*s)%340;
        lab(g,xx,yy,s<0?' .:|:.    +':' +  ..|..',8.1,ink,.59*ap);
        if((i+7)%3!==2)cross(g,xx+9,yy+14*s,8,red,.84*ap);
      }
      lab(g,s*124,yy-35*s,s<0?'0x D9  /  224':'II  :  0xB0',8.2,earth,.70*ap);
    }
  }
  // The same empty seat will be filled at register 217 on the live dial.
  function linePose(t){
    const zoom=1.23-.1*ease(.14,1.02,t)-.77*ease(1.18,2.89,t);
    const run=lerp(95,-41,ease(-.54,1.27,t))+63*ease(1.15,2.6,t);
    return {zoom,run,base:-11-45*ease(1.17,2.52,t)};
  }
  function track(g,t){
    const {zoom,run,base}=linePose(t);
    const pass=1-ease(2.83,3.44,t);
    if(pass<=0)return;
    const [paper,ink,red,earth]=bank.c;
    if(!bank.spool)bank.spool=spool();
    // Letterpress rows travel on two independent shuttles, far and near.
    for(let j=-10;j<=10;j++){
      if(!j)continue;
      const s=j%2?1:-1;
      const distance=abs(j);
      const rate=.72+.13*(distance%4);
      const release=roll(t,1.13+.093*distance,1.45+.093*distance);
      const fly=ease(2.02+.048*distance,2.93+.042*distance,t);
      const y=base+j*zoom*156;
      const x=run*rate+27*j+s*zoom*(18*t+release*109)+s*fly*641;
      const mag=zoom*(1+.1*(distance%3));
      if(abs(y)>610||fly>=1)continue;
      const sheet=bank.spool[(j+24)%8],span=900*mag;
      const origin=(x%span)-.5*span;
      for(let k=-1;k<=1;k++){
        g.globalAlpha=pass*(1-.36*fly)*(.94-.27*(distance%3===0));
        g.drawImage(sheet,origin+k*span,y-60*mag,span,120*mag);
      }
      const rail=y-65*mag;
      lab(g,s*139+run*.28,rail,(distance%2?'|+|  01  ':'-:-    00')+String(distance).padStart(2,'0'),8.3*mag,earth,pass*.6);
    }
    const drift=ease(2.04,2.82,t)*606;
    const str='= atan2(y,x);  hex';const punctuation=str.indexOf(mark);
    g.save();g.translate(run,base);g.scale(zoom,zoom);
    for(let i=0;i<str.length;i++){
      const d=i-punctuation,xx=d*130;
      if(!d||str[i]===' ')continue;
      const kick=roll(t,.76+.014*abs(d),1.03+.02*abs(d));
      const runOut=Math.sign(d)*(drift/zoom+kick*11);
      if(abs((xx+runOut)*zoom+run)>360)continue;
      letter(g,str[i],xx+runOut,-36,205,false,0,pass);
    }
    const mis=ease(.48,.84,t)*(1-ease(1.65,2.24,t));
    if(mis>.002){
      lab(g,0,46,'|        |',9.4,red,mis*.68);
      lab(g,0,54,'  - - -  ',8.8,red,mis*.84);
      lab(g,0,-10,'|    +    |',7,earth,mis*.66);
    }
    g.restore();marks(g,t,run);
  }


  // The detached stencil records the printing instructions for each
  // character, never a displayed vector illustration. R = density, G = red,
  // B = compartment (roof, beam, lattice, stipple).
  function* engraving(far){
    const W=912,H=520,baseline=480;const mask=canvas(W,H);
    const p=mask.getContext('2d',{willReadFrequently:true});p.translate(W*.5,baseline);
    const rand=seeded(far?6551:6102);
    function color(a,b=0,vermilion=false){return 'rgb('+a+','+(vermilion?229:0)+','+b+')'}
    function rect(x,y,w,h,k,b=0,r=false){
      p.fillStyle=color(k,b,r);p.fillRect(x,y,w,h);
    }
    function hair(path,w,k,b=0,r=false){
      p.strokeStyle=color(k,b,r);p.lineWidth=w;p.stroke(new Path2D(path));
    }
    function finial(x,y,h){
      rect(x-1.55,y-h,3.1,h+1,239,120);
      for(let i=0;i<4;i++)rect(x-(3.3+i*.72),y-h*.59+i*h*.143,6.6+i*1.44,2.6,209,50);
    }
    function roof(x,y,r,h,withRed){
      p.save();p.translate(x,y);
      for(let s of [-1,1]){
        p.save();p.scale(s,1);
        const edge='M0 '+(-h)+' C'+[r*.29,-h*.50,r*.75,10,r,(-h*.28)].join(' ');
        const body=edge+' Q'+[r*.84,6,r*.53,8].join(' ')+'L0 9Z';
        p.fillStyle=color(199,36);p.fill(new Path2D(body));
        hair(edge,3.6,252,79);hair('M0 6 Q'+[r*.67,9,r*.97,-h*.2].join(' '),2.85,255,82);
        for(let i=1;i<13;i++){
          const f=i/13,xx=r*f;
          const y0=-h*(1-f)**2.56-4*f*f;
          rect(xx,Math.min(3,y0+2),1.48,3-Math.min(3,y0+2),80,44);
        }
        hair('M'+[r*.68,2].join(' ')+' q'+[r*.21,-1,r*.32,-h*.36].join(' '),1.8,221,98);
        p.restore();
      }
      rect(-r*.67,7,r*1.34,3.5,255,80,withRed);
      rect(-r*.76,11,r*1.52,2.6,219,71);
      for(let i=-9;i<=9;i++)rect(r*i*.073-1.2,8,2.4,5.5,211,88);
      p.restore();
    }
    function gallery(x,base,w,h,lamp){
      const top=base-h;
      rect(x-w*.5,top,w,h,122,101);
      for(let i=-4;i<=4;i++){
        const xx=x+i*w*.108;
        rect(xx-w*.044,top+4,w*.089,h*.69,0);
        if(lamp&&i%2===0)rect(xx-w*.037,top+5,w*.073,h*.62,206,145,true);
        for(let k=-1;k<=1;k++)rect(xx+k*w*.027-.48,top+4,1,h*.68,193,137);
      }
      for(let k=-5;k<=5;k++)rect(x+w*.108*k-1.45,top,2.9,h+4,234,137,k%5===0);
      rect(x-w*.61,base-9,w*1.22,2,221,80);
      rect(x-w*.69,base-4,w*1.38,4.1,240,60);
      for(let i=-10;i<=10;i++)rect(x+w*.061*i-.6,base-11,1.3,11,194,138);
    }
    function tower(x,y,z){
      p.save();p.translate(x,y);p.scale(z,z);
      rect(-83,-18,166,17,194,209);
      for(let j=0;j<5;j++)rect(-89+j*2,-j*3-3,178-j*4,1.5,79,74);
      gallery(0,-17,126,55,true);
      roof(0,-84,112,47,true);
      gallery(0,-101,101,46,true);
      roof(0,-159,93,38,false);
      gallery(0,-173,80,41,true);
      roof(0,-226,73,34,true);
      gallery(0,-239,55,38,false);
      roof(0,-286,54,57,false);
      finial(0,-338,41);
      for(let s of [-1,1]){
        for(const [x,y] of [[95,-83],[79,-158],[61,-224],[44,-285]]){
          rect(s*x-.55,y,1.35,16,151,111);
          rect(s*x-1.9,y+15,4,5.5,193,141,true);
          rect(s*x-.5,y+20,1,6.3,132,105);
        }
      }
      p.restore();
    }
    if(far){
      for(let j=0;j<3;j++){
        for(let x=-456;x<456;x++){
          const y=-(114-j*28+66*cos(x*.017+j*2)+19*sin(x*.066+j)+21*cos(x*.033));
          rect(x,y+rand()*5,1,210,44+j*15,193);
        }
      }
      for(let x=-445;x<446;x+=26+30*rand()){
        const h=25+70*rand(),w=21+40*rand();
        gallery(x,-10,w,h*.59,false);roof(x,-10-.59*h,w*.86,h*.36,false);
      }
      tower(239,-2,.49);tower(-208,3,.61);
      for(let j=0;j<72;j++){
        const y=-130-rand()*242,x=rand()*W-W/2;
        if(abs(x)<114&&j%3)continue;
        rect(x,y,16+rand()*92,1+rand()*3,65,84);
      }
    }else{
      for(let i=-4;i<6;i++){
        const x=i*61-213,h=30+rand()*58;
        if(x>4)break;
        gallery(x,-3,58,h,true);roof(x,-h-13,49,27,true);
      }
      tower(-36,-11,1);
      // Stone causeway with a negative-space arch and a relief opening.
      const arch='M15 0 L15 -13 Q128 -125 270 -16 L339 -10 L339 0Z';
      p.fillStyle=color(207,209);p.fill(new Path2D(arch));
      for(const [x,y,r] of [[147,2,50],[65,3,18],[225,2,16]]){
        p.beginPath();p.arc(x,y,r,PI,TAU);p.fillStyle=color(0);p.fill();
        p.beginPath();p.arc(x,y,r+2,PI,TAU);p.strokeStyle=color(249,32);p.lineWidth=3.1;p.stroke();
        for(let i=0;i<=20;i++){
          const a=i*PI/20,mu=r+3,b=mu+6;
          hair('M'+[x-cos(a)*mu,y-sin(a)*mu].join(' ')+' L'+[x-cos(a)*b,y-sin(a)*b].join(' '),1.2,98,56);
        }
      }
      hair('M13 -22 Q128 -137 272 -25',3.4,238,34);
      for(let j=0;j<20;j++){
        const t=j/19,v=1-t,x=13*v*v+256*v*t+272*t*t,y=-22*v*v-274*v*t-25*t*t;
        rect(x-1.35,y-4,2.7,16.3,224,100);
      }
      gallery(300,-16,42,56,true);roof(300,-84,45,33,true);finial(300,-114,27);
      for(let i=0;i<3;i++){
        const x=348+50*i;
        gallery(x,-5,43,42+i*12,1);roof(x,-59-i*12,46,27);
      }
      rect(-452,-2,900,2.6,148,66);
      // Mooring lines and a low junk sail.
      hair('M-225 -20 l51 0 -9 10 -34 0 Z',2.3,216,65);
      rect(-203,-68,2,51,216,148);
      p.fillStyle=color(166,180);p.fill(new Path2D('M-201 -66 L-182 -25 L-201 -25 Z'));
    }
    const pixels=p.getImageData(0,0,W,H).data;
    const page=canvas(W*2,H*2),g=page.getContext('2d');g.scale(2,2);
    g.textAlign='center';g.textBaseline='middle';
    const pitch=far?3.14:2.00,lead=far?4.45:2.84;
    g.font=(far?'600 5.25px':'700 4.16px')+mono;
    const idx=(x,y)=>4*(floor(y)*W+floor(x));
    for(let j=0;j*lead<baseline+3;j++){
      if(j%11===0)yield null;
      const y=j*lead+lead*.5;
      for(let i=0;i*pitch<W;i++){
        const x=i*pitch+pitch*.5;
        if(x>=W)continue;
        const off=idx(x,y),level=pixels[off],red=pixels[off+1]>94,kind=pixels[off+2];
        if(!level||level<62&&rand()>.28)continue;
        const pageKind=kind<57?'/#^7\\//%7-':kind<102?'_=--#=<+-+':kind<169?'1|I|:|H[]|':kind<202?'.:.,0//,::_':'.01x=#v/:';
        const symbol=pageKind[(i*3+j*5+floor(rand()*4))%pageKind.length];
        const op=(.25+level/330)*(.72+.28*rand());
        g.fillStyle=bank.c[red?2:kind>170&&level<131?3:1];
        g.globalAlpha=clamp(op*(far?.60:1.14));g.fillText(symbol,x,y);
        if(!far&&level>162){
          g.globalAlpha=op*.50;g.fillText(symbol,x+.26,y+.31);
        }
      }
    }
    return {page,W,H,baseline};
  }
  function warmPage(t,key,far){
    if(bank[key]||t>=7.97)return;
    const job=key+'Job';
    if(!bank[job])bank[job]=engraving(far);
    let step;
    do{step=bank[job].next()}while(!step.done&&t>=2.04);
    if(step.done){bank[key]=step.value;bank[job]=null}
  }
  function scrollPose(t,far=false){
    const first=ease(2.56,4.37,t),second=ease(4.16,6.17,t);
    const x=(-116+183*first-158*second)*(far?.40:1);
    const y=91+47*first-141*second;
    const k=far?.80:1.13-.164*first+.057*second;
    return {x,y,k};
  }
  function city(g,t,far=false){
    if(t<=2.04||t>7.97)return;
    const plate=far?bank.far:bank.city;
    const {x,y,k}=scrollPose(t,far), {page,W,H,baseline}=plate;
    const [paper,ink,red,earth]=bank.c;
    g.save();g.translate(x,y);g.scale(k,k);
    const span=far?18:12;
    const N=ceil(baseline/span);
    for(let j=0;j<N;j++){
      const y0=j*span,off=(N-j)*.018;
      const sign=j%2?1:-1;
      const seed=abs(sin(j*14.11));
      const first=2.16+.91*seed+.13*(far?1:0);
      const start=first+.06*cos(j*.43);
      const final=6.42+.61*seed-.12*(far?1:0);
      const motion=1-ease(start,start+.66,t);
      const release=ease(final,final+.736,t);
      const d=motion+release;
      if(d>.999)continue;
      const nudge=sign*(590*d-3.6*bell(t,start+.62,.049)+2.7*bell(t,final+.08,.061));
      const x0=-W*.5+nudge;
      const height=min(span,baseline-y0);
      g.globalAlpha=1;
      g.drawImage(page,0,y0*2,W*2,height*2,x0,y0-baseline,W,height+.1);
    }
    // Each one-line reflection is a genuine reflected row of the typeset city.
    for(let row=0;row<(far?44:96);row++){
      const h=row*3.76,deep=h/360,ref=2.1+h*(.94+.13*sin(row*.42-t*2.7));
      const start=3.12+.0050*row+.31*cos(row*.74);
      const end=6.42+.006*row+.21*cos(row*.60);
      const rollIn=1-ease(start,start+.61,t);
      const rollOut=ease(end,end+.68,t);
      if(rollIn+rollOut>.9999||ref>baseline)continue;
      const slip=(1+13*deep)*(sin(row*.61-t*1.88)+.43*sin(row*1.07-t*2.60));
      const sway=33*sin(row*4.67)*(deep+.12)+slip+((row%2)?-1:1)*610*(rollOut+rollIn);
      g.globalAlpha=(far?.36:.68)*pow(1-deep,1.16)*(.27+.7*abs(cos(row*.76+t*1.2)));
      g.drawImage(page,0,(baseline-ref)*2,W*2,5.5,-W/2+sway,h+2,W,2.95);
    }
    g.restore();
    if(far)return;
    const alive=ease(3.32,3.91,t)*(1-ease(6.35,7.28,t));
    for(let j=0;j<39;j++){
      const xx=(j*137%478)-239+8*sin(j+t*1.5);
      const yy=y+(j*71)%270;
      if(!alive)break;
      lab(g,xx,yy,j%3?'__   _  -':'  ...~~--    ',5.3+j%5,j%6?earth:red,alive*(.18+.15*cos(j*.4-2*t)));
    }
  }


  // Type inventory. Read the already-printed native sheets using the
  // compass's public renderer and a private, one-pixel staging context.
  // No mutation of the renderer, its source sheets or the hero canvas.
  function cases(phase){
    const original=new Map(),staging=canvas(1,1).getContext('2d');let current=0;
    const take={motes:0,layer:()=>({scale:1,turn:0,opacity:1}),project:(p,r)=>{current=r}};
    staging.drawImage=source=>original.set(current,source);
    const ok=app.MobileAsciiCompass.render(staging,0,0,180,0,{isNight:bank.night},{domainMorph:0},1,zeroPhase,take);
    delete staging.drawImage;
    if(!ok||original.size!==7||serial[redIndex%serial.length]!==mark)return null;
    // One native JavaScript statement terminator, its original coordinate and its printed neighbours.
    const D=2.5,atlas=canvas(2048,2048),g=atlas.getContext('2d');
    let px=2,py=2,mh=0;
    const packets=[],parts=[],field=[],active=new Map();
    let pivot,slot;
    function crop(x,y,w,h,a,raw,r,start,end){
      const ww=2*ceil(w*D*.5+2),hh=2*ceil(h*D*.5+2);
      if(px+ww>=atlas.width){px=2;py+=mh+4;mh=0}
      if(py+hh>atlas.height)throw new Error('type inventory');
      const ix=px+ww/2,iy=py+hh/2;
      g.save();g.translate(ix,iy);g.scale(D,D);g.rotate(-a);g.translate(-x,-y);
      g.beginPath();
      if(r===81)g.rect(x-w/2-.075,y-h/2-.075,w+.15,h+.15);
      else{
        g.moveTo(0,0);g.arc(0,0,r+.3,start,end);g.closePath();
      }
      g.clip();
      g.drawImage(raw,-r,-r,r*2,r*2);g.restore();
      const item={px,py,w:ww,h:hh};
      px+=ww+4;mh=max(mh,hh);
      return item;
    }
    // 170 type blocks form a 10 x 17 page. Native orientations and ink
    // are preserved; the field compartments arrive from beyond its edges.
    const groups=[
      [270,'field',56,225,93,.017,10.975],
      [192,'rim',40,176,36,redAngle,10.14],
      [170,'outer',28,155,33,0,10.33],
      [146,'middle',32,133,30,.016,10.49],
      [127,'trig',24,110,38,0,10.64],
      [101,'inner',21,87,31,-.016,10.77],
      [81,'fish',25,0,0,0,10.90]
    ];
    for(const [r,key,n,d,depth,bias,dock] of groups){
      const raw=original.get(r),pitch=TAU/n;
      const bucket={r,key,dock,list:[]};active.set(r,dock);
      for(let j=0;j<n;j++){
        const a=r===81?0:rot(j*pitch+bias);
        const x=r===81?(j%5-2)*32.4:d*sin(a);
        const y=r===81?(floor(j/5)-2)*32.4:-d*cos(a);
        const w=r===81?32.4:2*r*sin(pitch*.5)+2,h=r===81?32.4:depth;
        const stamp=crop(x,y,w,h,a,raw,r,a-PI/2-pitch*.5-.00039,a-PI/2+pitch*.5+.00039);
        const θ=a+(phase[key]||0);
        const cel={a,d,key,r,x,y,j,stamp,dock,angle:θ,xx:r===81?x:d*sin(θ),yy:r===81?y:-d*cos(θ)};
        if(key==='rim'&&j===0){
          pivot=cel;slot=canvas(12,21);
          const tx=stamp.px+stamp.w/2-6,ty=stamp.py+stamp.h/2-10;
          slot.getContext('2d').drawImage(atlas,tx,ty,12,21,0,0,12,21);
          g.clearRect(tx,ty,12,21);
        }
        bucket.list.push(cel);
        if(key==='field')field.push(cel);else parts.push(cel);
      }
      packets.push(bucket);
    }
    if(parts.length!==170||!pivot)throw new Error('type count');
    parts.sort((a,b)=>a.yy-b.yy||a.xx-b.xx);
    for(let row=0;row<17;row++){
      const line=parts.slice(10*row,10*row+10).sort((a,b)=>a.xx-b.xx);
      line.forEach((v,col)=>{
        const m=abs(col-4.5)/4.5,f=(row*.53+col*.367)%1;
        v.row=row;v.col=col;v.gx=(col-4.5)*35.55;v.gy=(row-8)*32.55;
        v.approach=6.18+.048*abs(row-8)+.09*m+.17*f;
        v.arrive=7.92+.026*(row%5)+.16*f+.091*m;
        v.start=8.20+.026*abs(row-7)+.157*f+.09*m;
        v.end=v.dock-.13-.123*(1-m)-.053*f;
        v.twist=(col%2?-1:1)*(.32+.163*f);
      });
    }
    return {atlas,packets,parts,field,pivot,slot,active};
  }
  function seat(p,t,phase){
    const phi=phase[p.key]||0;
    if(p.key==='field'){
      const a=p.a+phi;
      const s=1-ease(9.21+(p.j%7)*.073,10.74+(p.j%3)*.046,t);
      const d=p.d+447*s;
      return {x:d*sin(a),y:-d*cos(a),a,scale:1};
    }
    const tx=p.r===81?p.x:p.d*sin(p.a+phi);
    const ty=p.r===81?p.y:-p.d*cos(p.a+phi);
    if(t>=p.end)return {x:tx,y:ty,a:p.a+phi,scale:1};
    const s=p.row%2?-1:1;
    const f=ease(p.start,p.end,t);
    const q=1-f,curve=sin(PI*f);
    const shift=(1-ease(p.approach,p.approach+.79,t))*645;
    const lag=1-ease(p.arrive-.31,p.arrive,t);
    const hop=bell(t,p.arrive-.081,.055)-.48*bell(t,p.arrive+.024,.056);
    const skew=s*(18+11*sin(2.04*p.row))*lag;
    const move=s*(shift+hop*4.05)+skew;
    const gx=p.gx+move;
    const gy=p.gy+lag*(floor(p.col/2)%2?-5:5);
    const dx=tx-gx,dy=ty-gy;
    const swift=curve*(1-f)*.45;
    const a=rot(p.angle)+rot(p.a+phi-p.angle);
    return {x:gx+dx*f-dy*swift,y:gy+dy*f+dx*swift,a:a*f+p.twist*curve*.54,
      scale:.88+.12*f+.019*curve};
  }
  // Every half-row is printed in full opacity. Once all blocks on one
  // register are in the exact native pose, retire that block set atomically.
  // No dissolve, replacement photograph or redrawn compass.
  function setType(g,t,phase){
    if(t<6.08||t>=10.975)return;
    const inventory=bank.order;
    if(!inventory)return;
    const {atlas,packets,pivot,slot}=inventory;
    const m=g.getTransform(),k=m.a,cx=m.e,cy=m.f;
    const right=g.canvas.width/(2*k)+63,bottom=g.canvas.height/(2*k)+79;
    g.save();g.globalAlpha=1;
    for(const packet of packets){
      if(t>=packet.dock)continue;
      for(const cel of packet.list){
        const pose=seat(cel,t,phase);
        if(abs(pose.x)>right||abs(pose.y)>bottom)continue;
        const {a,scale}=pose;
        const co=cos(a)*k*scale,si=sin(a)*k*scale;
        g.setTransform(co,si,-si,co,cx+pose.x*k,cy+pose.y*k);
        const q=cel.stamp;
        g.drawImage(atlas,q.px,q.py,q.w,q.h,-q.w/5,-q.h/5,q.w/2.5,q.h/2.5);
        if(cel===pivot&&t>=7.845)g.drawImage(slot,-2.4,-4,4.8,8.4);
      }
    }
    g.restore();
  }
  function guides(g,t){
    if(t<6.7||t>9.62)return;
    const [paper,ink,red,earth]=bank.c;
    const y0=304,level=ease(6.7,7.41,t);
    for(let j=-8;j<=8;j++){
      const gate=ease(8.19+.042*abs(j),9.1+.04*abs(j),t);
      const x=186+113*gate;
      const y=j*32.55;
      const ruler=level*(1-ease(7.96+.018*abs(j),8.66+.018*abs(j),t));
      if(ruler>.002)for(let i=-4;i<=4;i++){
        const dx=35.55*i+(j%2?-1:1)*gate*93;
        lab(g,dx,y+16.275,i%2?'.':'+',5.6,i===0&&j%4===0?red:ink,ruler*(i%2?.34:.25),400);
      }
      lab(g,-x,y,(j<0?'0':'1')+abs(j),7.1,earth,level*.793);
      lab(g,x,y,j%4?':':'*',8.1,j%4?earth:red,level*.86);
    }
    const gate=ease(8.24,9.46,t);
    for(let s of [-1,1]){
      const y=s*(y0+270*gate);
      lab(g,0,y,'+ . . . . : . . . . + . . . . : . . . . + . . . . : . . . . + . . . . : . . . . +',6.7,ink,level*.51);
      lab(g,-131*s,y+22*s,s<0?'0xD9  /  224':'[ 01 : 10 ]',9.1,s<0?red:ink,level*.86);
      lab(g,134*s,y+22*s,s<0?'*    +    *':'<< 03   >>',8.0,ink,level*.62);
    }
  }
  const home={t:0,motes:0,layer(r){
    const locked=bank.order.active.get(r);
    return {turn:0,scale:1,opacity:this.t>=locked?1:0};
  },project(){}};


  function errant(t,phase){
    const {zoom,run,base}=linePose(t);
    const trip=roll(t,.496,.91);
    const x0=run+6*trip+24*bell(t,1.06,.22),
          y0=base-3-35*bell(t,.545,.117)+139*trip+10*bell(t,.953,.058);
    const homeHeight=171*zoom;
    const {x,y,k}=scrollPose(t);
    const catchLantern=ease(1.69,3.70,t);
    const point=ease(4.60,5.555,t);
    const air=ease(5.93,7.20,t);
    let px=lerp(x0,x+65*k,catchLantern);
    let py=lerp(y0,y-68*k,catchLantern);
    const hook=bell(t,2.61,.56);
    px-=119*hook;py-=115*hook;
    px=lerp(px,x+147*k,point)+11*sin(point*PI);
    py=lerp(py,y+7,point)-13*sin(PI*point)+7*bell(t,5.55,.055);
    let h=lerp(homeHeight,51,catchLantern)-8*point;
    let turn=-.05-.24*trip+.39*bell(t,1.12,.28)+.24*catchLantern+.109*sin(t*5)*catchLantern;
    if(t>5.93&&bank.order){
      const pivot=bank.order.pivot;
      const stem=seat(pivot,t,phase);
      const u=ease(7.20,7.84,t),s=sin(air*PI);
      px=lerp(px,pivot.gx+18,air)-133*s;
      py=lerp(py,pivot.gy-55,air)+95*s;
      px=lerp(px,stem.x,u);py=lerp(py,stem.y,u);
      h=lerp(h+58*s,5.6,u);
      turn=lerp(turn+1.14*s,stem.a,u);
    }
    return {x:px,y:py,a:turn,h};
  }
  function semicolon(g,t,phase){
    if(t>=7.845)return;
    const pos=errant(t,phase);
    const [paper,ink,red,earth]=bank.c;
    const {x,y,k}=scrollPose(t);
    const cord=ease(3.42,3.79,t)*(1-ease(4.57,4.96,t));
    if(cord>.001){
      for(let j=0;j<4;j++)
        lab(g,x+65*k,y-(108-4.1*j)*k,'|:|:'[j],5,red,.90*cord);
      lab(g,pos.x-1,pos.y-pos.h*.435,'-_=',7,red,.91*cord);
    }
    const reflection=ease(3.68,4.22,t)*(1-ease(6.28,6.89,t));
    if(reflection>.001){
      const mirror=block(mark,true);
      g.save();g.translate(pos.x,2*y-pos.y+10);g.rotate(-pos.a);
      for(let j=0;j<11;j++){
        const step=pos.h/11;
        g.globalAlpha=reflection*(.35+.26*sin(t*5.4+j));
        g.drawImage(mirror,0,(10-j)*mirror.height/11,mirror.width,mirror.height/11,
          -.42*pos.h+(j*.58+2)*sin(t*5.2-j),j*step-pos.h*.5,pos.h*.84,step*.83);
      }
      g.restore();
    }
    if(t>5.43&&t<6.76){
      const u=ease(5.43,6.76,t),a=1-ease(5.8,6.72,t);
      const s=errant(5.55,phase);
      for(let j=0;j<3;j++){
        const q=clamp(u*1.61-j*.19);
        if(q<=0)continue;
        const r=11+q*106;
        for(let i=0;i<24;i++){
          const an=TAU*i/24;
          lab(g,s.x+r*cos(an),s.y+(.123*r+1)*sin(an)+j*4.8,'~:_-;'[(i+j*5)%5],5.6+(i%4),j===0?red:earth,a*(1-q*.48));
        }
      }
    }
    const wind=bell(t,.8,.22)+bell(t,2.58,.50)+bell(t,6.55,.44);
    if(wind>.1){
      for(let i=4;i>=1;i--){
        const old=errant(max(0,t-.041*i),phase);
        lab(g,old.x,old.y,mark,9+wind*(4-i)*4.6,red,wind*(.68-.113*i));
      }
    }
    if(t>.78&&t<1.38){
      const k=ease(.78,1.38,t);
      for(let i=0;i<9;i++){
        const a=PI*(.13+.093*i);
        lab(g,pos.x+(.76-k*.18)*cos(a)*125*k,pos.y+51-58*k*sin(a),'.:|;_+'[i%6],8+7*k,red,(1-k)*.80);
      }
    }
    if(t>7.16&&t<7.99&&bank.order){
      const u=ease(7.19,7.91,t),s=seat(bank.order.pivot,t,phase),ox=21-10*u;
      lab(g,s.x-ox,s.y,'[',19-9*u,red,1-u);
      lab(g,s.x+ox,s.y,']',19-9*u,red,1-u);
    }
    letter(g,mark,pos.x,pos.y,pos.h,true,pos.a);
  }
  function texture(){
    const a=canvas(512,512),p=a.getContext('2d'),rand=seeded(60916);
    p.scale(2,2);
    for(let j=0;j<1687;j++){
      const k=rand();
      lab(p,rand()*256,rand()*256,k>.87?':':k>.57?'–':'.',1.5+2.2*rand(),bank.c[j%47===0?2:1],.035+rand()*.098,400);
    }
    return a;
  }
  function performancePage(g,x,y,r,t,mode,phase,plate){
    if(t>=11.60){plate(null);return}
    const night=mode==='night';
    if(!bank||bank.night!==night)bank=makeBank(night);
    if(!bank.order&&t>=1.22)bank.order=cases(phase);
    if(t>=6.1&&!bank.order)throw new Error('native type inventory unavailable');
    if(!bank.texture)bank.texture=texture();
    if(t>=.07)warmPage(t,'far',true);
    if(t>=.73)warmPage(t,'city',false);
    if(t>3.55){bank.spool=null;bank.macro.forEach((_,key)=>{if(key!==mark+'!')bank.macro.delete(key)})}
    if(t>7.98){bank.city=null;bank.far=null;bank.macro.clear()}
    const ground=1-ease(7.55,10.60,t);
    if(ground>0){
      g.save();g.fillStyle=bank.c[0];g.globalAlpha=ground;
      g.fillRect(0,0,g.canvas.width,g.canvas.height);
      g.translate(x,y);g.scale(r/360,r/360);
      g.fillStyle=g.createPattern(bank.texture,'repeat');g.globalAlpha=ground;
      g.fillRect(-670,-1380,1340,2760);g.restore();
    }
    if(t>=10.14){
      home.t=t;home.motes=ease(10.83,11.60,t);plate(home);
    }
    if(t>=10.975)return;
    g.save();
    try{
      g.translate(x,y);g.scale(r/180,r/180);
      city(g,t,true);city(g,t,false);
      if(t<3.5)track(g,t);
      guides(g,t);setType(g,t,phase);semicolon(g,t,phase);
    }finally{g.restore()}
  }

  const skip=document.createElement('button');
  skip.type='button';skip.id='inkEntrySkip';skip.textContent='跳过';
  const extra=document.createElement('style');
  extra.textContent='html[data-ink-entry] #handCanvasWrap::after{opacity:var(--ink-entry-ui,0)!important}html[data-ink-entry] #inkEntrySkip{background:none;color:var(--ink-entry-ink,#5b4032);text-shadow:0 1px 4px rgba(255,255,255,.6)}';
  document.head.append(extra);
  const wasInert=bar.inert;
  let start=null, active=true, timer;

  let music=null, attempt=0, hasEnded=false;
  function stopMusic() {
    hasEnded=true;attempt++;
    if(music){music.pause();music.removeAttribute('src');music.load();music=null;}
    document.removeEventListener('pointerdown',onSoundGesture,true);
    document.removeEventListener('visibilitychange',onAudioVisibility);
    window.removeEventListener('pagehide',stopMusic);
  }
  function onAudioVisibility(){if(document.hidden)stopMusic();}
  function beginMusic() {
    if(hasEnded || !app.Sound?.isEnabled?.() || start===null || document.hidden) return;
    if(!music){
      music=new Audio(new URL('assets/intro/wanxiang-cuoye.m4a',document.baseURI));
      music.preload='auto';
      music.addEventListener('ended',stopMusic,{once:true});
      music.addEventListener('error',stopMusic,{once:true});
    }
    if(!music.paused)return;
    const elapsed=Math.max(0,performance.now()/1000-start),current=++attempt;
    const sync=()=>{if(music && current===attempt && Number.isFinite(music.duration) && elapsed<music.duration)music.currentTime=elapsed;};
    if(music.readyState>0)sync();else music.addEventListener('loadedmetadata',sync,{once:true});
    music.play().then(()=>document.removeEventListener('pointerdown',onSoundGesture,true)).catch(()=>{});
  }
  function onSoundGesture(e){
    if(e.isTrusted && !e.target?.closest?.('#inkEntrySkip'))beginMusic();
  }

  function end(keepMusic=false){
    if(!active)return;
    active=false;
    document.removeEventListener('pointerdown',onSoundGesture,true);
    if(keepMusic!==true || !music || music.paused)stopMusic();
    bank=null;extra.remove();
    clearTimeout(timer);
    portal.inert=false;bar.inert=wasInert;skip.remove();
    delete root.dataset.inkEntry;
    root.style.removeProperty('--ink-entry-ui');
    if (app.InkDawn?.paint === paint) delete app.InkDawn;
    document.removeEventListener('keydown',onKey,true);
    document.removeEventListener('visibilitychange',onVisibility);
    window.removeEventListener('resize',onResize);
    window.removeEventListener('pagehide',end);
    reduce.removeEventListener?.('change',end);
  }
  function skipToPlate(){
    end();
    // One last integration call on the application's own next frame. The UI is
    // interactive immediately; no private RAF or synthetic click is dispatched.
    app.InkDawn = {
      finishWarmup(){return true;},
      paint(){delete app.InkDawn; return false;}
    };
  }
  function onVisibility(){ if(document.hidden)end(); }
  function onKey(e){ if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();skipToPlate();} }
  function onResize(){ if(!phoneFrame && (innerWidth>680 || innerWidth>innerHeight))end(); }
  function paint(g,x,y,r,time,mode,phase,plate){
    if(!active||reduce.matches||!portal.classList.contains('is-active')||portal.classList.contains('has-floating-sheet')){end();return false}
    if(start===null){start=time;root.dataset.inkEntry='playing';beginMusic();}
    const t=time-start;
    if(t>=12.8){end(true);return false}
    try{
      performancePage(g,x,y,r,t,mode,phase,plate);
      if(t>11.6)root.style.setProperty('--ink-entry-ui',ease(11.6,12.7,t).toFixed(4));
      if(t>10.47)skip.style.opacity=1-ease(10.47,11.37,t);
      return true;
    }catch(e){console.warn('[InkDawn] original plate fallback',e);end();return false}
  }
  document.addEventListener('pointerdown',onSoundGesture,true);
  document.addEventListener('visibilitychange',onAudioVisibility);
  window.addEventListener('pagehide',stopMusic);
  skip.addEventListener('click',skipToPlate);
  document.addEventListener('keydown',onKey,true);
  document.addEventListener('visibilitychange',onVisibility);
  window.addEventListener('resize',onResize);
  window.addEventListener('pagehide',end);
  reduce.addEventListener?.('change',end);
  timer=setTimeout(end,17400);
  app.InkDawn={paint, finishWarmup:time=>true};
  document.querySelector('#appStage').append(skip);
  bar.inert=portal.inert=true;
  try{sessionStorage.setItem('zqk.register.entered','1');}catch{}
})();
