/* 算了 · 城影化锋 — 独立电脑端 16:9 启动动画（真实首页画布直连外壳） */
(() => {
  'use strict';

  const z = window.ZQK;
  const route = new URLSearchParams(location.search);
  const localProof = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  const sessionKey = 'zqk.city-sword-v18.entered';
  const shouldAutoPlay = document.documentElement.dataset.csIntro === 'pending';
  const home = z && z.HandArtV1;
  if (
    !home ||
    innerWidth < 681 || route.get('phone') === '1' ||
    z.State?.data.viewport === 'mobile' ||
    location.hash ||
    new URLSearchParams(location.search).has('tab')
  ) {
    delete document.documentElement.dataset.csIntro;
    return;
  }

  const realDraw = home.render;
  const { sin, cos, pow, hypot, min, max, abs, PI } = Math;
  const TAU = PI * 2;
  const clamp = (v, lo = 0, hi = 1) => max(lo, min(hi, v));
  const mix = (a, b, q) => a + (b - a) * q;
  const ramp = (a, b, t) => clamp((t - a) / (b - a));
  const S = (a, b, t) => {
    const q = ramp(a, b, t);
    return q * q * (3 - 2 * q);
  };
  const ease = (a, b, t) => {
    const q = ramp(a, b, t);
    return q * q * q * (10 - 15 * q + 6 * q * q);
  };
  const easeOutCubic = (a, b, t) => {
    const q = ramp(a, b, t);
    return 1 - pow(1 - q, 3);
  };
  const easeInOutExpo = (a, b, t) => {
    const q = ramp(a, b, t);
    if (q <= 0 || q >= 1) return q;
    return q < 0.5 ? pow(2, 16 * q - 8) / 2 : (2 - pow(2, -16 * q + 8)) / 2;
  };

  const DURATION = 29.00;
  const MONO = 'Consolas,"Cascadia Mono","Courier New",monospace';
  const doc = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const params = new URLSearchParams(location.search);
  const score = new Audio(new URL('../../assets/intro/city-sword-v18.m4a', document.currentScript.src));
  const allowInitialAudio = () => z.State?.data.audioEnabled !== false;
  const audit = localProof && params.has('audit') ? (window.citySwordAudit = { frames: [], begin: null, finish: null }) : null;
  score.preload = 'auto';

  const skipBtn = document.getElementById('csSkip');
  const audioBtn = document.getElementById('csAudio');
  const canvas = document.getElementById('canvasV1');
  const layer = document.createElement('canvas');

  let running = false;
  let firstTs = null;
  let lastTimedRender = -Infinity;
  let pausedAt = 0;
  let elapsed = 0;
  let audioPlaying = false;
  let proofMode = false;
  let proofBoundaryBranch = '';
  let lastHome = null;
  let lastHomeWidth = 0, lastHomeHeight = 0, lastHomeDPR = 0;
  let playbackId = 0;
  let lastUi = "";
  let uiCompositor = [];
  let handoffAligned = false;
  let glyphWarm = false;
  function resetUiCompositor() {
    for(const fx of uiCompositor) fx.cancel();
    uiCompositor=[];
    handoffAligned=false;
    doc.classList.remove('cs-compositor');
  }
  function startUiCompositor() {
    const targets=document.querySelectorAll('.hand-hotspot,#viewPortal > :not(#handCanvasWrap),.global-topbar');
    doc.classList.add('cs-compositor');
    const opt={duration:2200,delay:26400,fill:'both',easing:'cubic-bezier(.333333,0,.666667,1)'};
    for(const el of targets) uiCompositor.push(el.animate([{opacity:0},{opacity:1}],opt));
    const wash=document.getElementById('handCanvasWrap'),bar=document.getElementById('csBar');
    if(wash)uiCompositor.push(wash.animate([{opacity:0},{opacity:1}],{...opt,pseudoElement:'::after'}));
    if(bar)uiCompositor.push(bar.animate([{opacity:1},{opacity:0}],opt));
  }
  let openingPending = false, openingPoster = false, requestedAt = 0;
  let bootReadyAt = Infinity;
  let openingPosterAudio=false, audioRequestedAt=0, prerollSeeked=false;
  let assetsReady = false;
  const pageReady = document.readyState === 'complete' ? Promise.resolve() :
    new Promise(resolve => addEventListener('load', resolve, {once:true}));
  Promise.all([pageReady,document.fonts.ready]).then(() => {
    assetsReady = true;
    bootReadyAt = performance.now() + 260;
  });

  // Enforce night mode so the obsidian palette blends seamlessly into the home portal.
  function ensureNightMode() {
    if (document.body.dataset.colorMode !== 'night') {
      z.State.set({colorMode:'night'});
      document.body.dataset.colorMode='night';
      for(const btn of document.querySelectorAll('[data-set-color-mode]')){
        btn.classList.toggle('is-active',btn.dataset.setColorMode==='night');
      }
    }
  }

    // =========================================================================
  // 算了 · 城影化锋 V17。六爻凝滴 → 镜湖活字 → 纸上飞白 → 六层墨浪。
  // 所有运动均为画内美术路径；几何均以 1600×900 的纸面空间计。
  const STAGE_W = 1600;
  const STAGE_H = 900;
  const HORIZON_Y = 468;
  const T_PRE = 2.30;
  const T_SHIFT = 4.20;

  // 宣纸松烟色板（与《落子无声》及夜观首页血脉统一）
  const COL_SNOW = '#fff9ec';
  const COL_PAPER = '#f0e7d1';
  const COL_CREAM = ['#e9ddc3', '#d6c8ad', '#fbf4e3', '#c8bba0', '#ede2cb', '#b2a68f'];
  const COL_INK_MID = ['#9b9384', '#827c71', '#6c6861', '#565451'];
  const COL_MID_TOP = '#d8ccb4';
  const COL_MID_EDGE = '#bfb39c';
  const COL_MID_BODY = ['#8f887d', '#7a756d', '#65635f'];
  const COL_FAR_TOP = '#7c7872';
  const COL_FAR_BODY = ['#5f5e5e', '#4f5054', '#3f424a'];
  const COL_MIST = ['#6b6967', '#55555a', '#43454d'];
  const COL_WARM = '#e9c88c';
  const COL_AMBER = '#c89b5d';
  const COL_RED = '#f05a42';


  function hash2(a, b = 0) {
    let s = Math.imul(a | 0, 1597334677) ^ Math.imul(b | 0, 3812015801);
    s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
    s = Math.imul(s ^ (s >>> 16), 0x45d9f3b);
    return ((s ^ (s >>> 16)) >>> 0) / 4294967296;
  }

  function expFall(q) {
    return Math.exp(-q);
  }

  const MIRROR_MAP = {
    '/': '\\',
    '\\': '/',
    '^': 'v',
    v: '^',
    _: '-',
    '-': '_',
    "'": ',',
    ',': "'",
  };
  function mirrorChar(ch) {
    return MIRROR_MAP[ch] || ch;
  }

  const V18_FONTS=Array.from({length:2},(_,b)=>Array.from({length:64},(_,q)=>(b?'bold ':'')+q+'px '+MONO));
  function fontSpec(sizePx, bold) {
    const q = Math.round(sizePx);
    return V18_FONTS[bold?1:0][q] || ((bold?'bold ':'')+q+'px '+MONO);
  }

  // =========================================================================

  // 建筑原图坐标仅用于形态与排字；排好后统一转换到对岸。保留原层次与伪随机种子。
  const LAYOUT_X0 = 58;
  const LAYOUT_X1 = 1546;
  const LAYOUT_MARK = 395;
  const LAYOUT_ANCHOR = 244;

  function swordHalfHeight(x) {
    if (x <= LAYOUT_X0 || x >= LAYOUT_X1) return 0;
    if (x < 126) {
      // 剑首：临水八角重檐水亭，纤雅收束
      const u = (x - LAYOUT_X0) / (126 - LAYOUT_X0);
      return 14 + 16 * pow(sin(u * PI), 0.65);
    }
    if (x < 346) {
      // 剑柄：细长河畔旧阁，全宽约 33px，沿湖岸舒展。
      const u = (x - 126) / (346 - 126);
      return 16.5 + 1.2 * sin(u * PI * 3);
    }
    if (x < 444) {
      // 剑格：清雅收瘦的凌云五叠塔 + 柔和内凹弧肩翼楼（全高约 244px，既清绝又有分量！）
      const u = (x - 346) / (444 - 346);
      const needle = expFall(pow((u - 0.50) * 5.2, 2));
      const shoulder = expFall(pow((u - 0.50) * 2.25, 2));
      return 31 + 76 * needle + 16 * shoulder;
    }
    if (x < 1316) {
      // 修长汉剑剑身：全宽由 70px 平滑轻敛至 31px（16:1–22:1 青锋比例，画内保留修长低平的横轴。）
      const u = (x - 444) / (1316 - 444);
      return mix(35.0, 15.5, pow(u, 0.92));
    }
    // 利落剑锋：230px 舒展收尖至单点锐芒
    const u = (x - 1316) / (LAYOUT_X1 - 1316);
    return 15.5 * pow(max(0, 1 - u), 1.06);
  }

  // =========================================================================
  // 2. 湖畔水墨长卷三层建筑蓝图
  //    A. 近水主城（21 组舒展低平、细节清晰的临水古阁、退台水榭、凌云细塔与单孔拱桥）
  //       关键设计：hCity 与 hSword 落差仅约 10–22px，彻底杜绝“全城机械压扁”的违和感！
  //    B. 中后景恢宏摩天楼群（23 座高低错落的现代高厦与远景烟楼，在前半段完整撑起壮阔大城天际线！）
  // =========================================================================
  const BUILDINGS = [
    // ---- 左端：临水八角小亭（剑首） ----
    { id: 'pommel', x: 58, w: 72, hCity: 42, hSword: 30, kind: 'water_pavilion', appear: 5.55, dur: 1.48, role: 'pommel', depth: 1.00 },

    // ---- 左侧临水旧街：青瓦平檐水榭与河畔回廊（细长剑柄） ----
    { id: 'grip1', x: 126, w: 76, hCity: 30, hSword: 17.0, kind: 'old_hall', appear: 5.08, dur: 1.35, role: 'grip', depth: 0.95 },
    { id: 'grip2', x: 198, w: 78, hCity: 36, hSword: 17.5, kind: 'double_eave', appear: 4.62, dur: 1.40, role: 'grip', depth: 1.00 },
    { id: 'grip3', x: 272, w: 76, hCity: 29, hSword: 17.0, kind: 'old_hall', appear: 4.20, dur: 1.34, role: 'grip', depth: 0.94 },

    // ---- 左中地标：凌云五叠清瘦高塔 + 左右内凹弧肩翼楼（雅致剑格） ----
    { id: 'guardL', x: 344, w: 34, hCity: 62, hSword: 48, kind: 'wing_left', appear: 2.30, dur: 1.75, role: 'guard', depth: 0.96 },
    { id: 'guardMain', x: 371, w: 48, hCity: 162, hSword: 122, kind: 'pagoda_spire', appear: 1.08, dur: 2.48, role: 'guard_main', depth: 1.05 },
    { id: 'guardR', x: 413, w: 34, hCity: 62, hSword: 48, kind: 'wing_right', appear: 2.52, dur: 1.72, role: 'guard', depth: 0.96 },

    // ---- 主湖岸现代临水楼宇与重檐水阁交织天际线（11 组修长渐收，变剑仅需极小幅顺势微敛！） ----
    { id: 'b01', x: 444, w: 80, hCity: 54, hSword: 34.5, kind: 'modern_stepped', appear: 2.82, dur: 1.66, role: 'blade', depth: 0.99 },
    { id: 'b02', x: 520, w: 78, hCity: 68, hSword: 32.8, kind: 'modern_curtain', appear: 3.16, dur: 1.62, role: 'blade', depth: 0.94 },
    { id: 'b03', x: 594, w: 82, hCity: 50, hSword: 31.0, kind: 'double_eave', appear: 3.52, dur: 1.60, role: 'blade', depth: 1.03 },
    { id: 'b04', x: 672, w: 80, hCity: 64, hSword: 29.2, kind: 'modern_slanted_r', appear: 2.98, dur: 1.70, role: 'blade', depth: 0.96 },
    { id: 'b05', x: 748, w: 78, hCity: 46, hSword: 27.5, kind: 'modern_stepped', appear: 3.96, dur: 1.54, role: 'blade', depth: 0.92 },
    { id: 'b06', x: 822, w: 82, hCity: 60, hSword: 25.8, kind: 'modern_curtain', appear: 4.35, dur: 1.58, role: 'blade', depth: 1.00 },
    { id: 'b07', x: 900, w: 80, hCity: 44, hSword: 24.0, kind: 'double_eave', appear: 4.76, dur: 1.50, role: 'blade', depth: 1.03 },
    { id: 'b08', x: 976, w: 80, hCity: 54, hSword: 22.2, kind: 'modern_slanted_r', appear: 5.14, dur: 1.48, role: 'blade', depth: 0.95 },
    { id: 'b09', x: 1052, w: 78, hCity: 40, hSword: 20.5, kind: 'modern_stepped', appear: 5.54, dur: 1.42, role: 'blade', depth: 0.93 },
    { id: 'b10', x: 1126, w: 82, hCity: 44, hSword: 18.8, kind: 'old_hall', appear: 5.94, dur: 1.40, role: 'blade', depth: 0.99 },
    { id: 'b11', x: 1204, w: 80, hCity: 36, hSword: 17.2, kind: 'modern_curtain', appear: 6.32, dur: 1.36, role: 'blade', depth: 0.96 },

    // ---- 右端长堤、青石单孔拱桥与修长指水栈桥（260px 利落剑锋） ----
    { id: 'tip1', x: 1280, w: 92, hCity: 28, hSword: 15.2, kind: 'sloping_veranda', appear: 6.68, dur: 1.32, role: 'tip', depth: 1.01 },
    { id: 'tip2', x: 1368, w: 94, hCity: 20, hSword: 10.8, kind: 'arch_bridge', appear: 7.06, dur: 1.24, role: 'tip', depth: 1.03 },
    { id: 'tip3', x: 1458, w: 88, hCity: 9.2, hSword: 5.8, kind: 'pier_tip', appear: 7.42, dur: 1.10, role: 'tip_point', depth: 1.00 },
  ];

  // 中后景明朗摩天楼（plane: 2, 10 座）+ 中远景淡墨高厦（plane: 0/1, 13 座）
  // 前半段靠它们撑起高低错落、雄浑雅致的现代水墨大城天际线；转剑时先随湖雾漫出悄然隐入夜岚！
  const BG_BUILDINGS = [
    // 左岸壮阔城群（彻底遮藏左岸剑柄比例！）
    { x: 56, w: 74, h: 152, kind: 'bg_stepped', appear: 3.15, plane: 0 },
    { x: 116, w: 86, h: 212, kind: 'bg_stepped', appear: 2.35, plane: 2 },
    { x: 196, w: 78, h: 174, kind: 'bg_slanted', appear: 2.68, plane: 1 },
    { x: 262, w: 84, h: 192, kind: 'bg_curtain', appear: 2.95, plane: 2 },
    { x: 330, w: 74, h: 142, kind: 'bg_stepped', appear: 3.30, plane: 1 },
    // 中左至正中双主峰与群楼
    { x: 432, w: 84, h: 188, kind: 'bg_curtain', appear: 1.92, plane: 1 },
    { x: 496, w: 90, h: 234, kind: 'bg_stepped', appear: 2.02, plane: 2 },
    { x: 576, w: 82, h: 178, kind: 'bg_slanted', appear: 2.48, plane: 0 },
    { x: 642, w: 86, h: 214, kind: 'bg_curtain', appear: 2.25, plane: 2 },
    { x: 716, w: 94, h: 272, kind: 'bg_spire', appear: 1.62, plane: 2 }, // 全城主峰针尖摩天塔
    { x: 804, w: 84, h: 192, kind: 'bg_curtain', appear: 2.65, plane: 1 },
    { x: 874, w: 90, h: 230, kind: 'bg_slanted', appear: 2.92, plane: 2 },
    { x: 954, w: 82, h: 172, kind: 'bg_stepped', appear: 3.42, plane: 0 },
    // 中右至右岸高楼（完全隐藏剑锋收尖，直至拂雾显剑！）
    { x: 1020, w: 88, h: 206, kind: 'bg_curtain', appear: 3.72, plane: 2 },
    { x: 1098, w: 80, h: 164, kind: 'bg_stepped', appear: 4.12, plane: 1 },
    { x: 1164, w: 86, h: 186, kind: 'bg_slanted', appear: 4.44, plane: 2 },
    { x: 1238, w: 80, h: 146, kind: 'bg_curtain', appear: 4.82, plane: 1 },
    { x: 1304, w: 84, h: 162, kind: 'bg_stepped', appear: 5.12, plane: 2 },
    { x: 1378, w: 76, h: 126, kind: 'bg_slanted', appear: 5.48, plane: 1 },
    { x: 1442, w: 74, h: 118, kind: 'bg_curtain', appear: 5.76, plane: 2 },
    { x: 1492, w: 60, h: 86, kind: 'bg_stepped', appear: 6.04, plane: 0 },
  ];

  // =========================================================================
  // 3. 建筑端庄屋顶轮廓与柔和内凹剑格曲线
  // =========================================================================
  function getRoofProfile(b, u) {
    const k = b.kind;
    const d = abs(u - 0.5) * 2;
    if (k === 'pagoda_spire') {
      if (d < 0.09) return 1.0;
      if (d < 0.28) return 0.79 + 0.03 * pow((d - 0.09) / 0.19, 1.8);
      if (d < 0.50) return 0.61 + 0.03 * pow((d - 0.28) / 0.22, 1.8);
      if (d < 0.74) return 0.43 + 0.03 * pow((d - 0.50) / 0.24, 1.8);
      return 0.25 + 0.025 * pow((d - 0.74) / 0.26, 1.8);
    }
    if (k === 'water_pavilion') {
      if (d < 0.18) return 1.0;
      return 0.84 + 0.12 * (1 - d) + 0.04 * pow(d, 2.2);
    }
    if (k === 'double_eave') {
      if (d < 0.56) return 1.0;
      const t = (d - 0.56) / 0.44;
      return 0.87 + 0.13 * (1 - t) + 0.045 * pow(t, 2.1);
    }
    if (k === 'old_hall') {
      if (d < 0.64) return 1.0;
      const t = (d - 0.64) / 0.36;
      return 0.89 + 0.11 * (1 - t) + 0.03 * pow(t, 2.0);
    }
    if (k === 'wing_left') {
      return mix(0.62, 1.0, pow(u, 1.65));
    }
    if (k === 'wing_right') {
      return mix(1.0, 0.62, pow(1 - (1 - u), 0.60));
    }
    if (k === 'modern_stepped') {
      if (d < 0.52) return 1.0;
      if (d < 0.82) return 0.91;
      return 0.84;
    }
    if (k === 'modern_slanted_r') {
      return mix(1.0, 0.88, u);
    }
    if (k === 'modern_curtain') {
      return d < 0.86 ? 1.0 : 0.95;
    }
    if (k === 'sloping_veranda') {
      return mix(1.0, 0.64, pow(u, 0.94));
    }
    if (k === 'arch_bridge') {
      return mix(1.0, 0.46, u) + 0.14 * sin(u * PI);
    }
    if (k === 'pier_tip') {
      return max(0.04, pow(1 - u, 1.06));
    }
    return 1.0;
  }

  function getSwordRoofY(b, wx, u, prof) {
    if (b.kind === 'pier_tip') return max(0, (1 - u) * 5.2);
    if (b.role === 'guard_main') return prof * b.hSword;
    const envH = max(5, swordHalfHeight(wx));
    // 剑刃外缘保持平滑流利直锋（仅留 22% 屋檐微韵），既读得出亭台楼宇又呈绝美修直青锋！
    const shapedProf = mix(1.0, prof, b.role === 'guard' ? 0.84 : 0.24);
    return envH * shapedProf;
  }

  // =========================================================================
  // 4. 丰盈水墨飞白建筑笔触生成器
  // =========================================================================
  function buildInkBuilding(b, bIdx) {
    const out = [];
    const x0 = b.x;
    const w = b.w;
    const hCity = b.hCity;
    const isArchBridge = b.kind === 'arch_bridge';
    const isPier = b.kind === 'pier_tip';
    const isPagoda = b.kind === 'pagoda_spire';
    const isWing = b.kind === 'wing_left' || b.kind === 'wing_right';
    const isClassical =
      b.kind === 'double_eave' ||
      b.kind === 'water_pavilion' ||
      b.kind === 'old_hall' ||
      b.kind === 'sloping_veranda' ||
      isPagoda;

    // ---- 1) 屋顶主脊与飞檐 ----
    const roofPitch = isPier ? 5.6 : 5.2;
    const roofSteps = max(8, Math.round(w / roofPitch));
    for (let i = 0; i <= roofSteps; i++) {
      const u = i / roofSteps;
      const wx = x0 + u * w;
      const prof = getRoofProfile(b, u);
      const yCity = max(2, prof * hCity);
      const ySword = getSwordRoofY(b, wx, u, prof);

      const uPrev = max(0, (i - 1) / roofSteps);
      const uNext = min(1, (i + 1) / roofSteps);
      const slope = ((getRoofProfile(b, uNext) - getRoofProfile(b, uPrev)) * hCity) / max(1, (uNext - uPrev) * w);
      const h1 = hash2(bIdx * 211 + i, 37);
      const h2 = hash2(i * 73 + bIdx, 191);

      let ch = '=';
      if (isPier) {
        ch = i === roofSteps ? '>' : u > 0.66 ? '-' : '=';
      } else if (isPagoda && abs(u - 0.5) < 0.06) {
        ch = '^';
      } else if (isWing) {
        ch = abs(slope) > 0.48 ? (slope > 0 ? '/' : '\\') : '~';
      } else if (slope > 0.42) {
        ch = '/';
      } else if (slope < -0.42) {
        ch = '\\';
      } else if (isClassical && (u < 0.10 || u > 0.90)) {
        ch = '~';
      } else {
        ch = h1 > 0.52 ? '=' : h1 > 0.18 ? '-' : '_';
      }

      const size = isPier ? (i === roofSteps ? 12.5 : u > 0.72 ? 11 : 12.5) : isWing ? 12 : 12.8;
      const isCorner = u < 0.08 || u > 0.92 || (isPagoda && abs(u - 0.5) < 0.10);
      out.push({
        x: wx,
        yCity,
        ySword,
        relY: clamp(yCity / max(1, hCity)),
        uX: u,
        ch,
        mch: mirrorChar(ch),
        size,
        bold: isCorner || h2 > 0.50,
        color: isCorner || h1 > 0.40 ? COL_SNOW : COL_PAPER,
        alpha: (isPier ? 0.94 - u * 0.08 : 0.90 + 0.10 * h2) * b.depth,
        cat: 'roof',
        appear: b.appear,
        dur: b.dur,
        bIdx,
        role: b.role,
        h1,
        h2,
        phase: h1 * TAU,
        rowIdx: 99,
      });

      if (isClassical && !isPagoda && !isPier && yCity > 15 && i % 2 === 0 && u > 0.08 && u < 0.92) {
        out.push({
          x: wx,
          yCity: yCity - 4.2,
          ySword: max(3.5, ySword - 3.0),
          relY: clamp((yCity - 4.2) / max(1, hCity)),
          uX: u,
          ch: h2 > 0.5 ? '-' : '~',
          mch: h2 > 0.5 ? '_' : '~',
          size: 10,
          bold: false,
          color: COL_CREAM[3],
          alpha: 0.48 * b.depth,
          cat: 'roof_sub',
          appear: b.appear,
          dur: b.dur,
          bIdx,
          role: b.role,
          h1,
          h2,
          phase: h2 * TAU,
          rowIdx: 98,
        });
      }
    }

    // ---- 2) 主塔五叠重檐 + 古阁腰檐 ----
    const extraEaves = [];
    if (isPagoda) {
      extraEaves.push(
        { fracY: 0.78, span: 0.34 },
        { fracY: 0.60, span: 0.56 },
        { fracY: 0.42, span: 0.78 },
        { fracY: 0.24, span: 1.02 }
      );
    } else if (b.kind === 'double_eave' && hCity >= 30) {
      extraEaves.push({ fracY: 0.55, span: 1.04 });
    } else if (b.kind === 'water_pavilion') {
      extraEaves.push({ fracY: 0.52, span: 1.04 });
    }

    for (let ei = 0; ei < extraEaves.length; ei++) {
      const ev = extraEaves[ei];
      const ew = w * ev.span;
      const ex0 = x0 + (w - ew) * 0.5;
      const steps = max(6, Math.round(ew / 5.2));
      for (let i = 0; i <= steps; i++) {
        const eu = i / steps;
        const ed = abs(eu - 0.5) * 2;
        const curl = 0.028 * pow(ed, 2.2);
        const wx = ex0 + eu * ew;
        const yCity = (ev.fracY + curl) * hCity;
        const envH = b.role === 'guard_main' ? b.hSword : max(6, swordHalfHeight(wx));
        const ySword = (ev.fracY + curl) * envH;
        const h1 = hash2(bIdx * 313 + ei * 47 + i, 83);
        const ch = eu < 0.11 || eu > 0.89 ? '~' : h1 > 0.45 ? '=' : '-';
        out.push({
          x: wx,
          yCity,
          ySword,
          relY: ev.fracY,
          uX: clamp((wx - x0) / w),
          ch,
          mch: mirrorChar(ch),
          size: 12,
          bold: eu < 0.14 || eu > 0.86 || h1 > 0.62,
          color: h1 > 0.45 ? COL_SNOW : COL_PAPER,
          alpha: 0.86 * b.depth,
          cat: 'roof',
          appear: b.appear,
          dur: b.dur,
          bIdx,
          role: b.role,
          h1,
          h2: hash2(i, bIdx + 99),
          phase: h1 * TAU,
          rowIdx: 95 - ei,
        });
      }
    }

    if (isPagoda) {
      const cx = x0 + w * 0.5;
      for (let s = 0; s < 6; s++) {
        const fy = 0.81 + s * 0.036;
        const h1 = hash2(bIdx * 59 + s, 503);
        out.push({
          x: cx,
          yCity: fy * hCity,
          ySword: fy * b.hSword,
          relY: fy,
          uX: 0.5,
          ch: s === 5 ? '^' : s === 4 ? '!' : '|',
          mch: mirrorChar(s === 5 ? '^' : '|'),
          size: s >= 4 ? 12.5 : 13.5,
          bold: true,
          color: COL_SNOW,
          alpha: 0.96,
          cat: 'bone',
          appear: b.appear,
          dur: b.dur,
          bIdx,
          role: b.role,
          h1,
          h2: 0.85,
          phase: h1 * TAU,
          rowIdx: 90,
        });
      }
    }

    if (isPier) {
      for (let p = 0; p < 7; p++) {
        const u = 0.06 + p * 0.12;
        const wx = x0 + u * w;
        const h1 = hash2(bIdx * 89 + p, 271);
        out.push({
          x: wx,
          yCity: max(1.5, (1 - u) * 5.0),
          ySword: max(1.0, (1 - u) * 2.8),
          relY: 0.35,
          uX: u,
          ch: p % 2 === 0 ? '|' : ':',
          mch: ':',
          size: 10.5,
          bold: false,
          color: COL_CREAM[1],
          alpha: 0.64,
          cat: 'bone',
          appear: b.appear,
          dur: b.dur,
          bIdx,
          role: b.role,
          h1,
          h2: h1,
          phase: h1 * TAU,
          rowIdx: 1,
        });
      }
      return out;
    }

    // ---- 3) 精致细密飞白立面 + 清晰窗格（按修长比例优化网格间距） ----
    const stepX = 5.6;
    const stepY = hCity < 34 ? 5.6 : 6.4;
    const cols = max(5, Math.floor((w - 3) / stepX));
    const maxRows = max(2, Math.floor((hCity - 3) / stepY));

    for (let r = 0; r < maxRows; r++) {
      const yCity = 3.6 + r * stepY;
      const fracY = yCity / hCity;

      for (let c = 0; c <= cols; c++) {
        const uX = cols > 0 ? c / cols : 0.5;
        const wx = x0 + 1.5 + uX * (w - 3);
        const roofProf = getRoofProfile(b, uX);
        const roofY = roofProf * hCity;
        if (yCity > roofY - 3.6) continue;

        if (isPagoda) {
          const d = abs(uX - 0.5) * 2;
          if (fracY > 0.78 && d > 0.16) continue;
          if (fracY > 0.60 && d > 0.40) continue;
          if (fracY > 0.42 && d > 0.62) continue;
          if (fracY > 0.24 && d > 0.84) continue;
        }

        if (isArchBridge) {
          const archU = (uX - 0.48) / 0.30;
          if (abs(archU) < 1.0) {
            const archTop = (1 - archU * archU) * (hCity * 0.70);
            if (yCity < archTop - 1.4) continue;
          }
        }

        const h1 = hash2(bIdx * 173 + c * 19, r * 53 + 17);
        const h2 = hash2(r * 107 + bIdx, c * 43 + 29);
        const bristle =
          sin(uX * 22.0 + bIdx * 1.9 + fracY * 4.0) +
          0.62 * cos(fracY * 16.0 - uX * 9.0 + bIdx * 2.7) +
          0.35 * sin(uX * 45.0 + fracY * 28.0);
        const light = clamp(1.08 - 0.74 * pow(uX, 0.92) + 0.14 * fracY, 0.16, 1.0);

        const isLeftRim = c === 0;
        const isRightRim = c === cols;
        const isMidSpine = isPagoda && abs(uX - 0.5) < 0.08;
        const isWindowRow = !isArchBridge && (maxRows <= 4 ? r >= 1 : r >= 1 && r % 2 === 1);
        const isFloorBand = !isArchBridge && maxRows > 4 && r >= 2 && r % 2 === 0;
        const isWindowCol = c >= 1 && c <= cols - 1 && c % 2 === 1;

        const ySwordRoof = getSwordRoofY(b, wx, uX, roofProf);
        const ySword = (yCity / max(1, roofY)) * ySwordRoof;

        let ch = '';
        let cat = 'wash';
        let size = 10.6;
        let bold = false;
        let color = COL_CREAM[Math.floor(h1 * COL_CREAM.length)];
        let alpha = 0.60;

        if (isArchBridge) {
          const archU = (uX - 0.48) / 0.30;
          const onArchRim = abs(archU) < 1.05 && abs(yCity - (1 - archU * archU) * (hCity * 0.70)) < 3.6;
          if (onArchRim) {
            ch = archU < -0.25 ? '/' : archU > 0.25 ? '\\' : '-';
            cat = 'bone';
            size = 11.5;
            bold = true;
            color = COL_SNOW;
            alpha = 0.90;
          } else {
            if (h1 < 0.18) continue;
            ch = h1 > 0.62 ? '=' : h1 > 0.30 ? ':' : ';';
            cat = 'wash';
            size = 10.2;
            color = light > 0.6 ? COL_CREAM[1] : COL_INK_MID[0];
            alpha = 0.45 + 0.32 * light;
          }
        } else if (isLeftRim) {
          if (bristle < -1.30 && h1 < 0.35 && r > 0) continue;
          ch = h1 > 0.68 ? '!' : h1 > 0.16 ? '|' : ':';
          cat = 'bone';
          size = 11.8;
          bold = h2 > 0.54;
          color = h1 > 0.35 ? COL_SNOW : COL_PAPER;
          alpha = (0.76 + 0.18 * h2) * b.depth;
        } else if (isRightRim) {
          if (bristle < -0.55 && h1 < 0.45) continue;
          ch = h1 > 0.60 ? '|' : h1 > 0.28 ? ':' : '.';
          cat = 'bone';
          size = 10.2;
          color = COL_INK_MID[1];
          alpha = (0.32 + 0.20 * h2) * b.depth;
        } else if (isMidSpine) {
          if (r === 1 || r === 2) {
            ch = r === 1 ? '+' : '|';
            cat = r === 1 ? 'accent' : 'bone';
            size = r === 1 ? 13 : 12;
            bold = true;
            color = r === 1 ? COL_RED : COL_SNOW;
            alpha = 0.96;
          } else {
            ch = r % 3 === 0 ? '+' : '|';
            cat = 'bone';
            size = 11.5;
            bold = r % 3 === 0;
            color = r % 3 === 0 ? COL_SNOW : COL_PAPER;
            alpha = 0.86;
          }
        } else if (isWindowRow && isWindowCol) {
          const bandCluster = sin(c * 0.92 + bIdx * 1.8) * 0.55 + cos(r * 0.85 + bIdx * 1.1) * 0.45;
          const litThreshold = isClassical ? 0.50 : 0.56;
          const lit = h1 + bandCluster * 0.22 > litThreshold;
          if (lit) {
            cat = 'window_lit';
            ch = isClassical ? (h2 > 0.5 ? '+' : '=') : h2 > 0.58 ? '=' : h2 > 0.24 ? ':' : '"';
            size = 10.5;
            bold = h2 > 0.68;
            color = h2 > 0.34 ? COL_WARM : COL_SNOW;
            alpha = (0.78 + 0.20 * h2) * b.depth;
          } else {
            cat = 'window_dim';
            ch = h2 > 0.50 ? ':' : ';';
            size = 10;
            color = light > 0.65 ? COL_CREAM[4] : COL_INK_MID[1];
            alpha = (0.32 + 0.34 * light) * b.depth;
          }
        } else if (isFloorBand && uX > 0.08 && uX < 0.92) {
          if (bristle < -0.95 && h1 < 0.55) continue;
          cat = 'floor';
          ch = light > 0.72 && h2 > 0.45 ? '=' : h1 > 0.35 ? '-' : '~';
          size = 10;
          color = light > 0.68 ? COL_CREAM[2] : light > 0.42 ? COL_INK_MID[0] : COL_INK_MID[2];
          alpha = (0.28 + 0.38 * light) * b.depth;
        } else {
          const density = light * 0.86 + bristle * 0.22;
          if (density < 0.22 || (h1 > density + 0.28 && bristle < -0.2)) continue;
          cat = 'wash';
          if (density > 0.82) {
            ch = h2 > 0.62 ? '|' : h2 > 0.32 ? ':' : ';';
            size = 11;
            color = COL_CREAM[Math.floor(h2 * 3)];
            alpha = (0.46 + 0.26 * light) * b.depth;
          } else if (density > 0.52) {
            ch = h2 > 0.55 ? ':' : h2 > 0.25 ? ';' : '-';
            size = 10.2;
            color = light > 0.58 ? COL_CREAM[3 + (Math.floor(h2 * 3) % 3)] : COL_INK_MID[0];
            alpha = (0.32 + 0.26 * light) * b.depth;
          } else {
            ch = h2 > 0.5 ? '.' : ':';
            size = 9.5;
            color = COL_INK_MID[1 + (Math.floor(h2 * 2) % 2)];
            alpha = (0.20 + 0.20 * light) * b.depth;
          }
        }

        if (!ch) continue;
        const jx = cat === 'wash' ? (h1 - 0.5) * 1.2 : (h1 - 0.5) * 0.35;
        const jy = cat === 'wash' ? (h2 - 0.5) * 1.0 : 0;

        out.push({
          x: wx + jx,
          yCity: yCity + jy,
          ySword: ySword + jy * 0.38,
          relY: fracY,
          uX,
          ch,
          mch: mirrorChar(ch),
          size,
          bold,
          color,
          alpha: clamp(alpha, 0.06, 0.98),
          cat,
          appear: b.appear,
          dur: b.dur,
          bIdx,
          role: b.role,
          h1,
          h2,
          phase: (h1 * 0.7 + h2 * 0.3) * TAU,
          rowIdx: r,
        });
      }
    }

    return out;
  }

  function buildBgInkSkyline() {
    const out = [];
    BG_BUILDINGS.forEach((b, bi) => {
      const isHeroMid = b.plane === 2;
      const stepX = isHeroMid ? 6.4 : b.plane === 1 ? 7.6 : 9.0;
      const stepY = isHeroMid ? 7.8 : b.plane === 1 ? 9.0 : 10.4;
      const cols = max(5, Math.floor(b.w / stepX));
      const rows = max(6, Math.floor(b.h / stepY));

      for (let r = 0; r < rows; r++) {
        const yOff = 12 + r * stepY;
        const fy = r / max(1, rows - 1);
        for (let c = 0; c <= cols; c++) {
          const uX = cols > 0 ? c / cols : 0.5;
          const dMid = abs(uX - 0.5) * 2;
          const isMidCol = c === Math.round(cols * 0.5);

          if (b.kind === 'bg_stepped' && fy > 0.76 && dMid > 0.56) continue;
          if (b.kind === 'bg_spire') {
            if (fy > 0.86 && !isMidCol) continue;
            if (fy > 0.74 && fy <= 0.86 && dMid > 0.36) continue;
            if (fy > 0.60 && fy <= 0.74 && dMid > 0.66) continue;
          }
          if (b.kind === 'bg_slanted' && fy > mix(1.0, 0.78, uX)) continue;

          const isSpireTip = b.kind === 'bg_spire' && fy > 0.86 && isMidCol;
          const isTop =
            r === rows - 1 ||
            (b.kind === 'bg_stepped' && r === Math.floor(rows * 0.76) && dMid > 0.50) ||
            (b.kind === 'bg_spire' && (r === Math.floor(rows * 0.74) || r === Math.floor(rows * 0.60))) ||
            (b.kind === 'bg_slanted' && abs(fy - mix(1.0, 0.78, uX)) < 1.15 / rows);
          const isLeft =
            c === 0 ||
            (b.kind === 'bg_stepped' && fy > 0.76 && abs(uX - 0.22) < 0.09) ||
            (b.kind === 'bg_spire' && fy > 0.60 && fy <= 0.88 && abs(uX - (fy > 0.74 ? 0.31 : 0.16)) < 0.09);

          const h1 = hash2(bi * 149 + c * 23, r * 67 + 13);
          const h2 = hash2(r * 89 + bi, c * 37 + 7);
          const bristle = sin(uX * 16 + bi * 2.1) + 0.55 * cos(fy * 12 - uX * 6 + bi);
          const light = clamp(1.04 - 0.66 * uX + 0.12 * fy, 0.18, 1.0);
          const mistFoot = S(0.0, 0.20, fy);

          if (!isTop && !isLeft && !isSpireTip && (bristle < (isHeroMid ? -1.05 : -0.75) || h1 < (isHeroMid ? 0.20 : 0.32))) {
            continue;
          }

          let ch = '.';
          let lit = false;
          let size = isHeroMid ? 12 : b.plane === 1 ? 11 : 10;
          let bold = false;
          let col = COL_FAR_BODY[0];
          let a;

          if (isSpireTip) {
            ch = r === rows - 1 ? '^' : '|';
            size = 13;
            bold = true;
            col = COL_PAPER;
            a = 0.92;
          } else if (isTop) {
            ch = b.kind === 'bg_slanted' && uX > 0.35 ? '\\' : '=';
            bold = isHeroMid && h2 > 0.38;
            col = isHeroMid ? COL_PAPER : COL_FAR_TOP;
            a = isHeroMid ? 0.90 : b.plane === 1 ? 0.62 : 0.44;
          } else if (isLeft) {
            if (h1 < 0.12) continue;
            ch = h2 > 0.38 ? '|' : ':';
            col = isHeroMid ? COL_MID_TOP : COL_FAR_TOP;
            a = (isHeroMid ? 0.84 : b.plane === 1 ? 0.54 : 0.38) * (0.45 + 0.55 * mistFoot);
          } else if (r % 2 === 1 && c % 2 === 1 && h1 > (isHeroMid ? 0.55 : 0.72) && fy > 0.14) {
            lit = h2 > (isHeroMid ? 0.38 : 0.54);
            ch = lit ? (h2 > 0.62 ? '=' : ':') : ':';
            col = lit ? COL_WARM : isHeroMid ? COL_MID_EDGE : COL_FAR_BODY[0];
            a = (isHeroMid ? (lit ? 0.86 : 0.52) : lit ? 0.56 : 0.34) * (0.45 + 0.55 * mistFoot);
          } else if (r % 2 === 0 && h2 > 0.46 && isHeroMid) {
            ch = '-';
            col = light > 0.62 ? COL_MID_BODY[0] : COL_MID_BODY[2];
            a = (0.36 + 0.32 * light) * (0.45 + 0.55 * mistFoot);
          } else {
            ch = light > 0.68 && isHeroMid ? (h2 > 0.5 ? '|' : ':') : h2 > 0.55 ? ':' : h2 > 0.25 ? ';' : '.';
            col = isHeroMid
              ? light > 0.65
                ? COL_MID_BODY[0]
                : COL_MID_BODY[1]
              : COL_FAR_BODY[b.plane === 1 ? 0 : 1];
            a = (isHeroMid ? 0.32 + 0.36 * light : 0.22 + 0.24 * light) * (0.40 + 0.60 * mistFoot);
          }

          const windowSlot=!isSpireTip&&!isTop&&!isLeft&&fy>.09;
          const lightKey=hash2(31*bi+73*c,181*r+353), lamp=hash2(211*bi+13*c,47*r+757);
          if(windowSlot){
            if(lamp<.12){
              lit=true;ch=lightKey>.43?'=':':';col=lightKey>.5?COL_WARM:'#f2c987';
              a=(isHeroMid?.90:b.plane===1?.73:.56)*(.68+.32*mistFoot);
            } else if(lit){
              lit=false;ch=':';col=isHeroMid?COL_MID_BODY[0]:COL_FAR_BODY[0];a=isHeroMid?.57:.36;
            }
          }
          const wx = b.x + uX * b.w + (h1 - 0.5) * 1.2;
          out.push({
            x: wx,
            yOff,
            fy,
            ch,
            mch: mirrorChar(ch),
            size,
            bold,
            color: col,
            alpha: clamp(a, 0.08, 0.90),
            appear: b.appear,
            h1,
            lit,windowSlot,lightKey,bi,row:r,
            plane: b.plane,
          });
        }
      }
    });
    return out;
  }

  const CITY_CELLS = [];
  BUILDINGS.forEach((b, idx) => {
    const strokes = buildInkBuilding(b, idx);
    for (const s of strokes) CITY_CELLS.push(s);
  });
  CITY_CELLS.sort((a, b) => a.bold - b.bold || Math.round(a.size) - Math.round(b.size));

  const BG_CELLS = buildBgInkSkyline();
  BG_CELLS.sort((a, b) => a.bold - b.bold || Math.round(a.size) - Math.round(b.size));

  const FAR_MOUNTAINS = [];
  for (let ridge = 0; ridge < 2; ridge++) {
    const baseY = ridge === 0 ? 316 : 356;
    for (let i = 0; i < 150; i++) {
      const u = i / 149;
      const x = 40 + u * 1520;
      const h =
        ridge === 0
          ? 48 * sin(u * PI * 1.45 + 0.4) + 26 * sin(u * PI * 3.8 + 1.2) + 14 * cos(u * PI * 7.2)
          : 34 * sin(u * PI * 2.1 + 1.8) + 20 * cos(u * PI * 4.9 + 0.5);
      const y = baseY - max(0, h);
      const h1 = hash2(ridge * 317 + i, 881);
      if (h1 < 0.25) continue;
      FAR_MOUNTAINS.push({
        x,
        y,
        ch: h1 > 0.72 ? '~' : h1 > 0.42 ? '-' : '.',
        alpha: (ridge === 0 ? 0.22 : 0.17) * sin(u * PI) * (0.65 + 0.35 * h1),
        appear: 1.6 + u * 3.4,
      });
    }
  }

  const BUILDING_MASKS = BUILDINGS.filter((b) => b.kind !== 'pier_tip' && b.kind !== 'arch_bridge').map((b) => {
    const pts = [];
    const segs = 12;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const prof = getRoofProfile(b, u);
      pts.push({ x: b.x + u * b.w, yCity: prof * b.hCity });
    }
    return { b, pts };
  });

  // =========================================================================
  // 5. 湖岸活墨丝流 + 湖面水墨涟漪 + 暖灯流光 + 拂雾丝带 + 飞白碎墨
  // =========================================================================
  const SHORE_LANES = [
    [-1.48, 10, 0.28, 0.46],
    [-1.02, 11, 0.42, 0.65],
    [-0.64, 12, 0.60, 0.80],
    [-0.28, 13, 0.84, 0.92],
    [0.0, 15, 1.0, 1.0],
    [0.28, 13, 0.80, 0.90],
    [0.68, 12, 0.54, 0.76],
    [1.08, 11, 0.38, 0.60],
    [1.52, 10, 0.25, 0.42],
  ];

  const SHORE_THREADS = SHORE_LANES.map(([v, size, alpha, wet], li) => {
    const span = 1520;
    const pitch = size * 0.66;
    const count = Math.ceil(span / pitch);
    const phase = hash2(li + 911, 43) * TAU;
    const pts = [];
    for (let j = 0; j < count; j++) {
      const a = hash2(li * 131 + j, 354);
      const b = hash2(j * 17 + 11, li + 9);
      const c = hash2(j * 29 + 454, li * 7 + 644);
      const u = (j + 0.18 + a * 0.64) / count;
      const x = 40 + u * span;
      const group = sin(21 * u + phase) + cos(37 * u - 1.7 * phase);
      if (a > wet + 0.16 * group && abs(v) > 0.1) continue;
      pts.push({
        x,
        u,
        a,
        b,
        c,
        inSword: x >= LAYOUT_X0 && x <= LAYOUT_X1,
        isGuardAxis: li === 4 && abs(x - LAYOUT_MARK) < 5.5,
      });
    }
    return { v, size, alpha, wet, phase, li, pts };
  });

  const LAKE_WAVES = [];
  for (let row = 0; row < 15; row++) {
    const yOff = 20 + row * 21;
    for (let i = 0; i < 54; i++) {
      const h1 = hash2(row * 103 + i, 617);
      if (h1 < 0.46) continue;
      LAKE_WAVES.push({
        x: 42 + i * 28.5 + (h1 - 0.5) * 18,
        yOff,
        row,
        h1,
        ch: h1 > 0.80 ? '~' : h1 > 0.60 ? '-' : '.',
        size: row < 5 ? 12 : 10.5,
      });
    }
  }

  // All bands and towers share this front. Passage occurs at each tower's centre.
  const V18_MIST_X = 1790, V18_MIST_DX = 800;
  const mistTimeAt = x=>16.10 + (V18_MIST_X-x)/V18_MIST_DX;
  const MIST_BANDS = [
    {y:276,amp:24,width:282,size:12,alpha:.36,seed:19,col:'#6b6967'},
    {y:333,amp:25,width:344,size:13,alpha:.42,seed:31,col:'#827c71'},
    {y:389,amp:18,width:322,size:14,alpha:.52,seed:71,col:'#9b9384'},
    {y:435,amp:12,width:378,size:14,alpha:.48,seed:83,col:'#9b9384'},
    {y:517,amp:14,width:356,size:13,alpha:.42,seed:23,col:'#827c71'},
    {y:572,amp:26,width:310,size:12,alpha:.36,seed:97,col:'#6b6967'},
  ].map((band,i)=>{
    // Flexible, split ink filaments, not particles repeatedly reseeded on each frame.
    const pts=[];
    const marks=['~=-','-~','---','::','-.','~','-','.-','.',':','--~','--','~:'];
    for(let r=-3;r<=3;r++){
      let x=-band.width+14*hash2(r+75,band.seed);
      for(let j=0;x<band.width*1.3;j++){
        const h=hash2(119*j+band.seed,r+11),n=hash2(83*j+band.seed,r+15);
        const ch=marks[Math.floor(h*marks.length)];
        const u=x/band.width, dens=1-S(.05,u>0?1.26:1,abs(u));
        const wt=dens*(1-.155*abs(r))*(.47+.53*n);
        if(wt>.08 && (r===0||h>.07*abs(r)))pts.push({
          // x goes through the same bank transform as the V17 scene.
          x:1600-x, off:r*6.4+(n-.5)*3,phase:2.2*u+(i+r)*.45,wt,ch
        });
        x+=band.size*.56*ch.length+1.6+n*7;
      }
    }
    return {...band,pts};
  });

  const WATER_LANTERNS = [108, 224, 395, 492, 628, 720, 864, 944, 1086, 1228, 1344, 1430].map((x, idx) => ({
    x,
    len: 6 + (idx % 3) * 2,
    phase: hash2(idx, 619) * TAU,
    appear: 2.2 + abs(x - 520) * 0.0034,
    warm: idx === 2 ? COL_RED : COL_AMBER,
  }));

  const SHED_FLECKS = Array.from({ length: 150 }, (_, i) => {
    const u = hash2(i, 821);
    const x = mix(90, 1520, u);
    const side = hash2(i, 947) > 0.5 ? -1 : 1;
    const h = swordHalfHeight(x);
    return {
      x,
      yOff: side * (h * (0.50 + 0.75 * hash2(i, 317))),
      vx: -30 - 105 * hash2(i, 431),
      vy: side * (10 + 48 * hash2(i, 577)) + (hash2(i, 613) - 0.5) * 28,
      delay: hash2(i, 733) * 0.52,
      ch: ['.', ':', "'", '-', '~', ','][Math.floor(hash2(i, 199) * 6)],
      size: 10 + Math.floor(hash2(i, 251) * 4),
      col: COL_CREAM[Math.floor(hash2(i, 389) * COL_CREAM.length)],
    };
  });

  // =========================================================================
  // 5B. 镜湖纸本前调。起盘、击水与四道水纹均使用全局时间。
  // =========================================================================
  const DROP_X = 800;
  const DIAL_IMPACT = 3.60, DIAL_RIPPLES_END = 5.45;

  const PRELUDE_MOTES = Array.from({ length: 34 }, (_, i) => ({
    x: 90 + hash2(i, 71) * 1420,
    y: 78 + hash2(i, 193) * 355,
    vx: (hash2(i, 281) - 0.5) * 14,
    vy: (hash2(i, 353) - 0.5) * 6,
    ch: ['.', ':', "'", '·'][Math.floor(hash2(i, 419) * 4)],
    phase: hash2(i, 521) * TAU,
    alpha: 0.08 + 0.16 * hash2(i, 613),
  }));

  const SPLASH_DROPLETS = [
    { vx: -58, vy: -82, ch: '\\', size: 11, delay: 0.0 },
    { vx: -32, vy: -116, ch: "'", size: 12, delay: 0.01 },
    { vx: -12, vy: -138, ch: '.', size: 12, delay: 0.02 },
    { vx: 12, vy: -136, ch: '.', size: 12, delay: 0.02 },
    { vx: 34, vy: -114, ch: "'", size: 12, delay: 0.01 },
    { vx: 60, vy: -80, ch: '/', size: 11, delay: 0.0 },
  ];

  const PRELUDE_RIPPLES = [
    { start: DIAL_IMPACT, dur: 1.85, maxRx: 780, count: 126, alpha: .94, size: 14 },
    { start: 3.76, dur: 1.69, maxRx: 630, count: 102, alpha: .78, size: 13 },
    { start: 3.94, dur: 1.51, maxRx: 480, count: 80, alpha: .60, size: 12 },
    { start: 4.14, dur: 1.31, maxRx: 340, count: 62, alpha: .44, size: 11 },
  ];

  // 同一套版式、遮挡顺序和时钟。仅在排字后、投影前换岸，绝不翻转字形画布。
  const FLIP_X = { '/':'\\', '\\':'/', '<':'>', '>':'<', '[':']', ']':'[', '(':')', ')':'(', '{':'}', '}':'{' };
  const otherBank = x => STAGE_W - x;
  const SWORD_X0_R = otherBank(LAYOUT_X0);
  const SWORD_X1_L = otherBank(LAYOUT_X1);
  const GUARD_CX = otherBank(LAYOUT_MARK);
  const GRIP_CX = otherBank(LAYOUT_ANCHOR);
  const U_MARK = GRIP_CX - GUARD_CX;
  function moveType(rows) {
    for (const p of rows) {
      if (p.x !== undefined) p.x = otherBank(p.x);
      if (p.vx !== undefined) p.vx = -p.vx;
      if (p.ch) p.ch = FLIP_X[p.ch] || p.ch;
      if (p.mch) p.mch = FLIP_X[p.mch] || p.mch;
    }
  }
  for (const rows of [CITY_CELLS, BG_CELLS, FAR_MOUNTAINS, LAKE_WAVES, WATER_LANTERNS,
    SHED_FLECKS, PRELUDE_MOTES, SPLASH_DROPLETS]) moveType(rows);
  for (const lane of [...BUILDING_MASKS, ...SHORE_THREADS, ...MIST_BANDS]) moveType(lane.pts);


  function dialTick(angle, fine) {
    const slot=((Math.round(angle/(PI*.25))%4)+4)%4;
    return fine ? '-:·:'[slot] : '|/-\\'[slot];
  }
  // V18 | 盘上与水下共用同一份版心坐标，倒影只改落点，不变换字形。
  const PRELUDE_LOCK = 1.75, DIAL_CY = 260, DIAL_FALL_START = 3.04;
  const DIAL_SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun",serif';
  const DIAL_WAYPOINTS = ['离','坤','兑','乾','坎','艮','震','巽'];
  // 三爻从内而外；内卦六行自上而下，最后上坎下离，初九、六二、九三、六四、九五、上六。
  const OUTER_YAO = ['101','000','110','111','010','001','100','011'];
  const HEX_ROWS = ['011010','111111','000000','101010','010101'];
  const HEX_BEATS = [.70,1.12,1.38,1.56];
  const DIAL_BITS = Array.from({length:30},(_,i)=>({
    x:1022+(hash2(i,1511)-.5)*(i%3===2?17:25),
    y:[224,260,298][i%3]+(hash2(i,1512)-.5)*(i%3===2?17:25),
    bow:18+hash2(i,1513)*31,
    tail:hash2(i,1514)*.071,
    fill:i%3===2?COL_RED:COL_PAPER,
    ch:':.-+'[i%4],
  }));
  const DIAL_WATER = Array.from({length:235},(_,i)=>{
    const n=i-117, grain=hash2(i,6181);
    return {x:DROP_X+n*6.14, d:abs(n)/117, phase:hash2(i,6171)*TAU,
      ch:n===0||grain>.26?'-':grain<.09?':':'.'};
  });

  function paintV18Lake(g,t) {
    // 第一、二帧的纤维在缓移；水线严格在 0.04s 才出现。
    const a=(1-S(3.16,4.42,t))*(.47+.53*S(0,.38,t));
    if(a>.004){
      g.font=fontSpec(12,false);g.fillStyle=COL_WARM;
      for(const m of PRELUDE_MOTES){
        const q=a*m.alpha*(.73+.27*sin(t*1.8+m.phase));
        if(q<.012)continue;
        g.globalAlpha=q;
        g.fillText(m.ch,m.x+m.vx*t,m.y+m.vy*t);
      }
      g.font=fontSpec(14,false);g.fillStyle=COL_PAPER;
      for(let i=0;i<7;i++){
        const m=PRELUDE_MOTES[i], p=m.phase;
        g.globalAlpha=a*(.25+.13*cos(t*3.6+p))+.085*(1-S(.04,.38,t));
        g.fillText(i%3===0?':':'.',m.x+10+23*sin(t*2.5+p),m.y+12*cos(t*1.7+p));
      }
    }
    if(t<.04)return;
    const head=.074+1.005*easeOutCubic(.04,1.67,t);
    g.fillStyle=COL_CREAM[0];g.font=fontSpec(10,false);
    for(const part of DIAL_WATER){
      if(part.d>head)continue;
      const wet=S(part.d,part.d+.07,head)*(1-S(3.85+.67*part.d,4.25+.70*part.d,t));
      if(wet<.008)continue;
      g.globalAlpha=wet*(.28+.06*sin(part.phase+t*1.85));
      g.fillText(part.ch,part.x,HORIZON_Y);
    }
  }

  function paintV18Dial(g,t,mirror) {
    const ready=S(.09,.85,t), fold=ease(2.60,DIAL_FALL_START,t);
    const ink=1-S(2.78,3.012,t);
    if(ink<.002||ready<=0)return;
    const sy=mirror?-.54:1, cy=mirror?HORIZON_Y+(HORIZON_Y-DIAL_CY)*.54:DIAL_CY;
    const wet=mirror?.28*S(.16,.68,t):1;
    const dx=y=>mirror?1.95*sin((y-cy)*.136-t*1.63)+1.1*cos((y-cy)*.34+t*1.39):0;
    const grain=y=>mirror?.74+.20*cos((y-cy)*.23+t*1.51)+.06*sin((y-cy)*.45-t*2.7):1;
    const span=(.76+.24*ready)*(1-fold), brake=1-ease(.09,PRELUDE_LOCK,t);
    const rot=-.38*brake+.29*fold;
    const locked=S(PRELUDE_LOCK-.04,PRELUDE_LOCK,t)*(1-S(2.69,2.93,t));
    // 细环几近墨痕；在每个八分位保留飞白，两圈相向定住。
    for(let pass=0;pass<2;pass++){
      const outer=pass===0,n=outer?96:64, r=(outer?148:104)*span;
      g.font=fontSpec(outer?12:10,false);
      for(let i=0;i<n;i++){
        const slot=i%(n/8), major=slot===0;
        if(slot===1||slot===n/8-1)continue;
        const ang=-PI*.5+i*TAU/n+(outer?rot:-1.28*rot);
        const reveal=S(.055+.125*(slot/(n/8)),.57+.24*(slot/(n/8)),t);
        const y=cy+sin(ang)*r*sy;
        const density=hash2(i,outer?1521:1522);
        g.fillStyle=major?COL_PAPER:COL_CREAM[1];
        g.globalAlpha=(major?.72:outer?.35+.21*density:.25+.21*density)*reveal*ink*wet*grain(y);
        const ch=major?(outer?'+':':'):outer?dialTick(ang+PI*.5,false):slot%2?'.':':';
        g.fillText(mirror?mirrorChar(ch):ch,DROP_X+cos(ang)*r+dx(y),y);
      }
    }
    const show=S(.32,1.17,t)*(1-S(2.67,2.91,t))*wet;
    if(show>.002){
      g.font=fontSpec(mirror?8:10,true);
      g.fillStyle=COL_CREAM[1];
      for(let i=0;i<8;i++){
        const theta=-PI*.5+i*TAU/8+rot, co=cos(theta), si=sin(theta);
        const ch=['-','\\','|','/'][i%4];
        for(let j=0;j<3;j++){
          const r=(118+j*8)*span;
          for(let k=0;k<6;k++){
            if(OUTER_YAO[i][j]==='0'&&(k===2||k===3))continue;
            const tan=(k-2.5)*(mirror?4.6:5.05)*span;
            const y=cy+(si*r+co*tan)*sy;
            g.globalAlpha=(.45+.13*locked)*show*grain(y);
            g.fillText(mirror?mirrorChar(ch):ch,DROP_X+co*r-si*tan+dx(y),y);
          }
        }
      }
    }
    if(!mirror){
      g.font='15px '+DIAL_SERIF;g.fillStyle=COL_CREAM[0];
      g.globalAlpha=.64*S(.30,1.13,t)*(1-S(2.60,2.88,t));
      for(let i=0;i<8;i++){
        const a=-PI*.5+i*TAU/8+rot;
        g.fillText(DIAL_WAYPOINTS[i],DROP_X+cos(a)*178*span,cy+sin(a)*178*span);
      }
    }
    // 四记木玉声对应补写/抽去正中两格；六线自下往上排，不闪替整幅卦。
    let beat=-1;
    for(let i=0;i<HEX_BEATS.length;i++)if(t>=HEX_BEATS[i])beat=i;
    g.font=fontSpec(15,true);
    for(let row=5;row>=0;row--){
      const enter=.27+(5-row)*.062;
      const on=S(enter,enter+.117,t)*ink*wet;
      if(on<.002)continue;
      const u=beat<0?1:S(0,.122,t-HEX_BEATS[beat]-(5-row)*.010);
      const was=HEX_ROWS[max(0,beat)][row]==='1'?1:0;
      const is=HEX_ROWS[beat+1][row]==='1'?1:0;
      const dy=(row-2.5)*16*(1-fold);
      const pulse=abs(was-is)*sin(PI*u);
      const y=cy+(dy-1.7*pulse)*sy;
      g.fillStyle=pulse>.54?COL_SNOW:COL_PAPER;
      for(let i=0;i<8;i++){
        const stroke=i===3||i===4?mix(was,is,u):1;
        if(stroke<.002)continue;
        g.globalAlpha=on*(.84+.14*locked+.11*pulse)*grain(y)*stroke;
        g.fillText('=',DROP_X+(i-3.5)*(8.65+.32*pulse)*(1-fold)+dx(y),y);
      }
    }
    const q=ramp(PRELUDE_LOCK,2.25,t), ring=sin(PI*q)*(1-q*.65)*wet;
    if(ring>.002){
      const r=42+44*easeOutCubic(0,1,q);
      g.font=fontSpec(9,false);
      for(let i=0;i<36;i++){
        const a=i*TAU/36, y=cy+sin(a)*r*sy;
        g.fillStyle=i%9===0?COL_RED:COL_PAPER;
        g.globalAlpha=ring*(i%9===0?.94:.58)*grain(y);
        g.fillText(i%9===0?':':'.',DROP_X+cos(a)*r+dx(y),y);
      }
    }
    if(locked>.002){
      g.font=fontSpec(15,true);g.fillStyle=COL_RED;g.globalAlpha=locked*.98*wet;
      g.fillText('+',DROP_X+dx(cy),cy);
    }
  }

  function paintV18Title(g,t) {
    const enter=S(1.78,1.92,t), nameA=enter*(1-S(2.68,2.80,t));
    if(nameA>.001){
      const lift=6*(1-enter);
      g.font='28px '+DIAL_SERIF;g.fillStyle=COL_PAPER;g.globalAlpha=nameA;
      g.fillText('算',1022,224+lift);g.fillText('了',1022,260+lift);
      g.strokeStyle=COL_RED;g.lineWidth=1.25;
      g.strokeRect(1013,289+lift,18,18);
      g.fillStyle=COL_RED;g.font='12px '+DIAL_SERIF;
      g.fillText('算',1022,298+lift);
    }
    if(t<2.68||t>=DIAL_FALL_START)return;
    g.font=fontSpec(9,false);
    for(const m of DIAL_BITS){
      const q=ease(2.68+m.tail,3.01+m.tail*.38,t);
      const a=S(2.68+m.tail,2.78+m.tail*.5,t)*(1-S(.77,1,q));
      g.globalAlpha=.83*a;g.fillStyle=m.fill;
      g.fillText(m.ch,mix(m.x,DROP_X,q),mix(m.y,DIAL_CY,q)-sin(PI*q)*m.bow);
    }
  }

  function paintV18Drop(g,t) {
    if(t<2.85||t>=DIAL_IMPACT+.115)return;
    const u=ramp(DIAL_FALL_START,DIAL_IMPACT,t);
    const y=mix(DIAL_CY,HORIZON_Y,pow(u,2.15));
    const a=S(2.85,3.035,t);
    if(u>0){
      const trail=a*S(.035,.21,u)*(1-S(DIAL_IMPACT,DIAL_IMPACT+.115,t));
      for(let i=0;i<8;i++){
        const f=(i+1)/8, ty=y-(i+1)*(6.2+7.95*u);
        if(ty<DIAL_CY-4)continue;
        g.globalAlpha=trail*(.82-.72*f);
        g.font=fontSpec(14-i*.68,false);
        g.fillStyle=i<2?COL_SNOW:i<5?COL_PAPER:COL_CREAM[0];
        g.fillText(i<3?'|':i<6?':':'.',DROP_X,ty);
      }
    }
    if(t>=DIAL_IMPACT)return;
    const ry=HORIZON_Y+(HORIZON_Y-y)*.54;
    g.font=fontSpec(13,true);g.fillStyle=COL_CREAM[2];
    g.globalAlpha=a*(.18+.32*u);
    g.fillText(':',DROP_X+(1-u)*1.15*sin(t*5),ry);
    g.font=fontSpec(14,true);g.fillStyle=COL_SNOW;g.globalAlpha=a*.91;
    g.fillText('|',DROP_X,y-5);
    g.font=fontSpec(18,true);g.globalAlpha=a;g.fillStyle=COL_PAPER;
    g.fillText('+',DROP_X,y);
    g.font=fontSpec(12,true);g.fillStyle=COL_RED;
    g.fillText('+',DROP_X,y+1.1*(1-u));
  }

  function paintV18Prelude(g,time) {
    g.save();
    paintV18Lake(g,time);
    if(time<DIAL_FALL_START){
      paintV18Dial(g,time,true);
      paintV18Dial(g,time,false);
      paintV18Title(g,time);
    }
    paintV18Drop(g,time);
    g.restore();
  }

  function paintV17Boat(g,time,opacity) {
    // V18 single dark awning, upturned bow, short wet reflection and long wake.
    if(time<=7.10||time>=15.60)return;
    const a=S(7.10,7.86,time)*(1-S(14.67,15.60,time))*opacity;
    if(a<.006)return;
    const x=mix(180,680,ramp(7.10,15.60,time));
    const y=HORIZON_Y+88+1.16*sin(time*2.86)+.38*sin(time*4.78);
    const glow=.90+.065*cos(time*5.48)+.035*sin(time*8.3);
    g.save();
    g.font=fontSpec(12,false);
    for(let i=0;i<19;i++){
      const q=i/18, dx=mix(0,135,q), width=2+q*(15+2.2*cos(time*1.45+i*.3));
      const shimmer=.80+.20*cos(time*3.35+i*1.53);
      g.globalAlpha=a*mix(.69,.12,q)*shimmer;
      g.fillStyle=i<7?COL_CREAM[3]:COL_INK_MID[0];
      const shift=sin(time*3.20+i*.89)*(1.0+1.75*q), tx=x-27-dx+shift;
      g.fillText('~-:.'[i%4],tx,y+1-width);
      g.fillText('-~:.'[i%4],tx+2.3,y+2+width);
      if(i%2===0) {
        g.globalAlpha*=.46;g.fillText('~-',tx-3,y+3+.6*width);
      }
    }
    // A few dark, typographic occluders stop distant reflections showing through the canopy.
    g.font=fontSpec(15,true);g.fillStyle='#0e1015';g.globalAlpha=.87*a;
    g.fillText('####',x-4,y-7);g.fillText('######',x-1,y);
    g.fillStyle=COL_INK_MID[0];g.font=fontSpec(12,false);g.globalAlpha=a*.46;
    g.fillText('/---~~--\\',x+1.1*sin(time*3.1),y+9);
    g.globalAlpha=a*.34;g.fillText('~-:',x-3+3*cos(time*4),y+15);
    g.fillStyle=COL_WARM;
    for(let j=0;j<8;j++){
      const q=j/7,fl=.80+.20*sin(time*4.2-1.17*j);
      const tx=x+25+sin(time*3.6-.91*j)*(1.5+2.3*q), ty=y+7+6.1*j;
      g.globalAlpha=a*glow*fl*(.91-.68*q);
      g.fillText(j<4?'~:-~'[j]:':~.-'[j-4],tx,ty);
      if(j<5){
        g.globalAlpha*=.58; g.fillText(j%2?'.':'-',tx-5.8+q*3,ty+.8);
        g.fillText(j%2?'~':'.',tx+5.8-q*3,ty-.7);
      }
    }
    g.translate(x,y);g.rotate(.022*sin(time*2.62)+.010*cos(time*4.88));
    g.font=fontSpec(12,false);
    g.globalAlpha=a*.75;g.fillStyle=COL_CREAM[3];g.fillText('.---.',-4,-16);
    g.globalAlpha=a*.93;g.fillStyle=COL_PAPER;
    g.fillText('/   \\',-4,-10);g.fillText('------',-4,-4);
    g.globalAlpha=.62*a;g.fillText('| : |',-4,-6);
    g.fillStyle=COL_CREAM[3];g.globalAlpha=a*.84;
    g.fillText('--=======-',0,0);
    g.font=fontSpec(14,true);g.fillStyle=COL_PAPER;
    g.globalAlpha=a*.97;g.fillText('\\_______/',0,-1);
    g.font=fontSpec(11,false);g.globalAlpha=.80*a;g.fillText('~',-33,-3);
    g.fillText('/',31,-4);g.fillText('|',24,-7);
    g.font=fontSpec(15,true);g.globalAlpha=a*glow;g.fillStyle=COL_WARM;
    g.fillText('*',24,-12);
    g.font=fontSpec(11,true);g.globalAlpha=a*.93;g.fillStyle=COL_RED;g.fillText('.',24,-17);
    g.restore();
  }

  // City timing is separated from V17 geometry and from the recorded print plate.
  // A start and a duration for each building; no deformation of profile data.
  const V18_ZONES={
    guardMain:[6.40,1.33],guardL:[6.58,.83],guardR:[6.66,.83],
    pommel:[6.98,.93],grip1:[7.06,.83],grip2:[7.18,.83],grip3:[7.29,.83],
    b03:[7.43,.98],b07:[7.66,.94],b10:[7.9,.90],
    tip1:[8.04,.90],tip2:[8.20,.85],tip3:[8.40,.80],
    b01:[9.60,1.51],b02:[9.73,1.47],b04:[9.94,1.41],b05:[10.05,1.35],
    b06:[10.27,1.38],b08:[10.47,1.26],b09:[10.64,1.23],b11:[10.84,1.14],
  };
  for(const cell of CITY_CELLS){
    const z=V18_ZONES[BUILDINGS[cell.bIdx].id];
    // Visible floor-by-floor growth follows actual height, including individual pagoda eaves.
    const fraction=clamp(cell.yCity/BUILDINGS[cell.bIdx].hCity);
    const roof=cell.cat==='roof'||cell.cat==='roof_sub';
    const band=cell.cat==='bone'?.02:roof?.11:cell.cat==='window_lit'?.32:.14;
    cell.v18Start=z[0]+z[1]*(.61*fraction+band+(roof?cell.uX*.14:cell.h1*.09));
    cell.v18Span=roof?.36:.46;
  }
  for (const b of BG_BUILDINGS){
    const cx=otherBank(b.x+b.w*.5), u=clamp((cx-72)/1435);
    b.v18Mist=mistTimeAt(cx);
    b.v18Start=9.8+1.48*u + .16*hash2(b.x,269);
  }
  for (const cell of BG_CELLS){
    const b=BG_BUILDINGS[cell.bi];
    cell.v18Birth=b.v18Start + cell.fy*(.98+.34*(b.h/272)) + .06*cell.h1;
    cell.v18On=max(cell.v18Birth+.16,b.v18Start+.54+.86*cell.fy+.29*cell.lightKey);
    cell.v18Lift=b.v18Mist-.055+.055*cell.plane+.084*(cell.h1-.5);
    cell.v18Foam=cell.h1>.65?'~':cell.h1>.36?'-':'.';
  }

  // Two strata of horizontal ink. The cloudlets form connected ridges, never confetti.
  const V18_CLOUDS = [];
  for(let k=0;k<2;k++){
    const groups=k?[[118,172,352],[625,215,285],[1040,164,364],[1490,188,241]]:
      [[237,104,320],[782,129,290],[1313,92,335]];
    for(const [cx,cy,rad] of groups){
      for(let r=0;r<4;r++){
        const seed=cx+r*91, start=-rad+hash2(seed,1)*rad*.35;
        for(let dx=start,j=0;dx<rad;j++){
          const h=hash2(seed,1+j),v=hash2(seed,35+j);
          const ch=h>.79?'~~-':h>.53?'--':h>.31?'.-':'...';
          const u=dx/rad;
          const lineY=cy+9*sin(4.7*u+cx)+5*cos(8.2*u)-14*expFall(15*(u+.23)*(u+.23));
          const wt=(1-S(.48,1,abs(u)))*(.08+.05*v);
          if(wt>.024 && h>r*.095) V18_CLOUDS.push({ x:cx+dx, y:clamp(lineY+4.3*r+v*4,65,235), k,wt,ch });
          dx+=16+v*19;
        }
      }
    }
  }
  function paintV18Air(g,now){
    const ink=S(3.60,4.85,now)*(1-S(16.10,17.46,now));
    if(ink<.01)return;
    g.font=fontSpec(12,false);
    for(const p of V18_CLOUDS){
      g.fillStyle=p.k?'#55555a':'#43454d';
      g.globalAlpha=p.wt*ink;
      g.fillText(p.ch,p.x+(p.k?-3.8:2.1)*(now-9),p.y+1.6*sin(now*.51+p.x*.005));
    }
    g.font=fontSpec(11,false);g.fillStyle=COL_MIST[1];
    for(const mt of FAR_MOUNTAINS) {
      const a=S(3.62,5.48,now)*ink*mt.alpha;
      if(a<.015)continue;
      g.globalAlpha=a;g.fillText(mt.ch,mt.x-1.7*(now-6),mt.y);
    }
  }


  // Heritage type ornaments. Coordinates are anchored at the wet foot of each group.
  const V18_OLD=[];
  function oldGroup(x,sz,rows,alpha,seed,ink){
    const leading=sz*.64;
    const birth=4+.40*abs(800-x)/680+.07*hash2(seed,127);
    const fade=6.30+.42*hash2(seed,109);
    for(let j=0;j<rows.length;j++){
      const y=10+(rows.length-1-j)*leading;
      const row=rows[j];
      for(let i=0;i<row.length;i++) {
        const ch=row[i];
        if(ch===' ')continue;
        const h=hash2(i+11*j,seed), col=ink===1?COL_CREAM[3]:ink===2?COL_CREAM[1]:j<2?COL_PAPER:COL_CREAM[1];
        V18_OLD.push({x:x+(i-(row.length-1)*.5)*sz*.51,y,ch,mch:mirrorChar(ch),
          sz,h,col,a:alpha*(.78+.22*h),birth:birth+.004*(y-10), fade:fade+h*.14});
      }
    }
  }
  const v18HutA=['/\\','/  \\','/__|_\\','| || |'];
  const v18HutB=['/\\','/|\\','/__|__\\','| :|: |'];
  const v18HutC=['/\\','/_\\','||'];
  const v18Fir=['^','/|\\','/ | \\','/ Y \\','|'];
  const v18Pine=['^','/|\\','Y','|'];
  const v18Oak=['Y  ^','\\Y/','Y','|'];
  const v18Altar=['=====', '[|]','[|]','[|]'];
  const v18Stela=['===','[|]','[|]'];
  for(const [x,s,style] of [
    [138,11,v18Pine],[157,13,v18Fir],[176,9,v18Oak],[336,10,v18Fir],[366,12,v18Oak],
    [442,13,v18Fir],[457,8,v18Pine],[603,12,v18Pine],[624,13,v18Fir],[665,9,v18Oak],
    [744,10,v18Fir],[760,11,v18Pine],[844,13,v18Fir],[864,10,v18Oak],[1039,9,v18Fir],
    [1057,13,v18Pine],[1137,12,v18Fir],[1153,9,v18Oak],[1233,10,v18Pine],[1258,12,v18Oak],
    [1280,12,v18Fir],[1452,13,v18Fir],[1471,9,v18Pine]
  ]) oldGroup(x,s,style,.65,x,1);
  for(const [x,s,style] of [
    [198,9,v18HutC],[228,12,v18HutA],[294,12,v18HutB],[319,8,v18HutC],
    [484,11,v18HutA],[552,12,v18HutB],[582,10,v18HutC],[698,12,v18HutA],
    [902,10,v18HutC],[936,12,v18HutB],[1009,12,v18HutA],[1098,11,v18HutB],
    [1313,9,v18HutC],[1344,12,v18HutA],[1413,12,v18HutB]
  ]) oldGroup(x,s,style,.94,x,0);
  oldGroup(400,12,v18Stela,.78,400,2);
  oldGroup(799,13,v18Altar,.90,799,2);
  oldGroup(1189,12,v18Stela,.85,1189,2);
  V18_OLD.sort((a,b)=>a.sz-b.sz);
  const V18_HEARTHS=[256,514,972,1376];
  function paintV18Hearths(g,now){
    if(now<4||now>=7.55)return;
    for(let i=0;i<4;i++){
      const x=V18_HEARTHS[i],base=HORIZON_Y-9.8;
      const age=now-4.19-.34*abs(x-800)/680;
      const lit=S(0,.26,age)*(1-S(6.32,7.48,now));
      if(lit<.01)continue;
      const z=now*7.82+2.73*i,w=.77+.16*sin(z)+.07*cos(1.62*z);
      g.font=fontSpec(12,false);g.fillStyle=COL_CREAM[1];
      const height=74+13*(i%3)+6*i;
      const smoke=S(0,.42,age);
      for(let j=0;j<17;j++){
        const p=(j/17+now*.43+i*.31)%1;
        const a=smoke*lit*(1-p)*S(0,.11,p)*(.43+.38*hash2(i,j));
        if(a<.022)continue;
        const off=p*(7*sin(5.7*p-now*2+i)+13*sin(2.16*p-now*.74+i*3));
        g.globalAlpha=a;g.fillText(':~.:'[j%4],x+off,base-14-height*p);
      }
      g.font=fontSpec(13,true);g.fillStyle=COL_WARM;
      g.globalAlpha=w*lit;g.fillText('^',x+1.7*sin(z),base-6*w);
      g.globalAlpha=.88*lit;g.fillText('*',x+2.9,base-1);
      g.globalAlpha=lit*w;g.fillText('~',x-3,base-4);
      g.font=fontSpec(14,true);g.fillStyle=COL_RED;
      g.globalAlpha=lit;g.fillText('*',x-.75,base+1);
      g.font=fontSpec(11,false);
      for(let j=0;j<9;j++){
        const q=j/8, f=sin(z*.53-j*1.36);
        const rx=x+(1.4+q*5)*f, ry=HORIZON_Y+11+j*6.8;
        g.globalAlpha=lit*(.83+.16*f)*(.86-.71*q);
        g.fillStyle=j%3?COL_WARM:COL_RED;
        g.fillText('~-:.'[j%4],rx,ry);
        if(j<4) {g.globalAlpha*=.64;g.fillText('-',rx+4.8,ry+1.4);}
      }
    }
  }
  function paintV18Old(g,now){
    if(now<4||now>=7.51)return;
    let fs=0;
    for(const p of V18_OLD){
      const enter=S(p.birth,p.birth+.22,now), lift=S(p.fade,7.49,now);
      const a=p.a*enter*(1-lift);
      if(a<.015)continue;
      if(fs!==p.sz)g.font=fontSpec(fs=p.sz,false);
      const x=p.x+lift*(p.h-.5)*7.2,y=p.y+(p.h*16+6)*lift-4*(1-enter);
      g.globalAlpha=a;g.fillStyle=p.col;
      g.fillText(lift>.66?'.':p.ch,x,HORIZON_Y-y);
      const wave=sin(3*now+p.y*.12+x*.038);
      g.globalAlpha=a*(.38+.14*wave);
      g.fillText(wave<-.55?'~':p.mch,x+wave*(.1*p.y+1),HORIZON_Y+y*1.12);
    }
  }
  const V18_WALL=Array.from({length:49},(_,j)=>{
    const x=88+j*29.5, h=hash2(j,199), y=24+1.82*sin(j*.61);
    return {x,y,h,birth:6.2+.36*abs(x-825)/740,
      marks:j%8===4?'[=][=]':j%3===1?'[=]__':'[=]_'};
  });
  function paintV18Wall(g,now){
    if(now<=6.20||now>=10.80)return;
    g.font=fontSpec(11,false);
    for(const p of V18_WALL){
      const e=S(p.birth,p.birth+.87,now);
      const a=e*(1-S(9.60+.13*p.h,10.63+.17*p.h,now));
      if(a<.01)continue;
      const h=p.y*e, y=HORIZON_Y-h;
      g.fillStyle=COL_CREAM[5];g.globalAlpha=a*(.54+.24*p.h);
      g.fillText(p.marks,p.x,y);
      g.fillStyle=COL_INK_MID[0];g.globalAlpha=a*.54;
      g.fillText('|::|',p.x,HORIZON_Y-.61*h);
      g.globalAlpha=a*.24;g.fillText('|.:|',p.x,HORIZON_Y-.33*h);
      const dx=3.5*sin(2*now+.05*p.x);
      g.globalAlpha=a*(.18+.06*p.h);
      g.fillText('~--~',p.x+dx,HORIZON_Y+1.07*h);
      g.fillText(':..:',p.x-dx,HORIZON_Y+.62*h);
    }
  }
  const V18_CRANES=[[348,117,1],[640,155,-1],[969,176,1],[1333,129,-1]];
  function paintV18Cranes(g,now){
    if(now<=9.60||now>=11.50)return;
    g.font=fontSpec(11,false);
    for(let i=0;i<V18_CRANES.length;i++){
      const [x,h,d]=V18_CRANES[i];
      const birth=9.60+i*.086, u=S(birth,birth+.55,now);
      const a=.63*u*(1-S(10.54+i*.092,11.19+i*.10,now));
      if(a<.01)continue;
      const y=HORIZON_Y-h*(.76+.24*u);
      g.fillStyle=COL_CREAM[3];g.globalAlpha=a;
      for(let j=0;y+j*9<HORIZON_Y-4;j++){
        g.fillText(j%4?'|':'|:',x,y+j*9);
        if(j%2===0){g.globalAlpha=a*.33;g.fillText(j%4?'/':'\\',x+4,y+j*9);g.globalAlpha=a;}
      }
      g.fillText('T',x,y-16);g.fillText('/\\',x,y-7);
      g.fillText('------------------',x+d*22,y);
      g.fillText('[=]',x-22*d,y);
      g.globalAlpha=.78*a;
      const drop=x+d*(53+5.5*sin(now*3+i));
      for(let j=0;j<4;j++)g.fillText('|',drop,y+5+j*8);
      g.fillText("'",drop+d*2,y+36);
      g.globalAlpha=.19*a;g.fillText('~--',x+1.2*sin(now*3),HORIZON_Y+h*.74);
    }
  }
  function paintV18Mist(g,now){
    if(now<=16.10||now>=18.82)return;
    const head=V18_MIST_X-(now-16.10)*V18_MIST_DX;
    const gate=S(16.1,16.39,now)*(1-S(18.32,18.82,now));
    for(const b of MIST_BANDS){
      g.font=fontSpec(b.size,false);g.fillStyle=b.col;
      for(const p of b.pts){
        const x=head+p.x+7*cos(p.phase+now*2.13);
        if(x<15||x>1590)continue;
        const y=b.y+p.off+b.amp*(.62*sin(x*.011+now*.88+b.seed)+.38*cos(p.phase+now*3.1));
        const a=b.alpha*gate*p.wt*(.90+.10*cos(now*4+p.phase));
        if(a<.018)continue;
        g.globalAlpha=a;g.fillText(p.ch,x,y);
      }
    }
  }
  function paintV18Spine(g,now){
    if(now<=18.65||now>=19.30)return;
    const f=mix(SWORD_X1_L,GUARD_CX,S(18.65,19.28,now));
    const strength=S(18.65,18.72,now)*(1-S(19.20,19.30,now));
    g.save();
    g.translate(CAM_CX,HORIZON_Y);g.scale(ZOOM_END_2D,ZOOM_END_2D);g.translate(-CAM_CX,-HORIZON_Y);
    g.fillStyle=COL_SNOW;g.font=fontSpec(14,true);
    // Only the moving tip, a small tapered strand and tiny dry extensions on either side.
    for(let i=-22;i<=5;i++){
      const x=f+i*5.6;
      if(x<SWORD_X1_L||x>GUARD_CX+6)continue;
      const a=strength*(i<0?1-S(0,23,-i):1-S(0,6,i));
      g.globalAlpha=a;g.fillText(i===0?'+':i%3===0?'=':'-',x,HORIZON_Y);
      g.globalAlpha=a*.72;g.fillText('-',x,HORIZON_Y-2.85);
      g.globalAlpha=a*.58;g.fillText('-',x,HORIZON_Y+2.85);
      if(i%3===0){ g.globalAlpha=a*.41;g.fillText('.',x,HORIZON_Y-9); }
    }
    g.restore();
  }


  // Reuse the glyphs of each facade row at 2x; small transparent strips, never film frames.
  // The wet mirror has its own strip. Windows remain live type, not part of the cached rows.
  let v18Atlas=null;
  const V18_ROWS=[],V18_WINDOWS=[];
  const V18_FRAME_W=112,V18_FRAME_H=20,V18_COLS=12;
  function prepareV18Rows(){
    if(v18Atlas||typeof document==='undefined')return;
    const table=new Map();
    for(const c of BG_CELLS){
      if(c.lit){V18_WINDOWS.push(c);continue;}
      const key=(c.bi<<8)+c.row;
      let row=table.get(key);
      if(!row){
        const tower=BG_BUILDINGS[c.bi],idx=V18_ROWS.length;
        row={sx:(idx%V18_COLS)*V18_FRAME_W*2,sy:Math.floor(idx/V18_COLS)*V18_FRAME_H*4,
          x:otherBank(tower.x+tower.w*.5),y:c.yOff,fy:c.fy,seed:c.h1,
          appear:c.v18Birth,mistAt:c.v18Lift,plane:c.plane,
          phase:(tower.x+tower.w*.5)*.011+c.yOff*.085,frag:c.v18Foam};
        table.set(key,row);V18_ROWS.push(row);
      }
    }
    const atlas=document.createElement('canvas');
    atlas.width=V18_FRAME_W*2*V18_COLS;atlas.height=Math.ceil(V18_ROWS.length/V18_COLS)*V18_FRAME_H*4;
    const a=atlas.getContext('2d');
    a.scale(2,2);a.textAlign='center';a.textBaseline='middle';
    let font='';
    for(const c of BG_CELLS){
      if(c.lit)continue;
      const row=table.get((c.bi<<8)+c.row),x=row.sx*.5+V18_FRAME_W*.5+c.x-row.x,y=row.sy*.5+V18_FRAME_H*.5;
      const f=fontSpec(c.size,c.bold);if(f!==font)a.font=font=f;
      a.fillStyle=c.color;a.globalAlpha=c.alpha;a.fillText(c.ch,x,y);
      a.fillStyle=c.plane===2?COL_INK_MID[1]:COL_MIST[1];
      a.fillText(c.h1>.64?'~':c.mch,x,y+V18_FRAME_H);
    }
    v18Atlas=atlas;
  }
  function paintV18Towers(g,now){
    prepareV18Rows();
    const w=V18_FRAME_W,h=V18_FRAME_H;
    for(const row of V18_ROWS){
      if(now<row.appear||now>row.mistAt+.38)continue;
      const enter=S(row.appear,row.appear+.38,now), lift=S(row.mistAt-.24,row.mistAt+.38,now);
      const opacity=enter*(1-lift);
      if(opacity<.01)continue;
      const dx=lift*(7+15*row.seed), rise=(1-enter)*8-(19+25*row.seed)*lift;
      const y=HORIZON_Y-row.y+rise;
      const x=row.x-dx;
      g.globalAlpha=opacity;
      g.drawImage(v18Atlas,row.sx,row.sy,w*2,h*2,x-w*.5,y-h*.5,w,h);
      if(lift>.1 && row.seed>.54){
        g.globalAlpha=.58*opacity*lift;g.fillStyle=COL_CREAM[1];g.fillText(row.frag,x-dx-6,y-4);
      }
      const ra=opacity*(row.plane===2?.49:.34)*(1-row.fy*.47);
      if(row.y<245&&ra>.016){
        const wave=sin(row.phase+now*1.5)*(4.5+row.y*.041);
        g.globalAlpha=ra;
        g.drawImage(v18Atlas,row.sx,row.sy+2*h,w*2,h*2,x-wave-w*.5,HORIZON_Y+row.y*1.04+8-h*.5,w,h);
      }
    }
    let f='';
    for(const c of V18_WINDOWS){
      if(now<c.v18Birth||now>c.v18Lift+.38)continue;
      const enter=S(c.v18Birth,c.v18Birth+.38,now), lift=S(c.v18Lift-.24,c.v18Lift+.38,now);
      const bright=S(c.v18On,c.v18On+.36,now);
      const a=enter*(1-lift)*c.alpha*(.34+.66*bright)*(.93+.07*sin(now*1.82+c.lightKey*TAU));
      if(a<.015)continue;
      const nf=fontSpec(c.size,c.bold);if(nf!==f)g.font=f=nf;
      const x=c.x-lift*(8+15*c.h1), y=HORIZON_Y-c.yOff+(1-enter)*8-(20+24*c.h1)*lift;
      g.globalAlpha=a;g.fillStyle=c.color;g.fillText(c.ch,x,y);
      const sh=.58+.42*sin(now*2.5+c.yOff*.13+c.x*.01);
      const rx=x-sin(c.yOff*.085+now*1.50+otherBank(c.x)*.011)*(4.5+c.yOff*.042);
      const ry=HORIZON_Y+c.yOff*1.04+8;
      g.globalAlpha=a*(.28+.25*sh)*(1-c.fy*.25);
      g.fillText(c.lightKey>.4?':':'-',rx,ry);
      if(c.lightKey>.62&&sh>.2){g.globalAlpha*=.59;g.fillText('~',rx+1.4*sh,ry+6.1);}
    }
  }

  function drawImpactRipples(g, t, setFont) {
    if(t<DIAL_IMPACT||t>DIAL_RIPPLES_END)return;
    if (t >= DIAL_IMPACT && t <= DIAL_IMPACT + 0.58) {
      const dt = t - DIAL_IMPACT;
      const coreA = 1 - S(0.08, 0.38, dt);
      if (coreA > 0.015) {
        setFont(15, true);
        g.globalAlpha = coreA * 0.96;
        g.fillStyle = COL_RED;
        g.fillText('+', DROP_X, HORIZON_Y);
        setFont(13, false);
        g.globalAlpha = coreA * 0.78;
        g.fillStyle = COL_SNOW;
        g.fillText('-', DROP_X - 14 - dt * 45, HORIZON_Y);
        g.fillText('-', DROP_X + 14 + dt * 45, HORIZON_Y);
      }

      for (const sp of SPLASH_DROPLETS) {
        const age = dt - sp.delay;
        if (age <= 0 || age > 0.48) continue;
        const sx = DROP_X + sp.vx * age;
        const sy = HORIZON_Y + sp.vy * age + 295 * age * age;
        if (sy > HORIZON_Y + 6) continue;
        const a = S(0, 0.04, age) * (1 - S(0.18, 0.46, age)) * 0.82;
        if (a < 0.018) continue;
        setFont(sp.size, false);
        g.globalAlpha = a;
        g.fillStyle = abs(sp.vx) < 20 ? COL_SNOW : COL_PAPER;
        g.fillText(sp.ch, sx, sy);
      }
    }

    for (let ri = 0; ri < PRELUDE_RIPPLES.length; ri++) {
      const rp = PRELUDE_RIPPLES[ri];
      if (t < rp.start || t > rp.start + rp.dur) continue;
      const u = (t - rp.start) / rp.dur;
      const rx = 18 + pow(u, 0.72) * rp.maxRx;
      const aspect = 0.165 * (1 - 0.62 * S(0.18, 1.0, u));
      const ry = max(3.5, rx * aspect);
      const env = S(0, 0.08, u) * (1 - S(0.55, 1.0, u));
      if (env < 0.015) continue;

      setFont(rp.size - u * 1.8, ri === 0 && u < 0.35);
      const nPts = rp.count;
      for (let i = 0; i < nPts; i++) {
        const ang = (i / nPts) * TAU + ri * 0.37;
        const ca = cos(ang);
        const sa = sin(ang);
        const h1 = hash2(ri * 197 + i, 823);
        const feibai = sin(ang * 7 + ri * 2.1 - u * 4.5) + 0.45 * cos(ang * 13 + h1 * 6);
        if (feibai < -0.78 && h1 < 0.55) continue;

        const px = DROP_X - ca * rx;
        if (px < 36 || px > STAGE_W - 36) continue;
        const py = HORIZON_Y + sa * ry;

        const persp = 0.56 + 0.44 * (0.55 * abs(ca) + 0.45 * (0.5 + 0.5 * sa));
        const a = env * rp.alpha * persp * (0.68 + 0.32 * h1);
        if (a < 0.018) continue;

        let ch;
        if (abs(ca) > 0.86) ch = h1 > 0.5 ? '~' : '-';
        else if (ri === 0 && u < 0.45 && h1 > 0.65) ch = '=';
        else if (h1 > 0.58) ch = '~';
        else if (h1 > 0.28) ch = '-';
        else ch = ':';

        g.globalAlpha = clamp(a);
        g.fillStyle =
          ri === 0 && u < 0.28 && abs(ca) > 0.72
            ? COL_SNOW
            : ri <= 1
              ? COL_PAPER
              : persp > 0.78
                ? COL_CREAM[1]
                : COL_INK_MID[0];
        g.fillText(ch, px, py);
      }
    }
  }

  // =========================================================================
  // 6. 活字景深与原纸面坐标
  const CAM_CX = otherBank(808);
  const ZOOM_END_2D = 0.972;
  const CUT_CX = 800, CUT_CY = 492;
  const DEG = PI / 180, SLASH_ANG = 1.8 * DEG;

const V16 = Object.freeze({start:14.85,unlock:15,push:15.32,silence:16.20,sweep:16.34,cut:16.46,flash:17.23,hold:17.27,wave:17.39,end:25.70});
const V16_CZ = [0.62,0.84,0.94,1.02,1.12,1.38];
function v16Clamp(x,lo,hi){return Math.max(lo,Math.min(hi,x));}
function v16Mix(a,b,u){return a+(b-a)*u;}
function v16S(a,b,t){const x=v16Clamp((t-a)/(b-a),0,1);return x*x*(3-2*x);}
function v16Q(a,b,t){const x=v16Clamp((t-a)/(b-a),0,1);return x*x*x*(10+x*(-15+6*x));}
function v16Motion(t,o={}){
 const u=v16S(15,15.30,t), push=v16S(15.32,16.20,t), q=v16Q(16.34,17.23,t), cut=v16Q(16.46,17.23,t);
 const swell=v16S(0,.39,q)*(1-v16S(.53,.82,q)), retreat=v16S(.65,1,q);
 const tremor=(.90*u*(1-v16S(15,15.33,t))+.45*v16S(16.13,16.2,t)*(1-v16S(16.34,16.50,t)))*Math.sin((t-15)*76);
 o.phase=t<V16.start?'opening':t<V16.unlock?'register':t<V16.push?'unlock':t<V16.silence?'push':t<V16.sweep?'hush':t<V16.flash?'sweep':t<V16.hold?'flash':t<V16.wave?'hold':t<V16.end?'wave':'home';
 o.depthMix=v16S(15.20,15.85,t);
 o.zoom=v16Mix(v16Mix(.972,1.66,push)+.16*swell,1.04,retreat);
 o.camX=v16Mix(v16Mix(792,1065,push),140,q);
 o.camY=v16Mix(v16Mix(468,474,push),492,q);
 o.bladeShiftX=-16*u-544*q;
 o.bladeShiftY=-2.5*u+tremor;
 o.scabbardGap=6*u;
 o.shatterProgress=q;
 o.shatterX=v16Mix(1380,10,q);
 o.cutFrontS=v16Mix(860,-860,cut);
 o.rollDeg=1.8*q;
 return o;
}


  // V18 editorial time is in real seconds. The city and six print planes
  // retain their local clocks. Interpolate *between* landmarks, never across
  // the whole reel, so e.g. the 140 ms sound rest is still exactly 140 ms.
  const V18 = Object.freeze({start:19.30,unlock:19.35,push:19.65,silence:20.60,
    sweep:20.74,cut:20.86,flash:21.58,hold:21.68,wave:21.85,end:29.00});
  const T_SWEEP_START = V18.sweep;
  const T_FLASH_START = V16.flash, T_HOLD = V16.hold, T_WAVE_BURST = V16.wave;
  const V18_BEATS = [0,3.60,5.45,16.10,V18.start,V18.unlock,V18.push,V18.silence,
    V18.sweep,V18.cut,V18.flash,V18.hold,V18.wave,V18.end];
  const V18_PHASES = [0,1.08,3.05,11.35,V16.start,V16.unlock,V16.push,V16.silence,
    V16.sweep,V16.cut,V16.flash,V16.hold,V16.wave,V16.end];
  function legacyClock(time) {
    for(let i=1;i<V18_BEATS.length;i++) {
      if(time<V18_BEATS[i])return mix(V18_PHASES[i-1],V18_PHASES[i],
        ramp(V18_BEATS[i-1],V18_BEATS[i],time));
    }
    return V16.end;
  }
  const X_AXIS = cos(SLASH_ANG), Y_AXIS = sin(SLASH_ANG);
  const OPENING_PRINT_X = CAM_CX + (GRIP_CX - CAM_CX)*ZOOM_END_2D;
  // Exact registration at the editorial boundary. No cached artwork.
  function boundaryType(u,v) {
    return {x:OPENING_PRINT_X-ZOOM_END_2D*u,y:HORIZON_Y-ZOOM_END_2D*v,s:ZOOM_END_2D};
  }
  function cutArc(s) {
    const u = clamp((s + 1040) / 2080);
    return -14 * sin(u * PI) + 4 * sin(u * TAU);
  }
  function paintPaperStroke(g, x, y, x1, y1, color, width, opacity) {
    if (opacity <= 0.001) return;
    g.globalAlpha = clamp(opacity);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x1, y1);
    g.stroke();
  }

  const V16_PLANES = Array.from({length:6},()=>[]);
  const V16_MONO = Array.from({length:53},(_,i)=>[i/2+'px '+MONO,'bold '+i/2+'px '+MONO]);
  const V16_COLQ=20;
  function v16Color(a,b,u) {
    const from=parseInt(a.slice(1),16),to=parseInt(b.slice(1),16);
    let rgb=0;
    for (let i=16;i>=0;i-=8) rgb|=Math.round(v16Mix((from>>i)&255,(to>>i)&255,u))<<i;
    return '#'+rgb.toString(16).padStart(6,'0');
  }
  function v16Row(p,x,y,ch,base,bold,color,alpha,phase,seed,diff) {
    V16_PLANES[p].push(Object.freeze({x,y,ch,base,bold:bold?1:0,color,alpha,phase,seed,
      mist:p===1?Object.freeze(Array.from({length:V16_COLQ+1},(_,i)=>v16Color(color,diff,i/V16_COLQ))):null,
      driftX:-32-119*seed,driftY:(hash2(x*41,y*19)>.4?1:-1)*(13+67*seed),
      droplet:"~:.'/\\"[Math.floor(hash2(x*29,y*11)*6)]}));
  }
  for (const pt of SHORE_THREADS[4].pts) {
    if (!pt.inSword) continue;
    v16Row(4,pt.x,HORIZON_Y,pt.isGuardAxis?'+':pt.x<180||pt.b<=.22?'-':'=',14,true,
      pt.isGuardAxis?COL_RED:COL_PAPER,pt.isGuardAxis?.96:.9,0,pt.b);
  }
  for (let i=0;i<CITY_CELLS.length;i++) {
    const c=CITY_CELLS[i], roof=c.cat==='roof', win=c.cat==='window_lit', wash=c.cat==='wash';
    const body=wash||c.cat==='floor';
    const front=roof||(c.role==='guard_main'&&c.cat==='bone');
    const tip=c.role==='tip_point'&&c.uX>.66;
    const alpha=clamp(c.alpha*(win?.84+.056*sin(14.85*1.7+c.phase):.95)*
       (roof?1.24:c.cat==='roof_sub'?.6:win?1.08:wash?.78:1)*(body&&c.rowIdx%2===0?.44:1));
    if (alpha<.018) continue;
    const size=clamp(c.size*.94,7.2,21);
    const col=roof?(c.h1>.28?COL_SNOW:COL_PAPER):win?'#f2c987':c.color;
    const seed=hash2(i,203);
    v16Row(front?4:body?2:3,c.x,tip?HORIZON_Y:HORIZON_Y-c.ySword-2,c.ch,size,c.bold,col,alpha,win?c.phase:-1,seed);
    if (!tip) v16Row(1,c.x,HORIZON_Y+c.ySword+2.2,c.mch,size,c.bold,col,alpha*.92*(1-c.relY*.05),-1,seed,
      c.h1>.51?'#7c8491':COL_INK_MID[2]);
  }
  // A few related marks define a distant ridge rather than a spray of stars.
  // The nearest dry dashes float at different heights so they leave the gate
  // progressively as the camera advances (cz .62 versus 1.38).
  for(let i=0;i<120;i++){
    const band=Math.floor(i/40), strand=i%40, s=hash2(i,161), v=hash2(i,603);
    const x=70+strand*41+(band%2)*23+16*s;
    const y=285+band*76+21*sin(x*.006+1.72*band)+8*sin(x*.019+band)+9*v;
    v16Row(0,x,y,'~-:.'[Math.floor(hash2(i,755)*4)],10+4*s,false,
      COL_INK_MID[band===1?1:2],.18+.14*v,band*1.7+.004*x,s);
  }
  for(let i=0;i<65;i++){
    const s=hash2(i,166), v=hash2(i,755), lane=i%2?1:-1;
    const x=-100+1850*hash2(i,320);
    const y=HORIZON_Y+lane*(156+202*v)+18*sin(x*.021);
    v16Row(5,x,y,"-:·'"[Math.floor(hash2(i,256)*4)],12+7*s,false,
      i%7===0?COL_CREAM[3]:COL_INK_MID[i%3],.24+.20*s,TAU*v,s);
  }
  for (const rows of V16_PLANES) {
    rows.sort((a,b)=>a.bold-b.bold||a.base-b.base);
    Object.freeze(rows);
  }
  Object.freeze(V16_PLANES);

  const V16_MOTION = {};
  function sampleMotion(t) {return v16Motion(legacyClock(t),{t});}
  function paintLiveLetters(g,t,m,opacity,time) {
    const dm=m.depthMix, q=m.shatterProgress;
    const roll=m.rollDeg*DEG, cr=cos(roll), sr=sin(roll);
    const cx=800-8*(1-dm), cy=450+18*(1-dm);
    const halo=S(19.35,19.425,time)*(1-S(19.765,19.88,time));
    const haloX=cx+(GUARD_CX+m.bladeShiftX-m.camX)*m.zoom;
    const haloY=cy+(HORIZON_Y+m.bladeShiftY-m.camY)*m.zoom;
    const unlock=v16S(15,15.29,t), cool=.19*S(19.60,20.06,time)+.81*S(20.04,20.64,time);
    const coolStep=Math.round(cool*V16_COLQ);
    const sheenAt=v16Mix(GUARD_CX,660,v16S(15.48,16.20,t));
    const sheenEnv=v16S(15.48,15.55,t)*(1-v16S(16.12,16.20,t));
    const nearAir=v16S(15.35,15.95,t)*(1-v16S(17.10,17.23,t));
    const shatterEnv=1-v16S(17.12,17.23,t);
    let lastFont='',lastColor='';
    g.textAlign='center';g.textBaseline='middle';
    for(let p=0;p<V16_PLANES.length;p++) {
      const rows=V16_PLANES[p], scale=m.zoom*v16Mix(1,V16_CZ[p],dm);
      const upper=p>=2&&p<=4;
      // A tracked foreground pass and the background pan are independently
      // framed. This screen travel keeps the long front plane exiting left.
      const overrun=upper ? (m.camX-1065)*v16S(16.34,16.45,t)-675*v16S(.33,1,q):0;
      const pxShift=(upper?m.bladeShiftX+overrun:p===5?-256*q:0);
      const cyShift=upper?m.bladeShiftY:p===1?3.5*unlock:0;
      for(let j=0;j<rows.length;j++) {
        const r=rows[j];
        let ox=r.x+pxShift-m.camX, oy=r.y+cyShift-m.camY;
        let ch=r.ch, col=r.color, a=r.alpha, spray=0;
        if(p===1){
          a*=1-.17*cool;
          col=r.mist[coolStep];
          if(q>0&&r.x>=m.shatterX){
            // Invert the monotonic front with a precomputed lookup so each
            // dropped letter has its own age, independent of render cadence.
            const u=v16Clamp((1380-r.x)/1370,0,1);
            const delay=V16_INVERSE[Math.floor(u*2048)]*.89;
            const age=max(0,t-16.34-delay), f=min(1,age/(.51+.14*r.seed));
            a*=pow(1-f,1.25)*shatterEnv;
            if(a<.012)continue;
            ox+=r.driftX*f;
            oy+=r.driftY*f+76*f*f;
            if(r.seed>.42){ch=r.droplet;spray=f;}
          }
        }else if (p===0 || p===5) {
          a*=p===0?v16S(15.19,15.84,t)*shatterEnv:nearAir;
          ox+=sin(t*1.35+r.phase)*(p===0?10:28);
          oy+=sin(t*1.16+r.phase)*(p===0?3:13);
        }else{
          if(r.phase>=0)a*=1+(.15+.055*sin(2.6*t+r.phase))*unlock;
          if(p===4 && sheenEnv>.001 && r.color!==COL_RED){
            const bright=max(0,1-abs(r.x-sheenAt)/64)*sheenEnv;
            if(bright>.14){col=COL_SNOW;a=min(1,a+.23*bright);}
          }
        }
        const x=cx+scale*(ox*cr-oy*sr), y=cy+scale*(ox*sr+oy*cr);
        if(halo>0&&p>=1&&p<=4){
          const dx=x-haloX,dy=y-haloY;
          a*=1-.35*halo*(1-S(76*76,86*86,dx*dx+dy*dy));
        }
        a*=opacity;
        if(a<.012||x< -60||x>STAGE_W+60||y< -60||y>STAGE_H+60)continue;
        const font=V16_MONO[Math.round(v16Clamp(r.base*scale,7.2,26)*2)][r.bold];
        if(font!==lastFont)g.font=lastFont=font;
        if(col!==lastColor)g.fillStyle=lastColor=col;
        g.globalAlpha=clamp(a);
        g.fillText(ch,x,y);
        if(spray>.04&&r.seed>.77&&a>.055){
          const trail=.028+.095*spray;
          g.globalAlpha=.41*a;
          g.fillText(r.seed>.92?':':'.',x-r.driftX*trail*scale,y-(r.driftY+152*spray)*trail*scale);
        }
      }
    }
    // This double register echoes the prelude, without a rotating HUD.
    // The cardinal marks stay fixed; only the smaller type breathes inside.
    if(halo>.001){
      const u=ease(19.35,19.74,time);
      const x=haloX, y=haloY;
      g.fillStyle=COL_RED;g.font=V16_MONO[38][1];
      g.globalAlpha=.94*halo;g.fillText('+',x,y);
      for(let pass=0;pass<2;pass++){
        const outside=pass===0, count=outside?48:32;
        const radius=outside?18+58*u:11+37*u;
        const rotation=outside?0:-.28*u+TAU/48;
        let last=-1;
        for(let i=0;i<count;i++){
          const major=outside&&i%12===0;
          const angle=-PI*.5+i*TAU/count+rotation;
          const density=hash2(i,1531+pass);
          const sz=major?36:outside?25:24;
          if(last!==sz)g.font=V16_MONO[last=sz][major||outside?1:0];
          g.fillStyle=major?COL_RED:outside?COL_WARM:i%8===0?COL_RED:COL_WARM;
          g.globalAlpha=halo*(major?.94:outside?.84+.085*density:.71+.15*density);
          g.fillText(major?'+':outside?dialTick(angle+PI*.5,false):i%8===0?'+':i%2?':':'-',
            x+cos(angle)*radius,y+sin(angle)*radius);
        }
      }
    }
    g.globalAlpha=1;
  }
  const V16_INVERSE = new Float32Array(2049);
  for(let i=0,k=0;i<=2048;i++){
    while(k<4096&&v16Q(0,1,k/4096)<i/2048)k++;
    V16_INVERSE[i]=k/4096;
  }

  function v16Brush(g,t,m,W){
    if(t<=V16.cut||t>=V16.flash)return;
    const full=max(860,W*.52), front=m.cutFrontS, steps=144;
    const wake=v16S(V16.cut,16.60,t), dry=v16S(17.08,V16.flash,t);
    g.save();g.translate(CUT_CX,CUT_CY);g.rotate(SLASH_ANG);
    g.globalCompositeOperation='destination-out';g.globalAlpha=wake;
    g.strokeStyle='#000';g.lineWidth=v16Mix(1.6,2.34,dry);
    g.beginPath();g.moveTo(front,cutArc(front));
    for(let i=1;i<=steps;i++){
      const s=v16Mix(front,full,i/steps);g.lineTo(s,cutArc(s));
    }
    g.stroke();g.globalCompositeOperation='source-over';
    const gap=full*2/steps;
    for(let i=0;i<steps;i++){
      const x=-full+i*gap, e=x+gap;
      if(e<front) continue;
      const a=max(x,front), age=max(0,a-front);
      const h=hash2(i,67), wet=(1-v16S(35,285,age))*(1-dry);
      const ya=cutArc(a), yb=cutArc(e);
      const jitter=(.28+wet*.66)*sin(a*.033+t*74);
      paintPaperStroke(g,a,ya-1.04+jitter,e+.2,yb-1.04+jitter,
        COL_PAPER,1.49+.3*wet,wake*(.68+.19*h));
      if(i%11===0)paintPaperStroke(g,a,ya+1.9,e,yb+1.9,COL_RED,.81,wake*(.38+.21*h));
      if(wet>.02&&i%2){
        const off=(i%4===1?-1:1)*(2.7+5.4*h);
        paintPaperStroke(g,a,ya+off,e+12*h,yb+off*.79,COL_CREAM[3],.72+.53*h,wet*(.35+.54*h));
      }
    }
    g.font=V16_MONO[22][1];
    for(let i=0;i<92;i++){
      const h=hash2(i,42), age=9+368*pow(h,1.38), s=front+age;
      if(s>full+60)continue;
      const seed=hash2(i,844), wide=(i%2?1:-1)*(.8+22*seed*seed);
      const y=cutArc(s)+wide;
      g.fillStyle=i%23===0?COL_RED:i%3===0?COL_PAPER:COL_CREAM[i%6];
      g.globalAlpha=wake*(1-dry)*(1-v16S(50,368,age))*(.32+.62*seed);
      g.fillText(i%7?"'=-~:·/"[i%7]:CITY_CELLS[(i*173+73)%CITY_CELLS.length].ch,s,y);
    }
    g.restore();
  }

  // A 75 ms pulse restricted to a few pixels either side of the seam.
  // Follow the same fold to the straight, 3.6px mouth of paintWaveV14.
  function drawHeldLine(g,time,W) {
    const beat=time-V18.flash, pulse=ramp(0,.075,beat);
    const full=max(W*.52,860), peel=S(V18.flash,V18.hold,time);
    const swell=sin(PI*ramp(V18.flash,V18.wave,time));
    const arch=1-ease(V18.flash,V18.wave,time), n=144;
    const flare=sin(PI*pulse), along=mix(full,-full,pulse);
    g.save();
    g.translate(CUT_CX,CUT_CY); g.rotate(SLASH_ANG);
    g.globalCompositeOperation='destination-out';
    g.globalAlpha=1; g.strokeStyle='#000';g.lineWidth=mix(2.34,3.6,peel)+1.45*swell;
    g.beginPath();g.moveTo(-full,arch*cutArc(-full));
    for(let i=1;i<=n;i++){
      const s=mix(-full,full,i/n);g.lineTo(s,arch*cutArc(s));
    }
    g.stroke();g.globalCompositeOperation='source-over';
    for(let i=0;i<n;i++){
      const s=mix(-full,full,i/n),e=mix(-full,full,(i+1)/n);
      const h=hash2(i,67), a=arch*cutArc(s), b=arch*cutArc(e);
      const dy=(.28*arch+.39*swell)*sin(s*.033+beat*68+17.23*74);
      const y=dy-mix(1.04,1.6,peel);
      paintPaperStroke(g,s,a+y,e+.22,b+y,peel>.5?COL_SNOW:COL_PAPER,
        1.49+.11*peel,mix(.68+.19*h,.86,peel));
      paintPaperStroke(g,s,a+dy+1.9,e+.12,b+dy+1.9,COL_RED,.81+.07*peel,
        mix(i%11?0:.38+.21*h,.79,peel));
      if(flare>.001){
        const hot=expFall(pow((s-along)/323,2));
        paintPaperStroke(g,s,a-.65,e+.32,b-.65,COL_SNOW,.95+.84*hot,flare*(.44+.56*hot));
        paintPaperStroke(g,s,a+1.12,e+.2,b+1.12,COL_RED,.72+.42*hot,flare*(.34+.64*hot));
        if(hot>.04&&i%3===0){
          const dy=(i%2?1:-1)*(2.8+3.3*h*h);
          paintPaperStroke(g,s,a+dy,e+26*h,b+dy*.82,i%9?COL_PAPER:COL_RED,
            .65+.41*h,.79*flare*hot);
        }
      }
    }
    g.restore();
  }

  // 7. 主渲染函数 paintScene(canvas, t)
  // =========================================================================
  let v16Boundary = null, v16Bg = null, v16BgW = 0, v16BgH = 0;
  function replayBoundaryType(g,opacity) {
    let font='', ink='', alpha=-1;
    for (let i=0;i<v16Boundary.length;i++) {
      const word=v16Boundary[i];
      if(word.font!==font)g.font=font=word.font;
      if(word.fill!==ink)g.fillStyle=ink=word.fill;
      if(word.alpha!==alpha)g.globalAlpha=(alpha=word.alpha)*opacity;
      g.fillText(word.ch,word.x,word.y);
    }
    g.globalAlpha=1;
  }
  function prepareBoundary(c){
    if(!v16Boundary)paintScene(c,V18.start,true);
  }
  function paintScene(c, time, recordOnly=false) {
    const legacy=legacyClock(time);
    const t=min(legacy,V16.start);
    const H = STAGE_H;
    const W = (c.width * H) / c.height;
    const scale = c.height / H;
    const k = min(1, W / STAGE_W);

    if (layer.width !== c.width || layer.height !== c.height) {
      layer.width = c.width;
      layer.height = c.height;
    }

    const g = layer.getContext('2d');
    if(!recordOnly){
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, layer.width, layer.height);
    // Transparent paper outside this instant means the underlying canvas
    // is already the actual live homepage. There is no still or replica.
    if(time>=28.55)return;

    // ---- A. 暖黑松烟砚底 ----
    if(!v16Bg||v16BgW!==layer.width||v16BgH!==layer.height){
      v16BgW=layer.width;v16BgH=layer.height;
      v16Bg=g.createRadialGradient(
        v16BgW*.54,v16BgH*.44,0,v16BgW*.50,v16BgH*.50,max(v16BgW,v16BgH)*.72
      );
      v16Bg.addColorStop(0,'#181a20');
      v16Bg.addColorStop(.62,'#0d0f14');
      v16Bg.addColorStop(1,'#080a0e');
    }
    g.fillStyle=v16Bg;
    g.fillRect(0, 0, layer.width, layer.height);

    g.save();
    g.setTransform(
      scale * k,
      0,
      0,
      scale * k,
      layer.width * 0.5 - STAGE_W * 0.5 * scale * k,
      layer.height * 0.5 - STAGE_H * 0.5 * scale * k
    );
    g.textBaseline = 'middle';
    g.textAlign = 'center';

    }

    // Legacy time inside the protected plates. T_SHIFT is 4.20 on the assembled timeline.
    const ct = t - 1.90;


    // Forward time for growth, a shared moving fog peak, then a travelling contour.
    const globalMorph=ease(16.32,18.64,time);
    const globalCalm=1-ease(16.12,18.68,time);
    const bgFade=1-S(18.12,18.67,time);
    const gleamX=t>=V16.start?20:mix(1660,-60,ramp(16.35,18.49,time));
    function localMorphAt(wx){
      if(time<=16.12)return 0;
      const peak=16.35+(1660-wx)*.001244;
      return ease(peak-.26,peak+.20,time);
    }
    function localCalmAt(wx){
      if(time<=16.10)return 1;
      const peak=mistTimeAt(wx);
      return 1-ease(peak-.32,peak+.38,time);
    }
    const pullBack=ease(16.10,18.64,time);
    const breathZoom=mix(1.045,ZOOM_END_2D,pullBack)+.008*S(7.15,13.20,time)*(1-pullBack);

    const isPrint = t >= V16.start;
    if(recordOnly)prepareV18Rows();


    let lastFont = '';
    function setFont(sz, bold) {
      const f = fontSpec(sz, bold);
      if (f !== lastFont) {
        g.font = f;
        lastFont = f;
      }
    }

    // ---- A2. 六爻起盘、凝滴入湖与四重余波 ----
    if (!recordOnly && time < 4.95) paintV18Prelude(g,time);
    if (!recordOnly && time >= DIAL_IMPACT && time < DIAL_RIPPLES_END) drawImpactRipples(g,time,setFont);

    // ---- B. 21 个近水组团之前的远景；用户时钟驱动，印版仍沿用原时钟。
    if(time>=3.60 && time<18.83 && !isPrint && !recordOnly){
      g.save();
      g.translate(CAM_CX,HORIZON_Y);g.scale(breathZoom,breathZoom);g.translate(-CAM_CX,-HORIZON_Y);
      paintV18Air(g,time);
      paintV18Cranes(g,time);
      if(time>=9.8 && time<=18.70)paintV18Towers(g,time);
      const lakeIntro=S(3.68,5.45,time)*globalCalm;
      if(lakeIntro>.015){
        for(const wv of LAKE_WAVES){
          const lc=localCalmAt(wv.x);if(lc<.02)continue;
          const drift=sin(t*1.25+wv.row*.85+otherBank(wv.x)*.013)*11;
          const a=lakeIntro*lc*(.69+.31*sin(t*1.9+wv.h1*16+wv.row))*(.30-wv.row*.014);
          if(a<.015)continue;
          setFont(wv.size,false);g.globalAlpha=a;
          g.fillStyle=wv.h1>.84?COL_CREAM[5]:COL_INK_MID[2];
          g.fillText(wv.ch,wv.x-drift,HORIZON_Y+wv.yOff);
        }
      }
      paintV18Wall(g,time);
      paintV18Old(g,time);
      g.font=fontSpec(11,false);
      for(const ln of WATER_LANTERNS){
        const first=V18_HEARTHS.includes(ln.x)?6.32:6.9+ln.appear*.33;
        const la=S(first,first+.96,time)*localCalmAt(ln.x);
        if(la<.015)continue;
        for(let j=0;j<ln.len;j++){
          const sway=sin(t*2.3+j*1.05+ln.phase)*(2.4+j*1.6);
          const pulse=.58+.42*sin(t*2.8+j*1.3+ln.phase);
          const a=la*(.48-j*.052)*pulse;if(a<.015)continue;
          g.globalAlpha=a;g.fillStyle=j===0?COL_WARM:ln.warm;
          g.fillText(j%2===0?'~':':',ln.x-sway,HORIZON_Y+14+j*14.5);
        }
      }
      paintV18Mist(g,time);
      g.restore();
      lastFont='';
    }

    // C. 原版活字。14.85 边界仍逐字排印，随后直接读取同一版式的双倍精度字版。
    function drawOpeningCity(openingOpacity=1,out=g) {
      if(!isPrint&&time<3.85)return;
      // Matching V17 type registration with a live, independent spine through the hand-off.
      if(!isPrint&&time>=18.645&&v16Boundary){
        replayBoundaryType(out,openingOpacity);
        paintV18Spine(out,time);
        return;
      }
      const zoom=isPrint?1:breathZoom;
      const ux=x=>CAM_CX+(x-CAM_CX)*zoom;
      const uy=y=>HORIZON_Y+(y-HORIZON_Y)*zoom;
      const openFont=out===g?setFont:(size,bold)=>{out.font=fontSpec(size,bold);};
      out.save();
      // 前景暗纸自然遮挡（仅前半段隔开后景高楼防透视线框，拂雾收楼后归零！）
      if (!isPrint && time >= 6.40 && bgFade > 0.02) {
        out.fillStyle = '#0e1015';
        for (const mask of BUILDING_MASKS) {
          const z=V18_ZONES[mask.b.id], peak=mistTimeAt(otherBank(mask.b.x+.5*mask.b.w));
          const prog = easeOutCubic(z[0]+.12,z[0]+z[1]*.85,time);
          if(time>peak+.34)continue;
          if (prog <= 0.01) continue;
          out.globalAlpha = (.88*(1-S(peak-.10,peak+.34,time))*prog)*openingOpacity;
          out.beginPath();
          out.moveTo(ux(mask.pts[0].x), HORIZON_Y);
          for (const pt of mask.pts) {
            out.lineTo(ux(pt.x), HORIZON_Y - pt.yCity * prog*zoom);
          }
          out.lineTo(ux(mask.pts[mask.pts.length - 1].x), HORIZON_Y);
          out.closePath();
          out.fill();
        }
        out.globalAlpha = (1)*openingOpacity;
      }

      const slashFade = 1;
      const peelOut = 0;

      // 1) 湖岸活墨丝流 -> 寒辉掠过处逐段凝成冷白修直剑脊！
      const shoreHead = 1.04*easeOutCubic(3.85,5.55,time);
      if (time >= 3.85 && t <= V16.start && slashFade > 0.01) {
        for (const row of SHORE_THREADS) {
          const { v, size, alpha, phase, li, pts } = row;
          const side = abs(v);

          if (!isPrint) {
            openFont(mix(size, side < 0.1 ? 14 : 10.5, globalMorph)*zoom, li === 4);
          }
          for (const pt of pts) {
            const distFromOrigin = abs(pt.u - 0.50) * 2.02;
            const arrive = S(distFromOrigin - 0.05, distFromOrigin + 0.10, shoreHead);
            if (arrive <= 0.01) continue;

            const lm = isPrint ? 1 : localMorphAt(pt.x);
            const lc = isPrint ? 0 : localCalmAt(pt.x);
            const laneKeep = side < 0.35 ? 1.0 : mix(1.0, 0.0, S(0.18, 0.85, lm));
            if (laneKeep < 0.02) continue;

            const outFade = pt.inSword ? 1 : 1 - S(0.10, 0.85, lm);
            if (outFade <= 0.01) continue;

            const inkRipple =
              (4.0 * sin(10.5 * pt.u - 1.9 * t + v * 0.5) + 1.7 * cos(23 * pt.u + 2.4 * t + phase)) * lc;
            const laneSpread = v * mix(8.2, 1.4, lm);
            const rawY = HORIZON_Y + laneSpread + inkRipple + (pt.a - 0.5) * 1.3 * lc;

            const sheen1 = (isPrint || (time > 16.35 && time < 18.65)) && pt.inSword ? expFall(pow((pt.x - gleamX) / 150, 2)) : 0;
            const sheen = sheen1;
            const breath = 0.72 + 0.28 * sin(16 * pt.u - 2.1 * t + phase) * lc;

            let a = alpha * arrive * outFade * laneKeep * breath * slashFade;
            if(!isPrint&&time<8.1)a*=mix(side>.6?.28:.63,1,S(6.3,8.1,time));
            if (lm > 0.2 && pt.inSword && li === 4) {
              a = mix(a, 0.90 + 0.10 * sheen, lm) * slashFade;
            }
            if (a < 0.018) continue;

            let ch;
            let col;
            if (pt.isGuardAxis && lm > 0.35) {
              ch = '+';
              col = COL_RED;
              a = mix(a, 0.96, lm) * slashFade;
            } else if (lm > 0.45 && pt.inSword && li === 4) {
              ch = pt.x < 180 ? '-' : pt.b > 0.22 ? '=' : '-';
              col = sheen > 0.22 ? COL_SNOW : COL_PAPER;
            } else {
              ch = side > 0.9 ? (pt.c > 0.5 ? '.' : ':') : pt.c > 0.66 ? '=' : pt.c > 0.34 ? '-' : '~';
              col = li === 4 ? COL_PAPER : pt.b > 0.55 ? COL_CREAM[1] : COL_INK_MID[0];
            }

            if (isPrint) {
              const pr = boundaryType(GRIP_CX - pt.x, HORIZON_Y - rawY);
              if (pr.x < -60 || pr.x > STAGE_W + 60 || pr.y < -60 || pr.y > STAGE_H + 60) continue;
              openFont(clamp((side < 0.1 ? 14 : 10.5) * pr.s, 7.2, 22), li === 4);
              out.globalAlpha = (clamp(a))*openingOpacity;
              out.fillStyle = col;
              out.fillText(ch, pr.x, pr.y);
            } else {
              out.globalAlpha = (clamp(a))*openingOpacity;
              out.fillStyle = col;
              out.fillText(ch,ux(pt.x),uy(rawY));
            }
          }
        }
      }

      // 2) 近水实墨建筑群 + 同步液态/寒镜倒影（逐段随寒辉掠过轻敛成修长汉剑！）
      if (time >= 6.40) {
        for (const cell of CITY_CELLS) {
          if(!isPrint && time<cell.v18Start)continue;
          let localStart = 0;
          let localSpan = 0.55;
          if (cell.cat === 'bone') {
            localStart = cell.relY * 0.50 * cell.dur;
            localSpan = 0.48;
          } else if (cell.cat === 'wash' || cell.cat === 'floor') {
            localStart = (0.14 + cell.relY * 0.48 + cell.h1 * 0.14) * cell.dur;
            localSpan = 0.56;
          } else if (cell.cat === 'roof' || cell.cat === 'roof_sub') {
            localStart = (0.36 + cell.uX * 0.34) * cell.dur;
            localSpan = 0.44;
          } else {
            localStart = (0.48 + cell.relY * 0.28 + cell.h2 * 0.18) * cell.dur;
            localSpan = 0.52;
          }

          const tStart = isPrint ? cell.appear + localStart : cell.v18Start;
          const inkTime = isPrint ? ct : time;
          if(!isPrint)localSpan=cell.v18Span;
          if (inkTime < tStart) continue;

          const age = inkTime - tStart;
          const enterU = ramp(tStart, tStart + localSpan, inkTime);
          const enterEase = 1 - pow(1 - enterU, 3);

          const inkSurge = !isPrint&&age>2.65 ? 0:expFall(3.6 * age) * S(0, 0.14, age);
          const surgeDx = cell.cat === 'roof' ? -inkSurge * 7.2 : sin(cell.phase + age * 6) * inkSurge * 2.2;
          const surgeDy = cell.cat === 'roof' ? -inkSurge * 2.8 : (1 - enterEase) * 6.5;

          const lm = isPrint ? 1 : localMorphAt(cell.x);
          const lc = isPrint ? 0 : localCalmAt(cell.x);

          const curYOff = mix(cell.yCity, cell.ySword, lm);
          const lever = (GRIP_CX - cell.x) / 1100;

          const edgeDist1 = abs(cell.x - gleamX);
          const edgeGleam = isPrint ? expFall(pow(edgeDist1 / 140, 2)) :
             time > 16.33 && time < 18.65 ? expFall(pow(edgeDist1 / 140,2)) * (1-S(18.42,18.64,time)) : 0;
          const isOutline = cell.cat === 'roof' || (cell.role === 'guard_main' && cell.cat === 'bone');

          const peelShiftU = -peelOut * (16 + 34 * cell.h2);
          const peelShiftV = peelOut * (20 + 44 * cell.h1 + max(0, lever) * 30);

          const twinkle =
            cell.cat === 'window_lit'
              ? 0.84 + 0.16 * sin(t * 1.7 + cell.phase) * (0.35 + 0.65 * lc)
              : 0.95 + 0.05 * sin(t * 1.2 + cell.phase) * lc;

          // 变剑后适度减薄内部密点，让修长刃线与发光窗格更加晶莹通透！
          const tightThin =
            (cell.cat === 'wash' || cell.cat === 'floor') && cell.rowIdx % 2 === 0
              ? mix(1.0, 0.44, lm)
              : 1.0;
          const morphAlphaMod =
            cell.cat === 'roof'
              ? mix(1.0, 1.24, lm)
              : cell.cat === 'roof_sub'
                ? mix(1.0, 0.60, lm)
                : cell.cat === 'window_lit'
                  ? mix(1.0, 1.08, lm)
                  : cell.cat === 'wash'
                    ? mix(1.0, 0.78, lm)
                    : 1.0;

          const baseAlpha = clamp(cell.alpha * enterEase * twinkle * morphAlphaMod * tightThin * slashFade);
          if (baseAlpha < 0.018) continue;

          const tipMerge = cell.role === 'tip_point' && cell.uX > 0.66 ? lm : 0;
          const localU = GRIP_CX - cell.x + surgeDx + peelShiftU;
          const localV = curYOff * (1 - tipMerge) + 2.0 * (1 - tipMerge) - surgeDy + peelShiftV;

          let fillCol = cell.color;
          if (isOutline && edgeGleam > 0.24) {
            fillCol = COL_SNOW;
          } else if (cell.cat === 'roof' && lm > 0.52) {
            fillCol = cell.h1 > 0.28 ? COL_SNOW : COL_PAPER;
          }

          const drawSize = cell.size * mix(1.0, 0.94, lm);
          const isBold = cell.bold || (isOutline && edgeGleam > 0.34);

          if (isPrint) {
            const pTop = boundaryType(localU, localV);
            if (pTop.x >= -60 && pTop.x <= STAGE_W + 60 && pTop.y >= -60 && pTop.y <= STAGE_H + 60) {
              openFont(clamp(drawSize * pTop.s, 7.2, 21), isBold);
              out.globalAlpha = (clamp(baseAlpha + (isOutline ? edgeGleam * 0.26 * slashFade : 0)))*openingOpacity;
              out.fillStyle = fillCol;
              out.fillText(cell.ch, pTop.x, pTop.y);
            }

            if (tipMerge <= 0.65) {
              const reflAlpha = clamp(baseAlpha * 0.92 * (1 - cell.relY * 0.05));
              if (reflAlpha >= 0.018) {
                const pBot = boundaryType(localU,
                  -(curYOff * (1 - tipMerge) + 2.2 * (1 - tipMerge)) + peelShiftV * 0.45);
                if (pBot.x >= -60 && pBot.x <= STAGE_W + 60 && pBot.y >= -60 && pBot.y <= STAGE_H + 60) {
                  openFont(clamp(drawSize * pBot.s, 7.2, 21), isBold);
                  out.globalAlpha = (reflAlpha)*openingOpacity;
                  out.fillStyle = fillCol;
                  out.fillText(cell.mch, pBot.x, pBot.y);
                }
              }
            }
            continue;
          }

          // 第一/二幕 2D 液态水墨倒影 -> 随寒辉逐段凝为镜面清刃！
          const drawX = cell.x - surgeDx;
          const drawY = HORIZON_Y - curYOff * (1 - tipMerge) - 2.0 * (1 - tipMerge) + surgeDy;
          openFont(clamp(drawSize*zoom,7.2,21), isBold);
          out.globalAlpha = (clamp(baseAlpha + (isOutline ? edgeGleam * 0.26 * lm : 0)))*openingOpacity;
          out.fillStyle = fillCol;
          out.fillText(cell.ch, ux(drawX), uy(drawY));

          const reflStart = tStart + 0.18;
          if (inkTime < reflStart || tipMerge > 0.65) continue;
          const reflEase = easeOutCubic(reflStart, reflStart + 0.48, inkTime);

          const waveAmp = (1.8 + curYOff * 0.058) * lc;
          const waveDx =
            (sin(curYOff * 0.14 + t * 2.0 + otherBank(cell.x) * 0.014) +
              0.48 * cos(curYOff * 0.26 - t * 2.5 + cell.phase)) *
            waveAmp;
          const rippleCut =
            lc > 0.04
              ? 0.66 + 0.34 * sin(curYOff * 0.22 - t * 2.3 + cell.x * 0.016 + cell.h1 * 2.4)
              : 1.0;

          const depthStretch = mix(1.06, 1.0, lm);
          const depthAtten = mix(1 - cell.relY * 0.30, 1 - cell.relY * 0.04, lm);
          const reflStrength = mix(0.74, 0.92, lm);
          const reflAlpha = clamp(
            baseAlpha * reflEase * reflStrength * depthAtten * mix(1.0, rippleCut, lc * 0.75)
          );
          if (reflAlpha < 0.018) continue;

          const reflY = HORIZON_Y + curYOff * depthStretch * (1 - tipMerge) + 2.2 * (1 - tipMerge) - surgeDy * 0.4;
          const waterStreak = lc > 0.32 && rippleCut < 0.42 && cell.cat !== 'roof';

          let reflCol = fillCol;
          if (lm < 0.62) {
            if (cell.cat === 'window_lit') reflCol = COL_AMBER;
            else if (cell.cat === 'wash' || cell.cat === 'floor') reflCol = COL_INK_MID[1];
            else if (cell.cat === 'bone') reflCol = COL_CREAM[3];
          }

          out.globalAlpha = (reflAlpha)*openingOpacity;
          out.fillStyle = waterStreak ? COL_INK_MID[0] : reflCol;
          out.fillText(waterStreak ? '~' : cell.mch,ux(drawX-waveDx),uy(reflY));
        }
      }

      if(!isPrint&&out===g){
        if(time<15.60){
          out.save();out.translate(CAM_CX,HORIZON_Y);out.scale(zoom,zoom);out.translate(-CAM_CX,-HORIZON_Y);
          paintV18Hearths(out,time);
          paintV17Boat(out,time,openingOpacity);
          out.restore();
        }
        paintV18Spine(out,time);
      }
      out.restore();
    }

    if(recordOnly) {
      const words=[];
      const recorder={
        font:'',fillStyle:COL_PAPER,globalAlpha:1,
        save(){},restore(){},
        fillText(ch,x,y){
          words.push({ch,x,y,alpha:this.globalAlpha,fill:this.fillStyle,font:this.font});
        }
      };
      drawOpeningCity(1,recorder);
      v16Boundary=words;
      return;
    }
    if(legacy<V16.start || (proofMode&&proofBoundaryBranch==='outgoing'&&time===V18.start)) {
      drawOpeningCity();
    } else if(legacy<T_FLASH_START) {
      const m=v16Motion(legacy,V16_MOTION);
      // Begin the live layer immediately; the outgoing print is 100% at
      // exactly 19.30, not a four-frame still. No nested draw or recording.
      const blend=v16S(V16.start,15.082,legacy);
      if(blend<1)replayBoundaryType(g,1-blend);
      if(blend>0)paintLiveLetters(g,legacy,m,blend,time);
      v16Brush(g,legacy,m,W);
    } else if (legacy<T_WAVE_BURST) {
      drawHeldLine(g,time,W/k);
    } else {
      paintWaveV14(g,time,W/k,H/k);
    }
    g.restore();

    const target = c.getContext('2d');
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.drawImage(layer, 0, 0);
    target.restore();
  }

  // =========================================================================
  // 6 v14 contours. Sample both edge functions onto shared paper strips
  // once per frame, then interpolate every air mark and every slope sample.
  // Interior geometry remains deterministic even for non-sequential seeks.
  const paintWaveV14 = (() => {
    const T_WAVE_BURST=V18.wave;
    const steps=560;
    const upper=new Float64Array(steps+1),lower=new Float64Array(steps+1);
  function paintSlashReveal(g, now, W, H) {
    const age=now-T_WAVE_BURST;
    const t=19.39+age*(8.15/6.70);
    const tipS=max(1780,W*.54+300);
    const tailS=-max(1620,W*.54+300);
    const u=ramp(0,.28,age);
    const blast=1-pow(1-u,4)*(1+4*u);
    const relief=ease(0,.96,age);
    const force=blast*(1-relief);
    const coast=1-ease(22.52,25.70,now);
    const waveDamp=1-.82*ease(25.46,27.49,now)-.18*ease(27.46,28.54,now);
    const shoreFade=1-S(27.71,28.55,now);
    const spanS=max(1240,hypot(W,H)*.68);
    const sMin=-spanS,sMax=spanS;
    // Early lift parts the centre before the title, but leaves the margins
    // full of type. The lower sheet trails the title by a fraction of a beat.
    const linger=.155*ease(22.18,25.40,now);
    const crestTop=ease(25.40,28.08,now);
    const crestBottom=pow(ease(25.44,28.55,now),1.42);
    const trailing=52*ease(26.35,27.69,now)*(1-ease(28.09,28.55,now));
    const topReach=H*.5+42+W*.017+97;
    const bottomReach=H*.5-42+W*.017-88;
    const embers=.18*(1-S(21.85,23.75,now));

    g.save();
    g.translate(CUT_CX, CUT_CY);
    g.rotate(SLASH_ANG);

    function wetness(s) {
      const rightGate = S(-0.02, 0.78, (tipS - s) / 260);
      const leftGate = S(-0.02, 0.72, (s - tailS) / 240);
      return rightGate * leftGate;
    }

    function tide(s, d) {
      const wet = wetness(s);
      if (wet <= 0.0001) return cutArc(s);

      const bloom = mix(S(19.80, 20.42, t), 0.90, force);
      const swimEnv = S(20.12, 20.92, t) * (1 - S(25.05, 26.55, t));
      const waveRamp = pow(wet, 2.05) * mix(0.18, 1.0, bloom);
      const u = clamp((s + 1040) / 2080);

      const fold =
        (68 + 14 * swimEnv) * sin(s * 0.0056 - 2.15 * t + d * 0.28) +
        36 * sin(s * 0.0108 - 3.25 * t + d * 0.62);
      const flow =
        (58 + 12 * swimEnv) * sin(s * 0.0042 + 1.48 * t + d * 0.42) +
        32 * cos(s * 0.0088 - 2.08 * t + d * 0.55);
      const wave =
        (28 + 26 * coast) * sin(11.5 * u - 2.75 * t + d * 0.48) +
        16 * cos(21.0 * u + 2.10 * t - d * 0.30);
      const residue =
        5.0 * sin(s * 0.044 - 2.10 * t + 2 * d) +
        2.1 * sin(s * 0.102 - 3.15 * t + d);

      const breathe = swimEnv * (22 * sin(1.38 * t + d * 0.45) + 12 * cos(0.86 * t - 2.2 * u));
      const initialSplit =
        mix(12, 74, bloom) + 46 * S(20.18, 21.85, t) + breathe + 14 * sin(6.2 * u - 1.50 * t + d * 0.60) * bloom;
      const drift=linger*(.59+.41*expFall(s*s/151200));
      const edge=d<0?topReach:bottomReach;
      const retreat=d<0?crestTop:crestBottom;
      const wisp=d<0?0:trailing*expFall(pow((s+W*.23)/(W*.18),2));
      const openLift=d*wet*(mix(drift*780,edge,retreat)-wisp);
      const organicWave = (fold + flow + wave) * waveDamp * waveRamp;
      const expanded = cutArc(s) + openLift + organicWave + d * wet * (initialSplit + residue * bloom + 49 * force);
      return mix(d * 1.8, expanded, blast);
    }

    const step=(sMax-sMin)/steps;
    for(let i=0;i<=steps;i++){
      const s=sMin+i*step;
      upper[i]=tide(s,-1);lower[i]=tide(s,1);
    }
    function crest(s,d){
      const row=d<0?upper:lower;
      const p=v16Clamp((s-sMin)/step,0,steps),i=Math.min(steps-1,Math.floor(p));
      return mix(row[i],row[i+1],p-i);
    }

    g.globalCompositeOperation='destination-out';
    g.fillStyle='#000';g.globalAlpha=1;
    g.beginPath();
    g.moveTo(sMin,upper[0]);
    for(let i=1;i<=steps;i++)g.lineTo(sMin+i*step,upper[i]);
    for(let i=steps;i>=0;i--)g.lineTo(sMin+i*step,lower[i]);
    g.closePath();g.fill();
    g.globalCompositeOperation='source-over';

    if (shoreFade > 0.01) {
      const inkRemnants = ['|', '=', '+', ':', '~'];
      const remnantWindow = 1 - S(21.10, 23.60, t);
      for (const d of [-1, 1]) {
        for (let band = 0; band < 6; band++) {
          const dirSign = d === 1 ? 1 : -0.78;
          const speed = (52 + 16 * band) * dirSign;
          const pitch = band === 0 ? 12.0 : band <= 2 ? 10.0 : 9.6;
          const fSize = band === 0 ? 18 : band === 1 ? 15 : band <= 3 ? 13 : 11;
          g.font = (band === 0 ? 'bold ' : '') + fSize + 'px ' + MONO;

          const shift = (((speed * t) % pitch) + pitch) % pitch;
          const count = Math.ceil((sMax - sMin) / pitch);
          for (let i = 0; i < count; i++) {
            const s = sMin + i * pitch + shift;
            const wet = wetness(s);
            if (wet <= 0.01) continue;

            if(abs(s) > W*.5+H*.021+80)continue;
            const baseN=crest(s,d);
            const bandOffset =
              d *
              (5 +
                band * 8.8 +
                (7.4 + band * 6.6) * sin(0.0118 * s - 3.65 * t * dirSign + 0.72 * band + d) +
                band * band * 2.4 * sin(0.0048 * s - 2.15 * t + 0.92 * band)) *
              wet;
            const n = baseN + bandOffset * blast;
            if(abs(n+42)>H*.5+W*.017+50)continue;

            const phase = band * 15.1 + s * 0.0080 - t * 2.85 * dirSign + d;
            const density =
              0.48 +
              0.21 * sin(phase) +
              0.21 * cos(2.80 * phase + 3.4 * band) +
              0.16 * cos(s * 0.040 - t * 4.8 + d);
            if (density < 0.16) continue;

            const a = clamp(shoreFade * wet * density * (1 - band * 0.088)) * blast;
            if (a < 0.02) continue;

            const slope=crest(s+5,d)-crest(s-5,d);
            // Subtract the number of wrapped columns. An ember rides one
            // letter instead of blinking onto the next on each pitch step.
            const mark=i-Math.floor(speed*t/pitch);
            const speck=hash2(mark,band*97+d);
            let ch;
            if (band <= 1 && remnantWindow > 0.12 && speck > 0.80) {
              ch = inkRemnants[((mark+band)%inkRemnants.length+inkRemnants.length)%inkRemnants.length];
            } else if (abs(slope) > 4.8) {
              ch = slope > 0 ? '\\' : '/';
            } else if (density > 0.68) {
              ch = '=';
            } else if (density > 0.52) {
              ch = '~';
            } else if (density > 0.39) {
              ch = ':';
            } else {
              ch = '.';
            }

            if(band<=2 && speck<embers){
              g.fillStyle=hash2(mark,band*47+d+245)>.65?COL_RED:COL_WARM;
            } else if (band === 0) {
              g.fillStyle = density > 0.72 ? COL_SNOW : COL_PAPER;
            } else if (band === 1) {
              g.fillStyle = COL_CREAM[0];
            } else if (band === 2) {
              g.fillStyle = density > 0.60 ? COL_CREAM[1] : COL_CREAM[3];
            } else if (band === 3) {
              g.fillStyle = COL_CREAM[5];
            } else if (band === 4) {
              g.fillStyle = COL_INK_MID[0];
            } else {
              g.fillStyle = COL_INK_MID[2];
            }

            g.globalAlpha = a;
            g.fillText(ch, s, n);
          }
        }
      }
    }

    const inkEdge = 1 - S(T_WAVE_BURST, T_WAVE_BURST + 0.09, now);
    if (inkEdge > 0.001) {
      paintPaperStroke(g, sMin, -1.6, sMax, -1.6, COL_SNOW, 1.6, inkEdge * 0.86);
      paintPaperStroke(g, sMin, 1.9, sMax, 1.9, COL_RED, 0.88, inkEdge * 0.79);
    }
    g.restore();
    g.globalAlpha = 1;
  }

    return paintSlashReveal;
  })();


  function finish() {
    if (!running) return;
    running = false;
    playbackId++;
    if (audit) {
      audit.finish = performance.now();
      audit.sound = audioPlaying && score.readyState >= 2 && score.currentTime > 28.20 && !score.muted && score.volume > 0;
      audit.mediaSec = score.currentTime;
    }
    score.pause();
    audioPlaying = false;
    delete doc.dataset.csIntro;
    resetUiCompositor();
    doc.style.removeProperty('--cs-ui');
    for (const node of document.querySelectorAll('[data-cs-locked]')) {
      node.inert = false;
      node.removeAttribute('data-cs-locked');
    }
  }

  function start(withSound = true, force = false) {
    if (
      (reduce.matches && !force) ||
      !z.State ||
      z.State.data.viewport !== 'wide' ||
      z.State.data.view !== 'portal'
    ) {
      delete doc.dataset.csIntro;
      return;
    }
    ensureNightMode();
    resetUiCompositor();
    playbackId++;
    lastUi = "";
    openingPending = withSound;
    openingPoster = false;
    openingPosterAudio = false;
    prerollSeeked=false;
    requestedAt = performance.now();
    firstTs = null;
    lastTimedRender = -Infinity;
    elapsed = 0;
    pausedAt = 0;
    running = true;
    proofMode = false;
    try { sessionStorage.setItem(sessionKey,'1'); } catch (_) {}
    if (audit) {
      audit.frames.length = 0;
      audit.begin = null;
      audit.finish = null;
      audit.initialWaitMs = null;
    }

    doc.style.setProperty('--cs-ui', '0');
    lastUi = '0.000';
    doc.dataset.csIntro = 'active';
    for (const node of document.querySelectorAll('.global-topbar, #viewPortal')) {
      if (!node.inert) {
        node.inert = true;
        node.setAttribute('data-cs-locked', '');
      }
    }

    score.pause();
    score.currentTime = 0;
    score.volume = withSound ? 0 : 1;
    audioPlaying = false;
    if (audioBtn) audioBtn.textContent = '有声重播';
  }

  function playOpeningScore(token) {
    score.play().then(() => {
      if (running && token === playbackId) {
        if (elapsed > score.currentTime + 0.08 && elapsed < DURATION - 0.5) score.currentTime = elapsed;
        audioPlaying = true;
        if (audioBtn) audioBtn.textContent = '静音';
      } else if (!running) {
        score.pause();
      }
    }).catch(() => {
      if (token !== playbackId) return;
      audioPlaying = false;
      openingPending = false;
      if (audioBtn) audioBtn.textContent = '有声重播';
    });
  }

  function wrappedRender(c, state, now) {
    const drawHome = () => {
      const result = realDraw.call(home, c, state, now);
      lastHome = result;
      lastHomeWidth = innerWidth;
      lastHomeHeight = innerHeight;
      lastHomeDPR = window.devicePixelRatio;
      return result;
    };
    if (!running || proofMode || state.viewport !== 'wide' || state.view !== 'portal') return renderWithHome(drawHome(), c, state, now);
    const sameViewport = lastHome && lastHomeWidth === innerWidth && lastHomeHeight === innerHeight
      && lastHomeDPR === window.devicePixelRatio;
    // Keep workload proportional on 120–240 Hz panels. This caps actual
    // canvas paints (not the audio clock) at 78 Hz, and does not throttle seeks.
    // Let the low-cost final waves follow every vsync over the first UI
    // raster deadline; do not stack a deliberate skipped vsync on that work.
    const fadeHandoff=elapsed>=25.75&&elapsed<=26.90;
    if(sameViewport && firstTs!==null && !fadeHandoff && now-lastTimedRender<12.8) return lastHome;
    // The artwork covers the portal until the reveal. Keep the same live Canvas,
    // but don't redraw a completely hidden homepage on each display refresh.
    const playhead = firstTs === null ? 0 : Math.max(elapsed, (now - firstTs) / 1000);
    const opaqueMiddle = playhead < T_SWEEP_START && sameViewport;
    return renderWithHome(opaqueMiddle ? lastHome : drawHome(), c, state, now);
  }

  function renderWithHome(res, c, state, now) {
    if (!running) return res;
    try {
      if (state.viewport !== 'wide' || state.view !== 'portal') {
        finish();
        return res;
      }
      let firstPaint = false;
      if (firstTs === null) {
        if(!openingPoster) {
          prepareBoundary(c);
          if(!glyphWarm&&!proofMode) {
            // Raster SVG-free prelude glyphs, gradients and the return canvas
            // while the audio clock is still idle.
            paintScene(c,.18);
            paintScene(c,2.10);
            layer.getContext('2d').getImageData(0,0,1,1);
            glyphWarm=true;
          }
          paintScene(c,0);
          if(!proofMode&&!params.has('proof'))startUiCompositor();
          openingPoster=true;
        }
        if(!proofMode && !assetsReady && performance.now()-requestedAt<2400) return res;
        if(!proofMode && assetsReady && performance.now()<bootReadyAt) return res;
        if(!proofMode && openingPending) {
          if(!openingPosterAudio) {
            openingPosterAudio=true;
            audioRequestedAt=performance.now();
            playOpeningScore(playbackId);
          }
          if(!prerollSeeked && !score.paused && score.currentTime>=.20) {
            // Settle the platform's first audible-device/decode transaction
            // under a silent poster, then play the complete score from zero.
            score.currentTime=0;
            prerollSeeked=true;
            return res;
          }
          if((!prerollSeeked||score.seeking||score.currentTime<.012) && performance.now()-audioRequestedAt<2200) return res;
        }
        score.volume = 1;
        firstTs = now;
        if(!proofMode) for(const fx of uiCompositor)fx.startTime=document.timeline.currentTime;
        firstPaint = true;
        openingPending = false;
        if (audit) audit.initialWaitMs = Math.round(performance.now() - requestedAt);
      }
      if (!proofMode) {
        elapsed = firstPaint ? 0 : Math.max(elapsed, audioPlaying && !score.paused ? score.currentTime : (now - firstTs) / 1000);
      }
      if (elapsed >= DURATION || (audioPlaying && score.ended)) {
        finish();
        return res;
      }
      if(!proofMode){
        lastTimedRender=now;
        // The linked score may have a different epoch than the document's
        // compositor on a cold HTTP load. Align once before the UI fade.
        if(!handoffAligned&&elapsed>=26.0){
          handoffAligned=true;
          for(const fx of uiCompositor) fx.startTime=document.timeline.currentTime-elapsed*1000;
        }
      }
      if (audit) {
        const ts = performance.now();
        if (audit.begin === null) audit.begin = ts;
        paintScene(c, elapsed);
        audit.frames.push([ts, elapsed, performance.now() - ts]);
      } else {
        paintScene(c, elapsed);
      }
      const ui = S(26.40, 28.60, elapsed).toFixed(3);
      if (ui !== lastUi) {
        if(proofMode || ui==='1.000')doc.style.setProperty('--cs-ui', ui);
        lastUi = ui;
      }
    } catch (err) {
      console.error('[CitySword]', err);
      finish();
    }
    return res;
  }

  home.render = wrappedRender;

  if (skipBtn) skipBtn.onclick = finish;
  if (audioBtn) {
    audioBtn.onclick = () => {
      if (audioPlaying) {
        audioPlaying = false;
        score.pause();
        firstTs = performance.now() - elapsed * 1000;
        audioBtn.textContent = '有声重播';
      } else {
        start(true, true);
      }
    };
  }

  document.addEventListener(
    'keydown',
    (ev) => {
      if (!running) return;
      if (ev.key === 'Escape') {
        ev.preventDefault();
        finish();
      } else if (ev.code === 'Space') {
        ev.preventDefault();
        if (!audioPlaying) start(true, true);
      }
    },
    true
  );

  z.CitySwordIntro={replay:()=>start(allowInitialAudio(),true)};
  if(shouldAutoPlay && !reduce.matches) {
    start(allowInitialAudio() && !(localProof && (params.has('proof') ||
      (params.has('audit') && params.has('silent')))), false);
  } else {
    delete doc.dataset.csIntro;
  }

  reduce.addEventListener('change', (ev) => {
    if (ev.matches) finish();
  });

  document.addEventListener('visibilitychange', () => {
    if (!running) return;
    if (document.hidden) {
      pausedAt = performance.now();
      for(const fx of uiCompositor) fx.pause();
      if (audioPlaying) score.pause();
    } else if (pausedAt) {
      if (firstTs !== null) firstTs += performance.now() - pausedAt;
      pausedAt = 0;
      for(const fx of uiCompositor) fx.play();
      if (audioPlaying) {
        score.play().catch(() => {
          audioPlaying = false;
        });
      }
    }
  });

  if (localProof && params.has('proof')) {
    window.citySwordProof = {
      motion: sampleMotion,
      waitAssets() {
        return document.fonts.ready;
      },
      seek(t) {
        if (!running && t < DURATION) {
          start(false, true);
        }
        if(!proofMode)resetUiCompositor();
        proofMode = true;
        audioPlaying = false;
        score.pause();
        elapsed = clamp(t, 0, DURATION + 0.1);
        wrappedRender(canvas, z.State.data, 1000 + elapsed * 1000);
      },
      pixels(t, boundaryBranch) {
        proofBoundaryBranch=boundaryBranch || '';
        try { this.seek(t); } finally {proofBoundaryBranch='';}
        return layer.toDataURL('image/png');
      },
      stats() {
        return {
          elapsed,
          running,
          audioPlaying,
          buildings: BUILDINGS.length,
          cells: CITY_CELLS.length,
          bgCells: BG_CELLS.length,
          colorMode: document.body.dataset.colorMode,
        };
      },
    };
  }

})();
