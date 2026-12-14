/* ==========================================================================
   算了 · 15秒双线电影级启动动画引擎（V2 故事史诗版）
   纯 2D 平面东方美学 · 零机械 · 零伪 3D · 手机竖屏优先 · 尾帧 1:1 融接首页
   - 线一 ascii  : 《千载算经》灼甲裂纹 -> 六十四卦墨潮与人世百问 -> 一画破墨经折展宣 -> 巨幅活字太极版画 -> 五重活字环归盘 -> 活字拓印「算了」
   - 线二 poetic : 《山海一念》玄溟滴墨成米氏云山 -> 苏州石刻星穹与北斗 -> 狼毫飞白双龙绘太极日月 -> 黑漆描金天文盘与58px朱印惊夜 -> 素宣水纹破晓化字 -> 日月归位「算了」
   ========================================================================== */
(function (root) {
  'use strict';

  var ZQK = (root.ZQK = root.ZQK || {});
  var PI = Math.PI;
  var TAU = PI * 2;
  var DURATION = 15.0;
  var MONO = 'Consolas, "Cascadia Mono", Menlo, "Courier New", monospace';
  var SONG = '"ZQK XiaoWei", "Noto Serif SC", "Songti SC", "STSong", SimSun, serif';

  var MANSIONS = [
    '角','亢','氐','房','心','尾','箕','斗','牛','女','虚','危','室','壁',
    '奎','娄','胃','昴','毕','觜','参','井','鬼','柳','星','张','翼','轸'
  ];
  var MOUNTAINS = [
    '午','丁','未','坤','申','庚','酉','辛','戌','乾','亥','壬',
    '子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙'
  ];
  var BAGUA = [
    { name: '离', bits: '101' }, { name: '坤', bits: '000' },
    { name: '兑', bits: '110' }, { name: '乾', bits: '111' },
    { name: '坎', bits: '010' }, { name: '艮', bits: '001' },
    { name: '震', bits: '100' }, { name: '巽', bits: '011' }
  ];
  var BRANCHES = ['午','未','申','酉','戌','亥','子','丑','寅','卯','辰','巳'];
  var HEX_NAMES = (
    '乾坤屯蒙需讼师比小畜履泰否同人大有谦豫随蛊临观噬嗑贲剥复无妄大畜颐大过坎离咸恒' +
    '遁大壮晋明夷家人睽蹇解损益夬姤萃升困井革鼎震艮渐归妹丰旅巽兑涣节中孚小过既济未济'
  ).split('');
  var CODE_LEFT = 'const yin = 1 - yang; phase = atan2(y,x); hex = (upper << 3) | lower; return qi(t); ';
  var CODE_RIGHT = 'if (shi > 0) { act(); } else { wait(); } let change = test(plan); return solve(now); ';
  var ASCII_YIN = '  ..::--==00##';
  var ASCII_YANG = '  ..::++**11@@';
  var COUNT_RODS = ['|', '||', '|||', 'T', 'TT', '+', ':', '=', '0', '1'];

  // ---------------- 数学与有机缓动（零机械回弹） ----------------
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function smootherstep(t) { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  function easeOutCubic(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function easeOutQuart(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 4); }
  function easeInCubic(t) { t = clamp(t, 0, 1); return t * t * t; }
  function easeInOutSine(t) { t = clamp(t, 0, 1); return -(Math.cos(PI * t) - 1) * 0.5; }
  function hash01(n) {
    var x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }
  function smoothstepRim(val, inner, outer) {
    if (val <= inner) return 1;
    if (val >= outer) return 0;
    var u = (val - inner) / (outer - inner);
    return 1 - u * u * (3 - 2 * u);
  }

  // ---------------- 调色板（与首页 100% 同源） ----------------
  function getThemeMode() {
    return document.body.getAttribute('data-color-mode') === 'night' ? 'night' : 'day';
  }

  function getPalette(mode) {
    if (mode === 'night') {
      return {
        isNight: true,
        bg: '#080A0F',
        ink: '#FFF9EB',
        inkRgb: '255, 249, 235',
        red: '#FF514C',
        redRgb: '255, 81, 76',
        earth: '#ECD0B8',
        earthRgb: '236, 208, 184',
        rust: '#CD2037',
        rustRgb: '205, 32, 55',
        gold: '#D9B36C',
        goldRgb: '217, 179, 108',
        cyan: '#77BBD1',
        cyanRgb: '119, 187, 209'
      };
    }
    return {
      isNight: false,
      bg: '#F3F1E8',
      ink: '#281814',
      inkRgb: '40, 24, 20',
      red: '#AE281D',
      redRgb: '174, 40, 29',
      earth: '#785542',
      earthRgb: '120, 85, 66',
      rust: '#92362B',
      rustRgb: '146, 54, 43',
      gold: '#B6883B',
      goldRgb: '182, 136, 59',
      cyan: '#1E435A',
      cyanRgb: '30, 67, 90'
    };
  }

  function computeDialAngles(clock) {
    if (ZQK.HandArtV1 && ZQK.HandArtV1.getDialAngles) {
      return ZQK.HandArtV1.getDialAngles(clock);
    }
    return {
      field: clock * 0.052,
      rim: clock * 0.099,
      outer: 0.12 - clock * 0.045,
      middle: 0.28 + clock * 0.072,
      trig: -0.4 - clock * 0.112,
      inner: -0.5 + clock * 0.175
    };
  }

  function triggerSound(method) {
    var snd = ZQK.Sound;
    if (!snd || !snd.isEnabled || !snd.isEnabled()) return;
    try {
      var fn = snd[method];
      if (typeof fn === 'function') {
        fn.apply(snd, Array.prototype.slice.call(arguments, 1));
      }
    } catch (_) {}
  }

  // ---------------- 几何锚点：与首页精确像素对齐 ----------------
  function measurePortalGeometry(stageEl) {
    var rect = stageEl.getBoundingClientRect();
    var w = rect.width || window.innerWidth;
    var h = rect.height || window.innerHeight;
    var isMobileMode = document.body.getAttribute('data-viewport') === 'mobile' || w < 680;
    var isMobilePortrait = isMobileMode && !document.body.classList.contains('is-mobile-landscape');

    var cx = w * 0.5;
    var cy = h * (isMobilePortrait ? 0.49 : 0.54);
    var baseR = Math.min(w * (isMobilePortrait ? 0.445 : 0.275), h * (isMobilePortrait ? 0.295 : 0.35));

    var titleEl = document.querySelector('#viewPortal .v1-main-title');
    var titleCx = w * 0.5;
    var titleCy = isMobilePortrait ? 63 : 126;
    var titleFontPx = isMobilePortrait ? 26 : 44;
    if (titleEl) {
      var tr = titleEl.getBoundingClientRect();
      if (tr.width > 10 && tr.height > 10) {
        titleCx = tr.left - rect.left + tr.width * 0.5;
        titleCy = tr.top - rect.top + tr.height * 0.5;
      }
      var cs = window.getComputedStyle(titleEl);
      var fs = parseFloat(cs && cs.fontSize);
      if (fs && isFinite(fs)) titleFontPx = fs;
    }

    var orbEl = document.getElementById('btnPortalCelestial');
    var orbX = isMobilePortrait ? (w * 0.84) : (w * 0.5);
    var orbY = isMobilePortrait ? (h * 0.20) : (h * 0.44);
    if (orbEl) {
      var or = orbEl.getBoundingClientRect();
      if (or.width > 6) {
        orbX = or.left - rect.left + or.width * 0.5;
        orbY = or.top - rect.top + or.height * 0.5;
      }
    }

    var captionY = Math.min(h - 114, cy + baseR * (isMobilePortrait ? 1.48 : 1.32));

    return {
      w: w,
      h: h,
      cx: cx,
      cy: cy,
      baseR: baseR,
      unit: baseR / 180,
      isMobilePortrait: isMobilePortrait,
      titleCx: titleCx,
      titleCy: titleCy,
      titleFontPx: titleFontPx,
      orbX: orbX,
      orbY: orbY,
      captionY: captionY
    };
  }

  // ---------------- 预计算视觉数据（0 运行期 GC 抖动） ----------------

  // 1) 实时采样「算 了」宋体字形为极细活字点阵
  var cachedTitleMatrix = null;
  function buildTitleAsciiMatrix() {
    if (cachedTitleMatrix) return cachedTitleMatrix;
    var cw = 56;
    var ch = 20;
    var c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    var g = c.getContext('2d');
    g.clearRect(0, 0, cw, ch);
    g.fillStyle = '#000';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '600 17px ' + SONG;
    g.fillText('算', cw * 0.27, ch * 0.52);
    g.fillText('了', cw * 0.73, ch * 0.52);
    var img = g.getImageData(0, 0, cw, ch).data;
    var pts = [];
    for (var y = 0; y < ch; y++) {
      for (var x = 0; x < cw; x++) {
        var a = img[(y * cw + x) * 4 + 3] / 255;
        if (a > 0.16) {
          pts.push({
            nx: (x / (cw - 1)) * 2 - 1,
            ny: (y / (ch - 1)) * 2 - 1,
            a: a,
            order: (x / cw) * 0.65 + (y / ch) * 0.25 + hash01(x * 19.3 + y * 57.1) * 0.1
          });
        }
      }
    }
    cachedTitleMatrix = { cw: cw, ch: ch, pts: pts };
    return cachedTitleMatrix;
  }

  // 2) 线一幕一：上古龟甲卜兆裂纹（主纵兆 + 枝叉横兆，全部由 ASCII 符号构成）
  var ORACLE_CRACKS = [
    // 主纵裂纹（居中自上而下灼裂）
    { t0: 0.28, t1: 1.55, isMain: true, pts: [[0, -0.02], [0.008, -0.14], [-0.012, -0.27], [0.005, -0.36]] },
    { t0: 0.32, t1: 1.65, isMain: true, pts: [[0, 0.02], [-0.01, 0.14], [0.014, 0.28], [-0.006, 0.37]] },
    // 典型「卜」字横斜兆枝（左右分岔）
    { t0: 0.78, t1: 1.90, isMain: true, pts: [[0.004, -0.08], [0.11, -0.12], [0.22, -0.19], [0.30, -0.23]] },
    { t0: 0.92, t1: 2.05, isMain: false, pts: [[-0.008, 0.05], [-0.12, 0.02], [-0.24, -0.04], [-0.31, -0.08]] },
    { t0: 1.10, t1: 2.15, isMain: false, pts: [[0.010, 0.17], [0.13, 0.21], [0.24, 0.27]] },
    { t0: 1.18, t1: 2.22, isMain: false, pts: [[-0.010, -0.20], [-0.13, -0.24], [-0.23, -0.30]] },
    { t0: 1.35, t1: 2.30, isMain: false, pts: [[0.11, -0.12], [0.16, -0.03], [0.23, 0.04]] },
    { t0: 1.42, t1: 2.35, isMain: false, pts: [[-0.12, 0.02], [-0.17, 0.14], [-0.23, 0.22]] }
  ];

  // 线一幕一：龟甲两侧竖排卜辞与二进制古铭
  var ORACLE_VERSES = [
    { xRatio: 0.14, yStart: 0.19, delay: 0.55, text: '贞·大衍之数五十' },
    { xRatio: 0.24, yStart: 0.27, delay: 0.85, text: '01·灼甲问天·10' },
    { xRatio: 0.76, yStart: 0.24, delay: 0.75, text: '其用四十有九·分二' },
    { xRatio: 0.86, yStart: 0.30, delay: 1.00, text: '11·象数未判·00' }
  ];

  // 线一幕二：人世百问 & 古今算法奔流带（5 条居中纯二维词流，严禁侵入底部字幕净空区）
  var QUESTION_STREAMS = [
    { yOff: -0.23, dir: 1,  speed: 0.92, text: '0x01  问前程  ::  if (path === fog) return seek();  ::  乾元亨利贞  ::  ' },
    { yOff: -0.115, dir: -1, speed: 1.10, text: '101101  问取舍  ::  let balance = yin - yang;  ::  大衍分二挂一  ::  ' },
    { yOff: 0.00,  dir: 1,  speed: 1.22, text: '问归期  ::  while (hesitate) { divine(now); }  ::  星回岁转  ::  0b110010  ' },
    { yOff: 0.115, dir: -1, speed: 1.14, text: '0x3F  问人心  ::  const fate = weave(cause, chance);  ::  无平不陂  ::  ' },
    { yOff: 0.23,  dir: 1,  speed: 0.98, text: '问流年  ::  solve(cosmos) => settle(mind);  ::  算尽天机归于静  ::  ' }
  ];

  // 3) 线二幕二：完整纯 2D 苏州石刻天文星穹（120 颗古星 + 北斗七星 + 四象星官）
  var SKY_STARS = (function () {
    var arr = [];
    for (var i = 0; i < 118; i++) {
      var a = hash01(i * 7.31 + 1.1) * TAU;
      var r = 0.26 + Math.pow(hash01(i * 13.7 + 2.3), 0.72) * 1.38;
      arr.push({
        a: a,
        r: r,
        size: 0.55 + hash01(i * 23.9) * 1.45,
        phase: hash01(i * 37.1) * TAU,
        twinkle: 1.1 + hash01(i * 41.3) * 1.9,
        isRed: i % 13 === 0,
        isCyan: i % 17 === 0,
        delay: hash01(i * 53.7) * 1.45
      });
    }
    return arr;
  })();

  // 北斗七星（高悬于上方夜空，严格位于罗盘外环之上，绝不与二十八宿压字）
  var BIG_DIPPER = [
    { x: -0.78, y: -1.32, name: '天枢' },
    { x: -0.68, y: -1.14, name: '天璇' },
    { x: -0.44, y: -1.12, name: '天玑' },
    { x: -0.32, y: -1.28, name: '天权' },
    { x: -0.02, y: -1.38, name: '玉衡' },
    { x: 0.30,  y: -1.42, name: '开阳' },
    { x: 0.62,  y: -1.28, name: '摇光' }
  ];

  // 四象星官连线（极坐标 rMul, angleRad）
  var ASTERISMS = [
    // 东方苍龙
    [
      { r: 0.96, a: -0.92 }, { r: 1.05, a: -0.66 }, { r: 0.90, a: -0.42 },
      { r: 1.02, a: -0.16 }, { r: 0.88, a: 0.10 }, { r: 1.08, a: 0.38 }, { r: 0.94, a: 0.62 }
    ],
    // 北方玄武
    [
      { r: 1.02, a: 0.96 }, { r: 0.88, a: 1.24 }, { r: 1.00, a: 1.52 },
      { r: 0.90, a: 1.80 }, { r: 1.06, a: 2.04 }
    ],
    // 西方白虎
    [
      { r: 0.94, a: 2.38 }, { r: 1.06, a: 2.66 }, { r: 0.88, a: 2.94 },
      { r: 1.02, a: -2.96 }, { r: 0.90, a: -2.66 }, { r: 1.06, a: -2.40 }
    ],
    // 南方朱雀
    [
      { r: 1.00, a: -2.04 }, { r: 0.88, a: -1.76 }, { r: 1.04, a: -1.50 },
      { r: 0.92, a: -1.22 }
    ]
  ];

  // 印泥金石斑驳纹理点（确定性预生成，让朱砂印更有篆刻沧桑质感）
  var SEAL_SPECKS = (function () {
    var arr = [];
    for (var i = 0; i < 42; i++) {
      arr.push({
        nx: (hash01(i * 11.7) - 0.5) * 0.86,
        ny: (hash01(i * 29.3) - 0.5) * 0.86,
        r: 0.55 + hash01(i * 47.1) * 1.25
      });
    }
    return arr;
  })();

  // ---------------- 公共渲染原语 ----------------
  function drawPaperBackdrop(ctx, w, h, pal, alpha) {
    if (alpha <= 0.004) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    var g1 = ctx.createRadialGradient(w * 0.5, h * 0.49, 0, w * 0.5, h * 0.49, Math.max(w, h) * 0.72);
    if (pal.isNight) {
      g1.addColorStop(0, 'rgba(26, 30, 46, 0.36)');
      g1.addColorStop(0.65, 'rgba(8, 10, 15, 0.08)');
      g1.addColorStop(1, 'rgba(3, 4, 7, 0.52)');
    } else {
      g1.addColorStop(0, 'rgba(255, 253, 247, 0.54)');
      g1.addColorStop(0.64, 'rgba(243, 241, 232, 0)');
      g1.addColorStop(1, 'rgba(206, 194, 168, 0.24)');
    }
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    var step = pal.isNight ? 36 : 32;
    ctx.strokeStyle = pal.isNight ? 'rgba(217, 179, 108, 0.024)' : 'rgba(182, 136, 59, 0.030)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var y = step; y < h; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    for (var x = step; x < w; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawNativeAsciiCompass(ctx, geo, themeMode, timeSec, dialClock, alpha) {
    var ascii = ZQK.MobileAsciiCompass;
    if (!ascii || alpha <= 0.005) return false;
    var dialData = ZQK.HandArtV1 && ZQK.HandArtV1.getDialData ? ZQK.HandArtV1.getDialData() : null;
    if (!dialData) return false;
    if (!ascii.prepare(themeMode, dialData, true)) return false;
    var phase = computeDialAngles(dialClock);
    ascii.render(ctx, geo.cx, geo.cy, geo.baseR, timeSec, { isNight: themeMode === 'night' }, { domainMorph: 0 }, alpha, phase);
    return true;
  }

  function traceOrganicCircle(ctx, cx, cy, radius, t, seed, amp) {
    var steps = 96;
    ctx.beginPath();
    for (var i = 0; i <= steps; i++) {
      var a = (i / steps) * TAU;
      var n1 = Math.sin(a * 3 + seed + t * 0.75) * 0.5;
      var n2 = Math.cos(a * 5 - seed * 1.7 + t * 0.45) * 0.32;
      var n3 = Math.sin(a * 9 + seed * 2.3 - t * 0.35) * 0.18;
      var r = radius * (1 + amp * (n1 + n2 + n3));
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  // 优雅的章节底部题跋（带柔和净空底晕，杜绝一切背景线/字符穿字）
  function drawChapterCaption(ctx, geo, text, subText, color, accentColor, alpha, isDarkBg) {
    if (alpha <= 0.01) return;
    ctx.save();
    // 极轻净空柔晕，隔离底部弧线与背景字符
    var padW = Math.min(geo.w * 0.88, 300);
    var padH = subText ? 44 : 28;
    var cyCap = geo.captionY + (subText ? 7 : 0);
    var halo = ctx.createRadialGradient(geo.cx, cyCap, 6, geo.cx, cyCap, padW * 0.56);
    if (isDarkBg) {
      halo.addColorStop(0, 'rgba(8, 10, 15, ' + (0.76 * alpha).toFixed(3) + ')');
      halo.addColorStop(0.75, 'rgba(8, 10, 15, ' + (0.42 * alpha).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(8, 10, 15, 0)');
    } else {
      halo.addColorStop(0, 'rgba(243, 241, 232, ' + (0.82 * alpha).toFixed(3) + ')');
      halo.addColorStop(0.75, 'rgba(243, 241, 232, ' + (0.45 * alpha).toFixed(3) + ')');
      halo.addColorStop(1, 'rgba(243, 241, 232, 0)');
    }
    ctx.fillStyle = halo;
    ctx.fillRect(geo.cx - padW * 0.55, cyCap - padH * 0.65, padW * 1.1, padH * 1.3);

    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '500 12.5px ' + SONG;
    ctx.fillStyle = color;
    ctx.fillText(text, geo.cx, geo.captionY);
    if (subText) {
      ctx.globalAlpha = alpha * 0.68;
      ctx.font = '500 9px ' + MONO;
      ctx.fillStyle = accentColor;
      ctx.fillText(subText, geo.cx, geo.captionY + 17);
    }
    ctx.restore();
  }

  // ==========================================================================
  // 线一：《千载算经 · 从甲骨到源码》（15.0 秒 · 史诗纯 2D ASCII 视觉叙事）
  // 幕一 0.0-2.8s : 玄黑龟甲灼裂 · 纯 ASCII 卜兆裂纹 + 古今卜辞
  // 幕二 2.8-5.9s : 六十四卦二进制等高线墨潮 + 人世百问词流奔涌
  // 幕三 5.9-9.3s : 屏息朱砂中轴 -> 经折平铺翻卷破墨成宣 -> 巨幅活字太极版画 + 八卦大字印
  // 幕四 9.3-12.3s: 归尺雕版刷墨 · 五重活字环与136道放射代码页
  // 幕五 12.3-15s : 活字点阵拓印「算了」+ 万象皆可算·一念便是了 + 零跳帧交棒
  // ==========================================================================
  function renderAsciiLine(ctx, geo, t, dialClock, themeMode, soundFlags) {
    var w = geo.w, h = geo.h, cx = geo.cx, cy = geo.cy, baseR = geo.baseR, unit = geo.unit;
    var targetPal = getPalette(themeMode);
    var darkPal = getPalette('night');

    // 6.20s - 7.35s：纯 2D 经折宣纸自中轴向左右平铺展开（非 3D 翻页，像双开门揭裱宣纸！）
    var unfoldP = smootherstep(seg(t, 6.20, 7.35));
    var isPaperLight = !targetPal.isNight;
    var handoffFade = 1 - smootherstep(seg(t, 13.85, 15.0));
    var bgAlpha = 1 - smootherstep(seg(t, 13.15, 14.6));

    // 关键戏剧节拍音效
    if (t > 0.30 && !soundFlags.a1) { soundFlags.a1 = true; triggerSound('playSoftTap'); }
    if (t > 2.85 && !soundFlags.a2) { soundFlags.a2 = true; triggerSound('playJadePentatonic', 'left:qimen'); }
    if (t > 5.88 && !soundFlags.a3) { soundFlags.a3 = true; triggerSound('playJadePentatonic', 'left:ziwei'); }
    if (t > 6.22 && !soundFlags.a4) { soundFlags.a4 = true; triggerSound('playHexagramComplete', true); }
    if (t > 9.35 && !soundFlags.a5) { soundFlags.a5 = true; triggerSound('playChartSettle'); }
    if (t > 10.95 && !soundFlags.a6) { soundFlags.a6 = true; triggerSound('playCinnabarSeal'); }

    ctx.clearRect(0, 0, w, h);

    // 1. 背景层：深玄龟甲暗场 -> 6.20s 中轴平展翻开宣纸
    if (bgAlpha > 0.005) {
      if (!isPaperLight || unfoldP <= 0.001) {
        drawPaperBackdrop(ctx, w, h, darkPal, bgAlpha);
      } else if (unfoldP >= 0.999) {
        drawPaperBackdrop(ctx, w, h, targetPal, bgAlpha);
      } else {
        drawPaperBackdrop(ctx, w, h, darkPal, bgAlpha);
        var halfOpen = (w * 0.52) * unfoldP;
        ctx.save();
        ctx.beginPath();
        ctx.rect(cx - halfOpen, 0, halfOpen * 2, h);
        ctx.clip();
        drawPaperBackdrop(ctx, w, h, targetPal, bgAlpha);
        ctx.restore();

        // 宣纸展开双侧乌丝栏装帧金边 + ASCII 卷轴折缝符号
        ctx.save();
        var seamA = Math.sin(unfoldP * PI) * 0.85 * handoffFade;
        ctx.globalAlpha = seamA;
        ctx.strokeStyle = '#AE281D';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx - halfOpen, 0);
        ctx.lineTo(cx - halfOpen, h);
        ctx.moveTo(cx + halfOpen, 0);
        ctx.lineTo(cx + halfOpen, h);
        ctx.stroke();

        ctx.font = '600 9px ' + MONO;
        ctx.fillStyle = '#D9B36C';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (var sy = 20; sy < h; sy += 24) {
          var sym = (Math.floor(sy / 24) % 3 === 0) ? '+' : '|';
          ctx.fillText(sym, cx - halfOpen - 6, sy);
          ctx.fillText(sym, cx + halfOpen + 6, sy);
        }
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalAlpha = handoffFade;

    // 活跃调色板（6.20s 后宣纸区间用目标盘，此前用暗场玄金）
    var pal = (isPaperLight && unfoldP > 0.35) ? targetPal : darkPal;

    // ---------- 幕一（0.0s - 3.1s）：《灼甲问天》玄黑龟甲纯 ASCII 卜兆裂纹 ----------
    if (t < 3.25) {
      var act1Out = 1 - smootherstep(seg(t, 2.55, 3.15));
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // 开场 0.0-0.6s 灼热朱砂孤光标 + 天心起火点
      var pulse = 0.55 + 0.45 * Math.sin(t * 14);
      var coreR = easeOutQuart(seg(t, 0.05, 0.55)) * 18;
      if (coreR > 0.5) {
        var burnG = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 3.8);
        burnG.addColorStop(0, 'rgba(255, 81, 76, ' + (0.34 * act1Out).toFixed(3) + ')');
        burnG.addColorStop(0.5, 'rgba(217, 179, 108, ' + (0.12 * act1Out).toFixed(3) + ')');
        burnG.addColorStop(1, 'rgba(217, 179, 108, 0)');
        ctx.fillStyle = burnG;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * 3.8, 0, TAU);
        ctx.fill();
      }

      // 纯 ASCII 龟甲裂纹沿路径逐段灼裂（带炽热朱砂裂尖！）
      var spanX = w * 0.46;
      var spanY = h * 0.38;
      for (var ci = 0; ci < ORACLE_CRACKS.length; ci++) {
        var cr = ORACLE_CRACKS[ci];
        var cp = easeOutCubic(seg(t, cr.t0, cr.t1));
        if (cp <= 0.005) continue;

        var pts = cr.pts;
        var segCount = pts.length - 1;
        var totalSamples = cr.isMain ? 26 : 16;
        var drawn = Math.max(1, Math.floor(totalSamples * cp));

        for (var s = 0; s < drawn; s++) {
          var u = s / totalSamples;
          var sf = u * segCount;
          var idx = Math.min(segCount - 1, Math.floor(sf));
          var localU = sf - idx;
          var p0 = pts[idx], p1 = pts[idx + 1];
          var x = cx + lerp(p0[0], p1[0], localU) * spanX;
          var y = cy + lerp(p0[1], p1[1], localU) * spanY;
          var dx = (p1[0] - p0[0]) * spanX;
          var dy = (p1[1] - p0[1]) * spanY;
          var slope = Math.abs(dx) / (Math.abs(dy) + 0.001);
          var glyph = slope < 0.35 ? '|' : (slope > 2.2 ? '-' : (dx * dy > 0 ? '\\' : '/'));
          var isTip = (s >= drawn - 2) && (cp < 0.98);

          ctx.font = (cr.isMain ? '700 12px ' : '600 10px ') + MONO;
          ctx.fillStyle = isTip
            ? 'rgba(255, 92, 82, ' + (0.98 * act1Out).toFixed(3) + ')'
            : (cr.isMain
              ? 'rgba(242, 224, 188, ' + (0.88 * act1Out).toFixed(3) + ')'
              : 'rgba(217, 179, 108, ' + (0.62 * act1Out).toFixed(3) + ')');
          ctx.fillText(isTip ? '*' : glyph, x, y);
        }
      }

      // 龟甲圆框极细 ASCII 虚廓（淡淡勾勒甲背意象）
      var shellIn = smootherstep(seg(t, 0.55, 1.85)) * act1Out;
      if (shellIn > 0.01) {
        ctx.font = '500 9px ' + MONO;
        var shellN = 48;
        for (var sn = 0; sn < shellN; sn++) {
          var sa = (sn / shellN) * TAU;
          var sx = cx + Math.cos(sa) * (baseR * 0.92);
          var sy = cy + Math.sin(sa) * (baseR * 1.18);
          ctx.fillStyle = 'rgba(217, 179, 108, ' + (0.24 * shellIn).toFixed(3) + ')';
          ctx.fillText(sn % 4 === 0 ? '+' : '.', sx, sy);
        }
      }

      // 左右竖排甲骨/《周易》古铭与二进制流
      for (var vi = 0; vi < ORACLE_VERSES.length; vi++) {
        var vObj = ORACLE_VERSES[vi];
        var vx = w * vObj.xRatio;
        var vy0 = h * vObj.yStart;
        var vChars = vObj.text.split('');
        for (var vc = 0; vc < vChars.length; vc++) {
          var vp = smootherstep(seg(t, vObj.delay + vc * 0.07, vObj.delay + 0.55 + vc * 0.07));
          if (vp <= 0.01) continue;
          var chV = vChars[vc];
          var isMonoV = chV === '0' || chV === '1' || chV === '·';
          ctx.font = isMonoV ? ('500 9.5px ' + MONO) : ('500 12px ' + SONG);
          ctx.fillStyle = chV === '·'
            ? 'rgba(255, 81, 76, ' + (vp * act1Out * 0.85).toFixed(3) + ')'
            : 'rgba(236, 208, 184, ' + (vp * act1Out * 0.52).toFixed(3) + ')';
          ctx.fillText(chV, vx, vy0 + vc * 22);
        }
      }

      // 中心灼点十字与开篇字幕
      ctx.font = '700 15px ' + MONO;
      ctx.fillStyle = 'rgba(255, 81, 76, ' + ((0.65 + 0.35 * pulse) * act1Out).toFixed(3) + ')';
      ctx.fillText('+', cx, cy);

      var cap1 = smootherstep(seg(t, 0.70, 1.40)) * (1 - smootherstep(seg(t, 2.35, 2.95)));
      drawChapterCaption(ctx, geo, '壹 · 灼甲问天，以数纪象', '01 :: ORACLE CRACK TO BINARY :: 10', '#EFE7D8', '#D9B36C', cap1 * handoffFade, true);
      ctx.restore();
    }

    // ---------- 幕二（2.65s - 6.15s）：《演卦穷数》满屏六十四卦等高线墨潮 + 人世百问词流 ----------
    if (t >= 2.60 && t <= 6.25) {
      var waveIn = smootherstep(seg(t, 2.65, 3.65));
      // 5.45s - 6.08s 满屏万字向中央竖轴极速坍缩（为幕三「一画破墨」蓄足张力！）
      var collapseP = easeInCubic(seg(t, 5.42, 6.08));
      var waveOut = 1 - smootherstep(seg(t, 5.95, 6.22));
      var act2Vis = waveIn * waveOut;
      var streamIn = smootherstep(seg(t, 3.85, 4.50)) * (1 - collapseP * 0.85);

      if (act2Vis > 0.01) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 1) 满屏 2D 流体等高线六十四卦 + 算筹阵（词流登场时柔和压暗中段背景，杜绝视觉混杂！）
        var cell = Math.max(16.5, Math.min(19.5, w / 20));
        var cols = Math.ceil(w / cell);
        var rows = Math.ceil(h / cell);
        var xCompress = 1 - collapseP * 0.97;

        for (var ry = 0; ry < rows; ry++) {
          var baseY = (ry + 0.5) * cell;
          // 底部字幕净空保护区柔和退隐
          var bottomClear = smoothstepRim(baseY, geo.captionY - 36, geo.captionY + 6);
          if (bottomClear <= 0.04) continue;
          var dy = (baseY - cy) / (h * 0.5);
          // 横向词流激活时，自动压暗中段背景六十四卦密度，主次分明
          var inStreamBand = Math.abs(baseY - cy) < h * 0.27;
          var bandDim = inStreamBand ? (1 - streamIn * 0.64) : (1 - streamIn * 0.18);

          for (var rx = 0; rx < cols; rx++) {
            var baseX = (rx + 0.5) * cell;
            var px = cx + (baseX - cx) * xCompress;
            var dx = (baseX - cx) / (w * 0.5);
            var dist = Math.hypot(dx, dy);

            var w1 = Math.sin(dist * 9.5 - t * 3.8);
            var w2 = Math.cos((dx * 4.2 - dy * 3.6) + t * 2.1);
            var ridge = (w1 * 0.6 + w2 * 0.4) * 0.5 + 0.5;
            var edgeFade = clamp(1.18 - dist * 0.72, 0.12, 1);
            var alpha = ridge * edgeFade * act2Vis * bottomClear * bandDim * (1 - collapseP * 0.28);
            if (alpha < 0.12) continue;

            var cellIdx = (ry * 13 + rx * 7) % 64;
            var isPeak = ridge > 0.79;
            var isMid = ridge > 0.56;

            if (isPeak) {
              ctx.font = '600 12px ' + SONG;
              ctx.fillStyle = (cellIdx % 5 === 0)
                ? 'rgba(255, 81, 76, ' + (alpha * 0.92).toFixed(3) + ')'
                : 'rgba(248, 226, 178, ' + (alpha * 0.84).toFixed(3) + ')';
              ctx.fillText(HEX_NAMES[cellIdx], px, baseY);
            } else if (isMid) {
              ctx.font = '600 9.5px ' + MONO;
              ctx.fillStyle = 'rgba(217, 179, 108, ' + (alpha * 0.56).toFixed(3) + ')';
              ctx.fillText(COUNT_RODS[(cellIdx + Math.floor(t * 4)) % COUNT_RODS.length], px, baseY);
            } else {
              ctx.font = '500 8.5px ' + MONO;
              ctx.fillStyle = 'rgba(236, 208, 184, ' + (alpha * 0.30).toFixed(3) + ')';
              ctx.fillText(ridge > 0.38 ? ':' : '.', px, baseY);
            }
          }
        }

        // 2) 3.85s - 5.95s：5 条奔腾的人世百问与算法词流（深墨隔离带 + 上下细金线，绝不撞字幕）
        if (streamIn > 0.01) {
          ctx.font = '600 11px ' + MONO;
          ctx.textAlign = 'left';
          for (var si = 0; si < QUESTION_STREAMS.length; si++) {
            var st = QUESTION_STREAMS[si];
            var sy = cy + st.yOff * h;
            var travel = ((t - 3.85) * 98 * st.speed * st.dir) % 420;
            var str = st.text + st.text + st.text;

            ctx.fillStyle = 'rgba(8, 10, 15, ' + (0.82 * streamIn).toFixed(3) + ')';
            ctx.fillRect(0, sy - 11.5, w, 23);

            ctx.strokeStyle = 'rgba(217, 179, 108, ' + (0.14 * streamIn).toFixed(3) + ')';
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(0, sy - 11.5);
            ctx.lineTo(w, sy - 11.5);
            ctx.moveTo(0, sy + 11.5);
            ctx.lineTo(w, sy + 11.5);
            ctx.stroke();

            ctx.fillStyle = (si % 2 === 0)
              ? 'rgba(255, 245, 224, ' + (0.92 * streamIn).toFixed(3) + ')'
              : 'rgba(255, 118, 104, ' + (0.88 * streamIn).toFixed(3) + ')';
            ctx.fillText(str, -420 + travel, sy);
          }
        }

        var cap2 = smootherstep(seg(t, 3.10, 3.75)) * (1 - smootherstep(seg(t, 5.20, 5.70)));
        drawChapterCaption(ctx, geo, '贰 · 六十四卦穷变，万问奔涌', '64 HEXAGRAMS :: COMPUTING TEN THOUSAND FATES', '#EFE7D8', '#D9B36C', cap2 * handoffFade, true);
        ctx.restore();
      }
    }

    // ---------- 幕三前半（5.75s - 6.45s）：屏息刹那 · 贯天朱砂一画中轴线 ----------
    if (t >= 5.75 && t <= 6.55) {
      var lineIn = easeOutQuart(seg(t, 5.75, 6.12));
      var lineOut = 1 - smootherstep(seg(t, 6.22, 6.52));
      var lineVis = lineIn * lineOut;
      if (lineVis > 0.01) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var glowW = lerp(18, 5, lineIn);
        var lineGrad = ctx.createLinearGradient(cx - glowW, cy, cx + glowW, cy);
        lineGrad.addColorStop(0, 'rgba(255, 81, 76, 0)');
        lineGrad.addColorStop(0.5, 'rgba(255, 81, 76, ' + (0.48 * lineVis).toFixed(3) + ')');
        lineGrad.addColorStop(1, 'rgba(255, 81, 76, 0)');
        ctx.fillStyle = lineGrad;
        ctx.fillRect(cx - glowW, 0, glowW * 2, h);

        ctx.font = '700 12px ' + MONO;
        var span = h * 0.48 * lineIn;
        for (var ly = -span; ly <= span; ly += 13) {
          ctx.fillStyle = (Math.abs(ly) < 28)
            ? 'rgba(255, 249, 235, ' + lineVis.toFixed(3) + ')'
            : 'rgba(255, 81, 76, ' + (lineVis * 0.92).toFixed(3) + ')';
          ctx.fillText(Math.abs(ly) < 10 ? '#' : '|', cx, cy + ly);
        }
        ctx.restore();
      }
    }

    // ---------- 幕三后半（6.22s - 9.85s）：《一画开天》巨幅纯 2D 活字太极版画 + 八卦大字铭印 ----------
    if (t >= 6.20 && t <= 9.95) {
      var taijiIn = easeOutQuart(seg(t, 6.25, 7.45));
      var settle = smootherstep(seg(t, 8.15, 9.45));
      var taijiOut = 1 - smootherstep(seg(t, 9.15, 9.90));
      var fieldVis = taijiIn * taijiOut;

      if (fieldVis > 0.01) {
        var cell2 = Math.max(9.8, Math.min(11.6, w / 35));
        var cols2 = Math.ceil(w / cell2);
        var rows2 = Math.ceil(h / cell2);
        // 破墨瞬间张力拉满（1.16x），随后优雅归尺到首页精准半径 baseR
        var taijiDiskR = baseR * lerp(1.16, 0.98, settle) * (0.38 + 0.62 * taijiIn);
        var vortexRot = (t - 6.25) * 0.42;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 ' + (cell2 * 0.77).toFixed(1) + 'px ' + MONO;

        for (var ry2 = 0; ry2 < rows2; ry2++) {
          var py2 = (ry2 + 0.5) * cell2;
          var dy3 = py2 - cy;
          for (var rx2 = 0; rx2 < cols2; rx2++) {
            var px2 = (rx2 + 0.5) * cell2;
            var dx3 = px2 - cx;
            var dist2 = Math.hypot(dx3, dy3);
            if (dist2 > taijiDiskR * 1.44 + 18) continue;

            var ang2 = Math.atan2(dy3, dx3);
            var ra2 = ang2 - vortexRot;
            var lx = Math.cos(ra2) * dist2;
            var ly2 = Math.sin(ra2) * dist2;
            var normR = dist2 / Math.max(1, taijiDiskR);

            if (normR <= 1.05) {
              var halfR = taijiDiskR * 0.5;
              var dUp = Math.hypot(lx, ly2 + halfR);
              var dLo = Math.hypot(lx, ly2 - halfR);

              var isYang;
              if (dUp < halfR) isYang = true;
              else if (dLo < halfR) isYang = false;
              else isYang = lx >= 0;

              var isUpEye = dUp < halfR * 0.28;
              var isLoEye = dLo < halfR * 0.28;
              if (isUpEye) isYang = false;
              if (isLoEye) isYang = true;

              var swirl = Math.sin(dist2 * 0.115 - ra2 * 3 - t * 3.0) * 0.5 + 0.5;
              var rimEdge = smoothstepRim(normR, 0.87, 1.05);
              var density = clamp((0.38 + swirl * 0.62) * rimEdge * fieldVis, 0, 1);

              var sDist = Math.min(Math.abs(dUp - halfR), Math.abs(dLo - halfR));
              if (sDist < cell2 * 1.2) density = clamp(density + 0.36, 0, 1);
              if (isUpEye || isLoEye) density = clamp(0.92 * fieldVis, 0, 1);
              if (density < 0.12) continue;

              var ramp = isYang ? ASCII_YANG : ASCII_YIN;
              var cIdx = Math.min(ramp.length - 1, Math.floor(density * ramp.length));
              var ch2 = ramp.charAt(cIdx);
              if (ch2 === ' ') continue;

              ctx.fillStyle = isYang
                ? 'rgba(' + targetPal.redRgb + ',' + (density * (isLoEye ? 0.96 : 0.82)).toFixed(3) + ')'
                : 'rgba(' + targetPal.inkRgb + ',' + (density * (isUpEye ? 0.95 : 0.80)).toFixed(3) + ')';
              ctx.fillText(ch2, px2, py2);
            } else {
              var outerEnv = clamp(1 - (normR - 1.05) / 0.39, 0, 1) * (1 - settle * 0.72);
              var waveO = Math.sin(dist2 * 0.09 - t * 2.6 + Math.cos(ang2 * 4)) * 0.5 + 0.5;
              var intenO = outerEnv * waveO * fieldVis * 0.52;
              if (intenO < 0.08) continue;
              ctx.fillStyle = 'rgba(' + targetPal.earthRgb + ',' + intenO.toFixed(3) + ')';
              ctx.fillText(intenO > 0.30 ? ':' : '.', px2, py2);
            }
          }
        }

        // 外缘八卦大字版画印记依次落位（增强东方古籍仪轨与版面丰富度）
        var guaRingP = smootherstep(seg(t, 6.75, 8.20)) * (1 - smootherstep(seg(t, 8.75, 9.65)));
        if (guaRingP > 0.01) {
          var guaR = taijiDiskR * 1.18;
          for (var gi = 0; gi < BAGUA.length; gi++) {
            var gp = easeOutQuart(clamp(guaRingP * 1.5 - gi * 0.08, 0, 1));
            if (gp <= 0.01) continue;
            var ga = (gi / 8) * TAU - PI * 0.5 + vortexRot * 0.25;
            var gx = cx + Math.cos(ga) * guaR;
            var gy = cy + Math.sin(ga) * guaR;

            ctx.save();
            ctx.translate(gx, gy);
            ctx.globalAlpha = gp * fieldVis * 0.88 * handoffFade;
            ctx.font = '600 13px ' + SONG;
            ctx.fillStyle = gi % 2 === 0 ? targetPal.red : targetPal.ink;
            ctx.fillText(BAGUA[gi].name, 0, -4);
            ctx.font = '500 7.5px ' + MONO;
            ctx.fillStyle = targetPal.earth;
            ctx.fillText(BAGUA[gi].bits, 0, 9);
            ctx.restore();
          }
        }

        var cap3 = smootherstep(seg(t, 6.80, 7.50)) * (1 - smootherstep(seg(t, 8.60, 9.30)));
        drawChapterCaption(ctx, geo, '叁 · 一画开天，素宣生两仪', 'YIN & YANG :: WOODBLOCK IN CODE', targetPal.ink, targetPal.earth, cap3 * handoffFade, targetPal.isNight);
        ctx.restore();
      }
    }

    // ---------- 幕四（8.55s - 11.45s）：雕版刷墨 · 纯 2D 五重活字环（紧接幕五互补交替，零双层重影）----------
    var handoffMix = smootherstep(seg(t, 10.35, 11.35));
    if (t >= 8.50 && handoffMix < 0.995) {
      var phase = computeDialAngles(dialClock);
      var plateFadeOut = 1 - handoffMix;

      if (plateFadeOut > 0.01) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(unit, unit);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // 1) 天池字符环与太极 S 线流淌成型
        var taijiDraw = easeInOutSine(seg(t, 8.55, 9.85));
        if (taijiDraw > 0.01) {
          ctx.font = '600 6.4px ' + MONO;
          var circleStr = '{ yin: 0, yang: 1 } => dao(1,2,3); ';
          var totalC = 96;
          var drawnC = Math.floor(totalC * taijiDraw);
          for (var c2 = 0; c2 < drawnC; c2++) {
            var ca = (c2 / totalC) * TAU - PI * 0.5 + phase.inner * 0.25;
            var chC = circleStr.charAt(c2 % circleStr.length);
            if (chC === ' ') continue;
            ctx.save();
            ctx.rotate(ca);
            ctx.translate(0, -73);
            ctx.globalAlpha = plateFadeOut * handoffFade * 0.86 * clamp((taijiDraw * totalC - c2) * 0.35, 0, 1);
            ctx.fillStyle = (c2 % 12 === 0) ? targetPal.red : targetPal.ink;
            ctx.fillText(chC, 0, 0);
            ctx.restore();
          }

          var sSteps = 32;
          var sDrawn = Math.floor(sSteps * easeInOutSine(seg(t, 8.70, 9.75)));
          for (var si2 = 0; si2 < sDrawn; si2++) {
            var u2 = si2 / (sSteps - 1);
            var isTopHalf = u2 < 0.5;
            var subA = isTopHalf ? lerp(-PI * 0.5, PI * 0.5, u2 * 2) : lerp(-PI * 0.5, PI * 0.5, (u2 - 0.5) * 2);
            var sx2 = (isTopHalf ? 1 : -1) * Math.cos(subA) * 36;
            var sy2 = (isTopHalf ? -36 : 36) + Math.sin(subA) * 36;
            ctx.globalAlpha = plateFadeOut * handoffFade * 0.88;
            ctx.fillStyle = isTopHalf ? targetPal.red : targetPal.ink;
            ctx.fillText('01:{}|'.charAt(si2 % 6), sx2, sy2);
          }
        }

        // 2) 五道同心古籍活字环：自内向外雕版刷墨显影
        var rings = [
          { t0: 8.80, t1: 9.85,  r: 93.5,  items: BRANCHES,  ang: phase.inner,  size: 9.2,  font: SONG, mod: 3, kind: 'branch' },
          { t0: 9.10, t1: 10.20, r: 112.0, items: BAGUA,     ang: phase.trig,   size: 11.0, font: SONG, mod: 2, kind: 'bagua' },
          { t0: 9.40, t1: 10.50, r: 138.0, items: MOUNTAINS, ang: phase.middle, size: 11.4, font: SONG, mod: 3, kind: 'mount' },
          { t0: 9.70, t1: 10.80, r: 161.0, items: MANSIONS,  ang: phase.outer,  size: 9.3,  font: SONG, mod: 7, kind: 'mansion' },
          { t0: 9.95, t1: 11.00, r: 176.0, items: null,      ang: phase.rim,    size: 7.6,  font: MONO, mod: 8, kind: 'rim' }
        ];

        for (var ri = 0; ri < rings.length; ri++) {
          var rg = rings[ri];
          var rp = seg(t, rg.t0, rg.t1);
          if (rp <= 0) continue;

          if (rg.kind === 'rim') {
            var rimStr = '...:..|.***.|.:.';
            var rimN = 128;
            ctx.font = '600 7.2px ' + MONO;
            for (var k = 0; k < rimN; k++) {
              var kProg = smootherstep(clamp(rp * 1.5 - (k / rimN) * 0.5, 0, 1));
              if (kProg <= 0.01) continue;
              var ka = (k / rimN) * TAU + rg.ang;
              ctx.save();
              ctx.rotate(ka);
              ctx.translate(0, -rg.r);
              ctx.globalAlpha = kProg * 0.84 * plateFadeOut * handoffFade;
              ctx.fillStyle = (k % 8 === 0) ? targetPal.red : targetPal.ink;
              ctx.fillText(rimStr.charAt(k % rimStr.length), 0, 0);
              ctx.restore();
            }
          } else {
            var list = rg.items;
            var n = list.length;
            for (var j = 0; j < n; j++) {
              var symIdx = Math.min(j, n - j) / (n * 0.5);
              var jp = smootherstep(clamp(rp * 1.55 - symIdx * 0.55, 0, 1));
              if (jp <= 0.01) continue;
              var ja = (j / n) * TAU + rg.ang;
              var item = list[j];
              var txt = rg.kind === 'bagua' ? item.name : item;

              ctx.save();
              ctx.rotate(ja);
              ctx.translate(0, -rg.r);
              ctx.globalAlpha = jp * 0.94 * plateFadeOut * handoffFade;
              ctx.font = '600 ' + rg.size + 'px ' + rg.font;
              ctx.fillStyle = (j % rg.mod === 0) ? targetPal.red : targetPal.ink;
              ctx.fillText(txt, 0, 0);

              if (rg.kind === 'bagua') {
                ctx.font = '600 6px ' + MONO;
                ctx.fillStyle = targetPal.earth;
                ctx.fillText('0b' + item.bits, -22, 0);
                for (var yao = 0; yao < 3; yao++) {
                  var isYangBit = item.bits.charAt(2 - yao) === '1';
                  ctx.fillStyle = j % 2 ? targetPal.ink : targetPal.red;
                  ctx.fillText(isYangBit ? '111111' : '00  00', 22, 6 - yao * 5.5);
                }
              } else if (rg.kind === 'mount' || rg.kind === 'mansion') {
                ctx.font = '5.8px ' + MONO;
                ctx.fillStyle = targetPal.earth;
                ctx.globalAlpha = jp * 0.65 * plateFadeOut * handoffFade;
                ctx.fillText('0x' + j.toString(16).toUpperCase().padStart(2, '0'), 14, 0);
              }
              ctx.restore();
            }
          }
        }

        // 3) 136 道放射代码页柔缓舒展
        var rayProg = smootherstep(seg(t, 9.90, 11.45));
        if (rayProg > 0.01) {
          ctx.font = '6px ' + MONO;
          for (var r2 = 0; r2 < 136; r2++) {
            var ra3 = (r2 / 136) * TAU + phase.field;
            var maxL = 2 + Math.floor((0.55 + 0.45 * Math.cos(ra3 * 8)) * (4 + 10 * (0.5 + 0.5 * Math.cos(17 * ra3))) * (1 - 0.6 * Math.abs(Math.sin(ra3)))) + (r2 % 17 === 0 ? 5 : 0);
            var curL = Math.floor(maxL * clamp(rayProg * 1.25 - (r2 % 17) * 0.014, 0, 1));
            var seq = (r2 % 3 === 0 ? CODE_LEFT : CODE_RIGHT).replace(/ /g, '');
            for (var rj = 0; rj < curL; rj++) {
              var rr = 191 + rj * 3.5;
              var op = (0.07 + 0.28 * Math.pow(1 - rj / maxL, 2)) * (r2 % 3 === 0 ? 1 : 0.55) * plateFadeOut * handoffFade;
              ctx.save();
              ctx.rotate(ra3);
              ctx.translate(0, -rr);
              ctx.rotate(-PI * 0.5);
              ctx.globalAlpha = op;
              ctx.fillStyle = r2 % 6 === 0 ? targetPal.ink : (r2 % 2 === 0 ? targetPal.rust : targetPal.earth);
              ctx.fillText(seq.charAt((r2 * 3 + rj) % seq.length), 0, 0);
              ctx.restore();
            }
          }
        }
        ctx.restore();
      }
    }

    // ---------- 幕五（10.35s - 15.0s）：原生字符罗盘互补融接（零双层重影）+ 活字点阵拓印「算了」----------
    if (handoffMix > 0.005) {
      var nativeAlpha = handoffMix * handoffFade;
      if (nativeAlpha > 0.005) {
        var wideFade = geo.isMobilePortrait ? 1 : (1 - smootherstep(seg(t, 12.65, 14.3)));
        drawNativeAsciiCompass(ctx, geo, themeMode, t, dialClock, nativeAlpha * wideFade);
      }
    }

    // 活字拓印点阵「算 了」精准对齐首页 .v1-main-title
    if (t >= 10.0 && t <= 12.90) {
      var titleMat = buildTitleAsciiMatrix();
      var tIn = smootherstep(seg(t, 10.10, 11.45));
      var tOut = 1 - smootherstep(seg(t, 11.70, 12.75));
      var titleVis = tIn * tOut;

      if (titleVis > 0.01) {
        var spanW = geo.isMobilePortrait ? 94 : 156;
        var spanH = geo.isMobilePortrait ? 33 : 54;
        var charSz = geo.isMobilePortrait ? 4.3 : 6.4;

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 ' + charSz.toFixed(1) + 'px ' + MONO;

        for (var ti = 0; ti < titleMat.pts.length; ti++) {
          var tp = titleMat.pts[ti];
          var ptP = smootherstep(clamp(tIn * 1.45 - tp.order * 0.45, 0, 1));
          if (ptP <= 0.01) continue;

          var tx = geo.titleCx + tp.nx * (spanW * 0.5);
          var ty = geo.titleCy + tp.ny * (spanH * 0.5) - (1 - ptP) * 4;
          var chT = tp.a > 0.80 ? '#' : (tp.a > 0.56 ? '+' : (tp.a > 0.34 ? ':' : '.'));

          ctx.globalAlpha = titleVis * ptP * (0.42 + tp.a * 0.58) * handoffFade;
          ctx.fillStyle = (tp.order > 0.88 && tp.a > 0.65) ? targetPal.red : targetPal.ink;
          ctx.fillText(chT, tx, ty);
        }

        var lineP = easeOutQuart(seg(t, 10.75, 11.80));
        if (lineP > 0.01) {
          var halfGap = spanW * 0.56;
          var lineLen = (geo.isMobilePortrait ? 38 : 64) * lineP;
          ctx.globalAlpha = titleVis * 0.82 * handoffFade;
          ctx.strokeStyle = targetPal.gold;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(geo.titleCx - halfGap, geo.titleCy);
          ctx.lineTo(geo.titleCx - halfGap - lineLen, geo.titleCy);
          ctx.moveTo(geo.titleCx + halfGap, geo.titleCy);
          ctx.lineTo(geo.titleCx + halfGap + lineLen, geo.titleCy);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 点睛跋文（10.4s - 12.6s）
    var capEnd = smootherstep(seg(t, 10.45, 11.20)) * (1 - smootherstep(seg(t, 12.05, 12.70)));
    drawChapterCaption(ctx, geo, '万 象 皆 可 算  ·  一 念 便 是 了', ':: SUAN LE ::', targetPal.ink, targetPal.earth, capEnd * handoffFade, targetPal.isNight);

    ctx.restore();
  }

  // ==========================================================================
  // 线二：《山海一念 · 从混沌到掌中乾坤》（15.0 秒 · 宋画水墨史诗自由发挥）
  // 幕一 0.0-3.1s : 玄溟垂墨 · 一滴朱砂坠入苍茫 -> 五重米氏云山墨浪苏醒 + 竖排金石题记
  // 幕二 3.1-6.2s : 观象星穹 · 苏州石刻120星与北斗七星连缀 + 拱极弧星轨 + 狼毫双龙飞白入场
  // 幕三 6.2-9.2s : 日月合璧 · 写意水墨太极 + 赤日弦月双悬 + 黑漆描金五环 + 58px 朱砂「算」印惊夜
  // 幕四 9.2-12.5s: 素宣破晓 · 三重宣纸水纹翻洗长夜 -> 渗墨化字显影原生首页字符罗盘
  // 幕五 12.5-15s : 落款归真 · 水墨显影「算了」+ 赤日星珠飞弧归位日月星仪 + 零跳帧交棒
  // ==========================================================================
  function renderPoeticLine(ctx, geo, t, dialClock, themeMode, soundFlags) {
    var w = geo.w, h = geo.h, cx = geo.cx, cy = geo.cy, baseR = geo.baseR;
    var targetPal = getPalette(themeMode);
    var nightPal = getPalette('night');

    // 全片高潮：「素宣破晓」（8.55s -> 10.25s，朱砂「算」印落定后翻卷出暖白绢本宣纸！）
    var dawnP = smootherstep(seg(t, 8.55, 10.25));
    var isLightAfterDawn = !targetPal.isNight;
    var dawnRadius = dawnP * Math.hypot(w, h) * 0.96;

    var handoffFade = 1 - smootherstep(seg(t, 13.9, 15.0));
    var bgFade = 1 - smootherstep(seg(t, 13.15, 14.6));

    // 戏剧音效节点
    if (t > 0.72 && !soundFlags.p1) { soundFlags.p1 = true; triggerSound('playJadePentatonic', 'left:qimen'); }
    if (t > 3.15 && !soundFlags.p2) { soundFlags.p2 = true; triggerSound('playJadePentatonic', 'left:ziwei'); }
    if (t > 5.35 && !soundFlags.p3) { soundFlags.p3 = true; triggerSound('playPalmOpen', 'left'); }
    if (t > 8.15 && !soundFlags.p4) { soundFlags.p4 = true; triggerSound('playHexagramComplete', true); }
    if (t > 11.45 && !soundFlags.p5) { soundFlags.p5 = true; triggerSound('playCinnabarSeal'); }

    ctx.clearRect(0, 0, w, h);

    // 1. 背景层：深松烟玄墨 -> 素宣水纹破晓翻卷
    if (bgFade > 0.005) {
      if (!isLightAfterDawn || dawnP <= 0.001) {
        drawPaperBackdrop(ctx, w, h, nightPal, bgFade);
      } else if (dawnP >= 0.999) {
        drawPaperBackdrop(ctx, w, h, targetPal, bgFade);
      } else {
        drawPaperBackdrop(ctx, w, h, nightPal, bgFade);
        ctx.save();
        traceOrganicCircle(ctx, cx, cy, dawnRadius, t, 1.3, 0.038);
        ctx.clip();
        drawPaperBackdrop(ctx, w, h, targetPal, bgFade);
        ctx.restore();

        // 三层破晓水晕金朱边线（极具古画揭裱洗墨感）
        ctx.save();
        var edgeVis = Math.sin(dawnP * PI) * handoffFade;
        ctx.globalAlpha = edgeVis * 0.78;
        ctx.strokeStyle = '#D9B36C';
        ctx.lineWidth = 1.6;
        traceOrganicCircle(ctx, cx, cy, dawnRadius, t, 1.3, 0.038);
        ctx.stroke();

        ctx.globalAlpha = edgeVis * 0.48;
        ctx.strokeStyle = '#AE281D';
        ctx.lineWidth = 0.95;
        traceOrganicCircle(ctx, cx, cy, Math.max(2, dawnRadius - 10), t, 2.7, 0.028);
        ctx.stroke();

        ctx.globalAlpha = edgeVis * 0.28;
        ctx.strokeStyle = '#E6C27A';
        ctx.lineWidth = 0.7;
        traceOrganicCircle(ctx, cx, cy, Math.max(2, dawnRadius - 22), t, 4.1, 0.022);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.save();
    ctx.globalAlpha = handoffFade;

    var lightBlend = isLightAfterDawn ? dawnP : 0;
    var mainInk = lightBlend > 0.48 ? targetPal.ink : nightPal.ink;
    var mainInkRgb = lightBlend > 0.48 ? targetPal.inkRgb : nightPal.inkRgb;
    var mainGold = lightBlend > 0.48 ? targetPal.gold : nightPal.gold;
    var mainGoldRgb = lightBlend > 0.48 ? targetPal.goldRgb : nightPal.goldRgb;
    var mainRed = lightBlend > 0.48 ? targetPal.red : nightPal.red;
    var mainRedRgb = lightBlend > 0.48 ? targetPal.redRgb : nightPal.redRgb;

    // ---------- 幕一（0.0s - 4.3s）：《玄溟滴墨》朱砂垂落 + 五重米氏云山写意墨浪 ----------
    if (t < 4.55) {
      // 1) 一滴朱砂墨自天心垂落（0.08s -> 0.82s）
      if (t < 0.92) {
        var dropP = easeInCubic(seg(t, 0.08, 0.80));
        var dropY = lerp(h * 0.12, cy, dropP);
        var tailLen = lerp(10, 48, dropP);
        ctx.save();
        var tg = ctx.createLinearGradient(cx, dropY - tailLen, cx, dropY);
        tg.addColorStop(0, 'rgba(255, 81, 76, 0)');
        tg.addColorStop(1, 'rgba(255, 81, 76, 0.85)');
        ctx.strokeStyle = tg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx, dropY - tailLen);
        ctx.lineTo(cx, dropY);
        ctx.stroke();

        ctx.fillStyle = '#FF514C';
        ctx.beginPath();
        ctx.arc(cx, dropY, 3.6 + dropP * 1.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // 2) 墨滴落水刹那，荡开多层写意宣纸墨晕（0.76s -> 3.6s）
      var splashOut = 1 - smootherstep(seg(t, 2.85, 3.95));
      for (var bi = 0; bi < 4; bi++) {
        var bp = easeOutQuart(seg(t, 0.76 + bi * 0.20, 3.10 + bi * 0.20));
        if (bp <= 0.01) continue;
        var br = bp * baseR * (0.50 + bi * 0.34);
        var ba = (1 - bp * 0.55) * splashOut * (0.34 - bi * 0.06) * handoffFade;
        ctx.save();
        ctx.globalAlpha = ba;
        var inkGrad = ctx.createRadialGradient(cx, cy, br * 0.06, cx, cy, br);
        inkGrad.addColorStop(0, bi === 0 ? 'rgba(224, 75, 62, 0.42)' : 'rgba(217, 179, 108, 0.24)');
        inkGrad.addColorStop(0.65, 'rgba(217, 179, 108, 0.08)');
        inkGrad.addColorStop(1, 'rgba(217, 179, 108, 0)');
        ctx.fillStyle = inkGrad;
        traceOrganicCircle(ctx, cx, cy, br, t, bi * 2.1 + 0.5, 0.052);
        ctx.fill();
        ctx.strokeStyle = bi === 0 ? 'rgba(224, 75, 62, 0.50)' : 'rgba(217, 179, 108, 0.30)';
        ctx.lineWidth = 0.78;
        ctx.stroke();
        ctx.restore();
      }

      // 3) 五重纯 2D 米氏云山剪影自墨波中层层苏醒（0.88s -> 4.35s），山脊镀极细泥金微芒！
      var mtIn = easeOutQuart(seg(t, 0.85, 2.55));
      var mtSink = smootherstep(seg(t, 3.15, 4.45));
      var mtVis = mtIn * (1 - mtSink);
      if (mtVis > 0.01) {
        var layers = [
          { yBase: 0.64, amp: 34, freq: 1.8, seed: 0.4, fill: 'rgba(26, 31, 44, 0.62)', rim: 'rgba(217, 179, 108, 0.38)' },
          { yBase: 0.70, amp: 28, freq: 2.3, seed: 2.1, fill: 'rgba(20, 24, 36, 0.72)', rim: 'rgba(217, 179, 108, 0.46)' },
          { yBase: 0.76, amp: 24, freq: 2.9, seed: 4.3, fill: 'rgba(15, 18, 28, 0.82)', rim: 'rgba(224, 92, 76, 0.30)' },
          { yBase: 0.83, amp: 18, freq: 3.4, seed: 6.0, fill: 'rgba(11, 13, 21, 0.90)', rim: 'rgba(217, 179, 108, 0.28)' }
        ];
        ctx.save();
        for (var ml = 0; ml < layers.length; ml++) {
          var cfg = layers[ml];
          var layerIn = easeOutQuart(clamp(mtIn * 1.45 - ml * 0.14, 0, 1));
          var y0 = h * cfg.yBase + (1 - layerIn) * 65 + mtSink * 55;

          ctx.beginPath();
          ctx.moveTo(0, h);
          var steps = 56;
          for (var ms = 0; ms <= steps; ms++) {
            var u = ms / steps;
            var mx = u * w;
            var ridgeH =
              Math.sin(u * PI * cfg.freq + cfg.seed + t * 0.14) * cfg.amp +
              Math.cos(u * PI * (cfg.freq * 2.1) - cfg.seed + t * 0.09) * (cfg.amp * 0.42) +
              Math.sin(u * PI * 0.95) * (cfg.amp * 0.55);
            ctx.lineTo(mx, y0 - ridgeH * layerIn);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.globalAlpha = mtVis * handoffFade;
          ctx.fillStyle = cfg.fill;
          ctx.fill();

          // 山脊极细泥金水墨勾边（千里江山图式留白金脊）
          ctx.beginPath();
          for (var ms2 = 0; ms2 <= steps; ms2++) {
            var u2 = ms2 / steps;
            var mx2 = u2 * w;
            var ridgeH2 =
              Math.sin(u2 * PI * cfg.freq + cfg.seed + t * 0.14) * cfg.amp +
              Math.cos(u2 * PI * (cfg.freq * 2.1) - cfg.seed + t * 0.09) * (cfg.amp * 0.42) +
              Math.sin(u2 * PI * 0.95) * (cfg.amp * 0.55);
            if (ms2 === 0) ctx.moveTo(mx2, y0 - ridgeH2 * layerIn);
            else ctx.lineTo(mx2, y0 - ridgeH2 * layerIn);
          }
          ctx.strokeStyle = cfg.rim;
          ctx.lineWidth = ml === 1 ? 1.1 : 0.75;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4) 幕一竖排宋刻开篇题记（双列错落，更具古画题跋气韵）
      var verseA = smootherstep(seg(t, 1.00, 1.75)) * (1 - smootherstep(seg(t, 2.85, 3.60)));
      if (verseA > 0.01) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        var col1 = ['古','人','仰','观','天','象'];
        var col2 = ['以','尺','寸','纸','·','纳','乾','坤','意'];
        ctx.font = '500 15px ' + SONG;
        for (var v1 = 0; v1 < col1.length; v1++) {
          var p1 = smootherstep(seg(t, 1.00 + v1 * 0.08, 1.55 + v1 * 0.08));
          ctx.globalAlpha = verseA * p1 * 0.94 * handoffFade;
          ctx.fillStyle = '#F2E7D3';
          ctx.fillText(col1[v1], cx + 20, cy - 134 + v1 * 26 + (1 - p1) * 5);
        }
        ctx.font = '500 12px ' + SONG;
        for (var v2 = 0; v2 < col2.length; v2++) {
          var p2 = smootherstep(seg(t, 1.38 + v2 * 0.06, 1.92 + v2 * 0.06));
          ctx.globalAlpha = verseA * p2 * 0.88 * handoffFade;
          ctx.fillStyle = col2[v2] === '·' ? '#FF514C' : '#E6C682';
          ctx.fillText(col2[v2], cx - 20, cy - 138 + v2 * 21.5 + (1 - p2) * 4);
        }
        ctx.restore();
      }
    }

    // ---------- 幕二（2.70s - 10.6s）：《星河落纸》苏州石刻全幅星穹 + 北斗七星 + 拱极弧星轨 ----------
    var skyIn = smootherstep(seg(t, 2.75, 4.35));
    var skyOut = 1 - smootherstep(seg(t, 8.95, 10.45));
    var skyVis = skyIn * skyOut * handoffFade;
    if (skyVis > 0.01) {
      var phaseSky = computeDialAngles(dialClock);
      ctx.save();
      ctx.translate(cx, cy);

      // 1) 拱极星流平展长弧（限定在中上星穹，绝不穿过底部字幕）
      var trailP = easeOutQuart(seg(t, 2.95, 5.15));
      var trailRadii = [0.68, 0.92, 1.15, 1.34];
      for (var tr = 0; tr < trailRadii.length; tr++) {
        var rT = baseR * trailRadii[tr];
        var arcStart = -PI * 0.92 + tr * 0.35 + phaseSky.field * (tr % 2 === 0 ? 0.35 : -0.25);
        var arcSpan = (0.65 + (tr % 3) * 0.34) * trailP;
        ctx.strokeStyle = (tr % 2 === 0)
          ? 'rgba(' + mainGoldRgb + ',' + (0.24 * skyVis).toFixed(3) + ')'
          : 'rgba(' + mainInkRgb + ',' + (0.16 * skyVis).toFixed(3) + ')';
        ctx.lineWidth = tr === 2 ? 0.85 : 0.6;
        ctx.beginPath();
        ctx.arc(0, 0, rT, arcStart, arcStart + arcSpan);
        ctx.stroke();
      }

      // 2) 118 颗古星逐次点亮
      for (var st = 0; st < SKY_STARS.length; st++) {
        var sObj = SKY_STARS[st];
        var sp = smootherstep(clamp((t - 2.75 - sObj.delay) / 0.85, 0, 1));
        if (sp <= 0.01) continue;
        var sa = sObj.a + t * 0.035;
        var sr = baseR * sObj.r;
        var sx = Math.cos(sa) * sr;
        var sy = Math.sin(sa) * sr;
        var tw = 0.42 + 0.58 * Math.sin(t * sObj.twinkle + sObj.phase);
        var sAlpha = skyVis * sp * tw * 0.82;
        ctx.fillStyle = sObj.isRed
          ? 'rgba(' + mainRedRgb + ',' + sAlpha.toFixed(3) + ')'
          : (sObj.isCyan
            ? 'rgba(119, 187, 209,' + (sAlpha * 0.85).toFixed(3) + ')'
            : 'rgba(' + mainGoldRgb + ',' + sAlpha.toFixed(3) + ')');
        ctx.beginPath();
        ctx.arc(sx, sy, sObj.size, 0, TAU);
        ctx.fill();
      }

      // 3) 上方星穹：醒目「北斗七星」勺柄连缀（3.2s - 6.8s 高悬天穹，在五环舒展前优雅淡隐，零压字）
      var dipperP = smootherstep(seg(t, 3.20, 4.75)) * (1 - smootherstep(seg(t, 6.05, 6.95)));
      if (dipperP > 0.01) {
        var dipSpan = baseR * 0.98;
        ctx.strokeStyle = 'rgba(' + mainGoldRgb + ',' + (0.68 * dipperP * handoffFade).toFixed(3) + ')';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        var segsToDraw = Math.floor((BIG_DIPPER.length - 1) * clamp(dipperP * 1.25, 0, 1)) + 1;
        for (var d = 0; d < Math.min(BIG_DIPPER.length, segsToDraw + 1); d++) {
          var dxD = BIG_DIPPER[d].x * dipSpan;
          var dyD = BIG_DIPPER[d].y * dipSpan;
          if (d === 0) ctx.moveTo(dxD, dyD);
          else ctx.lineTo(dxD, dyD);
        }
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 8.5px ' + SONG;
        for (var d2 = 0; d2 < BIG_DIPPER.length; d2++) {
          var dp2 = smootherstep(clamp(dipperP * 1.6 - d2 * 0.1, 0, 1));
          if (dp2 <= 0.01) continue;
          var pxD = BIG_DIPPER[d2].x * dipSpan;
          var pyD = BIG_DIPPER[d2].y * dipSpan;

          ctx.fillStyle = (d2 === 0 || d2 === 6)
            ? 'rgba(' + mainRedRgb + ',' + (0.95 * dp2 * handoffFade).toFixed(3) + ')'
            : 'rgba(255, 246, 224,' + (0.94 * dp2 * handoffFade).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(pxD, pyD, d2 === 0 ? 2.6 : 1.9, 0, TAU);
          ctx.fill();

          ctx.fillStyle = 'rgba(' + mainGoldRgb + ',' + (0.68 * dp2 * handoffFade).toFixed(3) + ')';
          ctx.fillText(BIG_DIPPER[d2].name, pxD, pyD - 11);
        }
      }

      // 4) 苏州石刻四象星官连线（提亮清晰度）
      var astP = smootherstep(seg(t, 4.10, 6.20));
      if (astP > 0.01) {
        ctx.save();
        ctx.rotate(phaseSky.field * 0.65);
        for (var ai = 0; ai < ASTERISMS.length; ai++) {
          var chain = ASTERISMS[ai];
          var chainP = smootherstep(clamp(astP * 1.45 - ai * 0.12, 0, 1));
          if (chainP <= 0.01) continue;
          ctx.strokeStyle = 'rgba(' + mainGoldRgb + ',' + (0.64 * skyVis * chainP).toFixed(3) + ')';
          ctx.lineWidth = 0.88;
          ctx.beginPath();
          for (var si = 0; si < chain.length; si++) {
            var ax = Math.cos(chain[si].a) * (baseR * chain[si].r);
            var ay = Math.sin(chain[si].a) * (baseR * chain[si].r);
            if (si === 0) ctx.moveTo(ax, ay);
            else ctx.lineTo(ax, ay);
          }
          ctx.stroke();

          for (var sj = 0; sj < chain.length; sj++) {
            var px = Math.cos(chain[sj].a) * (baseR * chain[sj].r);
            var py = Math.sin(chain[sj].a) * (baseR * chain[sj].r);
            ctx.fillStyle = sj === 0
              ? 'rgba(' + mainRedRgb + ',' + (0.95 * skyVis * chainP).toFixed(3) + ')'
              : 'rgba(' + mainGoldRgb + ',' + (0.90 * skyVis * chainP).toFixed(3) + ')';
            ctx.beginPath();
            ctx.arc(px, py, sj === 0 ? 2.3 : 1.45, 0, TAU);
            ctx.fill();
          }
        }
        ctx.restore();
      }
      ctx.restore();

      var capSky = smootherstep(seg(t, 3.60, 4.30)) * (1 - smootherstep(seg(t, 5.45, 6.05)));
      drawChapterCaption(ctx, geo, '星 河 垂 纸  ·  四 象 二 十 八 宿', 'SUZHOU CELESTIAL CHART', '#EFE7D8', '#D9B36C', capSky * handoffFade, true);
    }

    // ---------- 幕三（4.45s - 10.35s）：《挥毫合璧》狼毫双龙飞白太极 + 日月双悬 + 描金五环 + 58px 朱印惊夜 ----------
    // 素宣水纹扫过时（9.05s -> 10.15s）迅速退场让位于幕四原生字符罗盘，杜绝双层文字叠压！
    var linePlateOut = 1 - smootherstep(seg(t, 9.05, 10.15));
    if (t >= 4.40 && linePlateOut > 0.005) {
      var phase = computeDialAngles(dialClock);
      // 7.25s - 8.40s 由舒展 1.09x 沉稳归尺到首页精准半径 baseR
      var plateScale = lerp(1.09, 1.0, smootherstep(seg(t, 7.25, 8.40)));
      var taijiR = baseR * (73 / 180) * plateScale;

      // 1) 4.45s - 5.95s：两股狼毫双龙飞白自左右中腰盘旋奔向盘心（半径缩至 1.25x，不擦碰高天北斗）
      var dragonP = smootherstep(seg(t, 4.45, 6.10));
      var dragonOut = 1 - smootherstep(seg(t, 6.05, 6.75));
      if (dragonP > 0.01 && dragonOut > 0.01) {
        ctx.save();
        ctx.translate(cx, cy);
        for (var side = -1; side <= 1; side += 2) {
          var stepsD = 44;
          var drawnD = Math.floor(stepsD * dragonP);
          var rgbD = side > 0 ? mainRedRgb : mainGoldRgb;
          for (var dk = 1; dk < drawnD; dk++) {
            var u0 = (dk - 1) / (stepsD - 1);
            var u1 = dk / (stepsD - 1);
            var r0 = lerp(baseR * 1.24, taijiR * 0.5, u0);
            var r1 = lerp(baseR * 1.24, taijiR * 0.5, u1);
            var a0 = (side > 0 ? 0.15 : PI + 0.15) + u0 * PI * 1.55;
            var a1 = (side > 0 ? 0.15 : PI + 0.15) + u1 * PI * 1.55;
            var fadeTrail = Math.sin(u1 * PI) * dragonOut * handoffFade;
            ctx.strokeStyle = 'rgba(' + rgbD + ',' + (fadeTrail * 0.85).toFixed(3) + ')';
            ctx.lineWidth = (0.8 + 2.8 * Math.sin(u1 * PI));
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
            ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // 2) 5.15s起：5 股枯湿狼毫飞白笔锋挥就太极 S 弧与天池合圆 + 鱼眼赤日弦月双悬
      var brushP = smootherstep(seg(t, 5.10, 6.95));
      if (brushP > 0.005) {
        ctx.save();
        ctx.translate(cx, cy);
        var taijiSpin = (t - 5.10) * 0.14;
        ctx.rotate(taijiSpin);

        // 阴阳水墨淡晕底（柔和写意，不抢线描锋芒）
        var inkPoolA = smootherstep(seg(t, 5.85, 7.20)) * (1 - smootherstep(seg(t, 8.65, 9.85))) * linePlateOut * handoffFade;
        if (inkPoolA > 0.01) {
          ctx.fillStyle = 'rgba(' + mainRedRgb + ',' + (inkPoolA * 0.14).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(0, -taijiR * 0.5, taijiR * 0.46, 0, TAU);
          ctx.fill();
          ctx.fillStyle = 'rgba(' + mainGoldRgb + ',' + (inkPoolA * 0.12).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(0, taijiR * 0.5, taijiR * 0.46, 0, TAU);
          ctx.fill();
        }

        // 5 股狼毫枯笔飞白笔锋
        var bristles = [
          { off: 0,     wMul: 1.70, aMul: 0.94 },
          { off: 1.45,  wMul: 0.65, aMul: 0.50 },
          { off: -1.35, wMul: 0.52, aMul: 0.40 },
          { off: 2.45,  wMul: 0.28, aMul: 0.24 },
          { off: -2.35, wMul: 0.24, aMul: 0.20 }
        ];
        var sSamples = 76;
        var drawnS = Math.floor(sSamples * brushP);
        for (var brIdx = 0; brIdx < bristles.length; brIdx++) {
          var brCfg = bristles[brIdx];
          for (var k2 = 1; k2 < drawnS; k2++) {
            var u0b = (k2 - 1) / (sSamples - 1);
            var u1b = k2 / (sSamples - 1);
            var pt0 = taijiRibbonPt(u0b, taijiR);
            var pt1 = taijiRibbonPt(u1b, taijiR);
            var press = 0.36 + 1.32 * Math.sin(u1b * PI) * (0.72 + 0.28 * Math.sin(u1b * PI * 3));
            ctx.strokeStyle = u1b < 0.5
              ? 'rgba(' + mainRedRgb + ',' + (brCfg.aMul * linePlateOut * handoffFade).toFixed(3) + ')'
              : 'rgba(' + mainGoldRgb + ',' + (brCfg.aMul * linePlateOut * handoffFade).toFixed(3) + ')';
            ctx.lineWidth = press * brCfg.wMul;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pt0.x + brCfg.off, pt0.y + brCfg.off * 0.45);
            ctx.lineTo(pt1.x + brCfg.off, pt1.y + brCfg.off * 0.45);
            ctx.stroke();
          }
        }

        // 天池外圆弧（毛笔合圆）
        var poolArcP = smootherstep(seg(t, 5.60, 7.15));
        if (poolArcP > 0.01) {
          ctx.strokeStyle = 'rgba(' + mainGoldRgb + ',' + (0.80 * linePlateOut * handoffFade).toFixed(3) + ')';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(0, 0, taijiR, -PI * 0.5, -PI * 0.5 + PI * poolArcP);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 0, taijiR, PI * 0.5, PI * 0.5 + PI * poolArcP);
          ctx.stroke();
        }

        // 赤日与弦月悬于阴阳鱼眼，8.0s 向心合璧引爆朱砂印！
        var sunMoonIn = smootherstep(seg(t, 6.05, 7.10));
        var mergeP = easeInCubic(seg(t, 7.45, 8.05));
        var sunMoonOut = 1 - smootherstep(seg(t, 7.95, 8.20));
        var smVis = sunMoonIn * sunMoonOut * handoffFade;
        if (smVis > 0.01) {
          var eyeDist = lerp(taijiR * 0.5, 0, mergeP);
          // 阳眼赤日
          ctx.fillStyle = 'rgba(255, 92, 78,' + (0.95 * smVis).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(0, -eyeDist, lerp(5.8, 9.5, mergeP), 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(246, 214, 146,' + (0.72 * smVis).toFixed(3) + ')';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(0, -eyeDist, lerp(10.5, 16, mergeP), 0, TAU);
          ctx.stroke();

          // 阴眼素银弦月
          ctx.fillStyle = 'rgba(248, 240, 222,' + (0.95 * smVis).toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(0, eyeDist, lerp(5.4, 8.5, mergeP), 0, TAU);
          ctx.fill();
          ctx.fillStyle = '#080A0F';
          ctx.beginPath();
          ctx.arc(2.4, eyeDist - 1.4, lerp(4.4, 2.0, mergeP), 0, TAU);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3) 五道纯粹二维宋刻描金同心圆轨（对齐首页罗盘真实半径比例）
      var flatRings = [
        { r: baseR * (93.5 / 180) * plateScale,  t0: 5.75, t1: 7.05, ang: phase.inner,  glyphs: BRANCHES,  w: 0.78, redMod: 3, dashed: false },
        { r: baseR * (112.0 / 180) * plateScale, t0: 6.10, t1: 7.40, ang: phase.trig,   glyphs: BAGUA.map(function (b) { return b.name; }), w: 1.0, redMod: 2, dashed: false },
        { r: baseR * (138.0 / 180) * plateScale, t0: 6.45, t1: 7.75, ang: phase.middle, glyphs: MOUNTAINS, w: 0.74, redMod: 6, dashed: true },
        { r: baseR * (161.0 / 180) * plateScale, t0: 6.80, t1: 8.10, ang: phase.outer,  glyphs: MANSIONS,  w: 0.92, redMod: 7, dashed: false },
        { r: baseR * (180.0 / 180) * plateScale, t0: 7.10, t1: 8.35, ang: phase.rim,    glyphs: null,      w: 0.72, redMod: 4, dashed: true }
      ];

      ctx.save();
      ctx.translate(cx, cy);
      for (var fi = 0; fi < flatRings.length; fi++) {
        var fr = flatRings[fi];
        var fp = smootherstep(seg(t, fr.t0, fr.t1));
        if (fp <= 0.005) continue;

        ctx.save();
        ctx.rotate(fr.ang);
        ctx.globalAlpha = fp * 0.86 * linePlateOut * handoffFade;
        ctx.strokeStyle = (fi === 1 || fi === 3)
          ? 'rgba(' + mainGoldRgb + ', 0.74)'
          : 'rgba(' + mainInkRgb + ', 0.38)';
        ctx.lineWidth = fr.w;
        if (fr.dashed) ctx.setLineDash([2.5, 5.5]);
        else ctx.setLineDash([]);

        var sweepHalf = PI * fp;
        ctx.beginPath();
        ctx.arc(0, 0, fr.r, -PI * 0.5 - sweepHalf, -PI * 0.5 + sweepHalf);
        ctx.stroke();
        ctx.setLineDash([]);

        if (fr.glyphs) {
          var gArr = fr.glyphs;
          var gAlpha = smootherstep(seg(t, fr.t0 + 0.50, fr.t1 + 0.45)) * linePlateOut * handoffFade;
          if (gAlpha > 0.01) {
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '500 ' + (fi === 1 ? 10.8 : 8.6) + 'px ' + SONG;
            for (var gi2 = 0; gi2 < gArr.length; gi2++) {
              var ga2 = (gi2 / gArr.length) * TAU;
              ctx.save();
              ctx.rotate(ga2);
              ctx.translate(0, -fr.r);
              ctx.globalAlpha = gAlpha * 0.58;
              ctx.fillStyle = (gi2 % fr.redMod === 0) ? mainRed : mainGold;
              ctx.beginPath();
              ctx.arc(0, 7, gi2 % fr.redMod === 0 ? 1.4 : 0.85, 0, TAU);
              ctx.fill();

              ctx.globalAlpha = gAlpha * 0.90;
              ctx.fillStyle = (gi2 % fr.redMod === 0) ? mainRed : mainInk;
              ctx.fillText(gArr[gi2], 0, -2);
              ctx.restore();
            }
          }
        }
        ctx.restore();
      }

      // 4) 全片情绪核心：58px 饱满厚重金石朱砂「算」大方印顿笔盖下（7.95s - 9.55s），引爆素宣破晓！
      var sealDrop = easeOutQuart(seg(t, 7.95, 8.38));
      var sealOut = 1 - smootherstep(seg(t, 8.85, 9.60));
      var sealVis = sealDrop * sealOut * handoffFade;
      if (sealVis > 0.01) {
        var sealSize = lerp(74, 58, sealDrop);
        var halfS = sealSize * 0.5;
        ctx.save();
        ctx.globalAlpha = sealVis * 0.97;

        // 印底温润朱砂实体 + 双线金石边栏
        ctx.fillStyle = '#AE281D';
        ctx.fillRect(-halfS, -halfS, sealSize, sealSize);

        ctx.strokeStyle = 'rgba(246, 236, 214, 0.80)';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(-halfS + 3.6, -halfS + 3.6, sealSize - 7.2, sealSize - 7.2);

        // 苍劲素白阴文「算」字落印
        ctx.font = '600 33px ' + SONG;
        ctx.fillStyle = '#F7F1E3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('算', 0, 2);

        // 金石篆刻微细飞白斑驳点，去除塑料矢量感
        ctx.fillStyle = 'rgba(247, 241, 227, 0.24)';
        for (var spk = 0; spk < SEAL_SPECKS.length; spk++) {
          var sk = SEAL_SPECKS[spk];
          ctx.fillRect(sk.nx * sealSize, sk.ny * sealSize, sk.r, sk.r);
        }

        // 落印瞬间三圈朱砂泥金宣纸水纹狂涌（8.28s -> 9.65s）
        var ringWave = seg(t, 8.28, 9.65);
        if (ringWave > 0 && ringWave < 1) {
          for (var rw = 0; rw < 3; rw++) {
            var rwp = clamp(ringWave * 1.30 - rw * 0.16, 0, 1);
            if (rwp <= 0) continue;
            ctx.globalAlpha = Math.sin(rwp * PI) * (0.72 - rw * 0.20) * handoffFade;
            ctx.strokeStyle = rw === 0 ? '#E04B3E' : (rw === 1 ? '#D9B36C' : '#F7F1E3');
            ctx.lineWidth = rw === 0 ? 1.65 : (rw === 1 ? 1.05 : 0.75);
            traceOrganicCircle(ctx, 0, 0, halfS + easeOutQuart(rwp) * baseR * (0.95 + rw * 0.40), t, rw * 1.9 + 0.7, 0.028);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // ---------- 幕四（9.40s - 15.0s）：《墨化万字》宣纸水纹渗墨显影原生首页字符罗盘 ----------
    if (t >= 9.35) {
      var inkReveal = smootherstep(seg(t, 9.45, 12.50));
      var revealR = inkReveal * baseR * 1.64;
      var compassVis = easeOutCubic(seg(t, 9.40, 10.60)) * handoffFade;
      if (!geo.isMobilePortrait) {
        compassVis *= (1 - smootherstep(seg(t, 12.7, 14.3)));
      }

      if (compassVis > 0.005 && inkReveal > 0.005) {
        ctx.save();
        if (inkReveal < 0.995) {
          traceOrganicCircle(ctx, cx, cy, revealR, t, 3.8, 0.038);
          ctx.clip();
        }
        drawNativeAsciiCompass(ctx, geo, themeMode, t, dialClock, compassVis);
        ctx.restore();

        if (inkReveal > 0.02 && inkReveal < 0.98) {
          ctx.save();
          ctx.globalAlpha = Math.sin(inkReveal * PI) * 0.38 * handoffFade;
          ctx.strokeStyle = mainRed;
          ctx.lineWidth = 0.85;
          traceOrganicCircle(ctx, cx, cy, revealR, t, 3.8, 0.038);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // 幕三与幕四诗意题跋（带柔和净空底晕，零穿线）
    var capSeal = smootherstep(seg(t, 6.45, 7.15)) * (1 - smootherstep(seg(t, 7.95, 8.45)));
    drawChapterCaption(ctx, geo, '日 月 合 璧  ·  一 印 惊 夜', 'SOL & LUNA :: CINNABAR SEAL', '#EFE7D8', '#D9B36C', capSeal * handoffFade, true);

    var capDawn = smootherstep(seg(t, 10.35, 11.15)) * (1 - smootherstep(seg(t, 12.10, 12.75)));
    drawChapterCaption(ctx, geo, '千 古 天 机  ·  落 纸 即 了', 'HEAVEN IN ONE PALM', targetPal.ink, targetPal.earth, capDawn * handoffFade, targetPal.isNight);

    // ---------- 幕五（10.25s - 15.0s）：顶部水墨显影「── 算了 ──」+ 赤日星珠飞弧归位 ----------
    if (t >= 10.20 && t <= 12.90) {
      var titleIn = smootherstep(seg(t, 10.30, 11.50));
      var titleOut = 1 - smootherstep(seg(t, 11.70, 12.80));
      var tVis = titleIn * titleOut * handoffFade;

      if (tVis > 0.01) {
        ctx.save();
        ctx.globalAlpha = tVis;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        var gapW = geo.isMobilePortrait ? 44 : 74;
        var lLen = (geo.isMobilePortrait ? 38 : 64) * easeOutQuart(seg(t, 10.45, 11.60));
        ctx.strokeStyle = mainGold;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(geo.titleCx - gapW, geo.titleCy);
        ctx.lineTo(geo.titleCx - gapW - lLen, geo.titleCy);
        ctx.moveTo(geo.titleCx + gapW, geo.titleCy);
        ctx.lineTo(geo.titleCx + gapW + lLen, geo.titleCy);
        ctx.stroke();

        ctx.font = '500 ' + geo.titleFontPx.toFixed(1) + 'px ' + SONG;
        ctx.fillStyle = mainInk;
        var spacing = geo.isMobilePortrait ? 8 : 14;
        var riseY = (1 - titleIn) * 4;
        ctx.fillText('算', geo.titleCx - geo.titleFontPx * 0.5 - spacing * 0.5, geo.titleCy + 1 + riseY);
        ctx.fillText('了', geo.titleCx + geo.titleFontPx * 0.5 + spacing * 0.5, geo.titleCy + 1 + riseY);
        ctx.restore();
      }
    }

    // 赤日星珠拖曳淡金弧尾飞入右上角 #btnPortalCelestial 落定
    if (t >= 10.95 && t <= 13.50) {
      var orbP = smootherstep(seg(t, 11.00, 12.80));
      var orbFade = 1 - smootherstep(seg(t, 12.70, 13.45));
      if (orbFade > 0.01) {
        var sx0 = cx + Math.cos(-PI * 0.25) * baseR;
        var sy0 = cy + Math.sin(-PI * 0.25) * baseR;
        var curOx = lerp(sx0, geo.orbX, orbP);
        var curOy = lerp(sy0, geo.orbY, orbP) - Math.sin(orbP * PI) * 28;

        ctx.save();
        // 极轻盈金丝飞弧残影
        if (orbP > 0.05 && orbP < 0.96) {
          ctx.strokeStyle = 'rgba(' + mainGoldRgb + ',' + (0.34 * orbFade * handoffFade).toFixed(3) + ')';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          for (var ts = 0; ts <= 14; ts++) {
            var tp = clamp(orbP - (ts / 14) * 0.22, 0, 1);
            var txO = lerp(sx0, geo.orbX, tp);
            var tyO = lerp(sy0, geo.orbY, tp) - Math.sin(tp * PI) * 28;
            if (ts === 0) ctx.moveTo(txO, tyO);
            else ctx.lineTo(txO, tyO);
          }
          ctx.stroke();
        }

        ctx.globalAlpha = orbFade * handoffFade * 0.90;
        ctx.strokeStyle = mainGold;
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.arc(curOx, curOy, lerp(5.5, 20, orbP), 0, TAU);
        ctx.stroke();

        ctx.fillStyle = mainRed;
        ctx.beginPath();
        ctx.arc(curOx, curOy, 3.4, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function taijiRibbonPt(u, R) {
    if (u <= 0.5) {
      var a = lerp(-PI * 0.5, PI * 0.5, u * 2);
      return { x: Math.cos(a) * (R * 0.5), y: -R * 0.5 + Math.sin(a) * (R * 0.5) };
    }
    var b = lerp(-PI * 0.5, PI * 0.5, (u - 0.5) * 2);
    return { x: -Math.cos(b) * (R * 0.5), y: R * 0.5 + Math.sin(b) * (R * 0.5) };
  }

  // ==========================================================================
  // 控制器：挂载、双线切换、自适应亮暗 HUD、零跳帧交棒、顶栏重播菜单
  // ==========================================================================
  var overlayEl = null;
  var canvasEl = null;
  var progressFillEl = null;
  var badgeEl = null;
  var switchBtns = [];

  var playing = false;
  var activeTrack = 'ascii'; // 'ascii' | 'poetic'
  var startTs = 0;
  var lastTs = 0;
  var dialClock = 0;
  var rafId = 0;
  var soundFlags = {};
  var currentStageAttr = '';

  function setStageAttr(val) {
    if (currentStageAttr === val) return;
    currentStageAttr = val;
    if (val) document.body.setAttribute('data-splash-stage', val);
    else document.body.removeAttribute('data-splash-stage');
  }

  function updateHudTone(track, t, themeMode) {
    if (!overlayEl) return;
    var tone;
    if (themeMode === 'night') {
      tone = 'dark';
    } else if (track === 'poetic') {
      // 破晓水纹刚破开中腹（dawnNow >= 0.14）即刻翻为亮场深墨，零滞后、零白底白字
      var dawnNow = smootherstep(seg(t, 8.55, 10.25));
      tone = dawnNow >= 0.14 ? 'light' : 'dark';
    } else {
      // 经折展宣刚自中轴揭开（unfoldNow >= 0.08）即刻翻为亮场深墨，中路底部胶囊与顶栏同步清晰
      var unfoldNow = smootherstep(seg(t, 6.20, 7.35));
      tone = unfoldNow >= 0.08 ? 'light' : 'dark';
    }
    if (overlayEl.getAttribute('data-hud-tone') !== tone) {
      overlayEl.setAttribute('data-hud-tone', tone);
    }
  }

  function updateTrackUI() {
    if (badgeEl) {
      badgeEl.textContent = activeTrack === 'ascii'
        ? '壹 · 千载算经'
        : '贰 · 山海一念';
    }
    for (var i = 0; i < switchBtns.length; i++) {
      var b = switchBtns[i];
      var isAct = b.getAttribute('data-splash-track') === activeTrack;
      b.classList.toggle('is-active', isAct);
      b.setAttribute('aria-pressed', isAct ? 'true' : 'false');
    }
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    var stage = document.getElementById('appStage');
    if (!stage) return null;

    var wrap = document.createElement('div');
    wrap.className = 'splash-overlay is-hidden';
    wrap.id = 'splashOverlay';
    wrap.setAttribute('aria-label', '启动动画舞台');
    wrap.innerHTML =
      '<canvas class="splash-canvas" id="splashCanvas"></canvas>' +
      '<div class="splash-hud">' +
        '<div class="splash-hud-top">' +
          '<span class="splash-track-badge" id="splashTrackBadge">壹 · 千载算经</span>' +
          '<button type="button" class="splash-skip-btn" id="btnSplashSkip">跳过</button>' +
        '</div>' +
        '<div class="splash-hud-bottom">' +
          '<div class="splash-switcher" role="group" aria-label="双线启动动画切换">' +
            '<button type="button" class="splash-switch-btn is-active" data-splash-track="ascii">线一 · 千载算经</button>' +
            '<button type="button" class="splash-switch-btn" data-splash-track="poetic">线二 · 山海一念</button>' +
          '</div>' +
          '<div class="splash-progress-rail"><div class="splash-progress-fill" id="splashProgressFill"></div></div>' +
        '</div>' +
      '</div>';

    stage.appendChild(wrap);
    overlayEl = wrap;
    canvasEl = wrap.querySelector('#splashCanvas');
    progressFillEl = wrap.querySelector('#splashProgressFill');
    badgeEl = wrap.querySelector('#splashTrackBadge');
    switchBtns = Array.prototype.slice.call(wrap.querySelectorAll('[data-splash-track]'));

    wrap.querySelector('#btnSplashSkip').addEventListener('click', function () {
      finish(true);
    });

    switchBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextTrack = btn.getAttribute('data-splash-track');
        if (ZQK.Sound && ZQK.Sound.unlock) ZQK.Sound.unlock();
        play(nextTrack);
      });
    });

    wrap.addEventListener('pointerdown', function () {
      if (ZQK.Sound && ZQK.Sound.unlock) ZQK.Sound.unlock();
    }, { passive: true });

    return overlayEl;
  }

  function syncPortalNow(themeMode) {
    if (ZQK.HandArtV1 && ZQK.HandArtV1.syncDial) {
      ZQK.HandArtV1.syncDial(dialClock, 2.45, themeMode);
    }
  }

  function finish(immediate) {
    playing = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    syncPortalNow(getThemeMode());
    setStageAttr('handoff');
    if (overlayEl) {
      overlayEl.classList.add('is-handoff');
      overlayEl.classList.add('is-hidden');
    }
    var cleanupDelay = immediate ? 80 : 380;
    setTimeout(function () {
      if (!playing) {
        document.body.classList.remove('is-splash-playing');
        setStageAttr('');
      }
    }, cleanupDelay);
  }

  function frame(now) {
    if (!playing || !overlayEl || !canvasEl) return;
    var stage = document.getElementById('appStage');
    if (!stage) { finish(true); return; }

    var dt = lastTs ? Math.min(0.05, (now - lastTs) * 0.001) : 0.016;
    lastTs = now;

    var reduceMotion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var totalDur = reduceMotion ? 2.2 : DURATION;
    var elapsed = (now - startTs) * 0.001;
    var t = reduceMotion ? lerp(11.2, DURATION, clamp(elapsed / totalDur, 0, 1)) : elapsed;

    dialClock += dt * (t < 10.2 ? 1.12 : 1.0);

    var themeMode = getThemeMode();
    var geo = measurePortalGeometry(stage);
    var dpr = Math.min(root.devicePixelRatio || 1, 2.5);
    var pw = Math.max(1, Math.round(geo.w * dpr));
    var ph = Math.max(1, Math.round(geo.h * dpr));
    if (canvasEl.width !== pw || canvasEl.height !== ph) {
      canvasEl.width = pw;
      canvasEl.height = ph;
    }

    var ctx = canvasEl.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (t > 0.5 && ZQK.MobileAsciiCompass && ZQK.HandArtV1 && ZQK.HandArtV1.getDialData) {
      ZQK.MobileAsciiCompass.prepare(themeMode, ZQK.HandArtV1.getDialData(), t > 8.0);
    }

    if (t < 11.75) {
      setStageAttr('intro');
    } else if (t < 12.85) {
      setStageAttr('crest');
    } else {
      setStageAttr('handoff');
      if (overlayEl) overlayEl.classList.add('is-handoff');
      syncPortalNow(themeMode);
    }

    // 9.8s 起隐退左上角轨道标签，给顶部「算了」大字留白
    if (overlayEl) {
      overlayEl.classList.toggle('is-title-focus', t >= 9.8);
    }

    updateHudTone(activeTrack, t, themeMode);
    if (progressFillEl) {
      progressFillEl.style.width = (clamp(t / DURATION, 0, 1) * 100).toFixed(2) + '%';
    }

    if (activeTrack === 'poetic') {
      renderPoeticLine(ctx, geo, t, dialClock, themeMode, soundFlags);
    } else {
      renderAsciiLine(ctx, geo, t, dialClock, themeMode, soundFlags);
    }

    if (t >= DURATION) {
      finish(false);
      return;
    }
    rafId = requestAnimationFrame(frame);
  }

  function play(track) {
    if (track === 'poetic' || track === 'celestial' || track === '2') {
      activeTrack = 'poetic';
    } else if (track === 'ascii' || track === '1') {
      activeTrack = 'ascii';
    }
    if (!ensureOverlay()) return;

    if (ZQK.State && ZQK.State.data && ZQK.State.data.view !== 'portal') {
      var backBtn = document.querySelector('.view-layer.is-active [data-action="release-home"]');
      if (backBtn) backBtn.click();
    }

    if (rafId) cancelAnimationFrame(rafId);
    playing = true;
    startTs = performance.now();
    lastTs = startTs;
    dialClock = 0;
    soundFlags = {};

    document.body.classList.add('is-splash-playing');
    setStageAttr('intro');
    overlayEl.classList.remove('is-hidden', 'is-handoff', 'is-title-focus');
    updateTrackUI();
    updateHudTone(activeTrack, 0, getThemeMode());

    rafId = requestAnimationFrame(frame);
  }

  function wireTopbarReplayMenu() {
    var btn = document.getElementById('btnReplayIntro');
    var pop = document.getElementById('introMenuPop');
    if (!btn || !pop) return;

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = pop.classList.toggle('is-open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    pop.addEventListener('click', function (e) {
      var item = e.target && e.target.closest ? e.target.closest('[data-play-intro]') : null;
      if (!item) return;
      pop.classList.remove('is-open');
      btn.setAttribute('aria-expanded', 'false');
      if (ZQK.Sound && ZQK.Sound.unlock) ZQK.Sound.unlock();
      play(item.getAttribute('data-play-intro'));
    });

    document.addEventListener('click', function () {
      if (pop.classList.contains('is-open')) {
        pop.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function boot() {
    wireTopbarReplayMenu();
    var params = new URLSearchParams(root.location.search || '');
    var introParam = params.get('intro');
    if (document.documentElement.dataset.inkEntry || introParam === 'errata' ||
        introParam === '0' || introParam === 'off' ||
        root.location.hash || params.has('tab')) return;
    // The new portrait intro is the only automatic portrait opener. Keep
    // the original tracks available from their explicit URLs and replay menu.
    if (document.body.dataset.viewport === 'mobile' &&
        !['ascii','1','poetic','2','celestial','cinema','fullscreen'].includes(introParam)) return;

    var chosen = (introParam === 'poetic' || introParam === 'celestial' || introParam === '2')
      ? 'poetic'
      : 'ascii';

    // 零延迟立即起播，消除冷启动首帧闪现首页
    play(chosen);
  }

  ZQK.SplashIntro = {
    play: play,
    skip: function () { finish(true); },
    isPlaying: function () { return playing; },
    getTrack: function () { return activeTrack; }
  };

  if (document.getElementById('appStage')) {
    boot();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
