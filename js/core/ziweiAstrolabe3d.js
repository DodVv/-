/* ============================================================================
 * 掌中乾坤 · 博物馆级 16 环高密浑天 × 五层立体紫微机关罗盘引擎 (Three.js v2)
 * - 16 道 WebGL 3D 矢量同心圆环 + 8/28/24/60/64/360° 精密 3D 矢量刻度尺（零模糊）
 * - 2048px 超清无糊双主题（夜观全息银金线框 / 昼览宣纸墨金青铜）书法贴图
 * - 四环斜交浑天仪（圆筒刻字环带 + 3D 双边矢量环）+ 五层垂向光丝立柱 + GLSL 天心辉光
 * - 紫微十二宫外环实时铭刻 + 3D 三方四正发光弧束 + Raycast 盘层直触与拖转落榫
 * - 丝滑推镜偏移 setFocusShift（配合「展卷观命」经折抽屉无缝联动）
 * ============================================================================ */
(function (root) {
  'use strict';

  var ZQK = (root.ZQK = root.ZQK || {});

  var SERIF_FONT = '"STSong", "Songti SC", "Noto Serif SC", "SimSun", serif';
  var MONO_FONT = '"JetBrains Mono", "Consolas", monospace';

  var DISC_RADIUS = 4.65;
  var DISC_SIZE = DISC_RADIUS * 2;
  var LAYER_KEYS = ['gender', 'hour', 'day', 'month', 'city'];
  var LAYER_RIM_RATIOS = [0.335, 0.505, 0.665, 0.865, 1.0];
  var LAYER_INNER_RATIOS = [0.0, 0.335, 0.505, 0.665, 0.865];
  var LAYER_Y_TARGETS = [2.25, 1.12, 0.0, -1.12, -2.25];
  var CONCENTRIC_RATIOS = [
    [0.122, 0.198, 0.270, 0.335], // 壹 · 太极乾坤 & 八卦
    [0.335, 0.415, 0.505],        // 贰 · 廿八宿 & 廿四山 / 时辰
    [0.505, 0.580, 0.665],        // 叁 · 廿四节气 & 六十花甲 / 日轮
    [0.665, 0.722, 0.806, 0.865], // 肆 · 六十四卦伏羲圆图 / 月令
    [0.865, 0.914, 0.964, 0.998]  // 伍 · 360°周天 & 紫微十二宫 / 岁次经度
  ];

  // ==================== 古制罗经数据（16 环） ====================
  var BAGUA_XIANTIAN = [
    { name: '坤', bits: '000', dir: '正北', el: '土', deg: 0 },
    { name: '震', bits: '100', dir: '東北', el: '木', deg: 45 },
    { name: '離', bits: '101', dir: '正東', el: '火', deg: 90 },
    { name: '兌', bits: '110', dir: '東南', el: '金', deg: 135 },
    { name: '乾', bits: '111', dir: '正南', el: '金', deg: 180 },
    { name: '巽', bits: '011', dir: '西南', el: '木', deg: 225 },
    { name: '坎', bits: '010', dir: '正西', el: '水', deg: 270 },
    { name: '艮', bits: '001', dir: '西北', el: '土', deg: 315 }
  ];

  var MANSIONS_28 = '斗牛女虛危室壁角亢氐房心尾箕井鬼柳星張翼軫奎婁胃昴畢觜參'.split('');
  var MOUNTAINS_24 = '子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬'.split('');
  var SOLAR_TERMS_24 = [
    '冬至', '小寒', '大寒', '立春', '雨水', '驚蟄',
    '春分', '清明', '穀雨', '立夏', '小滿', '芒種',
    '夏至', '小暑', '大暑', '立秋', '處暑', '白露',
    '秋分', '寒露', '霜降', '立冬', '小雪', '大雪'
  ];
  var STEMS = '甲乙丙丁戊己庚辛壬癸'.split('');
  var BRANCHES = '子丑寅卯辰巳午未申酉戌亥'.split('');
  var MONTHS_ZH = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '臘月'];

  // 伏羲六十四卦圆图（按圆周序 0..63，附 6 位二进制与繁体卦名）
  var HEX_TRIGRAM_BITS = ['111', '110', '101', '100', '011', '010', '001', '000'];
  var HEX_KING_WEN_NAMES = [
    [0, 0, '乾'], [7, 7, '坤'], [3, 5, '屯'], [5, 6, '蒙'], [0, 5, '需'], [5, 0, '訟'], [5, 7, '師'], [7, 5, '比'],
    [0, 4, '小畜'], [1, 0, '履'], [0, 7, '泰'], [7, 0, '否'], [2, 0, '同人'], [0, 2, '大有'], [6, 7, '謙'], [7, 3, '豫'],
    [3, 1, '隨'], [4, 6, '蠱'], [1, 7, '臨'], [7, 4, '觀'], [3, 2, '噬嗑'], [2, 6, '賁'], [7, 6, '剝'], [3, 7, '復'],
    [3, 0, '無妄'], [0, 6, '大畜'], [3, 6, '頤'], [4, 1, '大過'], [5, 5, '坎'], [2, 2, '離'], [6, 1, '咸'], [4, 3, '恆'],
    [6, 0, '遯'], [0, 3, '大壯'], [7, 2, '晉'], [2, 7, '明夷'], [2, 4, '家人'], [1, 2, '睽'], [6, 5, '蹇'], [5, 3, '解'],
    [1, 6, '損'], [3, 4, '益'], [0, 1, '夬'], [4, 0, '姤'], [7, 1, '萃'], [4, 7, '升'], [5, 1, '困'], [4, 5, '井'],
    [2, 1, '革'], [4, 2, '鼎'], [3, 3, '震'], [6, 6, '艮'], [6, 4, '漸'], [1, 3, '歸妹'], [2, 3, '豐'], [6, 2, '旅'],
    [4, 4, '巽'], [1, 1, '兌'], [5, 4, '渙'], [1, 5, '節'], [1, 4, '中孚'], [6, 3, '小過'], [2, 5, '既濟'], [5, 2, '未濟']
  ];
  var HEXAGRAMS_64 = HEX_KING_WEN_NAMES.map(function (row) {
    var bits = HEX_TRIGRAM_BITS[row[0]] + HEX_TRIGRAM_BITS[row[1]];
    var binVal = parseInt(bits, 2);
    var circleIndex = binVal === 0 ? 0 : (binVal >= 32 ? binVal - 31 : 64 - binVal);
    return {
      name: row[2],
      bits: bits,
      lines: bits.split('').map(Number),
      circleIndex: circleIndex,
      deg: (circleIndex * 360) / 64
    };
  }).sort(function (a, b) { return a.circleIndex - b.circleIndex; });

  // ==================== 数学与坐标工具 ====================
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { var k = 1 - clamp(t, 0, 1); return 1 - k * k * k; }

  function degToCanvasAngle(deg) {
    return Math.PI / 2 + (deg * Math.PI) / 180;
  }

  function compassDegToWorldXZ(deg, radius) {
    var rad = (deg * Math.PI) / 180;
    return { x: -Math.sin(rad) * radius, z: Math.cos(rad) * radius };
  }

  function xzToCompassDeg(x, z) {
    var deg = (Math.atan2(-x, z) * 180) / Math.PI;
    if (deg < 0) deg += 360;
    return deg % 360;
  }

  // ==================== 双主题配色 ====================
  function getPalette(theme) {
    if (theme === 'day') {
      return {
        isNight: false,
        blending: 'normal',
        washStart: 'rgba(248, 241, 226, 0.42)',
        washMid: 'rgba(235, 223, 198, 0.16)',
        washEnd: 'rgba(244, 235, 215, 0.38)',
        textPrimary: 'rgba(34, 25, 16, 0.95)',
        textSecondary: 'rgba(66, 50, 32, 0.84)',
        textGold: 'rgba(138, 96, 32, 0.94)',
        textMuted: 'rgba(92, 72, 46, 0.72)',
        cinnabarCss: '#B8382F',
        taijiLight: '#F9F4E8',
        taijiDark: '#261E16',
        taijiRim: 'rgba(42, 32, 22, 0.92)',
        ringHex: 0x3b2c1d,
        ringRimHex: 0x261b11,
        spokeHex: 0x6b512c,
        rulerMajorHex: 0x2a1e13,
        rulerMinorHex: 0x8b6c3d,
        armillaryHex: 0x4b3822,
        armillaryInnerHex: 0x8c6835,
        threadHex: 0x9b7438,
        cinnabarHex: 0xb8382f,
        goldHex: 0x9c6e26,
        particleHex: 0x9c783b,
        glowColorA: [0.74, 0.56, 0.25],
        glowColorB: [0.72, 0.22, 0.18],
        ringOpacityRim: 0.78,
        ringOpacitySub: 0.36,
        spokeOpacity: 0.28,
        armillaryOpacity: 0.72,
        threadMaxOpacity: 0.36
      };
    }
    return {
      isNight: true,
      blending: 'additive',
      washStart: 'rgba(220, 232, 252, 0.068)',
      washMid: 'rgba(175, 198, 235, 0.026)',
      washEnd: 'rgba(220, 232, 252, 0.058)',
      textPrimary: 'rgba(248, 251, 255, 0.97)',
      textSecondary: 'rgba(226, 236, 250, 0.84)',
      textGold: 'rgba(232, 198, 128, 0.92)',
      textMuted: 'rgba(198, 214, 238, 0.72)',
      cinnabarCss: '#E65A4E',
      taijiLight: '#F6F9FF',
      taijiDark: '#06080F',
      taijiRim: 'rgba(246, 250, 255, 0.95)',
      ringHex: 0xe2ecfa,
      ringRimHex: 0xf4f8ff,
      spokeHex: 0xcadbf4,
      rulerMajorHex: 0xf5f9ff,
      rulerMinorHex: 0xbcd0ec,
      armillaryHex: 0xeef4ff,
      armillaryInnerHex: 0xd6c090,
      threadHex: 0xdce8fa,
      cinnabarHex: 0xe65a4e,
      goldHex: 0xe6c27a,
      particleHex: 0xdfe9f8,
      glowColorA: [0.85, 0.91, 1.0],
      glowColorB: [0.90, 0.75, 0.45],
      ringOpacityRim: 0.86,
      ringOpacitySub: 0.44,
      spokeOpacity: 0.34,
      armillaryOpacity: 0.82,
      threadMaxOpacity: 0.42
    };
  }

  // ==================== 超清无糊 Canvas 纹理绘制 ====================
  function createCanvas(size) {
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return { canvas: canvas, ctx: ctx, cx: size / 2, cy: size / 2, R: size * 0.485 };
  }

  function makeTexture(THREE, canvas, maxAniso) {
    var tex = new THREE.CanvasTexture(canvas);
    if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(16, maxAniso || 8);
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function drawAnnulusWash(ctx, cx, cy, rIn, rOut, pal) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, rOut, 0, Math.PI * 2);
    if (rIn > 0) ctx.arc(cx, cy, rIn, 0, Math.PI * 2, true);
    var grad = ctx.createRadialGradient(cx, cy, rIn, cx, cy, rOut);
    grad.addColorStop(0, pal.washStart);
    grad.addColorStop(0.5, pal.washMid);
    grad.addColorStop(1, pal.washEnd);
    ctx.fillStyle = grad;
    ctx.fill('evenodd');
    ctx.restore();
  }

  function drawCrispRadialText(ctx, cx, cy, text, radius, deg, font, color) {
    var a = degToCanvasAngle(deg);
    ctx.save();
    ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.rotate(a + Math.PI / 2);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function drawCrispVectorBars(ctx, cx, cy, lines, rIn, rOut, deg, arcW, barH, color) {
    var a = degToCanvasAngle(deg);
    var count = lines.length;
    var gap = arcW * 0.21;
    var segW = (arcW - gap) / 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = color;
    for (var i = 0; i < count; i++) {
      var t = count === 1 ? 0.5 : i / (count - 1);
      var r = rIn + t * (rOut - rIn);
      var y = -r - barH / 2;
      if (lines[i] === 1) {
        ctx.fillRect(-arcW / 2, y, arcW, barH);
      } else {
        ctx.fillRect(-arcW / 2, y, segW, barH);
        ctx.fillRect(gap / 2, y, segW, barH);
      }
    }
    ctx.restore();
  }

  function buildTaijiTexture(THREE, pal, maxAniso) {
    var size = 1024;
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy;
    var r = size * 0.43;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = pal.taijiDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
    ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
    ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
    ctx.closePath();
    ctx.fillStyle = pal.taijiLight;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy - r / 2, r * 0.145, 0, Math.PI * 2);
    ctx.fillStyle = pal.taijiDark;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy + r / 2, r * 0.145, 0, Math.PI * 2);
    ctx.fillStyle = pal.taijiLight;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = pal.taijiRim;
    ctx.lineWidth = 4;
    ctx.stroke();

    // 乾（180° 正南上）与 坤（0° 正北下）朱砂铭文
    ctx.font = '700 66px ' + SERIF_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.cinnabarCss;
    ctx.fillText('乾', cx, cy - r * 0.50);
    ctx.save();
    ctx.translate(cx, cy + r * 0.50);
    ctx.rotate(Math.PI);
    ctx.fillText('坤', 0, 0);
    ctx.restore();
    ctx.restore();

    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildLayer1Texture(THREE, pal, size, maxAniso) {
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy, R = c.R;
    var s = size / 2048;
    var r0 = R * 0.122, r1 = R * 0.198, r2 = R * 0.270, r3 = R * 0.335;

    drawAnnulusWash(ctx, cx, cy, r0, r3, pal);

    BAGUA_XIANTIAN.forEach(function (b) {
      var bitsArr = b.bits.split('').map(Number);
      drawCrispVectorBars(ctx, cx, cy, bitsArr, r0 + R * 0.018, r1 - R * 0.016, b.deg, R * 0.056, 7.6 * s, pal.textPrimary);
      drawCrispRadialText(ctx, cx, cy, b.name, (r1 + r2) * 0.5 + R * 0.011, b.deg, '600 ' + Math.round(46 * s) + 'px ' + SERIF_FONT, pal.textPrimary);
      drawCrispRadialText(ctx, cx, cy, b.dir, (r1 + r2) * 0.5 - R * 0.020, b.deg, '500 ' + Math.round(22 * s) + 'px ' + SERIF_FONT, pal.textMuted);
      drawCrispRadialText(ctx, cx, cy, b.el, (r2 + r3) * 0.5 + R * 0.011, b.deg, '600 ' + Math.round(26 * s) + 'px ' + SERIF_FONT, pal.textSecondary);
      drawCrispRadialText(ctx, cx, cy, b.bits, (r2 + r3) * 0.5 - R * 0.014, b.deg, '500 ' + Math.round(19 * s) + 'px ' + MONO_FONT, pal.textGold);
    });

    drawCrispRadialText(ctx, cx, cy, '先天乾坤', r3 - R * 0.011, 180, '600 ' + Math.round(16 * s) + 'px ' + SERIF_FONT, pal.cinnabarCss);
    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildLayer2Texture(THREE, pal, size, maxAniso) {
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy, R = c.R;
    var s = size / 2048;
    var r0 = R * 0.335, r1 = R * 0.415, r2 = R * 0.505;
    var mSpan = 360 / 28;

    drawAnnulusWash(ctx, cx, cy, r0, r2, pal);

    for (var i = 0; i < 28; i++) {
      var deg = ((i + 25) % 28) * mSpan;
      drawCrispRadialText(ctx, cx, cy, MANSIONS_28[i], (r0 + r1) * 0.5, deg, '600 ' + Math.round(28 * s) + 'px ' + SERIF_FONT, pal.textSecondary);
      var a = degToCanvasAngle(deg);
      ctx.fillStyle = pal.textGold;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * (r0 + R * 0.011), cy + Math.sin(a) * (r0 + R * 0.011), 2.3 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    for (var j = 0; j < 24; j++) {
      var mt = MOUNTAINS_24[j];
      var mDeg = j * 15;
      var rMid = (r1 + r2) * 0.5;
      var isBranch = j % 2 === 0;
      if ('艮巽坤乾'.indexOf(mt) !== -1) {
        var ma = degToCanvasAngle(mDeg);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ma) * rMid, cy + Math.sin(ma) * rMid, 24 * s, 0, Math.PI * 2);
        ctx.strokeStyle = pal.textGold;
        ctx.lineWidth = 2.0 * s;
        ctx.stroke();
        ctx.restore();
      }
      drawCrispRadialText(
        ctx, cx, cy, mt, rMid, mDeg,
        (isBranch ? '700 ' : '500 ') + Math.round((isBranch ? 38 : 31) * s) + 'px ' + SERIF_FONT,
        isBranch ? pal.textPrimary : pal.textMuted
      );
    }

    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildLayer3Texture(THREE, pal, size, maxAniso) {
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy, R = c.R;
    var s = size / 2048;
    var r0 = R * 0.505, r1 = R * 0.580, r2 = R * 0.665;

    drawAnnulusWash(ctx, cx, cy, r0, r2, pal);

    for (var i = 0; i < 24; i++) {
      var isMajor = i % 6 === 0;
      drawCrispRadialText(
        ctx, cx, cy, SOLAR_TERMS_24[i], (r0 + r1) * 0.5, i * 15,
        (isMajor ? '700 ' : '500 ') + Math.round(24 * s) + 'px ' + SERIF_FONT,
        isMajor ? pal.cinnabarCss : pal.textSecondary
      );
    }

    for (var j = 0; j < 60; j++) {
      var stem = STEMS[j % 10];
      var branch = BRANCHES[j % 12];
      var deg = j * 6;
      drawCrispRadialText(ctx, cx, cy, stem, r1 + (r2 - r1) * 0.32, deg, '500 ' + Math.round(20 * s) + 'px ' + SERIF_FONT, pal.textPrimary);
      drawCrispRadialText(ctx, cx, cy, branch, r1 + (r2 - r1) * 0.70, deg, '500 ' + Math.round(20 * s) + 'px ' + SERIF_FONT, pal.textGold);
    }

    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildLayer4Texture(THREE, pal, size, maxAniso) {
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy, R = c.R;
    var s = size / 2048;
    var r0 = R * 0.665, rBin = R * 0.722, rGlyphEnd = R * 0.806, rOuter = R * 0.865;

    drawAnnulusWash(ctx, cx, cy, r0, rOuter, pal);

    HEXAGRAMS_64.forEach(function (hex) {
      drawCrispRadialText(ctx, cx, cy, hex.bits, (r0 + rBin) * 0.5, hex.deg, '600 ' + Math.round(13 * s) + 'px ' + MONO_FONT, pal.textMuted);
      drawCrispVectorBars(ctx, cx, cy, hex.lines, rBin + R * 0.011, rGlyphEnd - R * 0.011, hex.deg, R * 0.048, 7.2 * s, pal.textPrimary);
      var title = hex.name;
      var fs = title.length > 2 ? 16 : (title.length === 2 ? 19 : 22);
      drawCrispRadialText(ctx, cx, cy, title, (rGlyphEnd + rOuter) * 0.5, hex.deg, '600 ' + Math.round(fs * s) + 'px ' + SERIF_FONT, pal.textPrimary);
    });

    // 十二月令暗印于内沿交点
    for (var m = 0; m < 12; m++) {
      drawCrispRadialText(ctx, cx, cy, MONTHS_ZH[m], r0 + R * 0.013, m * 30 + 15, '600 ' + Math.round(16 * s) + 'px ' + SERIF_FONT, pal.textGold);
    }

    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildLayer5Texture(THREE, pal, size, palaces, selectedBranch, maxAniso) {
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy, R = c.R;
    var s = size / 2048;
    var r0 = R * 0.865, rPalIn = R * 0.914, rPalOut = R * 0.964, rNum = R * 0.980, rRim = R * 0.998;

    drawAnnulusWash(ctx, cx, cy, r0, rRim, pal);

    // 360° 每 10° 刻度数值
    for (var d = 0; d < 360; d += 10) {
      var isCard = d % 90 === 0;
      drawCrispRadialText(
        ctx, cx, cy, String(d), rNum, d,
        (isCard ? '700 ' : '500 ') + Math.round((isCard ? 22 : 16) * s) + 'px ' + MONO_FONT,
        isCard ? pal.textPrimary : pal.textMuted
      );
    }

    // 紫微十二宫星曜环（rPalIn .. rPalOut）
    var byBranch = {};
    if (Array.isArray(palaces)) {
      for (var p = 0; p < palaces.length; p++) {
        byBranch[palaces[p].branch] = palaces[p];
      }
    }
    for (var br = 0; br < 12; br++) {
      var bDeg = br * 30;
      var palObj = byBranch[br];
      var isSel = selectedBranch === br;
      var isMing = palObj && palObj.isMingGong;
      var pName = palObj ? palObj.name : (BRANCHES[br] + '宮');
      var majorStar = '';
      if (palObj && Array.isArray(palObj.stars)) {
        var maj = palObj.stars.filter(function (st) { return st.type === 'major'; });
        majorStar = maj.slice(0, 2).map(function (st) { return st.name + (st.siHua || ''); }).join('·');
      }

      if (isSel) {
        var a0 = degToCanvasAngle(bDeg - 15);
        var a1 = degToCanvasAngle(bDeg + 15);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rPalOut, a0, a1);
        ctx.arc(cx, cy, rPalIn, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = pal.isNight ? 'rgba(230, 90, 78, 0.24)' : 'rgba(184, 56, 47, 0.16)';
        ctx.fill();
        ctx.restore();
      }

      drawCrispRadialText(
        ctx, cx, cy,
        BRANCHES[br] + ' · ' + pName,
        rPalIn + (rPalOut - rPalIn) * (majorStar ? 0.34 : 0.5),
        bDeg,
        '700 ' + Math.round((isSel || isMing ? 24 : 21) * s) + 'px ' + SERIF_FONT,
        isSel ? pal.cinnabarCss : (isMing ? pal.textGold : pal.textPrimary)
      );

      if (majorStar) {
        drawCrispRadialText(
          ctx, cx, cy,
          majorStar,
          rPalIn + (rPalOut - rPalIn) * 0.72,
          bDeg,
          '500 ' + Math.round(16 * s) + 'px ' + SERIF_FONT,
          isSel ? pal.textPrimary : pal.textGold
        );
      }
    }

    // 顶部（180° 正南天心）鎏金/朱砂三角游标
    var topA = degToCanvasAngle(180);
    var px = cx + Math.cos(topA) * (rRim + 2 * s);
    var py = cy + Math.sin(topA) * (rRim + 2 * s);
    ctx.save();
    ctx.translate(px, py);
    ctx.fillStyle = pal.cinnabarCss;
    ctx.beginPath();
    ctx.moveTo(0, 12 * s);
    ctx.lineTo(-14 * s, -14 * s);
    ctx.lineTo(14 * s, -14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildArmillaryFlatRingTexture(THREE, pal, maxAniso) {
    var size = 1024;
    var c = createCanvas(size);
    var ctx = c.ctx, cx = c.cx, cy = c.cy, R = c.R;
    var rIn = R * 0.905, rOut = R * 0.992;

    ctx.strokeStyle = pal.textMuted;
    for (var d = 0; d < 360; d += 2) {
      var a = degToCanvasAngle(d);
      var isTen = d % 10 === 0;
      var len = isTen ? (rOut - rIn) * 0.56 : (rOut - rIn) * 0.28;
      ctx.lineWidth = isTen ? 2.2 : 1.0;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
      ctx.lineTo(cx + Math.cos(a) * (rOut - len), cy + Math.sin(a) * (rOut - len));
      ctx.stroke();
      if (d % 30 === 0) {
        drawCrispRadialText(ctx, cx, cy, String(d), rIn + (rOut - rIn) * 0.30, d, '600 16px ' + MONO_FONT, pal.textGold);
      }
    }
    return makeTexture(THREE, c.canvas, maxAniso);
  }

  function buildArmillaryBandTexture(THREE, labels, pal, maxAniso) {
    var w = 2048, h = 128;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    var grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal.washStart);
    grad.addColorStop(0.5, pal.washMid);
    grad.addColorStop(1, pal.washStart);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // 细刻度齿
    ctx.strokeStyle = pal.textMuted;
    for (var i = 0; i < 144; i++) {
      var x = (i / 144) * w;
      var isMaj = i % 6 === 0;
      ctx.lineWidth = isMaj ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, isMaj ? 22 : 10);
      ctx.moveTo(x, h);
      ctx.lineTo(x, h - (isMaj ? 22 : 10));
      ctx.stroke();
    }

    ctx.font = '600 42px ' + SERIF_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.textPrimary;
    var step = w / labels.length;
    for (var k = 0; k < labels.length; k++) {
      ctx.fillText(labels[k], step * (k + 0.5), h / 2);
    }

    var tex = makeTexture(THREE, canvas, maxAniso);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  // ==================== 3D 矢量几何工厂 ====================
  function getBlending(THREE, pal) {
    return pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
  }

  function createVectorCircle(THREE, radius, segments, colorHex, opacity, y, blending) {
    var pts = new Float32Array((segments + 1) * 3);
    for (var i = 0; i <= segments; i++) {
      var a = (i / segments) * Math.PI * 2;
      pts[i * 3] = Math.cos(a) * radius;
      pts[i * 3 + 1] = y;
      pts[i * 3 + 2] = Math.sin(a) * radius;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    var mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: opacity,
      depthWrite: false,
      blending: blending
    });
    return new THREE.Line(geo, mat);
  }

  function createVectorSpokes(THREE, count, rIn, rOut, offsetDeg, colorHex, opacity, y, blending) {
    var pts = new Float32Array(count * 6);
    var step = 360 / count;
    for (var i = 0; i < count; i++) {
      var deg = i * step + offsetDeg;
      var p1 = compassDegToWorldXZ(deg, rIn);
      var p2 = compassDegToWorldXZ(deg, rOut);
      var o = i * 6;
      pts[o] = p1.x; pts[o + 1] = y; pts[o + 2] = p1.z;
      pts[o + 3] = p2.x; pts[o + 4] = y; pts[o + 5] = p2.z;
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    var mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: opacity,
      depthWrite: false,
      blending: blending
    });
    return new THREE.LineSegments(geo, mat);
  }

  function createDegreeRulerVectors(THREE, pal) {
    var grp = new THREE.Group();
    var r0 = DISC_RADIUS * 0.865;
    var rTickIn = DISC_RADIUS * 0.880;
    var rTickOut = DISC_RADIUS * 0.912;
    var y = 0.008;
    var majorPts = [];
    var minorPts = [];
    var blending = getBlending(THREE, pal);

    for (var d = 0; d < 360; d++) {
      var isTen = d % 10 === 0;
      var isFive = d % 5 === 0;
      var inner = isTen ? r0 : (isFive ? rTickIn : rTickIn + DISC_RADIUS * 0.011);
      var outer = isTen ? rTickOut : (isFive ? rTickOut - DISC_RADIUS * 0.004 : rTickOut - DISC_RADIUS * 0.009);
      var p1 = compassDegToWorldXZ(d, inner);
      var p2 = compassDegToWorldXZ(d, outer);
      var target = isTen ? majorPts : minorPts;
      target.push(p1.x, y, p1.z, p2.x, y, p2.z);
    }

    function makeSegs(arr, col, op) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({
        color: col, transparent: true, opacity: op, depthWrite: false, blending: blending
      }));
    }

    grp.add(makeSegs(majorPts, pal.rulerMajorHex, pal.isNight ? 0.84 : 0.72));
    grp.add(makeSegs(minorPts, pal.rulerMinorHex, pal.isNight ? 0.34 : 0.32));
    return grp;
  }

  // 自定义 GLSL 天心软辉光底环（稳定兼容 WebGL1/2）
  function createGlowDiskMesh(THREE, pal) {
    var geo = new THREE.PlaneGeometry(DISC_SIZE * 1.18, DISC_SIZE * 1.18);
    var mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uColorA: { value: new THREE.Vector3(pal.glowColorA[0], pal.glowColorA[1], pal.glowColorA[2]) },
        uColorB: { value: new THREE.Vector3(pal.glowColorB[0], pal.glowColorB[1], pal.glowColorB[2]) },
        uIntensity: { value: pal.isNight ? 0.32 : 0.14 }
      },
      vertexShader:
        'varying vec2 vUv;' +
        'void main() {' +
        '  vUv = uv;' +
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);' +
        '}',
      fragmentShader:
        'uniform float uTime;' +
        'uniform float uPulse;' +
        'uniform vec3 uColorA;' +
        'uniform vec3 uColorB;' +
        'uniform float uIntensity;' +
        'varying vec2 vUv;' +
        'void main() {' +
        '  vec2 p = vUv * 2.0 - 1.0;' +
        '  float d = length(p);' +
        '  float core = exp(-d * d * 10.0) * 0.75;' +
        '  float ring1 = exp(-pow((d - 0.56) * 14.0, 2.0)) * 0.35;' +
        '  float ring2 = exp(-pow((d - 0.85) * 18.0, 2.0)) * (0.30 + uPulse * 0.45);' +
        '  float breath = 0.88 + 0.12 * sin(uTime * 1.3);' +
        '  float alpha = (core + ring1 + ring2) * uIntensity * breath * smoothstep(1.0, 0.82, d);' +
        '  vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.9, d) + uPulse * 0.35);' +
        '  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));' +
        '}',
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: getBlending(THREE, pal)
    });
    var mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = -0.04;
    return mesh;
  }

  // ==================== 目标角度计算（按生辰数据驱动 5 层独立旋转） ====================
  function computeLayerTargetAngles(values, cities) {
    var v = values || {};
    var gender = v.gender === 'female' ? 1 : 0;
    var hour = clamp(parseInt(v.clockHour, 10) || 0, 0, 23);
    var shichenIdx = Math.floor(((hour + 1) % 24) / 2) % 12;
    var day = clamp(parseInt(v.day, 10) || 15, 1, 31);
    var month = clamp(parseInt(v.month, 10) || 6, 1, 12);
    var year = clamp(parseInt(v.year, 10) || 2002, 1900, 2100);
    var cityIdx = 0;
    if (Array.isArray(cities) && cities.length) {
      for (var i = 0; i < cities.length; i++) {
        if (cities[i].name === v.city) { cityIdx = i; break; }
      }
    }
    var jiaziIdx = ((year - 4) % 60 + 60) % 60;
    return [
      gender * Math.PI,                                         // 壹：乾(0) / 坤(π)
      -(shichenIdx / 12) * Math.PI * 2,                         // 贰：十二时辰
      -((day - 1) / 31) * Math.PI * 2,                          // 叁：晦朔日轮
      -((month - 1) / 12) * Math.PI * 2,                        // 肆：十二月令
      -((jiaziIdx % 12) / 12 + cityIdx * 0.03) * Math.PI * 2    // 伍：岁次经度
    ];
  }

  // ==================== 主引擎挂载 ====================
  function mount(canvas, options) {
    var THREE = root.THREE;
    if (!THREE || !canvas) return null;

    var opts = options || {};
    var isMobile = (root.innerWidth || 1024) < 860 || (root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
    var texSize = isMobile ? 1024 : 2048;

    var state = {
      theme: opts.theme === 'day' ? 'day' : 'night',
      cities: Array.isArray(opts.cities) ? opts.cities : [],
      values: Object.assign({}, opts.values || {}),
      palaces: Array.isArray(opts.palaces) ? opts.palaces : [],
      selectedBranch: typeof opts.selectedBranch === 'number' ? opts.selectedBranch : 0,
      preset: opts.preset || 'armillary',
      activeLayerIdx: -1,
      hoveredLayerIdx: -1,
      explode: 0.14,
      targetExplode: 0.14,
      armillaryAlpha: 1,
      targetArmillary: 1,
      polar: 1.04,
      targetPolar: 1.04,
      azimuth: -0.22,
      targetAzimuth: -0.22,
      distance: isMobile ? 16.4 : 13.4,
      targetDistance: isMobile ? 16.4 : 13.4,
      focusShiftX: 0,
      targetFocusShiftX: 0,
      focusShiftY: 0,
      targetFocusShiftY: 0,
      focusZoom: 1,
      targetFocusZoom: 1,
      lockPulse: 0,
      introProgress: 0,
      destroyed: false
    };

    var layerRot = [0, 0, 0, 0, 0];
    var layerTargetRot = computeLayerTargetAngles(state.values, state.cities);
    for (var ri = 0; ri < 5; ri++) layerRot[ri] = layerTargetRot[ri];

    var pal = getPalette(state.theme);

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, isMobile ? 2.5 : 2.5));
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    var maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 8;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 160);
    var raycaster = new THREE.Raycaster();

    var rootGroup = new THREE.Group();
    scene.add(rootGroup);

    var starfield = null;
    var glowMesh = null;
    var luopanGroup = new THREE.Group();
    var threadGroup = new THREE.Group();
    var armillaryGroup = new THREE.Group();
    var sanfangGroup = new THREE.Group();
    var pointerBeamGroup = new THREE.Group();
    rootGroup.add(luopanGroup, threadGroup, armillaryGroup, sanfangGroup, pointerBeamGroup);

    var layerGroups = [];
    var layerMeshes = [];
    var layerRimLines = [];
    var layerGearRings = [];
    var coreMesh = null;
    var verticalLines = [];
    var threadMat = null;
    var armParts = [];
    var pointerLine = null;
    var disposableTextures = [];

    function trackTex(t) {
      if (t) disposableTextures.push(t);
      return t;
    }

    function clearGroup(grp) {
      while (grp.children.length > 0) {
        var child = grp.children[0];
        grp.remove(child);
        child.traverse(function (obj) {
          if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
          if (obj.material) {
            if (Array.isArray(obj.material)) {
              obj.material.forEach(function (m) { if (m && m.dispose) m.dispose(); });
            } else if (obj.material.dispose) {
              obj.material.dispose();
            }
          }
        });
      }
    }

    function disposeAllTextures() {
      for (var i = 0; i < disposableTextures.length; i++) {
        if (disposableTextures[i] && disposableTextures[i].dispose) {
          disposableTextures[i].dispose();
        }
      }
      disposableTextures = [];
    }

    function buildStarfield() {
      if (starfield) {
        scene.remove(starfield);
        if (starfield.geometry) starfield.geometry.dispose();
        if (starfield.material) {
          if (starfield.material.map) starfield.material.map.dispose();
          starfield.material.dispose();
        }
      }
      var count = isMobile ? 550 : 1200;
      var positions = new Float32Array(count * 3);
      var colors = new Float32Array(count * 3);
      var baseCol = new THREE.Color(pal.particleHex);
      var goldCol = new THREE.Color(pal.goldHex);

      for (var i = 0; i < count; i++) {
        var r = 16 + Math.random() * 48;
        var theta = Math.random() * Math.PI * 2;
        var phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.cos(phi);
        positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

        var c = Math.random() > 0.86 ? goldCol : baseCol;
        var br = 0.45 + Math.random() * 0.55;
        colors[i * 3] = c.r * br;
        colors[i * 3 + 1] = c.g * br;
        colors[i * 3 + 2] = c.b * br;
      }

      var dotCanvas = document.createElement('canvas');
      dotCanvas.width = 48; dotCanvas.height = 48;
      var dctx = dotCanvas.getContext('2d');
      var g = dctx.createRadialGradient(24, 24, 0, 24, 24, 24);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.28, 'rgba(240,245,255,0.68)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      dctx.fillStyle = g;
      dctx.fillRect(0, 0, 48, 48);
      var dotTex = new THREE.CanvasTexture(dotCanvas);

      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      var mat = new THREE.PointsMaterial({
        size: isMobile ? 0.16 : 0.19,
        map: dotTex,
        vertexColors: true,
        transparent: true,
        opacity: pal.isNight ? 0.72 : 0.34,
        depthWrite: false,
        blending: getBlending(THREE, pal)
      });
      starfield = new THREE.Points(geo, mat);
      scene.add(starfield);
    }

    function buildSanfangBeams() {
      clearGroup(sanfangGroup);
      if (typeof state.selectedBranch !== 'number') return;
      var br = ((state.selectedBranch % 12) + 12) % 12;
      var targets = [(br + 6) % 12, (br + 4) % 12, (br + 8) % 12];
      var rArc = DISC_RADIUS * 0.938;
      var blending = getBlending(THREE, pal);

      var startDeg = br * 30;
      var pStart = compassDegToWorldXZ(startDeg, rArc);
      var vStart = new THREE.Vector3(pStart.x, 0.04, pStart.z);

      for (var t = 0; t < targets.length; t++) {
        var endDeg = targets[t] * 30;
        var pEnd = compassDegToWorldXZ(endDeg, rArc);
        var vEnd = new THREE.Vector3(pEnd.x, 0.04, pEnd.z);
        var mid = vStart.clone().add(vEnd).multiplyScalar(0.5);
        mid.y = t === 0 ? 0.62 : 0.42;

        var curve = new THREE.QuadraticBezierCurve3(vStart, mid, vEnd);
        var pts = curve.getPoints(40);
        var geo = new THREE.BufferGeometry().setFromPoints(pts);
        var mat = new THREE.LineBasicMaterial({
          color: t === 0 ? pal.cinnabarHex : pal.goldHex,
          transparent: true,
          opacity: t === 0 ? 0.92 : 0.68,
          depthWrite: false,
          blending: blending
        });
        sanfangGroup.add(new THREE.Line(geo, mat));
      }

      // 选中宫位外缘朱砂弧段
      var arcPts = [];
      for (var s = -14; s <= 14; s += 2) {
        var ap = compassDegToWorldXZ(startDeg + s, DISC_RADIUS * 0.964);
        arcPts.push(new THREE.Vector3(ap.x, 0.05, ap.z));
      }
      var arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
      var arcMat = new THREE.LineBasicMaterial({
        color: pal.cinnabarHex,
        transparent: true,
        opacity: 0.96,
        depthWrite: false,
        blending: blending
      });
      sanfangGroup.add(new THREE.Line(arcGeo, arcMat));
    }

    function buildSceneContents() {
      pal = getPalette(state.theme);
      var blending = getBlending(THREE, pal);

      clearGroup(luopanGroup);
      clearGroup(threadGroup);
      clearGroup(armillaryGroup);
      clearGroup(pointerBeamGroup);
      disposeAllTextures();

      if (glowMesh) {
        rootGroup.remove(glowMesh);
        if (glowMesh.geometry) glowMesh.geometry.dispose();
        if (glowMesh.material) glowMesh.material.dispose();
      }
      glowMesh = createGlowDiskMesh(THREE, pal);
      rootGroup.add(glowMesh);

      buildStarfield();

      var maps = [
        trackTex(buildLayer1Texture(THREE, pal, texSize, maxAniso)),
        trackTex(buildLayer2Texture(THREE, pal, texSize, maxAniso)),
        trackTex(buildLayer3Texture(THREE, pal, texSize, maxAniso)),
        trackTex(buildLayer4Texture(THREE, pal, texSize, maxAniso)),
        trackTex(buildLayer5Texture(THREE, pal, texSize, state.palaces, state.selectedBranch, maxAniso))
      ];
      var coreTex = trackTex(buildTaijiTexture(THREE, pal, maxAniso));

      var planeGeo = new THREE.PlaneGeometry(DISC_SIZE, DISC_SIZE);
      layerGroups = [];
      layerMeshes = [];
      layerRimLines = [];
      layerGearRings = [];

      for (var i = 0; i < 5; i++) {
        var grp = new THREE.Group();
        var mat = new THREE.MeshBasicMaterial({
          map: maps[i],
          transparent: true,
          opacity: 0.98,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        var mesh = new THREE.Mesh(planeGeo, mat);
        mesh.rotation.x = -Math.PI / 2;
        mesh.userData = { layerIndex: i, layerKey: LAYER_KEYS[i] };
        grp.position.y = (2 - i) * 0.005;
        grp.rotation.y = layerRot[i];
        grp.add(mesh);

        // 16 道精密 3D 矢量同心圆环
        var ratios = CONCENTRIC_RATIOS[i];
        for (var rIdx = 0; rIdx < ratios.length; rIdx++) {
          var isOuterRim = rIdx === ratios.length - 1;
          var ring = createVectorCircle(
            THREE,
            DISC_RADIUS * ratios[rIdx],
            220,
            isOuterRim ? pal.ringRimHex : pal.ringHex,
            isOuterRim ? pal.ringOpacityRim : pal.ringOpacitySub,
            isOuterRim ? 0.011 : 0.008,
            blending
          );
          grp.add(ring);
          if (isOuterRim) layerRimLines.push(ring);
        }

        // 真 3D 细倒角机械齿环（每层外缘增加立体厚度感）
        var rimR = DISC_RADIUS * LAYER_RIM_RATIOS[i];
        var torusGeo = new THREE.TorusGeometry(rimR, 0.018, 8, 128);
        var torusMat = new THREE.MeshBasicMaterial({
          color: pal.goldHex,
          transparent: true,
          opacity: pal.isNight ? 0.42 : 0.46,
          depthWrite: false,
          blending: blending
        });
        var torus = new THREE.Mesh(torusGeo, torusMat);
        torus.rotation.x = Math.PI / 2;
        torus.position.y = -0.012;
        grp.add(torus);
        layerGearRings.push(torus);

        // 各层专属 3D 矢量径向分隔线
        if (i === 0) {
          grp.add(createVectorSpokes(THREE, 8, DISC_RADIUS * 0.122, DISC_RADIUS * 0.335, 22.5, pal.spokeHex, pal.spokeOpacity * 1.25, 0.008, blending));
        } else if (i === 1) {
          grp.add(createVectorSpokes(THREE, 28, DISC_RADIUS * 0.335, DISC_RADIUS * 0.415, 360 / 56, pal.spokeHex, pal.spokeOpacity, 0.008, blending));
          grp.add(createVectorSpokes(THREE, 24, DISC_RADIUS * 0.415, DISC_RADIUS * 0.505, 7.5, pal.spokeHex, pal.spokeOpacity * 1.2, 0.008, blending));
        } else if (i === 2) {
          grp.add(createVectorSpokes(THREE, 24, DISC_RADIUS * 0.505, DISC_RADIUS * 0.580, 7.5, pal.spokeHex, pal.spokeOpacity, 0.008, blending));
          grp.add(createVectorSpokes(THREE, 60, DISC_RADIUS * 0.580, DISC_RADIUS * 0.665, 3, pal.spokeHex, pal.spokeOpacity * 0.82, 0.008, blending));
        } else if (i === 3) {
          grp.add(createVectorSpokes(THREE, 64, DISC_RADIUS * 0.665, DISC_RADIUS * 0.865, 360 / 128, pal.spokeHex, pal.spokeOpacity, 0.008, blending));
        } else if (i === 4) {
          grp.add(createDegreeRulerVectors(THREE, pal));
          grp.add(createVectorSpokes(THREE, 12, DISC_RADIUS * 0.914, DISC_RADIUS * 0.964, 15, pal.goldHex, pal.isNight ? 0.56 : 0.48, 0.009, blending));
        }

        luopanGroup.add(grp);
        layerGroups.push(grp);
        layerMeshes.push(mesh);
      }

      // 独立太极乾坤核心
      var coreGeo = new THREE.PlaneGeometry(DISC_SIZE * 0.124, DISC_SIZE * 0.124);
      var coreMat = new THREE.MeshBasicMaterial({
        map: coreTex,
        transparent: true,
        opacity: 0.99,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.rotation.x = -Math.PI / 2;
      coreMesh.position.y = 0.016;
      layerGroups[0].add(coreMesh);

      // 垂向光丝立柱（拆层态浮现）
      threadMat = new THREE.LineBasicMaterial({
        color: pal.threadHex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: blending
      });
      verticalLines = [];
      for (var ti = 0; ti < 4; ti++) {
        var r = DISC_RADIUS * LAYER_RIM_RATIOS[ti];
        var spokes = ti === 0 ? 8 : 12;
        for (var k = 0; k < spokes; k++) {
          var ang = (k / spokes) * Math.PI * 2;
          var vx = Math.cos(ang) * r;
          var vz = Math.sin(ang) * r;
          var pos = new Float32Array([vx, 0, vz, vx, 0, vz]);
          var gLine = new THREE.BufferGeometry();
          gLine.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          var ln = new THREE.Line(gLine, threadMat);
          ln.userData = { topLayerIdx: ti, botLayerIdx: 4 };
          threadGroup.add(ln);
          verticalLines.push(ln);
        }
      }

      // 四环斜交浑天仪（圆筒刻字环带 + 3D 双边矢量环）
      var flatRingTex = trackTex(buildArmillaryFlatRingTexture(THREE, pal, maxAniso));
      var bandZhiTex = trackTex(buildArmillaryBandTexture(THREE, BRANCHES, pal, maxAniso));
      var bandJieTex = trackTex(buildArmillaryBandTexture(THREE, ['冬至', '立春', '春分', '立夏', '夏至', '立秋', '秋分', '立冬'], pal, maxAniso));

      function makeFlatRing(radius, op) {
        var g = new THREE.Group();
        var m = new THREE.Mesh(
          new THREE.PlaneGeometry(radius * 2, radius * 2),
          new THREE.MeshBasicMaterial({ map: flatRingTex, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: blending })
        );
        var outE = createVectorCircle(THREE, radius * 0.962, 200, pal.armillaryHex, op, 0, blending);
        outE.rotation.x = Math.PI / 2;
        var inE = createVectorCircle(THREE, radius * 0.878, 200, pal.armillaryInnerHex, op * 0.78, 0, blending);
        inE.rotation.x = Math.PI / 2;
        g.add(m, outE, inE);
        g.userData.mats = [m.material, outE.material, inE.material];
        g.userData.baseOp = op;
        return g;
      }

      function makeCylRing(radius, height, tex, op) {
        var g = new THREE.Group();
        var m = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius, height, 128, 1, true),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false, blending: blending })
        );
        var topE = createVectorCircle(THREE, radius, 200, pal.armillaryHex, op * 0.92, height / 2, blending);
        var botE = createVectorCircle(THREE, radius, 200, pal.armillaryHex, op * 0.92, -height / 2, blending);
        g.add(m, topE, botE);
        g.userData.mats = [m.material, topE.material, botE.material];
        g.userData.baseOp = op;
        return g;
      }

      armParts = [];
      var outerMeridian = makeFlatRing(5.82, pal.armillaryOpacity);
      outerMeridian.rotation.set(0.18, 0.25, 0.08);
      var ecliptic = makeCylRing(5.12, 0.34, bandZhiTex, pal.armillaryOpacity);
      ecliptic.rotation.set(0.56, 0.32, 0.48);
      var equatorial = makeCylRing(4.92, 0.28, bandJieTex, pal.armillaryOpacity * 0.88);
      equatorial.rotation.set(-0.62, -0.40, -0.54);
      var polarRing = makeFlatRing(4.78, pal.armillaryOpacity * 0.76);
      polarRing.rotation.set(Math.PI / 2 - 0.35, 0.75, 0.82);

      armParts.push(outerMeridian, ecliptic, equatorial, polarRing);
      armillaryGroup.add(outerMeridian, ecliptic, equatorial, polarRing);

      // 天心朱砂基准线（正南 180° 指向 12 点）
      var ptrGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0.06, -DISC_RADIUS * 0.13),
        new THREE.Vector3(0, 0.06, -DISC_RADIUS * 1.03)
      ]);
      pointerLine = new THREE.Line(ptrGeo, new THREE.LineBasicMaterial({
        color: pal.cinnabarHex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: blending
      }));
      pointerBeamGroup.add(pointerLine);

      buildSanfangBeams();
    }

    buildSceneContents();

    // ==================== 预设视角 ====================
    function applyPreset(pName) {
      state.preset = pName;
      if (pName === 'exploded') {
        state.targetExplode = 1.0;
        state.targetArmillary = 0.0;
        state.targetPolar = 0.94;
        state.targetAzimuth = -0.26;
        state.targetDistance = isMobile ? 17.6 : 14.4;
      } else if (pName === 'topdown') {
        state.targetExplode = 0.0;
        state.targetArmillary = 0.0;
        state.targetPolar = 0.12;
        state.targetAzimuth = 0.0;
        state.targetDistance = isMobile ? 15.2 : 12.6;
      } else {
        state.targetExplode = 0.14;
        state.targetArmillary = 1.0;
        state.targetPolar = 1.04;
        state.targetAzimuth = -0.22;
        state.targetDistance = isMobile ? 16.4 : 13.4;
      }
    }
    applyPreset(state.preset);
    state.explode = state.targetExplode;
    state.armillaryAlpha = state.targetArmillary;
    state.polar = state.targetPolar;
    state.azimuth = state.targetAzimuth;
    state.distance = state.targetDistance;

    // ==================== Raycasting & 交互（支持轨道旋转 + 盘层直触 + 盘层拖转 + 双指拆层） ====================
    var activePointers = new Map();
    var pinchPrevDist = null;
    var pinchPrevMidY = null;
    var drag = {
      down: false,
      moved: false,
      startX: 0,
      startY: 0,
      lastX: 0,
      lastY: 0,
      scrubLayerIdx: -1,
      scrubAccum: 0
    };

    function raycastLayer(clientX, clientY) {
      var rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      var ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      var hits = raycaster.intersectObjects(layerMeshes, false);
      for (var i = 0; i < hits.length; i++) {
        var h = hits[i];
        var idx = h.object.userData.layerIndex;
        var localPt = layerGroups[idx].worldToLocal(h.point.clone());
        var dist = Math.hypot(localPt.x, localPt.z) / DISC_RADIUS;
        if (dist >= LAYER_INNER_RATIOS[idx] && dist <= LAYER_RIM_RATIOS[idx] + 0.02) {
          return {
            layerIndex: idx,
            layerKey: LAYER_KEYS[idx],
            localPt: localPt,
            distRatio: dist,
            screenX: clientX - rect.left,
            screenY: clientY - rect.top
          };
        }
      }
      return null;
    }

    function onPointerDown(e) {
      activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }

      if (activePointers.size === 2) {
        var pts = Array.from(activePointers.values());
        pinchPrevDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinchPrevMidY = (pts[0].y + pts[1].y) / 2;
        drag.down = false;
        drag.scrubLayerIdx = -1;
        return;
      }

      if (activePointers.size === 1) {
        drag.down = true;
        drag.moved = false;
        drag.startX = e.clientX;
        drag.startY = e.clientY;
        drag.lastX = e.clientX;
        drag.lastY = e.clientY;
        drag.scrubAccum = 0;
        drag.scrubLayerIdx = -1;

        var hit = raycastLayer(e.clientX, e.clientY);
        if (hit && (state.explode > 0.42 || state.activeLayerIdx === hit.layerIndex)) {
          drag.scrubLayerIdx = hit.layerIndex;
        }
      }
    }

    function onPointerMove(e) {
      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (activePointers.size === 2) {
        var pts = Array.from(activePointers.values());
        var dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        var midY = (pts[0].y + pts[1].y) / 2;
        if (pinchPrevDist !== null) {
          var dDist = dist - pinchPrevDist;
          state.targetDistance = clamp(state.targetDistance - dDist * 0.025, 8.2, 23.0);
        }
        if (pinchPrevMidY !== null) {
          var dY = pinchPrevMidY - midY;
          state.targetExplode = clamp(state.targetExplode + dY * 0.0055, 0, 1);
          state.targetArmillary = state.targetExplode < 0.35 ? 1 - state.targetExplode * 2.4 : 0;
          if (opts.onExplodeChange) opts.onExplodeChange(state.targetExplode);
        }
        pinchPrevDist = dist;
        pinchPrevMidY = midY;
        return;
      }

      if (!drag.down) return;
      var dx = e.clientX - drag.lastX;
      var dy = e.clientY - drag.lastY;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;

      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 6) {
        drag.moved = true;
      }

      // 若按在已拆开/锁定的盘层上，优先水平拨转该层数值
      if (drag.scrubLayerIdx >= 0 && Math.abs(dx) > Math.abs(dy) * 0.65) {
        layerRot[drag.scrubLayerIdx] += dx * 0.0085;
        drag.scrubAccum += dx;
        var threshold = drag.scrubLayerIdx === 0 ? 44 : 26;
        if (Math.abs(drag.scrubAccum) >= threshold) {
          var steps = drag.scrubAccum > 0 ? 1 : -1;
          drag.scrubAccum -= steps * threshold;
          state.lockPulse = 0.85;
          if (typeof opts.onLayerScrub === 'function') {
            opts.onLayerScrub(LAYER_KEYS[drag.scrubLayerIdx], steps);
          }
        }
        return;
      }

      // 自由 3D 轨道旋转
      state.targetAzimuth -= dx * 0.0072;
      state.targetPolar = clamp(state.targetPolar - dy * 0.0062, 0.10, 1.44);
    }

    function onPointerUp(e) {
      activePointers.delete(e.pointerId);
      if (activePointers.size < 2) {
        pinchPrevDist = null;
        pinchPrevMidY = null;
      }

      if (drag.down && !drag.moved) {
        var hit = raycastLayer(e.clientX, e.clientY);
        if (hit) {
          // 若点击第伍层紫微十二宫扇区（外环 r >= 0.91），且处于俯瞰态或非拆层态，直接切宫位
          if (hit.layerIndex === 4 && hit.distRatio >= 0.905 && state.explode < 0.35 && typeof opts.onPalaceSelect === 'function') {
            var deg = xzToCompassDeg(hit.localPt.x, hit.localPt.z);
            var br = Math.round(deg / 30) % 12;
            opts.onPalaceSelect(br);
          } else {
            state.activeLayerIdx = hit.layerIndex;
            state.lockPulse = 0.9;
            if (typeof opts.onLayerSelect === 'function') {
              opts.onLayerSelect(hit.layerKey, { x: hit.screenX, y: hit.screenY });
            }
          }
        } else if (typeof opts.onLayerSelect === 'function') {
          state.activeLayerIdx = -1;
          opts.onLayerSelect(null, null);
        }
      }

      drag.down = false;
      drag.scrubLayerIdx = -1;
    }

    function onWheel(e) {
      e.preventDefault();
      state.targetDistance = clamp(state.targetDistance + e.deltaY * 0.008, 8.2, 23.0);
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // ==================== 尺寸适配与投影锚点 ====================
    function resize() {
      if (state.destroyed) return;
      var parent = canvas.parentElement;
      var w = (parent && parent.clientWidth) || canvas.clientWidth || root.innerWidth || 800;
      var h = (parent && parent.clientHeight) || canvas.clientHeight || root.innerHeight || 600;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    }
    resize();
    root.addEventListener('resize', resize);

    var tmpVec = new THREE.Vector3();
    function projectAnchors() {
      if (typeof opts.onProjectAnchors !== 'function') return;
      var w = canvas.clientWidth || 1;
      var h = canvas.clientHeight || 1;
      var anchors = {};
      for (var i = 0; i < 5; i++) {
        var r = DISC_RADIUS * LAYER_RIM_RATIOS[i];
        tmpVec.set(r * 0.88, layerGroups[i].position.y, r * 0.16);
        rootGroup.localToWorld(tmpVec);
        tmpVec.project(camera);
        anchors[LAYER_KEYS[i]] = {
          x: (tmpVec.x * 0.5 + 0.5) * w,
          y: (-tmpVec.y * 0.5 + 0.5) * h
        };
      }
      opts.onProjectAnchors(anchors, state.explode);
    }

    // ==================== 主渲染循环 ====================
    var lastTime = performance.now();
    var rafId = 0;

    function tick(now) {
      if (state.destroyed) return;
      rafId = root.requestAnimationFrame(tick);

      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      var t = now * 0.001;
      var damp = 1 - Math.exp(-dt * 7.5);

      if (state.introProgress < 1) {
        state.introProgress = Math.min(1, state.introProgress + dt / 1.35);
      }
      var introE = easeOutCubic(state.introProgress);

      state.explode = lerp(state.explode, state.targetExplode, damp);
      state.armillaryAlpha = lerp(state.armillaryAlpha, state.targetArmillary, damp);
      state.polar = lerp(state.polar, state.targetPolar, damp);
      state.azimuth = lerp(state.azimuth, state.targetAzimuth, damp);
      state.distance = lerp(state.distance, state.targetDistance, damp);
      state.focusShiftX = lerp(state.focusShiftX, state.targetFocusShiftX, damp);
      state.focusShiftY = lerp(state.focusShiftY, state.targetFocusShiftY, damp);
      state.focusZoom = lerp(state.focusZoom, state.targetFocusZoom, damp);
      state.lockPulse = Math.max(0, state.lockPulse - dt * 1.4);

      // 丝滑推镜：相机球面坐标 + 根组焦点偏移
      var effDist = state.distance / Math.max(0.55, state.focusZoom);
      var sinP = Math.sin(state.polar);
      camera.position.set(
        effDist * sinP * Math.sin(state.azimuth),
        effDist * Math.cos(state.polar),
        effDist * sinP * Math.cos(state.azimuth)
      );
      camera.lookAt(0, 0, 0);

      // 将屏幕空间的推镜偏移转换为相机右/上方向的世界偏移
      var rightV = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      var upV = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      var shiftScale = effDist * 0.42;
      rootGroup.position.copy(rightV.multiplyScalar(state.focusShiftX * shiftScale)).add(upV.multiplyScalar(state.focusShiftY * shiftScale));
      rootGroup.scale.setScalar(0.18 + 0.82 * introE);

      // 更新 5 层高度、旋转与选中高亮
      for (var i = 0; i < 5; i++) {
        var isAct = state.activeLayerIdx === i;
        var baseY = lerp((2 - i) * 0.006, LAYER_Y_TARGETS[i], state.explode);
        var liftY = isAct ? (0.28 + 0.05 * Math.sin(t * 3.2)) : 0;
        layerGroups[i].position.y = lerp(layerGroups[i].position.y, baseY + liftY, damp);

        if (drag.scrubLayerIdx !== i) {
          layerRot[i] = lerp(layerRot[i], layerTargetRot[i], damp * 1.15);
        }
        layerGroups[i].rotation.y = layerRot[i];

        if (layerRimLines[i]) {
          layerRimLines[i].material.color.setHex(isAct ? pal.cinnabarHex : pal.ringRimHex);
          layerRimLines[i].material.opacity = isAct ? 0.98 : pal.ringOpacityRim;
        }
        if (layerGearRings[i]) {
          layerGearRings[i].material.color.setHex(isAct ? pal.cinnabarHex : pal.goldHex);
          layerGearRings[i].material.opacity = isAct ? 0.86 : (pal.isNight ? 0.36 : 0.42);
        }
      }

      // 中心太极微旋 + 星空微旋
      if (coreMesh) coreMesh.rotation.z = t * 0.14;
      if (starfield) starfield.rotation.y = t * 0.012;

      // 三方四正光束跟随第伍层高度与旋转
      sanfangGroup.position.y = layerGroups[4].position.y;
      sanfangGroup.rotation.y = layerGroups[4].rotation.y;

      // 垂向光丝随拆层浮现
      if (threadMat) {
        threadMat.opacity = clamp((state.explode - 0.18) * 0.85, 0, pal.threadMaxOpacity);
        if (threadMat.opacity > 0.01) {
          for (var vi = 0; vi < verticalLines.length; vi++) {
            var ln = verticalLines[vi];
            var posArr = ln.geometry.attributes.position.array;
            posArr[1] = layerGroups[ln.userData.topLayerIdx].position.y;
            posArr[4] = layerGroups[ln.userData.botLayerIdx].position.y;
            ln.geometry.attributes.position.needsUpdate = true;
          }
        }
      }

      // 浑天三环缓慢运行与显隐
      armillaryGroup.visible = state.armillaryAlpha > 0.02;
      if (armillaryGroup.visible) {
        armParts[0].rotation.y += dt * 0.025;
        armParts[1].rotation.y -= dt * 0.055;
        armParts[2].rotation.x += dt * 0.032;
        armParts[3].rotation.z += dt * 0.022;
        for (var ai = 0; ai < armParts.length; ai++) {
          var mats = armParts[ai].userData.mats || [];
          var bOp = armParts[ai].userData.baseOp || 0.75;
          for (var mi = 0; mi < mats.length; mi++) {
            mats[mi].opacity = bOp * state.armillaryAlpha * introE;
          }
        }
      }

      // GLSL 天心辉光与指针脉冲
      if (glowMesh && glowMesh.material && glowMesh.material.uniforms) {
        glowMesh.material.uniforms.uTime.value = t;
        glowMesh.material.uniforms.uPulse.value = state.lockPulse;
        glowMesh.position.y = layerGroups[4].position.y - 0.04;
      }
      if (pointerLine) {
        pointerLine.position.y = layerGroups[0].position.y + 0.08;
        pointerLine.material.opacity = 0.56 + state.lockPulse * 0.44;
      }

      renderer.render(scene, camera);
      projectAnchors();
    }

    rafId = root.requestAnimationFrame(tick);

    // ==================== 控制器 API ====================
    return {
      setTheme: function (theme) {
        var next = theme === 'day' ? 'day' : 'night';
        if (next === state.theme) return;
        state.theme = next;
        buildSceneContents();
      },
      setPreset: function (preset) {
        applyPreset(preset);
      },
      setExplode: function (val) {
        state.targetExplode = clamp(Number(val) || 0, 0, 1);
        state.targetArmillary = state.targetExplode < 0.35 ? 1 - state.targetExplode * 2.4 : 0;
      },
      updateValues: function (values, activeRingKey) {
        state.values = Object.assign({}, state.values, values || {});
        layerTargetRot = computeLayerTargetAngles(state.values, state.cities);
        if (activeRingKey) {
          var idx = LAYER_KEYS.indexOf(activeRingKey === 'year' ? 'city' : activeRingKey);
          if (idx >= 0) state.activeLayerIdx = idx;
        }
        state.lockPulse = 1.0;
      },
      focusRing: function (ringKey) {
        if (!ringKey) {
          state.activeLayerIdx = -1;
          return;
        }
        var k = ringKey === 'year' ? 'city' : ringKey;
        var idx = LAYER_KEYS.indexOf(k);
        state.activeLayerIdx = idx;
        if (idx >= 0) {
          state.lockPulse = 0.8;
          if (state.targetExplode < 0.55) {
            state.targetExplode = 0.78;
            state.targetArmillary = 0.0;
            if (opts.onExplodeChange) opts.onExplodeChange(state.targetExplode);
          }
        }
      },
      setPalaces: function (palaces, selectedBranch) {
        state.palaces = Array.isArray(palaces) ? palaces : [];
        if (typeof selectedBranch === 'number') state.selectedBranch = selectedBranch;
        // 仅重绘第伍层纹理与三方四正光束（极快无闪烁）
        if (layerMeshes[4] && layerMeshes[4].material) {
          var oldMap = layerMeshes[4].material.map;
          var newMap = trackTex(buildLayer5Texture(THREE, pal, texSize, state.palaces, state.selectedBranch, maxAniso));
          layerMeshes[4].material.map = newMap;
          layerMeshes[4].material.needsUpdate = true;
          if (oldMap && oldMap.dispose) oldMap.dispose();
        }
        buildSanfangBeams();
      },
      setFocusShift: function (xShift, yShift, zoomScale) {
        state.targetFocusShiftX = clamp(Number(xShift) || 0, -0.65, 0.65);
        state.targetFocusShiftY = clamp(Number(yShift) || 0, -0.65, 0.65);
        state.targetFocusZoom = clamp(Number(zoomScale) || 1, 0.55, 1.35);
      },
      triggerLockAll: function (onDone) {
        state.activeLayerIdx = -1;
        state.targetExplode = 0.08;
        state.targetArmillary = 1.0;
        state.lockPulse = 1.0;
        if (typeof onDone === 'function') {
          setTimeout(onDone, 260);
        }
      },
      resize: resize,
      destroy: function () {
        state.destroyed = true;
        if (rafId) root.cancelAnimationFrame(rafId);
        root.removeEventListener('resize', resize);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointercancel', onPointerUp);
        canvas.removeEventListener('wheel', onWheel);
        clearGroup(luopanGroup);
        clearGroup(threadGroup);
        clearGroup(armillaryGroup);
        clearGroup(pointerBeamGroup);
        clearGroup(sanfangGroup);
        if (glowMesh) {
          if (glowMesh.geometry) glowMesh.geometry.dispose();
          if (glowMesh.material) glowMesh.material.dispose();
        }
        if (starfield) {
          if (starfield.geometry) starfield.geometry.dispose();
          if (starfield.material) {
            if (starfield.material.map) starfield.material.map.dispose();
            starfield.material.dispose();
          }
        }
        disposeAllTextures();
        try { renderer.dispose(); } catch (_) {}
      }
    };
  }

  ZQK.ZiweiAstrolabe3D = { mount: mount };
})(window);
