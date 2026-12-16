/* 观面相法 · 八葵水镜。器身、镜心、悬绦静止，只有十二支字轮自转。 */
(function (root) {
  'use strict';
  const ZQK = root.ZQK = root.ZQK || {};
  const instances=new WeakMap(), TAU=2*Math.PI;
  const names='子丑寅卯辰巳午未申酉戌亥';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const day={
    paper:'#eee5d3',wash:'#eee6d5',line:'#26221e',fine:'#58483a',
    inlay:'#675548',teal:'#877461',edge:'#b6893e',rim:'#d6be96',
    patina:'#94816a',dark:'#483a2c',red:'#ad4238',redLow:'#6c2e28',
    light:'#faf6ec',flame:'#ce6e58',knot:'#ad4238',jade:'#8b8675'
  };
  const night={
    paper:'#202736',wash:'#333a48',line:'#f0e4c8',fine:'#dec79c',
    inlay:'#9d8c73',teal:'#6c7788',edge:'#a48755',rim:'#e6c27a',
    patina:'#4a4953',dark:'#181b27',red:'#ee584a',redLow:'#872b2c',
    light:'#f5e9d1',flame:'#ec715d',knot:'#ab3732',jade:'#79889c'
  };
  const lobes=a=>Math.pow(.5-.5*Math.cos(8*a+Math.PI),1.5);
  function rng(seed) { return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296); }
  function surface(n){
    const can=document.createElement('canvas');can.width=can.height=n;
    const c=can.getContext('2d');c.scale(n/1000,n/1000);c.translate(500,500);
    c.lineCap='round';c.lineJoin='round';return c;
  }
  function stroke(c,path,color,w=1,opacity=1,fill=''){
    c.globalAlpha=opacity;
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke(p)}
    c.globalAlpha=1;
  }
  function ring(c,x,y,r,color,w=1,opacity=1,fill=''){
    c.beginPath();c.arc(x,y,r,0,TAU);c.globalAlpha=opacity;
    if(fill){c.fillStyle=fill;c.fill()}
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
    c.globalAlpha=1;
  }
  function texturing(c,p,rnd,count){
    const dust=new Path2D(),gleam=new Path2D();
    for(let i=0;i<count;i++){
      const a=rnd()*TAU, r=200+300*rnd(),x=r*Math.sin(a),y=r*Math.cos(a);
      const b=rnd()*2.9,w=rnd()**2*2+.12;
      const ink=i&1?dust:gleam; ink.moveTo(x,y);ink.lineTo(x+w,y+b*.55);
    }
    c.lineWidth=.8;c.globalAlpha=.28;c.strokeStyle=p.line;c.stroke(dust);c.strokeStyle=p.light;c.stroke(gleam);c.globalAlpha=1;
  }
  /* The pressed contours on each of eight shell leaves follow the actual raised
     scallops. Small broken lines share the sketch density of the Liuyao shell. */
  function carving(c,p){
    const rnd=rng(29136); c.fillStyle=p.wash;c.fillRect(-500,-500,1000,1000);
    function contour(rad,amp,color,width,opacity=1,n=640,rough=.35){
      c.beginPath();for(let i=0;i<=n;i++){
        const a=TAU*i/n,r=rad+amp*lobes(a)+(rnd()-.5)*rough;
        c.lineTo(Math.sin(a)*r,-Math.cos(a)*r);
      }
      c.closePath();c.lineWidth=width;c.strokeStyle=color;c.globalAlpha=opacity;c.stroke();c.globalAlpha=1;
    }
    contour(457,34,p.edge,17);contour(461,34,p.line,2);contour(454,34,p.light,1.5);
    contour(449,34,p.line,2.1);contour(444,34,p.line,1.15,.68);
    contour(432,32,p.ink||p.fine,1,.62);contour(435,32,p.line,1.3,.75);
    for(let i=0;i<1080;i++){
      const a=TAU*rnd(),r=445+34*lobes(a);
      c.save();c.rotate(a);c.globalAlpha=.28+rnd()*.36;c.strokeStyle=p.fine;c.lineWidth=.37+rnd()*.7;
      c.beginPath();c.moveTo(0,-r+7);c.lineTo(.6+rnd()*3.2,-r+9+rnd()**2*18);c.stroke();c.restore();
    }
    for(let j=0;j<8;j++){
      c.save();c.rotate(j*TAU/8);
      /* Double-line ruyi heads, petal veins, broken parallel engraving. */
      for(let dir of [-1,1]){
        c.save(); c.scale(dir,1);
        stroke(c,'M0 -391 C42 -393 65 -380 101 -381 Q123 -382 151 -366 C148 -384 142 -408 111 -431 C89 -446 62 -460 0 -461',p.line,1.6,.8,p.paper);
        stroke(c,'M0 -396 Q34 -400 74 -388 Q117 -385 142 -374 Q129 -414 107 -421 Q65 -448 0 -457',p.fine,.85,.86);
        for(let i=0;i<57;i++){
          const t=rnd(),x=142*t,y=392-23*t*t;
          stroke(c,'M'+x+' -'+(y+3+rnd()*2)+' l'+(-rnd()*6)+' -'+(3+rnd()**2*11),p.line,.48+rnd()*.6,.27+rnd()*.34);
        }
        stroke(c,'M0 -395 C26 -418 52 -393 79 -397 C99 -398 98 -418 83 -419 C74 -420 71 -413 77 -407 C55 -408 53 -430 77 -431 C93 -430 115 -409 132 -397 C102 -407 84 -445 42 -437 Q19 -433 0 -402Z',p.line,1.28,.94,p.teal);
        stroke(c,'M8 -404 Q21 -429 54 -429 C45 -405 73 -399 82 -402 C98 -407 80 -422 80 -412',p.light,1.24,.84);
        stroke(c,'M0 -402 Q14 -435 45 -444 Q24 -454 0 -457 C-4 -451 10 -423 0 -402Z',p.line,1.2,.89,p.rim);
        stroke(c,'M2 -413 Q12 -439 35 -444 L8 -450',p.line,.85,.86);
        stroke(c,'M6 -426 Q18 -444 23 -443',p.line,.8,.8);
        stroke(c,'M98 -394 Q108 -402 127 -387 Q108 -389 98 -394Z',p.line,1.1,.75,p.rim);
        c.restore();
      }
      ring(c,0,-426,10,p.line,1.7,1,p.rim);
      ring(c,0,-426,7,p.line,1,.94,j%2?p.teal:p.red);ring(c,-2,-429,1.85,p.light,0,.86,p.light);
      c.rotate(TAU/16);
      stroke(c,'M0 -384 Q-25 -410 0 -429 Q25 -410 0 -384 Z',p.line,1.5,.98,p.rim);
      stroke(c,'M0 -389 Q-15 -410 0 -421 Q15 -410 0 -389 Z',p.fine,1,.95,p.paper);
      ring(c,0,-406,3,p.fine,.9,.8,p.inlay);
      c.restore();
    }
    for(const a of [[389,p.line,3],[385,p.rim,4],[381,p.line,1.4],[376,p.line,2],[372,p.edge,3],[368,p.line,2],[308,p.line,2],[296,p.rim,5],[286,p.inlay,6],[278,p.line,2],[272,p.rim,3],[267,p.line,1.3]]){
      ring(c,0,0,...a)
    }
    for(let j=0;j<168;j++){
      c.save();c.rotate(j*TAU/168);
      stroke(c,'M-3.6 -378 L0 -385 L3.6 -378',p.line,1,.9,j%2?p.wash:p.edge);
      stroke(c,'M-3 -279 Q-3 -290 0 -293 Q3 -290 3 -279',p.line,.9,.88,j%2?p.rim:p.paper);
      c.restore();
    }
    texturing(c,p,rnd,32000);return c.canvas;
  }
  function scaleWheel(c,p){
    const rnd=rng(157);c.fillStyle=p.paper;c.fillRect(-500,-500,1000,1000);
    ring(c,0,0,364,p.rim,12,.5);
    for(let j=0;j<120;j++){
      c.save();c.rotate((j-5)*TAU/120);const line=j%10===0?2:j%5===0?1.5:.82;
      stroke(c,'M0 -366 v'+(j%10===0?59:j%5===0?14:6+rnd()*3),p.line,line,.85);c.restore();
    }
    for(const r of [367,353,350,316,311,307]) ring(c,0,0,r,p.line,r===307||r===367?2:1.05,.83);
    for(let j=0;j<12;j++){
      c.save();c.rotate(j*TAU/12);
      if(j===0){stroke(c,'M-17 -352 h34 v35 h-34Z',p.red,1,1,p.red)}
      c.fillStyle=j===0?p.paper:p.line;
      c.textAlign='center';c.textBaseline='middle';
      c.font='600 27px "ZQK XiaoWei","SimSun",serif';
      c.fillText(names[j],0,-332.7);
      for(const k of [-1,1]){
        c.save();c.scale(k,1);
        stroke(c,'M24 -334 l22 2 l9 4 l-10 -1 Z',p.fine,.65,.85,p.fine);
        ring(c,62,-328,2.2,p.fine,.7,.87,p.edge);c.restore();
      }
      c.restore();
    }
    texturing(c,p,rnd,11000);
    return c.canvas;
  }
  function reflection(c,dark,image){
    const rnd=rng(751);const g=c.createLinearGradient(-100,-500,280,465);
    const hues=dark?['#617672','#475d61','#364850','#283a40','#344a51']:['#e4e8db','#b5c4bb','#c5cebf','#bac4b9','#9eafa7'];
    hues.forEach((x,i)=>g.addColorStop(i*.25,x)); c.fillStyle=g;c.fillRect(-500,-500,1000,1000);
    if(image?.naturalWidth){
      c.save();c.globalAlpha=dark?.43:.47;
      c.drawImage(image,-777,-566,1580,1104);c.restore();
    }
    const sky=c.createLinearGradient(-354,-454,346,452);
    for(const [pos,amount] of [[0,.02],[.16,.08],[.24,.32],[.38,.50],[.395,.23],[.45,.13],[.454,.29],[.464,.36],[.48,.12],[.6,.01],[.84,.01],[.92,.23],[1,0]]){
      sky.addColorStop(pos,'rgba(255,251,231,'+(dark?amount*.65:amount)+')')
    }
    c.fillStyle=sky;c.fillRect(-500,-500,1000,1000);
    const inner=c.createRadialGradient(34,50,48,0,0,501);
    inner.addColorStop(.65,'rgba(15,32,30,0)');inner.addColorStop(.945,'rgba(13,30,35,.09)');inner.addColorStop(.995,'rgba(14,25,30,.42)');
    c.fillStyle=inner;c.fillRect(-500,-500,1000,1000);
    c.globalAlpha=.13;c.fillStyle='#fffaf0';
    for(let i=0;i<3800;i++)c.fillRect(-500+rnd()*1000,-500+rnd()*1000,.3+rnd()*1.6,.6+rnd()*1.1);
    c.globalAlpha=1; return c.canvas;
  }

  function relief(canvas,nightMode,art){
    const T=root.THREE;
    if (!T||!canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true}))return null;
    const engine=new T.WebGLRenderer({canvas,context:canvas.getContext('webgl2'),alpha:true,antialias:true});
    engine.setClearColor(0x000000,0);
    engine.shadowMap.enabled=true; engine.shadowMap.autoUpdate=false;
    engine.shadowMap.type=T.PCFSoftShadowMap;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,5,6800);
    const body=new T.Group();scene.add(body);
    const sun=new T.DirectionalLight(0xfff2da,nightMode?1.33:1.96);
    sun.position.set(-324,169,1550); sun.castShadow=true;
    sun.shadow.mapSize.set(768,768);
    Object.assign(sun.shadow.camera,{left:-780,right:780,top:780,bottom:-780,near:100,far:2750});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=.48;sun.shadow.bias=-.00024;sun.shadow.radius=3.6;
    const softbox=new T.HemisphereLight(0xfff8eb,0xe9dec9,nightMode?1.34:1.58);
    softbox.position.set(0,50,100);scene.add(sun,softbox);
    const bounce=new T.DirectionalLight(0xc8deed,.57);bounce.position.set(170,-240,130);scene.add(bounce);
    const p=nightMode?night:day;
    const textures=[];
    function texture(can){
      const t=new T.CanvasTexture(can);t.colorSpace=T.SRGBColorSpace;
      t.anisotropy=Math.min(6,engine.capabilities.getMaxAnisotropy());textures.push(t);return t;
    }
    const copper=texture(art.edge),dial=texture(art.dial),polish=texture(art.glass);
    function metal(color,roughness=.92,metalness=.04,more={}){
      return new T.MeshStandardMaterial({color,roughness,metalness,...more})
    }
    const inked=metal(0xffffff,.9,.02,{map:copper,bumpMap:copper,bumpScale:1.45});
    const gold=metal(p.rim,.68,.19), edge=metal(p.edge,.79,.09),dark=metal(p.dark),wood=metal(p.patina);
    const teal=metal(p.inlay),verm=metal(p.red,.71),silk=metal(p.knot,.8),jade=metal(p.jade,.36);
    function mesh(g,m,shadow=true,parent=body){
      const v=new T.Mesh(g,m);v.castShadow=shadow;v.receiveShadow=true;
      parent.add(v);return v
    }
    function makeRound(profile,material,count=288,parent=body,cast=true){
      const pos=[],uv=[],index=[],k=count+1;
      for(let j=0;j<profile.length;j++){
        const [base,w,z,depth=0]=profile[j];
        for(let i=0;i<=count;i++){
          const a=TAU*i/count,f=lobes(a), r=base+w*f;
          const x=r*Math.sin(a),y=r*Math.cos(a);
          pos.push(x,y,z+depth*f);
          uv.push(.5+x/1000,.5+y/1000);
          if(j&&i<count){const q=j*k+i;index.push(q-k,q-k+1,q,q-k+1,q+1,q)}
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();
      const ns=g.attributes.normal;
      for(let i=0;i<profile.length;i++){
        const s=i*k,e=s+count;
        const avg=new T.Vector3().fromBufferAttribute(ns,s).add(new T.Vector3().fromBufferAttribute(ns,e)).normalize();
        ns.setXYZ(s,avg.x,avg.y,avg.z);ns.setXYZ(e,avg.x,avg.y,avg.z);
      }
      return mesh(g,material,cast,parent);
    }
    /* An actual recessed glass seat, two lips, and a folded outer wall in section.
       The outer ridge is higher at the centre of each lobe than at its joins. */
    makeRound([[236,0,0],[236,0,35],[270,0,36],[404,12,35],[450,32,26],[448,31,6],[442,30,0],[239,0,0]],dark);
    // The cut edge has its own grain drawn on an unwrapped circumferential UV,
    // not the end pixel of the top sheet. The bottom lip sits on the paper.
    const side=surface(768); side.fillStyle=p.patina;side.fillRect(-500,-500,1000,1000);
    const grind=rng(431);
    for(let i=0;i<590;i++){
      let u=grind()*1000-500,v=grind()*850-500;
      stroke(side,'M'+u+' '+v+'l'+(grind()*6.2)+' '+(100+grind()*470),i%4?p.dark:p.light,1+grind(),grind()*.52)
    }
    for(let i=0;i<14;i++){
      stroke(side,'M-500 '+(i*68-495)+'h1000',i%3?p.edge:p.dark,2+grind()*6,.49);
    }
    const burnish=texture(side.canvas);burnish.wrapS=T.RepeatWrapping;burnish.repeat.x=4;
    const wall=makeRound([[458,33,46],[461,33,36],[460,33,18],[457,33,13],[457,33,-23],[456,33,-34],[451,33,-41]],metal(0xffffff,.86,.04,{map:burnish,bumpMap:burnish,bumpScale:.4}));
    const wallUV=wall.geometry.attributes.uv;
    for(let i=0;i<wallUV.count;i++)wallUV.setXY(i,(i%289)/288,1-Math.floor(i/289)/6);
    makeRound([[461,33,41],[462,33,36],[461,33,31]],dark);
    makeRound([[458,33,21],[462,33,14],[462,33,10],[457,33,5]],gold);
    makeRound([[457,33,6],[459,33,4],[459,33,-2]],dark);
    makeRound([[456,33,-25],[459,33,-29],[459,33,-34],[453,33,-39]],edge);
    makeRound([[459,33,-34],[457,33,-38],[452,33,-43],[435,31,-43]],dark);
    makeRound([[256,0,42],[259,0,60],[266,0,72],[271,0,74],[279,0,73],[292,0,66],[298,0,69],[303,0,66],[305,0,49]],inked);
    makeRound([[303,0,46],[305,0,48],[369,0,48],[372,0,51]],dark);
    makeRound([[368,0,48],[372,0,61],[378,0,63],[386,0,59],[394,2,60,2],[402,4,64,4],
      [415,11,69,7],[428,20,69,6],[438,26,64,5],[446,30,54,2],[450,31,50],[454,32,53],[459,33,51],[461,33,47],[458,33,41]],inked);
    makeRound([[260,0,51],[262,0,67],[264,0,71],[266,0,72]],gold);
    makeRound([[366,0,46],[370,0,61],[373,0,61]],edge);
    const rotor=new T.Group();body.add(rotor);
    makeRound([[306,0,49],[307,0,54],[311,0,58],[360,0,58],[365,0,56],[367,0,49]],
      metal(0xffffff,.86,.01,{map:dial,bumpMap:dial,bumpScale:.62}),256,rotor,false);
    const glass=mesh(new T.CircleGeometry(264,160),new T.MeshBasicMaterial({map:polish}),false);glass.position.z=45;
    // Direct camera upload: one sampling step from the stream, no intermediate square bitmap.
    const crop=new T.Vector2(1,1);
    let cameraMap=null, input=null;
    const liveMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false});
    liveMat.onBeforeCompile=(shader)=>{
      shader.uniforms.mirrorCrop={value:crop};
      const map=T.ShaderChunk.map_fragment
        .replace('texture2D( map, vMapUv )','texture2D( map, vec2(0.5) + (vMapUv - 0.5) * mirrorCrop )')
        .replace('diffuseColor *= sampledDiffuseColor;', [
          'diffuseColor *= sampledDiffuseColor;',
          'float apertureRadius = length(vMapUv - 0.5) * 2.0;',
          'diffuseColor.a *= 1.0 - smoothstep(0.873, 0.996, apertureRadius);'
        ].join('\n'));
      shader.fragmentShader='uniform vec2 mirrorCrop;\n'+shader.fragmentShader.replace('#include <map_fragment>',map);
    };
    const liveGlass=mesh(new T.CircleGeometry(263.7,160),liveMat,false);
    liveGlass.position.z=46;liveGlass.visible=false;
    function releaseVideo(){
      cameraMap?.dispose();cameraMap=null;liveMat.map=null;input=null;liveGlass.visible=false;
    }
    function bindVideo(video){
      if(video===input)return;
      releaseVideo();
      if(!video)return;
      input=video;
      // Use Three's native video upload path without its uncancellable r174 callback loop.
      // This texture owns no frame callback or device. The panel owns the original stream.
      let lastTime=-1;
      cameraMap=new T.Texture(video);
      cameraMap.isVideoTexture=true;
      cameraMap.colorSpace=T.SRGBColorSpace;
      cameraMap.minFilter=cameraMap.magFilter=T.LinearFilter;
      cameraMap.generateMipmaps=false;
      cameraMap.update=()=>{
        if(video.readyState>=2&&video.currentTime!==lastTime){lastTime=video.currentTime;cameraMap.needsUpdate=true;}
      };
      liveMat.map=cameraMap;liveMat.needsUpdate=true;
    }
    function round(r,x,y,z,material,h=1){
      const m=mesh(new T.SphereGeometry(r,26,14),material);m.position.set(x,y,z);m.scale.z=h;return m
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8, x=426*Math.sin(a), y=426*Math.cos(a);
      round(9.4,x,y,76,gold,.45);round(6.2,x,y,79,i%2?jade:verm,.76);
    }
    const peak=new T.Shape();peak.moveTo(-14,386);peak.lineTo(0,350);peak.lineTo(14,386);peak.closePath();
    const point=mesh(new T.ExtrudeGeometry(peak,{steps:1,depth:4,bevelEnabled:true,bevelSize:1,bevelThickness:1,bevelSegments:2}),verm);
    point.position.z=64;round(3.6,0,377,69,gold,.63);
    /* Real knotted silk follows the casting's edge, rests on the same paper,
       then unwinds into a loose brush of strands. No flat sticker shadows. */
    function thread(pts,r,mat,detail=25,cast=true){
      const curve=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));
      return mesh(new T.TubeGeometry(curve,detail,r,7,false),mat,cast)
    }
    const eye=mesh(new T.TorusGeometry(25,7.5,12,42),gold);eye.position.set(441,-175,10);
    const ringInk=mesh(new T.TorusGeometry(25,1.3,8,40),dark);ringInk.position.set(441,-175,17);
    const c1=[[451,-186,-2],[464,-179,23],[476,-171,14],[516,-154,-18],[550,-166,-29],[559,-207,-34],[526,-257,-34],[479,-279,-29],[449,-290,-23]];
    const c2=[[451,-186,-2],[466,-181,-11],[481,-184,-13],[511,-170,-27],[539,-181,-35],[547,-208,-36],[519,-246,-28],[473,-268,-30],[449,-290,-28]];
    thread(c1,7.1,silk,56); thread(c2,6,verm,56);
    thread(c1.map(([x,y,z])=>[x-1,y,z+6.8]),1.14,verm,58,false);
    thread(c2.map(([x,y,z])=>[x+1,y,z+5.5]),.92,silk,58,false);
    for(let i=0;i<5;i++){
      const x=480+i*3;thread([[x-4,-190,-14],[x-3,-187,3-i*2],[x,-176,17-i*2],[x+4,-162,13-i*2],[x+6,-159,-4-i*2]],2.2,i===0||i===4?gold:silk,13);
    }
    thread([[475,-276,-29],[442,-293,-24],[421,-302,-22],[409,-313,-25],[398,-324,-26]],8,silk);
    round(9,474,-276,-28,gold);
    const j=round(17,456,-285,-25,jade);j.scale.set(1,1.18,1);j.rotation.z=.38;
    for(const q of [[473,-277],[440,-293],[436,-295]]){
      const bead=round(12,q[0],q[1],-24,gold);bead.scale.set(.26,1,1);bead.rotation.z=.53;
    }
    round(13,424,-301,-22,silk);
    thread([[413,-291,-20],[421,-299,-10],[435,-304,-17]],2.7,verm,10);
    thread([[416,-311,-17],[423,-303,-10],[428,-290,-17]],2.8,verm,10);
    /* One field of hair-thin ribbons, merged into a single draw call. */
    const rnd=rng(825),pos=[],col=[],idx=[];
    const hairs=[p.redLow,p.red,p.knot,p.redLow,p.flame,p.knot,p.edge].map(h=>new T.Color(h));
    for(let n=0;n<155;n++){
      const shade=hairs[Math.floor(rnd()*hairs.length)],t=rnd()*2-1;
      const h=rnd()*11,span=1-rnd()**3*.21,drift=(rnd()-.5)*9;
      for(let i=0;i<=19;i++){
        const s=i/19*span,x=420-68*Math.sin(s*1.9)+61*s**2+t*41*s**1.2+drift*s,
        y=-302-145*s+Math.sin(s*4.8)*7+t*5, z=-35+(1-Math.abs(t))*(h+3)*(1-.4*s)+4*Math.sin(3.7*s);
        const vi=pos.length/3,b=(1.7-1.4*s**4);
        pos.push(x-b,y,z,x+b,y,z);col.push(...shade.toArray(),...shade.toArray());
        if(i)idx.push(vi-2,vi,vi+1,vi-2,vi+1,vi-1);
      }
    }
    const flock=new T.BufferGeometry();
    flock.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    flock.setAttribute('color',new T.Float32BufferAttribute(col,3));flock.setIndex(idx);flock.computeVertexNormals();
    mesh(flock,metal(0xffffff,.89,0,{vertexColors:true,side:T.DoubleSide}));
    for(let i=0;i<4;i++){
      const y=-309-2.6*i;thread([[400-i*2.5,y-8,-27],[410-i*2,y,-14],[419-i*2,y+10,-24]],2.8,i%2?gold:edge,10);
    }
    const paper=mesh(new T.PlaneGeometry(2000,2000),new T.ShadowMaterial({opacity:nightMode?.42:.155,depthWrite:false}),false,scene);
    paper.position.z=-44;
    engine.shadowMap.needsUpdate=true;
    let distance=0,shortStage=0;
    function setFraming(lift){
      const tilt=.608, z=26+253*lift, y=-74+(24-118*shortStage)*lift;
      camera.zoom=1-(.19+.255*shortStage)*lift;
      camera.position.set(47,y-distance*Math.sin(tilt),z+distance*Math.cos(tilt));
      camera.lookAt(47,y,z);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    }
    function resize(w,h,live=false){
      // Extra sampled pixels only in the live view, within a fixed GPU budget.
      const ratio=live
        ? Math.min(3.5,Math.max(1.5,root.devicePixelRatio||1),2200/w,1900/h,Math.sqrt(2850000/(w*h)))
        : Math.min(2.35,Math.max(1.5,root.devicePixelRatio||1),1680/w,1600/h);
      engine.setSize(Math.max(2,Math.round(w*ratio)),Math.max(2,Math.round(h*ratio)),false);
      camera.aspect=w/h;const span=Math.max(1040,1230/camera.aspect);
      shortStage=clamp((365-h)/195,0,1);distance=span/(2*Math.tan(camera.fov*Math.PI/360));setFraming(Math.max(turned,0));
    }
    let turned=-1;
    function draw(angle,x,y,lift,video) {
      rotor.rotation.z=-angle*TAU/360;
      polish.repeat.set(.963,.963);polish.offset.set(.018-x*.017,.018+y*.017);
      if(Math.abs(turned-lift)>.001||turned<0){
        turned=lift;
        // Rotation is physically about the bottom rim, not a CSS perspective.
        body.rotation.x=.625*lift;
        body.position.y=-426+426*Math.cos(body.rotation.x);
        body.position.z=426*Math.sin(body.rotation.x);
        // Center the raised ring in the same frame. Leave space for the sill controls.
        body.position.y+=53*lift;
        setFraming(lift);
        body.updateMatrixWorld(true);
        engine.shadowMap.needsUpdate=true;
      }
      bindVideo(video);
      liveGlass.visible=!!video&&lift>=.25&&video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0;
      if(liveGlass.visible){
        const span=Math.min(video.videoWidth,video.videoHeight);
        crop.set(-span/video.videoWidth,span/video.videoHeight);
      }
      engine.render(scene,camera);
    }
    const measure=[new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3()];
    function screenBounds(){
      const c=measure[0].set(0,0,48);body.localToWorld(c);c.project(camera);
      const e=measure[1].set(487,0,48);body.localToWorld(e);e.project(camera);
      const n=measure[2].set(0,493,48);body.localToWorld(n);n.project(camera);
      const s=measure[3].set(0,-493,48);body.localToWorld(s);s.project(camera);
      return [(c.x+1)/2,(2-n.y-s.y)/4,Math.abs(c.x-e.x),Math.abs(n.y-s.y)/2,(1-s.y)/2];
    }
    return {draw,resize,screenBounds,bindVideo,update(){polish.needsUpdate=true},dispose(){
      releaseVideo();
      const mats=new Set();scene.traverse(node=>{node.geometry?.dispose();if(node.material)mats.add(node.material)});
      mats.forEach(m=>m.dispose());textures.forEach(tex=>tex.dispose());sun.shadow.dispose();
      engine.dispose();
    }};
  }

  /* WebGL unavailable: an actual flat bookplate, not a CSS perspective fake. */
  function bookplate(canvas,art){
    const c=canvas.getContext('2d');
    let k=1,shortStage=0,film,stamp,mask,dimension=0,lastTime=-1,videoRef=null;
    function bindVideo(video){
      if(video===videoRef)return;
      videoRef=video;lastTime=-1;
      if(!video&&film){film.width=film.height=1;film=stamp=mask=null;dimension=0;}
    }
    function videoCut(video,ratio){
      if(!video||video.readyState<2||!video.videoWidth||!video.videoHeight)return false;
      const span=Math.min(video.videoWidth,video.videoHeight),res=Math.max(1,Math.min(span,Math.ceil(527.4*ratio)));
      if(res!==dimension){
        film=film||document.createElement('canvas');film.width=film.height=res;stamp=film.getContext('2d');dimension=res;
        mask=stamp.createRadialGradient(res/2,res/2,res*.4365,res/2,res/2,res*.498);
        mask.addColorStop(0,'#fff');mask.addColorStop(.59,'rgba(255,255,255,.64)');mask.addColorStop(1,'rgba(255,255,255,0)');
        lastTime=-1;
      }
      if(lastTime!==video.currentTime){
        stamp.clearRect(0,0,res,res);stamp.save();stamp.translate(res,0);stamp.scale(-1,1);
        stamp.imageSmoothingQuality='high';
        stamp.drawImage(video,(video.videoWidth-span)/2,(video.videoHeight-span)/2,span,span,0,0,res,res);
        stamp.restore();stamp.globalCompositeOperation='destination-in';stamp.fillStyle=mask;stamp.fillRect(0,0,res,res);
        stamp.globalCompositeOperation='source-over';lastTime=video.currentTime;
      }
      return true;
    }
    return {
      bindVideo,
      resize(w,h,live=false){
        const ratio=live?Math.min(3.5,Math.max(1.65,root.devicePixelRatio||1),2200/w,1900/h,Math.sqrt(2850000/(w*h))):1.65;
        canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        k=Math.min(canvas.width,canvas.height)/1090;shortStage=clamp((365-h)/195,0,1);
      },draw(a,x,y,lift,video){
        c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);
        const useK=k*(1-.12*shortStage-(.06+.18*shortStage)*lift);
        c.setTransform(useK,0,0,useK,canvas.width/2,canvas.height/2-shortStage*lift*24);
        c.save();c.beginPath();
        for(let j=0;j<360;j++){
          const t=TAU*j/360,r=460+34*lobes(t);
          c.lineTo(r*Math.sin(t),-r*Math.cos(t))
        }
        c.clip();c.drawImage(art.edge,-500,-500,1000,1000);c.restore();
        c.save();c.beginPath();c.arc(0,0,367,0,TAU);c.clip();
        c.rotate(a*TAU/360);c.drawImage(art.dial,-500,-500,1000,1000);c.restore();
        c.save();c.beginPath();c.arc(0,0,305,0,TAU);c.clip();c.drawImage(art.edge,-500,-500,1000,1000);
        c.beginPath();c.arc(0,0,265,0,TAU);c.clip();c.drawImage(art.glass,-265,-265,530,530);c.restore();
        if(lift>=.25&&videoCut(video,useK))c.drawImage(film,-263.7,-263.7,527.4,527.4);
        stroke(c,'M-14 -387 L0 -354 L14 -387 Z','#8d3c21',1,.96,'#bf3620');
      },screenBounds(lift){const f=k*(1-.12*shortStage-(.06+.18*shortStage)*lift),cy=.5-shortStage*lift*24/canvas.height;return [.5,cy,986*f/canvas.width,986*f/canvas.height,cy+493*f/canvas.height]},update(){},dispose(){bindVideo(null)}
    };
  }
  function mount(host,{signal}={}){
    if(!host||signal?.aborted)return {destroy(){}};
    if(instances.has(host))return instances.get(host);
    const fig=document.createElement('figure');
    fig.className='fa-mirror fa-reflection';fig.setAttribute('aria-hidden','true');
    host.append(fig);
    const reduce=root.matchMedia('(prefers-reduced-motion: reduce)');
    let dead=false,vis=true,mode,canvas,view,image,art,still=false,active=0;
    let video=null, target=0, aperture=0;
    let w=0,h=0,angle=-16,elapsed=0,prev=0,tx=0,ty=0,x=0,y=0;
    function paint(){
      if(!w||!h||!view)return;
      const turn=reduce.matches?12:angle;
      view.draw(turn,reduce.matches?0:x,reduce.matches?0:y,aperture,video);
      const b=view.screenBounds(aperture);
      ['x','y','w','h','low'].forEach((key,i)=>host.style.setProperty('--mirror-'+key,(b[i]*100).toFixed(3)+'%'));
      canvas.dataset.aperture=aperture.toFixed(3);
      canvas.dataset.live=video&&video.readyState>=2&&video.videoWidth>0&&aperture>=.25?'yes':'no';
      canvas.dataset.degrees=turn.toFixed(3);
    }
    function frame(t){
      active=0;
      if(dead||!vis||document.hidden||(reduce.matches&&!video)||!w||!h)return;
      const dt=prev?Math.min(.12,Math.max(0,(t-prev)/1000)):0;
      if(!prev||dt>=.03){
        prev=t;elapsed+=dt;
        const u=Math.min(1,elapsed/3.2);
        angle=(angle+4.8*dt*u*u*(3-2*u))%360;
        const f=1-Math.exp(-dt*7);
        x+=(tx-x)*f;y+=(ty-y)*f;
        if(!reduce.matches){aperture+=(target-aperture)*(1-Math.exp(-8.2*dt));if(Math.abs(aperture-target)<.002)aperture=target;}
        paint();
      }
      active=requestAnimationFrame(frame);
    }
    function wake(){
      cancelAnimationFrame(active);active=0;prev=0;
      if(dead||!vis||document.hidden||!w||!h)return;
      if(reduce.matches)aperture=target;
      paint();
      if(!reduce.matches||video)active=requestAnimationFrame(frame);
    }
    function fit(){
      w=host.clientWidth;h=host.clientHeight;
      if(w&&h&&view){view.bindVideo(video);view.resize(w,h,!!video);}
      wake();
    }
    function rebuild(){
      if(dead)return;
      mode=document.body.dataset.colorMode;
      const dark=mode==='night',p=dark?night:day;
      const d=host.clientWidth>550?1792:1280;
      art={edge:carving(surface(d),p),dial:scaleWheel(surface(d),p),glass:reflection(surface(768),dark,null)};
      view?.dispose();
      view=null;
      if(!canvas||still){
        canvas=document.createElement('canvas');
        fig.replaceChildren(canvas);
      }
      if(!still)try{view=relief(canvas,dark,art)}catch(err){console.warn('镜面转用纸本',err)}
      if(!view){
        still=true;canvas=document.createElement('canvas');fig.replaceChildren(canvas);view=bookplate(canvas,art);
      }
      canvas.dataset.mirror=still?'bookplate':'relief';
      canvas.onwebglcontextlost=e=>{e.preventDefault();if(!dead&&!still){still=true;rebuild()}};
      fit();
      if(image)image.onload=null;
      image=new Image();
      image.onload=()=>{
        if(dead)return;
        const g=art.glass.getContext('2d');
        reflection(g,dark,image);
        view.update();paint();
      };
      image.src='assets/title/ziwei-hills-'+(dark?'night':'day')+'.webp?v=paper-01';
    }
    function track(e){
      if(reduce.matches||e.pointerType!=='mouse'||!w||!h)return;
      const r=host.getBoundingClientRect();
      tx=clamp(2*(e.clientX-r.left)/w-1,-1,1);ty=clamp(2*(e.clientY-r.top)/h-1,-1,1);
    }
    function rest(){tx=ty=0}
    function destroy(){
      if(dead)return;
      dead=true;
      cancelAnimationFrame(active);
      ro.disconnect();mo.disconnect();io.disconnect();
      host.removeEventListener('pointermove',track);host.removeEventListener('pointerleave',rest);
      document.removeEventListener('visibilitychange',wake);reduce.removeEventListener('change',wake);
      signal?.removeEventListener('abort',destroy);
      image.onload=null;
      canvas.onwebglcontextlost=null;
      view.dispose();fig.remove();instances.delete(host);
    }
    const ro=new ResizeObserver(fit);
    const mo=new MutationObserver(()=>{if(document.body.dataset.colorMode!==mode)rebuild()});
    const io=new IntersectionObserver(entries=>{vis=entries[0].isIntersecting;wake()});
    rebuild();
    ro.observe(host);io.observe(host);mo.observe(document.body,{attributes:true,attributeFilter:['data-color-mode']});
    host.addEventListener('pointermove',track,{passive:true});host.addEventListener('pointerleave',rest);
    document.addEventListener('visibilitychange',wake);reduce.addEventListener('change',wake);
    signal?.addEventListener('abort',destroy,{once:true});
    const api={destroy,setCamera(next,raised){
      if(dead)return;
      const changed=video!==next;
      video=next;
      target=raised?1:0;
      if(changed)fit();else wake();
    }};instances.set(host,api);return api;
  }
  ZQK.FaceMirror={mount};
})(window);