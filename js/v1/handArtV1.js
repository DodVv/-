(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // 基准坐标系仍为 840x1320（逻辑坐标），离屏渲染自动使用 2K (1680x2640) / 1.5K (1260x1980) 超清缓冲
  var IMG_W = 840;
  var IMG_H = 1320;
  var CUFF_X = 420;
  var CUFF_Y = 1267;

  var FONT_MASHAN = '"ZQK MaShan", "KaiTi", "STKaiti", serif';
  var FONT_XIAOWEI = '"ZQK XiaoWei", "SimSun", serif';
  var FONT_ZHIMANG = '"ZQK ZhiMang", "KaiTi", serif';
  var FONT_MAOCAO = '"ZQK MaoCao", "KaiTi", serif';
  var FONT_UI = '"PingFang SC", "Microsoft YaHei", sans-serif';

  // 双色主题调色板（默认夜观玄墨，一键切换昼览绢本）
  var PALETTES = {
    night: {
      isNight: true,
      leftInk: '#F0E1C0',
      leftInkAccent: '#86CBE0',
      rightInk: '#F2E4C8',
      rightInkAccent: '#E89B7C',
      bodyTop: '#151A26',
      bodyMid: '#0D111A',
      bodyBot: '#080A10',
      rimLeft: 'rgba(232, 194, 118, 0.56)',
      rimRight: 'rgba(236, 108, 92, 0.54)',
      ringGold: '230, 194, 122',
      ringCyan: '119, 187, 209',
      ringCinnabar: '226, 78, 64',
      ringIvory: '242, 234, 216',
      textLeft: 'rgba(242, 234, 216, 0.92)',
      textLeftSub: 'rgba(134, 203, 224, 0.90)',
      textRight: 'rgba(244, 236, 220, 0.92)',
      cinnabar: '#EE584A',
      cinnabarRgb: '238, 88, 74',
      gold: '#E6C27A',
      goldRgb: '230, 194, 122',
      axisLine: 'rgba(230, 194, 122, 0.16)',
      calloutBg: 'rgba(13, 17, 26, 0.94)',
      calloutTextLeft: '#EFE6D4',
      calloutTextRight: '#F5C4BC',
      calloutStrokeLeft: 'rgba(230, 194, 122, 0.52)',
      calloutStrokeRight: 'rgba(238, 88, 74, 0.58)'
    },
    day: {
      isNight: false,
      leftInk: '#1A3E55',
      leftInkAccent: '#B6883B',
      rightInk: '#231F1C',
      rightInkAccent: '#B7281F',
      bodyTop: '#F8F5ED',
      bodyMid: '#F4F0E5',
      bodyBot: '#EEE9DC',
      rimLeft: 'rgba(182, 136, 59, 0.34)',
      rimRight: 'rgba(183, 40, 31, 0.30)',
      ringGold: '176, 130, 52',
      ringCyan: '30, 67, 90',
      ringCinnabar: '183, 40, 31',
      ringIvory: '36, 33, 28',
      textLeft: 'rgba(24, 56, 76, 0.88)',
      textLeftSub: 'rgba(26, 58, 78, 0.84)',
      textRight: 'rgba(42, 31, 26, 0.88)',
      cinnabar: '#B7281F',
      cinnabarRgb: '183, 40, 31',
      gold: '#B6883B',
      goldRgb: '182, 136, 59',
      axisLine: 'rgba(182, 136, 59, 0.20)',
      calloutBg: 'rgba(248, 246, 239, 0.96)',
      calloutTextLeft: '#1E435A',
      calloutTextRight: '#B7281F',
      calloutStrokeLeft: 'rgba(30, 67, 90, 0.42)',
      calloutStrokeRight: 'rgba(183, 40, 31, 0.45)'
    }
  };

  // =========================================================================
  // 2K 超清双通道资产加载（单侧左手，右手实时水平镜像，带旧资源安全回退）
  // =========================================================================
  var HD_VER = 'hd2k4';
  var SEQ_COUNT = 25;
  var seqPreloadTimer = null;
  var seqPreloadIdx = 0;
  var HD_ASSETS = {
    openInk: null,
    openMask: null,
    seqInk: [],
    seqMask: [],
    fallbackOpen: null,
    fallbackFist: null
  };

  function pad2(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function loadImg(src) {
    var img = new Image();
    img.decoding = 'async';
    var retried = false;
    img.onerror = function () {
      if (!retried && src.indexOf('?') !== -1) {
        retried = true;
        img.src = src.split('?')[0];
      }
    };
    img.src = src;
    return img;
  }

  function isImgReady(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  // 握拳 25 帧序列分步预热 + 紧急全载（既避免首屏爆内存，又杜绝首次点击缺帧抽搐）
  function ensureSeqFrame(idx) {
    if (typeof Image === 'undefined' || idx < 0 || idx >= SEQ_COUNT) return;
    if (!HD_ASSETS.seqInk[idx]) {
      var idxStr = pad2(idx);
      HD_ASSETS.seqInk[idx] = loadImg('assets/hd_hands/left-seq-ink-' + idxStr + '.webp?v=' + HD_VER);
      HD_ASSETS.seqMask[idx] = loadImg('assets/hd_hands/left-seq-mask-' + idxStr + '.webp?v=' + HD_VER);
    }
  }

  function preloadSequence(urgent) {
    if (typeof Image === 'undefined') return;
    if (urgent) {
      if (seqPreloadTimer) {
        clearTimeout(seqPreloadTimer);
        seqPreloadTimer = null;
      }
      for (var i = 0; i < SEQ_COUNT; i++) ensureSeqFrame(i);
      return;
    }
    if (seqPreloadTimer || seqPreloadIdx >= SEQ_COUNT) return;
    var stepLoad = function () {
      seqPreloadTimer = null;
      if (seqPreloadIdx >= SEQ_COUNT) return;
      ensureSeqFrame(seqPreloadIdx++);
      if (seqPreloadIdx < SEQ_COUNT) {
        seqPreloadTimer = setTimeout(stepLoad, 45);
      }
    };
    seqPreloadTimer = setTimeout(stepLoad, 550);
  }

  function findNearestReadySeq(targetIdx) {
    var best = -1;
    for (var d = 0; d < SEQ_COUNT; d++) {
      var a = targetIdx - d;
      if (a >= 0 && a < SEQ_COUNT && isImgReady(HD_ASSETS.seqInk[a]) && isImgReady(HD_ASSETS.seqMask[a])) {
        best = a;
        break;
      }
      var b = targetIdx + d;
      if (d > 0 && b >= 0 && b < SEQ_COUNT && isImgReady(HD_ASSETS.seqInk[b]) && isImgReady(HD_ASSETS.seqMask[b])) {
        best = b;
        break;
      }
    }
    return best;
  }

  if (typeof Image !== 'undefined') {
    HD_ASSETS.openInk = loadImg('assets/hd_hands/left-open-ink-2k.webp?v=' + HD_VER);
    HD_ASSETS.openMask = loadImg('assets/hd_hands/left-open-mask-2k.webp?v=' + HD_VER);
    HD_ASSETS.fallbackOpen = loadImg('assets/v1-left-open.png?v=clench5');
    HD_ASSETS.seqInk = new Array(SEQ_COUNT);
    HD_ASSETS.seqMask = new Array(SEQ_COUNT);
    HD_ASSETS.openInk.addEventListener('load', function () {
      preloadSequence(false);
    });
  }

  // 光流追踪网格解码（供握拳时掌面文字跟随手指弯曲）
  var trackCache = null;
  function getTrack() {
    if (trackCache) return trackCache;
    var raw = ZQK.HandTrackRaw;
    if (!raw || !raw.left || !raw.right) return null;
    function decodeI16(b64) {
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new Int16Array(bytes.buffer);
    }
    trackCache = {
      step: raw.step,
      x0: raw.x0,
      y0: raw.y0,
      cols: raw.cols,
      rows: raw.rows,
      last: raw.last,
      stride: raw.cols * raw.rows * 2,
      left: decodeI16(raw.left),
      right: decodeI16(raw.right)
    };
    return trackCache;
  }

  function warpPt(side, trackFrame, x, y) {
    var tr = getTrack();
    if (!tr || trackFrame <= 0) return [x, y];
    var f = trackFrame > tr.last ? tr.last : trackFrame;
    var gx = clamp((x - tr.x0) / tr.step, 0, tr.cols - 1.001);
    var gy = clamp((y - tr.y0) / tr.step, 0, tr.rows - 1.001);
    var ix = Math.floor(gx);
    var iy = Math.floor(gy);
    var fx = gx - ix;
    var fy = gy - iy;
    var arr = tr[side];
    var base = f * tr.stride;
    var r0 = base + (iy * tr.cols + ix) * 2;
    var r1 = r0 + tr.cols * 2;
    var w00 = (1 - fx) * (1 - fy);
    var w10 = fx * (1 - fy);
    var w01 = (1 - fx) * fy;
    var w11 = fx * fy;
    var dx = (arr[r0] * w00 + arr[r0 + 2] * w10 + arr[r1] * w01 + arr[r1 + 2] * w11) * 0.25;
    var dy = (arr[r0 + 1] * w00 + arr[r0 + 3] * w10 + arr[r1 + 1] * w01 + arr[r1 + 3] * w11) * 0.25;
    return [x + dx, y + dy];
  }

  // 手指几何锚点（840x1320 逻辑空间）
  var GEOM = {
    left: {
      palm: [430, 585],
      fingers: {
        thumb: { b: [300, 560], t: [172, 405], w: 44 },
        index: { b: [335, 425], t: [328, 178], w: 36 },
        middle: { b: [430, 410], t: [432, 138], w: 36 },
        ring: { b: [510, 425], t: [518, 182], w: 34 },
        little: { b: [572, 472], t: [603, 288], w: 31 }
      }
    },
    right: {
      palm: [410, 585],
      fingers: {
        little: { b: [268, 472], t: [237, 288], w: 31 },
        ring: { b: [330, 425], t: [322, 182], w: 34 },
        middle: { b: [410, 410], t: [408, 138], w: 36 },
        index: { b: [505, 425], t: [512, 178], w: 36 },
        thumb: { b: [540, 560], t: [668, 405], w: 44 }
      }
    }
  };

  ['left', 'right'].forEach(function (side) {
    var fs = GEOM[side].fingers;
    Object.keys(fs).forEach(function (k) {
      var f = fs[k];
      var dx = f.t[0] - f.b[0];
      var dy = f.t[1] - f.b[1];
      f.L = Math.sqrt(dx * dx + dy * dy);
      f.u = [dx / f.L, dy / f.L];
      f.v = [-f.u[1], f.u[0]];
      f.angle = Math.atan2(f.u[0], -f.u[1]);
    });
  });

  function fingerPos(f, along, off) {
    var o = off || 0;
    return [f.b[0] + f.u[0] * along * f.L + f.v[0] * o, f.b[1] + f.u[1] * along * f.L + f.v[1] * o];
  }

  function warpAlong(side, trackFrame, f, along) {
    var c0 = fingerPos(f, along, 0);
    if (trackFrame <= 0 || !getTrack()) {
      return { x: c0[0], y: c0[1], angle: f.angle, sy: 1 };
    }
    var a0 = Math.max(0.02, along - 0.14);
    var a1 = Math.min(0.98, along + 0.14);
    var p0 = fingerPos(f, a0, 0);
    var p1 = fingerPos(f, a1, 0);
    var wc = warpPt(side, trackFrame, c0[0], c0[1]);
    var wp0 = warpPt(side, trackFrame, p0[0], p0[1]);
    var wp1 = warpPt(side, trackFrame, p1[0], p1[1]);
    var refLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
    var curLen = Math.hypot(wp1[0] - wp0[0], wp1[1] - wp0[1]);
    var ang = Math.atan2(wp1[0] - wp0[0], -(wp1[1] - wp0[1]));
    return {
      x: wc[0],
      y: wc[1],
      angle: ang,
      sy: clamp(curLen / refLen, 0.36, 1.06)
    };
  }

  // =========================================================================
  // 可交互掌上字区数据（每一字区直达对应真实功能模块与后端主题）
  // =========================================================================
  var PALACES = [
    { id: 'left:mingge', fingerId: 'index-base', name: '命格', hint: '紫微格局星曜 · 历史档案', finger: 'index', node: 0.06, label: 0.32, route: { view: 'qimen', tab: 'ziwei', topic: 'overview', focus: 'history' } },
    { id: 'left:ziwei', fingerId: 'index-tip', name: '紫微', hint: '紫微斗数 · 十二宫排盘', finger: 'index', node: 0.94, label: 0.66, route: { view: 'qimen', tab: 'ziwei', focus: 'chart' } },
    { id: 'left:liuyao', fingerId: 'middle-tip', name: '六爻', hint: '玄龟摇钱 · 六十四卦占卜', finger: 'middle', node: 0.94, label: 0.66, route: { view: 'qimen', tab: 'liuyao' } },
    { id: 'left:tarot', fingerId: 'ring-tip', name: '塔罗', hint: '伟特塔罗 · 牌阵翻牌', finger: 'ring', node: 0.94, label: 0.66, route: { view: 'qimen', tab: 'tarot' } },
    { id: 'left:qiajue', fingerId: 'ring-base', name: '掐诀', hint: '小六壬 · 心念三数掌诀', finger: 'ring', node: 0.06, label: 0.32, route: { view: 'qimen', tab: 'xiaoliuren', xlrMode: 'numbers' } },
    { id: 'left:liunian', fingerId: 'middle-base', name: '流年', hint: 'DeepSeek · 流年运势追问', finger: 'middle', node: 0.06, label: 0.32, route: { view: 'qimen', tab: 'ziwei', topic: 'career', focus: 'interpret' } }
  ];

  var BAGUA_PALM = [
    { id: 'left:bagua:xun', name: '巽', hint: '人际贵人 · 紫微专题解读', lines: [0, 1, 1], p: [362, 492], route: { view: 'qimen', tab: 'ziwei', topic: 'friends', focus: 'interpret' } },
    { id: 'left:bagua:li', name: '离', hint: '事业职业 · 紫微专题解读', lines: [1, 0, 1], p: [436, 476], route: { view: 'qimen', tab: 'ziwei', topic: 'career', focus: 'interpret' } },
    { id: 'left:bagua:kun', name: '坤', hint: '田宅家业 · 紫微专题解读', lines: [0, 0, 0], p: [524, 514], route: { view: 'qimen', tab: 'ziwei', topic: 'home', focus: 'interpret' } },
    { id: 'left:bagua:dui', name: '兑', hint: '感情婚姻 · 紫微专题解读', lines: [1, 1, 0], p: [544, 594], route: { view: 'qimen', tab: 'ziwei', topic: 'love', focus: 'interpret' } },
    { id: 'left:bagua:qian', name: '乾', hint: '命格总览 · 紫微专题解读', lines: [1, 1, 1], p: [506, 666], route: { view: 'qimen', tab: 'ziwei', topic: 'overview', focus: 'interpret' } },
    { id: 'left:bagua:kan', name: '坎', hint: '财富运势 · 紫微专题解读', lines: [0, 1, 0], p: [432, 692], route: { view: 'qimen', tab: 'ziwei', topic: 'wealth', focus: 'interpret' } },
    { id: 'left:bagua:gen', name: '艮', hint: '健康康宁 · 紫微专题解读', lines: [0, 0, 1], p: [358, 666], route: { view: 'qimen', tab: 'ziwei', topic: 'health', focus: 'interpret' } },
    { id: 'left:bagua:zhen', name: '震', hint: '迁移外出 · 紫微专题解读', lines: [1, 0, 0], p: [316, 588], route: { view: 'qimen', tab: 'ziwei', topic: 'move', focus: 'interpret' } }
  ];

  // 背后星环使用的后天八卦（含方位角与三爻）
  var RING_BAGUA = [
    { name: '离', lines: [1, 0, 1], sub: '明火' },
    { name: '坤', lines: [0, 0, 0], sub: '厚土' },
    { name: '兑', lines: [1, 1, 0], sub: '泽金' },
    { name: '乾', lines: [1, 1, 1], sub: '天健' },
    { name: '坎', lines: [0, 1, 0], sub: '玄水' },
    { name: '艮', lines: [0, 0, 1], sub: '山止' },
    { name: '震', lines: [1, 0, 0], sub: '雷动' },
    { name: '巽', lines: [0, 1, 1], sub: '风入' }
  ];

  var RING_BRANCHES = ['午', '未', '申', '酉', '戌', '亥', '子', '丑', '寅', '卯', '辰', '巳'];

  // 二十八星宿（正宗东方四象周天序）
  var RING_MANSIONS_28 = [
    '角', '亢', '氐', '房', '心', '尾', '箕',
    '斗', '牛', '女', '虚', '危', '室', '壁',
    '奎', '娄', '胃', '昴', '毕', '觜', '参',
    '井', '鬼', '柳', '星', '张', '翼', '轸'
  ];

  // 传统三合罗盘二十四山向（上南下北，午位起顺时针）
  var RING_MOUNTAINS_24 = [
    '午', '丁', '未', '坤', '申', '庚', '酉', '辛',
    '戌', '乾', '亥', '壬', '子', '癸', '丑', '艮',
    '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙'
  ];

  // 右盘：十六经纬方位 + 二十四筹策古铭 + 十纲五论
  var RING_STRAT_16 = [
    '审势', '乾纲', '明辨', '艮守', '破局', '震动', '立本', '巽权',
    '知行', '离明', '统筹', '坤载', '笃行', '兑通', '致远', '坎智'
  ];
  var RING_STRAT_24 = [
    '察', '析', '衡', '断', '谋', '筹', '立', '行',
    '守', '变', '破', '聚', '实', '证', '悟', '成',
    '观', '审', '度', '权', '致', '远', '恒', '新'
  ];
  var RING_STRAT_10 = [
    { short: '矛盾', major: true },
    { short: '转化', major: false },
    { short: '实践', major: true },
    { short: '实证', major: false },
    { short: '调查', major: true },
    { short: '躬行', major: false },
    { short: '群众', major: true },
    { short: '统筹', major: false },
    { short: '持久', major: true },
    { short: '蓄势', major: false }
  ];

  var RIGHT_FINGERS = [
    { id: 'right:chijiu', key: 'little', name: '持久', hint: '论持久战 · 月度战略路线', route: { view: 'strategy', tab: 'ask', presetId: 'startup', horizon: 'month', mood: 'eager' } },
    { id: 'right:qunzhong', key: 'ring', name: '群众', hint: '统一战线 · 团队协作破局', route: { view: 'strategy', tab: 'ask', presetId: 'team', horizon: 'week', mood: 'calm' } },
    { id: 'right:maodun', key: 'middle', name: '矛盾', hint: '抓主要矛盾 · 本周破局主行动', route: { view: 'strategy', tab: 'ask', presetId: 'career', horizon: 'week', mood: 'anxious' } },
    { id: 'right:diaocha', key: 'index', name: '调查', hint: '事实摸底 · 当日核查清单', route: { view: 'strategy', tab: 'ask', presetId: 'relationship', horizon: 'today', mood: 'calm' } },
    { id: 'right:shijian', key: 'thumb', name: '实践', hint: '今日待办 · 行动复盘打卡', route: { view: 'strategy', tab: 'today' } }
  ];

  var RING_STRATEGY_NODES = [
    { name: '矛盾论', short: '矛盾', id: 'right:maodun' },
    { name: '实践论', short: '实践', id: 'right:shijian' },
    { name: '调查研究', short: '调查', id: 'right:diaocha' },
    { name: '群众路线', short: '群众', id: 'right:qunzhong' },
    { name: '持久战', short: '持久', id: 'right:chijiu' }
  ];

  var RIGHT_PALM_ZONES = {
    piano: { id: 'right:piano', name: '学会弹钢琴', hint: '问策档案 · 历史与统筹复盘', route: { view: 'strategy', tab: 'history' } },
    shishi: { id: 'right:shishi', name: '实事求是', hint: '实事问策总台 · 唯物辩证推演', route: { view: 'strategy', tab: 'ask', presetId: 'career', horizon: 'week' } }
  };

  // =========================================================================
  // 悬停状态机 + 背后星环连续旋转积分 + 墨韵金粉微粒池
  // =========================================================================
  var hitZones = [];
  var hoverAnim = {};
  var lastRenderTime = 0;

  var tapSpinImpulse = 0;
  var tapGlowImpulse = 0;

  // 双风格罗盘平滑过渡状态（昼夜主题切换、左右盘纹切换、竖屏/横屏形态切换均零硬切）
  var themeFade = { cur: null, prev: null, progress: 1 };
  var layoutFade = { lastPortrait: null, progress: 1 };

  var ringState = {
    left: { hover: 0, speedMul: 1, collapse: 0, aOuter: 0.12, aOuter2: -0.24, aMid: -0.4, aInner: 0.65, aArm: 0.35 },
    right: { hover: 0, speedMul: 1, collapse: 0, aOuter: -0.18, aOuter2: 0.28, aMid: 0.35, aInner: -0.5, aArm: -0.42 }
  };

  // 预生成确定性墨韵金粉漂浮微粒（零每帧 GC）
  var MOTES = [];
  (function initMotes() {
    var seed = 19491001;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (var i = 0; i < 56; i++) {
      var depth = i < 18 ? 0.45 : i < 40 ? 0.78 : 1.15;
      MOTES.push({
        x: rand(),
        y: rand(),
        r: (0.7 + rand() * 1.65) * depth,
        vy: -(0.008 + rand() * 0.016) * depth,
        vx: (rand() - 0.5) * 0.006 * depth,
        phase: rand() * Math.PI * 2,
        twinkle: 0.9 + rand() * 1.9,
        kind: i % 9 === 0 ? 'cinnabar' : (i % 5 === 0 ? 'cyan' : 'gold'),
        depth: depth
      });
    }
  })();

  function stepDynamics(state, hoveredId, dt) {
    var rate = 1 - Math.exp(-dt * 12);
    for (var id in hoverAnim) {
      if (!Object.prototype.hasOwnProperty.call(hoverAnim, id)) continue;
      var target = id === hoveredId ? 1 : 0;
      hoverAnim[id] += (target - hoverAnim[id]) * rate;
      if (hoverAnim[id] < 0.003 && target === 0) hoverAnim[id] = 0;
    }
    if (hoveredId && hoverAnim[hoveredId] === undefined) {
      hoverAnim[hoveredId] = rate;
    }

    var sides = ['left', 'right'];
    var hoverHand = state.hoverHand || (state.hoverZone ? state.hoverZone.hand : null);
    for (var i = 0; i < sides.length; i++) {
      var h = sides[i];
      var rs = ringState[h];
      var isHov = state.view === 'portal' && hoverHand === h ? 1 : 0;
      var cl = clamp(state.clench[h] || 0, 0, 1);

      // 悬停强度平滑过渡（移入提速、移出利落收尾无残影）
      var hRate = 1 - Math.exp(-dt * (isHov ? 7.2 : 6.8));
      rs.hover += (isHov - rs.hover) * hRate;
      if (!isHov && rs.hover < 0.008) rs.hover = 0;

      // 握拳向掌心坍缩聚能，释放或归位时平滑舒展复位
      var targetCollapse = state.view !== 'portal' && state.activeHand === h ? 0.22 : smoothstep(0.02, 0.95, cl);
      var cRate = 1 - Math.exp(-dt * (cl > 0.05 ? 11.5 : 5.5));
      rs.collapse += (targetCollapse - rs.collapse) * cRate;

      // 速度倍率平滑积分（绝不相位跳变）
      var targetMul = 1 + rs.hover * 3.6 + cl * 5.2;
      rs.speedMul += (targetMul - rs.speedMul) * (1 - Math.exp(-dt * 5.2));

      var dir = h === 'left' ? 1 : -1;
      rs.aOuter += dt * 0.045 * rs.speedMul * dir;
      rs.aOuter2 -= dt * 0.072 * rs.speedMul * dir;
      rs.aMid += dt * 0.112 * rs.speedMul * dir;
      rs.aInner -= dt * 0.175 * rs.speedMul * dir;
      rs.aArm += dt * 0.24 * (1 + rs.hover * 2.1 + cl * 3.8) * dir;
    }

    // 推进背景金粉微粒
    tapSpinImpulse *= Math.exp(-dt * 3.4);
    if (Math.abs(tapSpinImpulse) < 0.002) tapSpinImpulse = 0;
    tapGlowImpulse *= Math.exp(-dt * 2.6);
    if (tapGlowImpulse < 0.002) tapGlowImpulse = 0;

    // 推进昼夜主题过渡、左右盘纹过渡与横竖屏过渡（告别生硬一帧硬切）
    var curMode = state.colorMode === 'day' ? 'day' : 'night';
    if (themeFade.cur === null) {
      themeFade.cur = curMode;
      themeFade.progress = 1;
    } else if (themeFade.cur !== curMode) {
      themeFade.prev = themeFade.cur;
      themeFade.cur = curMode;
      themeFade.progress = 0;
      tapSpinImpulse = clamp(tapSpinImpulse + (curMode === 'night' ? 0.85 : -0.85), -2, 2);
      tapGlowImpulse = 0.85;
    }
    if (themeFade.progress < 1) {
      themeFade.progress = Math.min(1, themeFade.progress + dt / 0.58);
      if (themeFade.progress >= 1) themeFade.prev = null;
    }

    if (layoutFade.progress < 1) {
      layoutFade.progress = Math.min(1, layoutFade.progress + dt / 0.46);
    }

    // 推进背景金粉微粒
    for (var m = 0; m < MOTES.length; m++) {
      var pt = MOTES[m];
      var boost = 1;
      if (hoverHand === 'left' && pt.x < 0.5) boost = 1.65;
      else if (hoverHand === 'right' && pt.x > 0.5) boost = 1.65;
      pt.y += pt.vy * dt * boost;
      pt.x += (pt.vx + Math.sin(pt.phase + lastRenderTime * 0.0005) * 0.0025) * dt * boost;
      if (pt.y < -0.04) {
        pt.y = 1.04;
        pt.x = (pt.x + 0.37) % 1;
      }
      if (pt.x < -0.03) pt.x = 1.03;
      if (pt.x > 1.03) pt.x = -0.03;
    }
  }

  function hVal(id) {
    return hoverAnim[id] || 0;
  }

  function hitTest(canvas, clientX, clientY) {
    if (!canvas || !hitZones.length) return null;
    var rect = canvas.getBoundingClientRect();
    var sx = clientX - rect.left;
    var sy = clientY - rect.top;
    var best = null;
    var bestDist = 1e9;
    for (var i = 0; i < hitZones.length; i++) {
      var z = hitZones[i];
      var dx = sx - z.x;
      var dy = sy - z.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d <= z.r && d < bestDist) {
        bestDist = d;
        best = z;
      }
    }
    return best;
  }

  // =========================================================================
  // Layer 0：墨韵金粉漂浮微粒 + 中轴极细星线
  // =========================================================================
  function drawAmbientMotes(ctx, w, h, timeSec, pal, isMobile) {
    ctx.save();
    // 极细中轴星芒虚线
    var axTop = h * (isMobile ? 0.22 : 0.27);
    var axBot = h * (isMobile ? 0.85 : 0.90);
    var axGrad = ctx.createLinearGradient(0, axTop, 0, axBot);
    axGrad.addColorStop(0, 'rgba(' + pal.ringGold + ', 0)');
    axGrad.addColorStop(0.25, pal.axisLine);
    axGrad.addColorStop(0.75, pal.axisLine);
    axGrad.addColorStop(1, 'rgba(' + pal.ringGold + ', 0)');
    ctx.strokeStyle = axGrad;
    ctx.lineWidth = 0.8;
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, axTop);
    ctx.lineTo(w * 0.5, axBot);
    ctx.stroke();
    ctx.setLineDash([]);

    // 中轴上下微星菱形点
    var pts = [axTop + 14, (axTop + axBot) * 0.5, axBot - 14];
    ctx.fillStyle = 'rgba(' + pal.ringGold + ', ' + (pal.isNight ? 0.42 : 0.35) + ')';
    for (var pi = 0; pi < pts.length; pi++) {
      var py = pts[pi];
      var d = pi === 1 ? 3.2 : 2.1;
      ctx.beginPath();
      ctx.moveTo(w * 0.5, py - d);
      ctx.lineTo(w * 0.5 + d, py);
      ctx.lineTo(w * 0.5, py + d);
      ctx.lineTo(w * 0.5 - d, py);
      ctx.closePath();
      ctx.fill();
    }

    // 漂浮墨韵金粉粒子
    for (var i = 0; i < MOTES.length; i++) {
      var m = MOTES[i];
      var mx = m.x * w;
      var my = m.y * h;
      var pulse = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(timeSec * m.twinkle + m.phase));
      var alpha = (pal.isNight ? 0.58 : 0.36) * pulse * (0.55 + m.depth * 0.35);
      var rgb = m.kind === 'cinnabar' ? pal.ringCinnabar : (m.kind === 'cyan' ? pal.ringCyan : pal.ringGold);

      if (pal.isNight && m.r > 1.25) {
        var glow = ctx.createRadialGradient(mx, my, 0, mx, my, m.r * 3.8);
        glow.addColorStop(0, 'rgba(' + rgb + ', ' + (alpha * 0.55).toFixed(3) + ')');
        glow.addColorStop(1, 'rgba(' + rgb + ', 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(mx, my, m.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = 'rgba(' + rgb + ', ' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================================
  // Layer 1：双掌背后动态极细发光八卦 / 罗盘星环光晕（全矢量 HiDPI 极细精度）
  // =========================================================================
  function drawTrigramCentered(ctx, lines, x, y, size) {
    var barH = Math.max(1.2, size * 0.13);
    var gap = size * 0.21;
    for (var i = 0; i < 3; i++) {
      var yy = y + (1 - i) * (barH + gap);
      if (lines[i]) {
        ctx.fillRect(x - size * 0.5, yy - barH * 0.5, size, barH);
      } else {
        var seg = size * 0.41;
        ctx.fillRect(x - size * 0.5, yy - barH * 0.5, seg, barH);
        ctx.fillRect(x + size * 0.5 - seg, yy - barH * 0.5, seg, barH);
      }
    }
  }

  // 克制的东方朱砂印记（悬停点亮）
  function drawCinnabarSealDot(ctx, x, y, r, label, alpha, pal) {
    if (alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    // 微红光晕
    if (pal.isNight) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, r * 2.8);
      g.addColorStop(0, 'rgba(' + pal.ringCinnabar + ', 0.42)');
      g.addColorStop(1, 'rgba(' + pal.ringCinnabar + ', 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    // 方圆印框
    var s = r * 1.45;
    ctx.fillStyle = 'rgba(' + pal.ringCinnabar + ', ' + (pal.isNight ? 0.90 : 0.88) + ')';
    ctx.beginPath();
    ctx.roundRect(x - s * 0.5, y - s * 0.5, s, s, 2.5);
    ctx.fill();

    ctx.strokeStyle = pal.isNight ? 'rgba(255, 224, 210, 0.55)' : 'rgba(255, 248, 240, 0.65)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    if (label) {
      ctx.font = Math.round(r * 0.92) + 'px ' + FONT_XIAOWEI;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FAF3E6';
      ctx.fillText(label, x, y + 0.5);
    }
    ctx.restore();
  }

  // 64 卦微缩六爻符号（真实 6 位二进制阴阳爻排列）
  function drawHexagramMini(ctx, bits, x, y, w, h) {
    var barH = Math.max(0.75, h / 11);
    var step = (h - barH) / 5;
    var seg = w * 0.40;
    for (var i = 0; i < 6; i++) {
      var yy = y - h * 0.5 + i * step;
      if ((bits >> i) & 1) {
        ctx.fillRect(x - w * 0.5, yy, w, barH);
      } else {
        ctx.fillRect(x - w * 0.5, yy, seg, barH);
        ctx.fillRect(x + w * 0.5 - seg, yy, seg, barH);
      }
    }
  }

  // 离屏 HiDPI 复合罗盘缓存（每手 4 块独立反向差速旋转盘片，0 每帧文字绘制开销，稳锁 60fps）
  var compassSpriteCache = {};
  var compassSpriteOrder = [];

  function makeCompassLayerCanvas(sizePx, dpr) {
    var c = document.createElement('canvas');
    c.width = Math.round(sizePx * dpr);
    c.height = Math.round(sizePx * dpr);
    var g = c.getContext('2d');
    g.scale(dpr, dpr);
    g.translate(sizePx * 0.5, sizePx * 0.5);
    return { canvas: c, ctx: g };
  }

  function buildCompassSprites(hand, mode, pal, R, isMobile, dpr) {
    var isLeft = hand === 'left';
    var isNight = pal.isNight;
    var mainRgb = pal.ringGold;
    var accentRgb = isLeft ? pal.ringCyan : pal.ringCinnabar;
    var cinnRgb = pal.ringCinnabar;
    var ivoryRgb = pal.ringIvory;
    var size = Math.ceil(R * 2.38);

    // ---- Layer 1: 最外周盘片（360°周天分度 + 8 枚浑天耳饰准星 + 二十八星宿 / 十六经纬方位） ----
    var L1 = makeCompassLayerCanvas(size, dpr);
    var g = L1.ctx;

    // 外虚界线与双主框
    g.beginPath();
    g.arc(0, 0, R * 1.078, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.34 : 0.30) + ')';
    g.lineWidth = 0.65;
    g.setLineDash([1.5, 5.5]);
    g.stroke();
    g.setLineDash([]);

    g.beginPath();
    g.arc(0, 0, R * 1.045, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.68 : 0.62) + ')';
    g.lineWidth = 0.95;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.996, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.44 : 0.40) + ')';
    g.lineWidth = 0.65;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.922, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.55 : 0.46) + ')';
    g.lineWidth = 0.8;
    g.stroke();

    // 360° 精密周天四级分度（手机端 120 格防拥挤）
    var degN = isMobile ? 120 : 360;
    var stepMajor = isMobile ? 10 : 30;
    var stepMid = isMobile ? 5 : 15;
    var stepSub = isMobile ? 2 : 5;
    g.beginPath();
    for (var d = 0; d < degN; d++) {
      var da = (d / degN) * Math.PI * 2;
      var ca = Math.cos(da), sa = Math.sin(da);
      var rOut = R * 1.044;
      var rIn = d % stepMajor === 0 ? R * 0.996 : (d % stepMid === 0 ? R * 1.006 : (d % stepSub === 0 ? R * 1.018 : R * 1.029));
      g.moveTo(ca * rIn, sa * rIn);
      g.lineTo(ca * rOut, sa * rOut);
    }
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.46 : 0.42) + ')';
    g.lineWidth = 0.55;
    g.stroke();

    // 每 30° 粗金主刻度 + 微菱星点
    g.beginPath();
    for (var m30 = 0; m30 < 12; m30++) {
      var a30 = (m30 / 12) * Math.PI * 2;
      var c30 = Math.cos(a30), s30 = Math.sin(a30);
      g.moveTo(c30 * R * 0.992, s30 * R * 0.992);
      g.lineTo(c30 * R * 1.052, s30 * R * 1.052);
    }
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.86 : 0.78) + ')';
    g.lineWidth = 1.05;
    g.stroke();

    // 8 枚外突青铜浑天仪准星耳饰（四正尖碑 + 四维双翼）
    for (var e8 = 0; e8 < 8; e8++) {
      var ae = -Math.PI * 0.5 + (e8 / 8) * Math.PI * 2;
      var isCard = e8 % 2 === 0;
      g.save();
      g.rotate(ae);
      var tipY = -R * (isCard ? 1.115 : 1.092);
      var baseY = -R * 1.045;
      var wing = isCard ? 5.2 : 3.6;
      g.beginPath();
      g.moveTo(0, tipY);
      g.lineTo(wing, baseY);
      g.lineTo(0, baseY + (isCard ? 4.5 : 3.0));
      g.lineTo(-wing, baseY);
      g.closePath();
      g.strokeStyle = isCard
        ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.88 : 0.78) + ')'
        : 'rgba(' + accentRgb + ', ' + (isNight ? 0.70 : 0.62) + ')';
      g.lineWidth = isCard ? 0.95 : 0.75;
      g.stroke();
      // 四正嵌一点微朱砂珠
      if (isCard) {
        g.beginPath();
        g.arc(0, (tipY + baseY) * 0.52, 1.45, 0, Math.PI * 2);
        g.fillStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.88 : 0.82) + ')';
        g.fill();
      }
      g.restore();
    }

    // 二十八星宿（左手） / 十六经纬战略方位（右手）
    if (isLeft) {
      var mCount = RING_MANSIONS_28.length;
      var mFont = Math.max(7.2, Math.round(R * 0.044));
      g.font = mFont + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var mi = 0; mi < mCount; mi++) {
        var ma = -Math.PI * 0.5 + (mi / mCount) * Math.PI * 2;
        var sepA = ma - (Math.PI / mCount);
        // 径向分格细丝
        g.beginPath();
        g.moveTo(Math.cos(sepA) * R * 0.922, Math.sin(sepA) * R * 0.922);
        g.lineTo(Math.cos(sepA) * R * 0.996, Math.sin(sepA) * R * 0.996);
        g.strokeStyle = (mi % 7 === 0)
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.65 : 0.55) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.28 : 0.24) + ')';
        g.lineWidth = mi % 7 === 0 ? 0.85 : 0.5;
        g.stroke();

        if (!isMobile || mi % 2 === 0) {
          g.save();
          g.rotate(ma);
          g.fillStyle = (mi % 7 === 0)
            ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.95 : 0.88) + ')'
            : 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.72 : 0.68) + ')';
          g.fillText(RING_MANSIONS_28[mi], 0, -R * 0.958);
          g.restore();
        }
      }
    } else {
      var s16N = RING_STRAT_16.length;
      var s16Font = Math.max(7.2, Math.round(R * 0.042));
      g.font = s16Font + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var si16 = 0; si16 < s16N; si16++) {
        var sa16 = -Math.PI * 0.5 + (si16 / s16N) * Math.PI * 2;
        var sep16 = sa16 - (Math.PI / s16N);
        g.beginPath();
        g.moveTo(Math.cos(sep16) * R * 0.922, Math.sin(sep16) * R * 0.922);
        g.lineTo(Math.cos(sep16) * R * 0.996, Math.sin(sep16) * R * 0.996);
        g.strokeStyle = (si16 % 4 === 0)
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.68 : 0.58) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.30 : 0.26) + ')';
        g.lineWidth = si16 % 4 === 0 ? 0.9 : 0.55;
        g.stroke();

        if (!isMobile || si16 % 2 === 0) {
          g.save();
          g.rotate(sa16);
          g.fillStyle = (si16 % 2 === 0)
            ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.88 : 0.82) + ')'
            : 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.66 : 0.62) + ')';
          g.fillText(RING_STRAT_16[si16], 0, -R * 0.958);
          g.restore();
        }
      }
    }

    // ---- Layer 2: 次外环盘片（二十四山向 / 二十四筹策 + 72 穿山龙微点阵） ----
    var L2 = makeCompassLayerCanvas(size, dpr);
    g = L2.ctx;

    g.beginPath();
    g.arc(0, 0, R * 0.910, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.56 : 0.50) + ')';
    g.lineWidth = 0.75;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.798, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.64 : 0.56) + ')';
    g.lineWidth = 0.85;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.778, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.36 : 0.32) + ')';
    g.lineWidth = 0.55;
    g.stroke();

    var arr24 = isLeft ? RING_MOUNTAINS_24 : RING_STRAT_24;
    var f24 = Math.max(7.6, Math.round(R * 0.048));
    g.font = f24 + 'px ' + FONT_XIAOWEI;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (var k24 = 0; k24 < 24; k24++) {
      var a24 = -Math.PI * 0.5 + (k24 / 24) * Math.PI * 2;
      var s24 = a24 - Math.PI / 24;
      var isQuad = k24 % 6 === 0; // 四正（午酉子卯）
      var isOct = k24 % 3 === 0;  // 八卦主山

      g.beginPath();
      g.moveTo(Math.cos(s24) * R * 0.798, Math.sin(s24) * R * 0.798);
      g.lineTo(Math.cos(s24) * R * 0.910, Math.sin(s24) * R * 0.910);
      g.strokeStyle = isOct
        ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.50 : 0.44) + ')'
        : 'rgba(' + mainRgb + ', ' + (isNight ? 0.24 : 0.22) + ')';
      g.lineWidth = isOct ? 0.75 : 0.5;
      g.stroke();

      if (!isMobile || k24 % 2 === 0) {
        g.save();
        g.rotate(a24);
        if (isQuad) {
          // 四正字微金框 / 朱砂点
          g.fillStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.94 : 0.88) + ')';
          g.beginPath();
          g.arc(0, -R * 0.896, 1.25, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = isQuad
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.96 : 0.90) + ')'
          : (isOct
            ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.92 : 0.86) + ')'
            : 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.76 : 0.72) + ')');
        g.fillText(arr24[k24], 0, -R * 0.854);
        g.restore();
      }
    }

    // 72 穿山龙微点阵（内槽极细星珠）
    var dot72 = isMobile ? 36 : 72;
    for (var d72 = 0; d72 < dot72; d72++) {
      var a72 = (d72 / dot72) * Math.PI * 2;
      var big72 = d72 % (dot72 / 12) === 0;
      g.beginPath();
      g.arc(Math.cos(a72) * R * 0.788, Math.sin(a72) * R * 0.788, big72 ? 1.25 : 0.65, 0, Math.PI * 2);
      g.fillStyle = big72
        ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.78 : 0.68) + ')'
        : 'rgba(' + accentRgb + ', ' + (isNight ? 0.45 : 0.38) + ')';
      g.fill();
    }

    // ---- Layer 3: 核心主盘片（后天八卦三爻 + 十二地支 + 洛书星芒阵 / 五论十纲 + 双十芒几何阵） ----
    var L3 = makeCompassLayerCanvas(size, dpr);
    g = L3.ctx;

    g.beginPath();
    g.arc(0, 0, R * 0.764, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.72 : 0.64) + ')';
    g.lineWidth = 0.9;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.640, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.62 : 0.52) + ')';
    g.lineWidth = 0.8;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.562, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.54 : 0.46) + ')';
    g.lineWidth = 0.7;
    g.stroke();

    if (isLeft) {
      // 八角交错双星芒弦切阵（洛书九宫几何网）
      g.beginPath();
      for (var s8 = 0; s8 < 8; s8++) {
        var p0 = -Math.PI * 0.5 + (s8 / 8) * Math.PI * 2;
        var p1 = -Math.PI * 0.5 + (((s8 + 3) % 8) / 8) * Math.PI * 2;
        var p2 = -Math.PI * 0.5 + (((s8 + 2) % 8) / 8) * Math.PI * 2;
        g.moveTo(Math.cos(p0) * R * 0.764, Math.sin(p0) * R * 0.764);
        g.lineTo(Math.cos(p1) * R * 0.764, Math.sin(p1) * R * 0.764);
        g.moveTo(Math.cos(p0) * R * 0.640, Math.sin(p0) * R * 0.640);
        g.lineTo(Math.cos(p2) * R * 0.640, Math.sin(p2) * R * 0.640);
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.24 : 0.20) + ')';
      g.lineWidth = 0.6;
      g.stroke();

      // 后天八卦八方：三爻 + 卦名 + 分宫双金线
      var triSize = Math.max(8.5, R * 0.068);
      var baguaFont = Math.max(9.5, Math.round(R * 0.064));
      for (var bi = 0; bi < RING_BAGUA.length; bi++) {
        var bg = RING_BAGUA[bi];
        var ang = -Math.PI * 0.5 + (bi / 8) * Math.PI * 2;
        var sepB = ang - Math.PI / 8;
        g.beginPath();
        g.moveTo(Math.cos(sepB) * R * 0.640, Math.sin(sepB) * R * 0.640);
        g.lineTo(Math.cos(sepB) * R * 0.764, Math.sin(sepB) * R * 0.764);
        g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.45 : 0.38) + ')';
        g.lineWidth = 0.7;
        g.stroke();

        g.save();
        g.rotate(ang);
        g.fillStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.92 : 0.86) + ')';
        drawTrigramCentered(g, bg.lines, 0, -R * 0.728, triSize);

        g.font = baguaFont + 'px ' + FONT_XIAOWEI;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.90 : 0.85) + ')';
        g.fillText(bg.name, 0, -R * 0.672);
        g.restore();
      }

      // 十二地支星宫圈（0.562R ~ 0.640R）
      var dzFont = Math.max(8, Math.round(R * 0.048));
      g.font = dzFont + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var di = 0; di < 12; di++) {
        var dzA = -Math.PI * 0.5 + (di / 12) * Math.PI * 2;
        var sepD = dzA - Math.PI / 12;
        g.beginPath();
        g.moveTo(Math.cos(sepD) * R * 0.562, Math.sin(sepD) * R * 0.562);
        g.lineTo(Math.cos(sepD) * R * 0.640, Math.sin(sepD) * R * 0.640);
        g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.34 : 0.30) + ')';
        g.lineWidth = 0.55;
        g.stroke();

        g.save();
        g.rotate(dzA);
        g.fillStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.86 : 0.82) + ')';
        g.fillText(RING_BRANCHES[di], 0, -R * 0.601);
        g.restore();
      }
    } else {
      // 右手：双重交错十芒/五芒黄金比例几何星轨阵
      g.beginPath();
      for (var s10 = 0; s10 < 10; s10++) {
        var q0 = -Math.PI * 0.5 + (s10 / 10) * Math.PI * 2;
        var q1 = -Math.PI * 0.5 + (((s10 + 3) % 10) / 10) * Math.PI * 2;
        var q2 = -Math.PI * 0.5 + (((s10 + 4) % 10) / 10) * Math.PI * 2;
        g.moveTo(Math.cos(q0) * R * 0.764, Math.sin(q0) * R * 0.764);
        g.lineTo(Math.cos(q1) * R * 0.764, Math.sin(q1) * R * 0.764);
        if (s10 % 2 === 0) {
          g.moveTo(Math.cos(q0) * R * 0.640, Math.sin(q0) * R * 0.640);
          g.lineTo(Math.cos(q2) * R * 0.640, Math.sin(q2) * R * 0.640);
        }
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.25 : 0.22) + ')';
      g.lineWidth = 0.62;
      g.stroke();

      // 十纲五论经纬圈
      var stFont = Math.max(8.5, Math.round(R * 0.056));
      g.font = stFont + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var sti = 0; sti < RING_STRAT_10.length; sti++) {
        var stItem = RING_STRAT_10[sti];
        var stA = -Math.PI * 0.5 + (sti / 10) * Math.PI * 2;
        var sepS = stA - Math.PI / 10;
        g.beginPath();
        g.moveTo(Math.cos(sepS) * R * 0.640, Math.sin(sepS) * R * 0.640);
        g.lineTo(Math.cos(sepS) * R * 0.764, Math.sin(sepS) * R * 0.764);
        g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.42 : 0.36) + ')';
        g.lineWidth = 0.65;
        g.stroke();

        g.save();
        g.rotate(stA);
        // 顶部经纬短标
        g.strokeStyle = stItem.major
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.86 : 0.80) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.60 : 0.54) + ')';
        g.lineWidth = stItem.major ? 1.15 : 0.75;
        g.beginPath();
        g.moveTo(-7, -R * 0.738);
        g.lineTo(7, -R * 0.738);
        g.stroke();

        g.fillStyle = stItem.major
          ? 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.94 : 0.88) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.78 : 0.72) + ')';
        g.fillText(stItem.short, 0, -R * 0.692);

        if (stItem.major) {
          g.beginPath();
          g.arc(0, -R * 0.654, 1.5, 0, Math.PI * 2);
          g.fillStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.90 : 0.84) + ')';
          g.fill();
        }
        g.restore();
      }

      // 0.562R ~ 0.640R：20 精密经纬象限刻格
      for (var q20 = 0; q20 < 20; q20++) {
        var a20 = (q20 / 20) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a20) * R * 0.562, Math.sin(a20) * R * 0.562);
        g.lineTo(Math.cos(a20) * R * 0.640, Math.sin(a20) * R * 0.640);
        g.strokeStyle = 'rgba(' + accentRgb + ', ' + (q20 % 4 === 0 ? 0.55 : 0.24) + ')';
        g.lineWidth = q20 % 4 === 0 ? 0.85 : 0.5;
        g.stroke();
      }
    }

    // ---- Layer 4: 内玄核盘片（左手 64 卦微缩六爻阵 + 河图点阵；右手 60 擒纵齿轮微刻度 + 经纬星阵） ----
    var L4 = makeCompassLayerCanvas(size, dpr);
    g = L4.ctx;

    g.beginPath();
    g.arc(0, 0, R * 0.546, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.50 : 0.44) + ')';
    g.lineWidth = 0.7;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.445, 0, Math.PI * 2);
    g.setLineDash([2.5, 5]);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.54 : 0.46) + ')';
    g.lineWidth = 0.7;
    g.stroke();
    g.setLineDash([]);

    g.beginPath();
    g.arc(0, 0, R * 0.34, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.42 : 0.36) + ')';
    g.lineWidth = 0.65;
    g.stroke();

    if (isLeft) {
      // 完整 64 卦微缩六爻阵（手机端 32 卦保持极细通透）
      var hexN = isMobile ? 32 : 64;
      var hw = Math.max(4.6, R * 0.032);
      var hh = Math.max(7.2, R * 0.056);
      g.fillStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.64 : 0.58) + ')';
      for (var hx = 0; hx < hexN; hx++) {
        var ha = -Math.PI * 0.5 + (hx / hexN) * Math.PI * 2;
        g.save();
        g.rotate(ha);
        drawHexagramMini(g, (hx * (isMobile ? 2 : 1)) & 63, 0, -R * 0.495, hw, hh);
        g.restore();
      }
      // 内圈 8 枚河图星芒节点
      for (var ht = 0; ht < 8; ht++) {
        var hta = (ht / 8) * Math.PI * 2;
        g.beginPath();
        g.arc(Math.cos(hta) * R * 0.39, Math.sin(hta) * R * 0.39, ht % 2 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        g.fillStyle = ht % 2 === 0
          ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.85 : 0.78) + ')'
          : 'rgba(' + accentRgb + ', ' + (isNight ? 0.72 : 0.65) + ')';
        g.fill();
      }
    } else {
      // 60 格天文钟游丝擒纵微刻度齿环
      var gearN = isMobile ? 36 : 60;
      g.beginPath();
      for (var gr = 0; gr < gearN; gr++) {
        var ga = (gr / gearN) * Math.PI * 2;
        var gBig = gr % 5 === 0;
        var r0g = R * (gBig ? 0.455 : 0.478);
        var r1g = R * (gBig ? 0.542 : 0.522);
        g.moveTo(Math.cos(ga) * r0g, Math.sin(ga) * r0g);
        g.lineTo(Math.cos(ga) * r1g, Math.sin(ga) * r1g);
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.58 : 0.52) + ')';
      g.lineWidth = 0.68;
      g.stroke();

      // 内环双交错正方形经纬阵
      g.beginPath();
      for (var sq = 0; sq < 8; sq++) {
        var qa0 = (sq / 8) * Math.PI * 2;
        var qa1 = (((sq + 2) % 8) / 8) * Math.PI * 2;
        g.moveTo(Math.cos(qa0) * R * 0.445, Math.sin(qa0) * R * 0.445);
        g.lineTo(Math.cos(qa1) * R * 0.445, Math.sin(qa1) * R * 0.445);
      }
      g.strokeStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.36 : 0.30) + ')';
      g.lineWidth = 0.6;
      g.stroke();
    }

    return {
      size: size,
      outer: L1.canvas,
      subOuter: L2.canvas,
      mid: L3.canvas,
      inner: L4.canvas
    };
  }

  function getCompassSprites(hand, mode, pal, baseR, isMobile) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var qR = Math.max(96, Math.round(baseR / 14) * 14);
    var key = mode + ':' + hand + ':' + qR + ':' + (isMobile ? 'm' : 'd') + ':' + dpr.toFixed(1);
    if (compassSpriteCache[key]) return { sprites: compassSpriteCache[key], qR: qR };
    var sprites = buildCompassSprites(hand, mode, pal, qR, isMobile, dpr);
    compassSpriteCache[key] = sprites;
    compassSpriteOrder.push(key);
    if (compassSpriteOrder.length > 10) {
      var oldest = compassSpriteOrder.shift();
      delete compassSpriteCache[oldest];
    }
    return { sprites: sprites, qR: qR };
  }

  // 绘制单条 3D 进动浑天椭圆黄道轨道 + 滑行鎏金/朱砂星珠
  function buildPortalCompassSprites(hand, mode, pal, R, isMobile, dpr) {
    var portal = true;
    var isLeft = hand === 'left';
    var isNight = pal.isNight;
    // 温润古金单色微发光体系：既克制不花哨，又不干涩发灰
    var mainRgb = isNight ? '228, 212, 178' : '116, 92, 54';
    var accentRgb = isNight ? '194, 180, 152' : '148, 122, 78';
    var cinnRgb = isNight ? '244, 228, 190' : '84, 64, 38';
    var ivoryRgb = isNight ? '240, 232, 214' : '58, 49, 36';
    var glowCol = isNight ? 'rgba(236, 212, 154, 0.56)' : 'rgba(196, 154, 78, 0.44)';
    var glowBlur = 0; // 薄线盘片只烘焙一次，不为每一道刻度作模糊卷积。
    if (portal) {
      mainRgb = isNight ? '241, 219, 174' : '96, 71, 40';
      accentRgb = isNight ? '202, 182, 146' : '131, 103, 64';
    }
    var size = Math.ceil(R * 2.54);

    // ---- Layer 1: 最外周盘片（零涂色纯线刻 + 柔和微发光 + 外周游标括号 + 360°分度 + 二十八星宿 / 十六经纬） ----
    var L1 = makeCompassLayerCanvas(size, dpr);
    var g = L1.ctx;
    g.shadowColor = glowCol;
    g.shadowBlur = glowBlur;

    // 16 道极淡通径经纬细丝（零填色，用发丝线把多层环圈编织为精密天文仪整体）
    g.beginPath();
    for (var rw = 0; rw < 16; rw++) {
      var rwa = (rw / 16) * Math.PI * 2;
      var rwIn = rw % 4 === 0 ? R * 0.405 : R * 0.562;
      g.moveTo(Math.cos(rwa) * rwIn, Math.sin(rwa) * rwIn);
      g.lineTo(Math.cos(rwa) * R * 1.045, Math.sin(rwa) * R * 1.045);
    }
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.14 : 0.12) + ')';
    g.lineWidth = 0.45;
    g.stroke();

    // 最外层极细点虚装饰星轨 (1.132 R) 与 8 向延长准星发丝（纯线描空心菱标）
    g.beginPath();
    g.arc(0, 0, R * 1.132, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.24 : 0.20) + ')';
    g.lineWidth = 0.5;
    g.setLineDash([1.2, 6.2]);
    g.stroke();
    g.setLineDash([]);

    for (var r8 = 0; r8 < 8; r8++) {
      var ra8 = -Math.PI * 0.5 + (r8 / 8) * Math.PI * 2;
      var isCardRay = r8 % 2 === 0;
      var rayStart = R * 1.088;
      var rayEnd = R * (isCardRay ? 1.215 : 1.168);
      g.save();
      g.rotate(ra8);
      g.beginPath();
      g.moveTo(0, -rayStart);
      g.lineTo(0, -rayEnd);
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isCardRay ? (isNight ? 0.46 : 0.40) : (isNight ? 0.28 : 0.24)) + ')';
      g.lineWidth = isCardRay ? 0.65 : 0.45;
      g.stroke();

      // 末端极细空心菱形星标（纯线描不涂色）
      var dm = isCardRay ? 3.2 : 2.1;
      g.beginPath();
      g.moveTo(0, -rayEnd - dm);
      g.lineTo(dm * 0.72, -rayEnd);
      g.lineTo(0, -rayEnd + dm);
      g.lineTo(-dm * 0.72, -rayEnd);
      g.closePath();
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.62 : 0.54) + ')';
      g.lineWidth = 0.6;
      g.stroke();

      // 四正外弧游标括号装饰细线（±11°）
      if (isCardRay) {
        var brR = R * 1.104;
        var span = 0.19;
        g.beginPath();
        g.arc(0, 0, brR, -Math.PI * 0.5 - span, -Math.PI * 0.5 + span);
        g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.36 : 0.32) + ')';
        g.lineWidth = 0.55;
        g.stroke();
        // 括号两端微短径向勾
        for (var bk = -1; bk <= 1; bk += 2) {
          var bka = -Math.PI * 0.5 + bk * span;
          g.beginPath();
          g.moveTo(Math.cos(bka) * (brR - 2.6), Math.sin(bka) * (brR - 2.6));
          g.lineTo(Math.cos(bka) * (brR + 2.6), Math.sin(bka) * (brR + 2.6));
          g.stroke();
        }
      }
      g.restore();
    }

    // 外虚界线与双勾主框（纯精细线刻，零填色）
    g.beginPath();
    g.arc(0, 0, R * 1.078, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.34 : 0.30) + ')';
    g.lineWidth = 0.6;
    g.setLineDash([1.6, 5.2]);
    g.stroke();
    g.setLineDash([]);

    g.beginPath();
    g.arc(0, 0, R * 1.045, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.74 : 0.66) + ')';
    g.lineWidth = 1.0;
    g.stroke();

    // 双勾平行发丝伴线（模拟精工铜版双线刻槽）
    g.beginPath();
    g.arc(0, 0, R * 1.033, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.30 : 0.26) + ')';
    g.lineWidth = 0.45;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.996, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.46 : 0.42) + ')';
    g.lineWidth = 0.65;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.922, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.60 : 0.52) + ')';
    g.lineWidth = 0.85;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.914, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.24 : 0.22) + ')';
    g.lineWidth = 0.45;
    g.stroke();

    // 360° 精密周天四级分度（手机端 180 格高清细腻）
    var degN = isMobile ? 180 : 360;
    var stepMajor = isMobile ? 15 : 30;
    var stepMid = isMobile ? 5 : 15;
    var stepSub = isMobile ? 3 : 5;
    g.beginPath();
    for (var d = 0; d < degN; d++) {
      var da = (d / degN) * Math.PI * 2;
      var ca = Math.cos(da), sa = Math.sin(da);
      var rOut = R * 1.044;
      var rIn = d % stepMajor === 0 ? R * 0.996 : (d % stepMid === 0 ? R * 1.006 : (d % stepSub === 0 ? R * 1.018 : R * 1.029));
      g.moveTo(ca * rIn, sa * rIn);
      g.lineTo(ca * rOut, sa * rOut);
    }
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.46 : 0.42) + ')';
    g.lineWidth = 0.55;
    g.stroke();

    // 周天小刻度保留发丝感，十五度线独立加重；仅在构建缓存时绘制。
    if (portal) {
      g.beginPath();
      for (var mid = 1; mid < 24; mid += 2) {
        var midA = mid * Math.PI / 12;
        g.moveTo(Math.cos(midA) * R * 1.006, Math.sin(midA) * R * 1.006);
        g.lineTo(Math.cos(midA) * R * 1.044, Math.sin(midA) * R * 1.044);
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', 0.70)';
      g.lineWidth = 0.88;
      g.stroke();
    }

    // 每 30° 粗金主刻度 + 微菱星点
    g.beginPath();
    for (var m30 = 0; m30 < 12; m30++) {
      var a30 = (m30 / 12) * Math.PI * 2;
      var c30 = Math.cos(a30), s30 = Math.sin(a30);
      g.moveTo(c30 * R * 0.992, s30 * R * 0.992);
      g.lineTo(c30 * R * 1.052, s30 * R * 1.052);
    }
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.86 : 0.78) + ')';
    g.lineWidth = 1.05;
    g.stroke();

    // 8 枚外突青铜浑天仪准星耳饰（四正尖碑 + 四维双翼）
    for (var e8 = 0; e8 < 8; e8++) {
      var ae = -Math.PI * 0.5 + (e8 / 8) * Math.PI * 2;
      var isCard = e8 % 2 === 0;
      g.save();
      g.rotate(ae);
      var tipY = -R * (isCard ? 1.115 : 1.092);
      var baseY = -R * 1.045;
      var wing = isCard ? 5.2 : 3.6;
      g.beginPath();
      g.moveTo(0, tipY);
      g.lineTo(wing, baseY);
      g.lineTo(0, baseY + (isCard ? 4.5 : 3.0));
      g.lineTo(-wing, baseY);
      g.closePath();
      g.strokeStyle = isCard
        ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.88 : 0.78) + ')'
        : 'rgba(' + accentRgb + ', ' + (isNight ? 0.70 : 0.62) + ')';
      g.lineWidth = isCard ? 0.95 : 0.75;
      g.stroke();
      // 四正嵌一点微朱砂珠
      if (isCard) {
        g.beginPath();
        g.arc(0, (tipY + baseY) * (portal ? 0.5 : 0.52), 1.45, 0, Math.PI * 2);
        g.fillStyle = 'rgba(' + (portal ? pal.ringCinnabar : cinnRgb) + ', ' + (isNight ? 0.88 : 0.82) + ')';
        g.fill();
      }
      g.restore();
    }

    // 二十八星宿（左手） / 十六经纬战略方位（右手）
    if (isLeft) {
      var mCount = RING_MANSIONS_28.length;
      var mFont = Math.max(7.2, Math.round(R * 0.044));
      g.font = mFont + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var mi = 0; mi < mCount; mi++) {
        var ma = -Math.PI * 0.5 + (mi / mCount) * Math.PI * 2;
        var sepA = ma - (Math.PI / mCount);
        // 径向分格细丝
        g.beginPath();
        g.moveTo(Math.cos(sepA) * R * 0.922, Math.sin(sepA) * R * 0.922);
        g.lineTo(Math.cos(sepA) * R * 0.996, Math.sin(sepA) * R * 0.996);
        g.strokeStyle = (mi % 7 === 0)
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.65 : 0.55) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.28 : 0.24) + ')';
        g.lineWidth = mi % 7 === 0 ? 0.85 : 0.5;
        g.stroke();

        if (!isMobile || mi % 2 === 0) {
          g.save();
          g.rotate(ma);
          g.fillStyle = (mi % 7 === 0)
            ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.95 : 0.88) + ')'
            : 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.72 : 0.68) + ')';
          g.fillText(RING_MANSIONS_28[mi], 0, -R * 0.958);
          g.restore();
        }
      }
    } else {
      var s16N = RING_STRAT_16.length;
      var s16Font = Math.max(7.2, Math.round(R * 0.042));
      g.font = s16Font + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var si16 = 0; si16 < s16N; si16++) {
        var sa16 = -Math.PI * 0.5 + (si16 / s16N) * Math.PI * 2;
        var sep16 = sa16 - (Math.PI / s16N);
        g.beginPath();
        g.moveTo(Math.cos(sep16) * R * 0.922, Math.sin(sep16) * R * 0.922);
        g.lineTo(Math.cos(sep16) * R * 0.996, Math.sin(sep16) * R * 0.996);
        g.strokeStyle = (si16 % 4 === 0)
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.68 : 0.58) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.30 : 0.26) + ')';
        g.lineWidth = si16 % 4 === 0 ? 0.9 : 0.55;
        g.stroke();

        if (!isMobile || si16 % 2 === 0) {
          g.save();
          g.rotate(sa16);
          g.fillStyle = (si16 % 2 === 0)
            ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.88 : 0.82) + ')'
            : 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.66 : 0.62) + ')';
          g.fillText(RING_STRAT_16[si16], 0, -R * 0.958);
          g.restore();
        }
      }
    }

    // ---- Layer 2: 次外环盘片（二十四山向 / 二十四筹策 + 72 穿山龙微点阵） ----
    var L2 = makeCompassLayerCanvas(size, dpr);
    g = L2.ctx;
    g.shadowColor = glowCol;
    g.shadowBlur = glowBlur * 0.72;

    g.beginPath();
    g.arc(0, 0, R * 0.910, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.56 : 0.50) + ')';
    g.lineWidth = 0.75;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.798, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.64 : 0.56) + ')';
    g.lineWidth = 0.85;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.778, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.36 : 0.32) + ')';
    g.lineWidth = 0.55;
    g.stroke();

    var arr24 = isLeft ? RING_MOUNTAINS_24 : RING_STRAT_24;
    var f24 = Math.max(7.6, Math.round(R * (portal ? 0.056 : 0.048)));
    g.font = f24 + 'px ' + FONT_XIAOWEI;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (var k24 = 0; k24 < 24; k24++) {
      var a24 = -Math.PI * 0.5 + (k24 / 24) * Math.PI * 2;
      var s24 = a24 - Math.PI / 24;
      var isQuad = k24 % 6 === 0; // 四正（午酉子卯）
      var isOct = k24 % 3 === 0;  // 八卦主山

      g.beginPath();
      g.moveTo(Math.cos(s24) * R * 0.798, Math.sin(s24) * R * 0.798);
      g.lineTo(Math.cos(s24) * R * 0.910, Math.sin(s24) * R * 0.910);
      g.strokeStyle = isOct
        ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.50 : 0.44) + ')'
        : 'rgba(' + mainRgb + ', ' + (isNight ? 0.24 : 0.22) + ')';
      g.lineWidth = isOct ? 0.75 : 0.5;
      g.stroke();

      if (!isMobile || k24 % 2 === 0) {
        g.save();
        g.rotate(a24);
        if (isQuad && portal) {
          // 四正如小篆钤印，刻边中段留白，随二十四山整层转动。
          var halfSeal = R * 0.044;
          g.save();
          g.translate(0, -R * 0.854);
          g.beginPath();
          for (var corner = 0; corner < 4; corner++) {
            g.moveTo(halfSeal * 0.36, -halfSeal);
            g.lineTo(halfSeal, -halfSeal);
            g.lineTo(halfSeal, -halfSeal * 0.36);
            g.rotate(Math.PI / 2);
          }
          g.strokeStyle = 'rgba(' + pal.ringCinnabar + ', 0.86)';
          g.lineWidth = Math.min(1.1, Math.max(0.78, R * 0.0045));
          g.stroke();
          g.restore();
        } else if (isQuad) {
          // 四正字微金框 / 朱砂点
          g.fillStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.94 : 0.88) + ')';
          g.beginPath();
          g.arc(0, -R * 0.896, 1.25, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = isQuad
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.96 : 0.90) + ')'
          : (isOct
            ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.92 : 0.86) + ')'
            : 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.76 : 0.72) + ')');
        g.fillText(arr24[k24], 0, -R * 0.854);
        g.restore();
      }
    }

    // 72 穿山龙微点阵（内槽极细星珠）
    var dot72 = isMobile ? 36 : 72;
    for (var d72 = 0; d72 < dot72; d72++) {
      var a72 = (d72 / dot72) * Math.PI * 2;
      var big72 = d72 % (dot72 / 12) === 0;
      g.beginPath();
      g.arc(Math.cos(a72) * R * 0.788, Math.sin(a72) * R * 0.788, big72 ? 1.25 : 0.65, 0, Math.PI * 2);
      g.fillStyle = big72
        ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.78 : 0.68) + ')'
        : 'rgba(' + accentRgb + ', ' + (isNight ? 0.45 : 0.38) + ')';
      g.fill();
    }

    // ---- Layer 3: 核心主盘片（后天八卦三爻 + 十二地支 + 洛书星芒阵 / 五论十纲 + 双十芒几何阵） ----
    var L3 = makeCompassLayerCanvas(size, dpr);
    g = L3.ctx;
    g.shadowColor = glowCol;
    g.shadowBlur = glowBlur * 0.85;

    g.beginPath();
    g.arc(0, 0, R * 0.764, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.78 : 0.70) + ')';
    g.lineWidth = 1.05;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.757, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.24 : 0.36) + ')';
    g.lineWidth = 0.45;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.640, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.68 : 0.58) + ')';
    g.lineWidth = 0.88;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.562, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.62 : 0.52) + ')';
    g.lineWidth = 0.8;
    g.stroke();

    if (isLeft) {
      // 八角交错双星芒弦切阵（洛书九宫几何网）
      g.beginPath();
      for (var s8 = 0; s8 < 8; s8++) {
        var p0 = -Math.PI * 0.5 + (s8 / 8) * Math.PI * 2;
        var p1 = -Math.PI * 0.5 + (((s8 + 3) % 8) / 8) * Math.PI * 2;
        var p2 = -Math.PI * 0.5 + (((s8 + 2) % 8) / 8) * Math.PI * 2;
        g.moveTo(Math.cos(p0) * R * 0.764, Math.sin(p0) * R * 0.764);
        g.lineTo(Math.cos(p1) * R * 0.764, Math.sin(p1) * R * 0.764);
        g.moveTo(Math.cos(p0) * R * 0.640, Math.sin(p0) * R * 0.640);
        g.lineTo(Math.cos(p2) * R * 0.640, Math.sin(p2) * R * 0.640);
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.24 : 0.20) + ')';
      g.lineWidth = 0.6;
      g.stroke();

      // 后天八卦八方：三爻 + 卦名 + 分宫双金线
      var triSize = Math.max(8.5, R * 0.068);
      var baguaFont = Math.max(9.5, Math.round(R * 0.064));
      for (var bi = 0; bi < RING_BAGUA.length; bi++) {
        var bg = RING_BAGUA[bi];
        var ang = -Math.PI * 0.5 + (bi / 8) * Math.PI * 2;
        var sepB = ang - Math.PI / 8;
        g.beginPath();
        g.moveTo(Math.cos(sepB) * R * 0.640, Math.sin(sepB) * R * 0.640);
        g.lineTo(Math.cos(sepB) * R * 0.764, Math.sin(sepB) * R * 0.764);
        g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.45 : 0.38) + ')';
        g.lineWidth = 0.7;
        g.stroke();

        g.save();
        g.rotate(ang);
        g.fillStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.92 : 0.86) + ')';
        if (portal) {
          // 三爻压低、不缩窄，卦名上下各留出余白。
          g.save();
          g.translate(0, -R * 0.731);
          g.scale(1.15, 0.73);
          drawTrigramCentered(g, bg.lines, 0, 0, triSize);
          g.restore();
        } else {
          drawTrigramCentered(g, bg.lines, 0, -R * 0.728, triSize);
        }

        g.font = baguaFont + 'px ' + FONT_XIAOWEI;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.90 : 0.85) + ')';
        g.fillText(bg.name, 0, -R * (portal ? 0.674 : 0.672));
        g.restore();
      }

      // 十二地支星宫圈（0.562R ~ 0.640R）
      var dzFont = Math.max(8, Math.round(R * 0.048));
      g.font = dzFont + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var di = 0; di < 12; di++) {
        var dzA = -Math.PI * 0.5 + (di / 12) * Math.PI * 2;
        var sepD = dzA - Math.PI / 12;
        g.beginPath();
        g.moveTo(Math.cos(sepD) * R * 0.562, Math.sin(sepD) * R * 0.562);
        g.lineTo(Math.cos(sepD) * R * 0.640, Math.sin(sepD) * R * 0.640);
        g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.34 : 0.30) + ')';
        g.lineWidth = 0.55;
        g.stroke();

        g.save();
        g.rotate(dzA);
        g.fillStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.86 : 0.82) + ')';
        g.fillText(RING_BRANCHES[di], 0, -R * 0.601);
        g.restore();
      }
    } else {
      // 右手：双重交错十芒/五芒黄金比例几何星轨阵
      g.beginPath();
      for (var s10 = 0; s10 < 10; s10++) {
        var q0 = -Math.PI * 0.5 + (s10 / 10) * Math.PI * 2;
        var q1 = -Math.PI * 0.5 + (((s10 + 3) % 10) / 10) * Math.PI * 2;
        var q2 = -Math.PI * 0.5 + (((s10 + 4) % 10) / 10) * Math.PI * 2;
        g.moveTo(Math.cos(q0) * R * 0.764, Math.sin(q0) * R * 0.764);
        g.lineTo(Math.cos(q1) * R * 0.764, Math.sin(q1) * R * 0.764);
        if (s10 % 2 === 0) {
          g.moveTo(Math.cos(q0) * R * 0.640, Math.sin(q0) * R * 0.640);
          g.lineTo(Math.cos(q2) * R * 0.640, Math.sin(q2) * R * 0.640);
        }
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.25 : 0.22) + ')';
      g.lineWidth = 0.62;
      g.stroke();

      // 十纲五论经纬圈
      var stFont = Math.max(8.5, Math.round(R * 0.056));
      g.font = stFont + 'px ' + FONT_XIAOWEI;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (var sti = 0; sti < RING_STRAT_10.length; sti++) {
        var stItem = RING_STRAT_10[sti];
        var stA = -Math.PI * 0.5 + (sti / 10) * Math.PI * 2;
        var sepS = stA - Math.PI / 10;
        g.beginPath();
        g.moveTo(Math.cos(sepS) * R * 0.640, Math.sin(sepS) * R * 0.640);
        g.lineTo(Math.cos(sepS) * R * 0.764, Math.sin(sepS) * R * 0.764);
        g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.42 : 0.36) + ')';
        g.lineWidth = 0.65;
        g.stroke();

        g.save();
        g.rotate(stA);
        // 顶部经纬短标
        g.strokeStyle = stItem.major
          ? 'rgba(' + cinnRgb + ', ' + (isNight ? 0.86 : 0.80) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.60 : 0.54) + ')';
        g.lineWidth = stItem.major ? 1.15 : 0.75;
        g.beginPath();
        g.moveTo(-7, -R * 0.738);
        g.lineTo(7, -R * 0.738);
        g.stroke();

        g.fillStyle = stItem.major
          ? 'rgba(' + ivoryRgb + ', ' + (isNight ? 0.94 : 0.88) + ')'
          : 'rgba(' + mainRgb + ', ' + (isNight ? 0.78 : 0.72) + ')';
        g.fillText(stItem.short, 0, -R * 0.692);

        if (stItem.major) {
          g.beginPath();
          g.arc(0, -R * 0.654, 1.5, 0, Math.PI * 2);
          g.fillStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.90 : 0.84) + ')';
          g.fill();
        }
        g.restore();
      }

      // 0.562R ~ 0.640R：20 精密经纬象限刻格
      for (var q20 = 0; q20 < 20; q20++) {
        var a20 = (q20 / 20) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a20) * R * 0.562, Math.sin(a20) * R * 0.562);
        g.lineTo(Math.cos(a20) * R * 0.640, Math.sin(a20) * R * 0.640);
        g.strokeStyle = 'rgba(' + accentRgb + ', ' + (q20 % 4 === 0 ? 0.55 : 0.24) + ')';
        g.lineWidth = q20 % 4 === 0 ? 0.85 : 0.5;
        g.stroke();
      }
    }

    // ---- Layer 4: 内玄核盘片（左手 64 卦微缩六爻阵 + 河图点阵；右手 60 擒纵齿轮微刻度 + 经纬星阵） ----
    var L4 = makeCompassLayerCanvas(size, dpr);
    g = L4.ctx;
    g.shadowColor = glowCol;
    g.shadowBlur = glowBlur * 0.65;

    g.beginPath();
    g.arc(0, 0, R * 0.546, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.50 : 0.44) + ')';
    g.lineWidth = 0.7;
    g.stroke();

    g.beginPath();
    g.arc(0, 0, R * 0.445, 0, Math.PI * 2);
    g.setLineDash([2.5, 5]);
    g.strokeStyle = 'rgba(' + accentRgb + ', ' + (isNight ? 0.54 : 0.46) + ')';
    g.lineWidth = 0.7;
    g.stroke();
    g.setLineDash([]);

    g.beginPath();
    g.arc(0, 0, R * 0.34, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.42 : 0.36) + ')';
    g.lineWidth = 0.65;
    g.stroke();

    if (isLeft) {
      // 完整 64 卦微缩六爻阵（手机端 32 卦保持极细通透）
      var hexN = isMobile ? 32 : 64;
      var hw = Math.max(4.6, R * 0.032);
      var hh = Math.max(7.2, R * 0.056);
      g.fillStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.64 : 0.58) + ')';
      for (var hx = 0; hx < hexN; hx++) {
        var ha = -Math.PI * 0.5 + (hx / hexN) * Math.PI * 2;
        g.save();
        g.rotate(ha);
        drawHexagramMini(g, (hx * (isMobile ? 2 : 1)) & 63, 0, -R * 0.495, hw, hh);
        g.restore();
      }
      // 内圈 8 枚河图星芒节点
      for (var ht = 0; ht < 8; ht++) {
        var hta = (ht / 8) * Math.PI * 2;
        g.beginPath();
        g.arc(Math.cos(hta) * R * 0.39, Math.sin(hta) * R * 0.39, ht % 2 === 0 ? 1.8 : 1.1, 0, Math.PI * 2);
        g.fillStyle = ht % 2 === 0
          ? 'rgba(' + mainRgb + ', ' + (isNight ? 0.85 : 0.78) + ')'
          : 'rgba(' + accentRgb + ', ' + (isNight ? 0.72 : 0.65) + ')';
        g.fill();
      }
    } else {
      // 60 格天文钟游丝擒纵微刻度齿环
      var gearN = isMobile ? 36 : 60;
      g.beginPath();
      for (var gr = 0; gr < gearN; gr++) {
        var ga = (gr / gearN) * Math.PI * 2;
        var gBig = gr % 5 === 0;
        var r0g = R * (gBig ? 0.455 : 0.478);
        var r1g = R * (gBig ? 0.542 : 0.522);
        g.moveTo(Math.cos(ga) * r0g, Math.sin(ga) * r0g);
        g.lineTo(Math.cos(ga) * r1g, Math.sin(ga) * r1g);
      }
      g.strokeStyle = 'rgba(' + mainRgb + ', ' + (isNight ? 0.58 : 0.52) + ')';
      g.lineWidth = 0.68;
      g.stroke();

      // 内环双交错正方形经纬阵
      g.beginPath();
      for (var sq = 0; sq < 8; sq++) {
        var qa0 = (sq / 8) * Math.PI * 2;
        var qa1 = (((sq + 2) % 8) / 8) * Math.PI * 2;
        g.moveTo(Math.cos(qa0) * R * 0.445, Math.sin(qa0) * R * 0.445);
        g.lineTo(Math.cos(qa1) * R * 0.445, Math.sin(qa1) * R * 0.445);
      }
      g.strokeStyle = 'rgba(' + cinnRgb + ', ' + (isNight ? 0.36 : 0.30) + ')';
      g.lineWidth = 0.6;
      g.stroke();
    }

    return {
      size: size,
      outer: L1.canvas,
      subOuter: L2.canvas,
      mid: L3.canvas,
      inner: L4.canvas
    };
  }

  function getPortalCompassSprites(hand, mode, pal, baseR, isMobile) {
    var dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2);
    var qR = Math.max(112, Math.round(baseR / 14) * 14);
    // 首页刻盘与工作台底纹分别缓存，避免把首页朱印带入子页。
    var key = 'home:' + mode + ':' + hand + ':' + qR + ':' + (isMobile ? 'm' : 'd') + ':' + dpr.toFixed(1);
    if (compassSpriteCache[key]) return { sprites: compassSpriteCache[key], qR: qR };
    var sprites = buildPortalCompassSprites(hand, mode, pal, qR, isMobile, dpr);
    compassSpriteCache[key] = sprites;
    compassSpriteOrder.push(key);
    if (compassSpriteOrder.length > 10) {
      var oldest = compassSpriteOrder.shift();
      delete compassSpriteCache[oldest];
    }
    return { sprites: sprites, qR: qR };
  }


  var warmRadii = new Set();
  function idleSlice(fn) {
    if (window.requestIdleCallback) window.requestIdleCallback(fn, {timeout: 220});
    else window.setTimeout(fn, 28);
  }

  function prewarmCompass(baseR, isMobile) {
    var key = Math.round(baseR / 14) + ':' + isMobile + ':' + window.devicePixelRatio;
    if (warmRadii.has(key)) return;
    if (warmRadii.size > 2) warmRadii.clear();
    warmRadii.add(key);
    if (!isMobile && !trackCache) idleSlice(getTrack);
    var jobs = [['left','day'],['right','day'],['left','night'],['right','night']];
    function next() {
      if (!warmRadii.has(key)) return;
      if (document.hidden || ZQK.State.data.view !== 'portal') { warmRadii.delete(key); return; }
      var item = jobs.shift();
      getPortalCompassSprites(item[0], item[1], PALETTES[item[1]], baseR, isMobile);
      if (jobs.length) idleSlice(next);
    }
    idleSlice(next);
  }

  // 精准答刻：游标沿二十四等分前行，切换反向时直接沿原轨折返。
  function answerTicks(ctx, R, progress, pal, strength, phase) {
    var wave = Math.sin(progress * Math.PI);
    if (wave < 0.01) return;
    ctx.save();
    ctx.rotate(-Math.PI / 2 + (phase ? phase.rim : 0));
    ctx.strokeStyle = pal.isNight ? '#f1d8a3' : '#98512f';
    ctx.lineWidth = 1.2;
    for (var i=0; i<24; i++) {
      var ahead = Math.abs((phase ? 4 : progress * 23) - i);
      if (ahead < 4) {
        ctx.globalAlpha = strength * wave * (1 - ahead / 4);
        ctx.beginPath(); ctx.moveTo(R * 0.954, 0); ctx.lineTo(R * 1.01, 0); ctx.stroke();
      }
      ctx.rotate(Math.PI / 12);
    }
    ctx.restore();
  }

  function drawRimTransit(ctx, R, angle, pal, alpha) {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.rotate(angle);
    var track = R * 1.078;
    ctx.strokeStyle = 'rgba(' + pal.ringGold + ', 0.80)';
    ctx.lineWidth = 0.95;
    ctx.fillStyle = 'rgba(' + pal.ringCinnabar + ', 0.92)';
    for (var n = 0; n < 2; n++) {
      ctx.beginPath();
      ctx.arc(0, 0, track, -0.44, -0.023);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(track, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(Math.PI);
    }
    ctx.restore();
  }

  // 绘制单条 3D 进动浑天椭圆黄道轨道 + 滑行鎏金/朱砂星珠
  function drawArmillaryOrbit(ctx, rx, ry, tiltRad, orbAng, mainRgb, dotRgb, alpha, isNight) {
    ctx.save();
    ctx.rotate(tiltRad);

    // 后半弧（虚线纵深层次）
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.setLineDash([2.5, 5.5]);
    ctx.strokeStyle = 'rgba(' + mainRgb + ', ' + (alpha * 0.42).toFixed(3) + ')';
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.setLineDash([]);

    // 前半弧（实线微光）
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
    ctx.strokeStyle = 'rgba(' + mainRgb + ', ' + (alpha * 0.78).toFixed(3) + ')';
    ctx.lineWidth = 0.82;
    ctx.stroke();

    // 轨道上动态滑行的星珠与微星芒
    var bx = Math.cos(orbAng) * rx;
    var by = Math.sin(orbAng) * ry;
    var depthBoost = Math.sin(orbAng) >= 0 ? 1 : 0.55;
    if (isNight) {
      var bg = ctx.createRadialGradient(bx, by, 0, bx, by, 7.5 * depthBoost);
      bg.addColorStop(0, 'rgba(' + dotRgb + ', ' + (alpha * 0.85 * depthBoost).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(' + dotRgb + ', 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, 7.5 * depthBoost, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(' + dotRgb + ', ' + clamp(alpha * 1.15 * depthBoost, 0, 1).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(bx, by, 1.9 * depthBoost, 0, Math.PI * 2);
    ctx.fill();

    // 四向微十字星芒
    if (depthBoost > 0.8 && alpha > 0.35) {
      var arm = 5.2;
      ctx.strokeStyle = 'rgba(' + dotRgb + ', ' + (alpha * 0.7).toFixed(3) + ')';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(bx - arm, by);
      ctx.lineTo(bx + arm, by);
      ctx.moveTo(bx, by - arm);
      ctx.lineTo(bx, by + arm);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBehindHaloRing(ctx, hand, cx, cy, baseR, timeSec, pal, state, isMobile) {
    var isLeft = hand === 'left';
    var rs = ringState[hand];
    var hov = rs.hover;
    var collapse = rs.collapse;
    var isNight = pal.isNight;
    var mode = isNight ? 'night' : 'day';

    // 悬停优雅微张 1.045x，握拳瞬间向掌心坍缩聚能至 0.34x
    var scaleR = (1 + hov * 0.045) * lerp(1, 0.34, collapse);
    var R = baseR * scaleR;
    if (R < 18) return;

    var mainRgb = pal.ringGold;
    var accentRgb = isLeft ? pal.ringCyan : pal.ringCinnabar;
    var cinnRgb = pal.ringCinnabar;

    // 宽屏与手机沉浸横屏都使用字符罗盘手掌，保持「沉浸模式双手即 ASCII 罗盘」的一致语汇。
    var asciiPalms = state.view === 'portal' && ZQK.MobileAsciiCompass &&
      (state.viewport === 'wide' || (state.viewport === 'mobile' && state.mobileLandscape));
    if (asciiPalms) {
      var focusWeight = isLeft ? 1 - state.domainMorph : state.domainMorph;
      ctx.save();
      ctx.translate(cx, cy);
      ZQK.MobileAsciiCompass.palm(ctx, mode, dialData, hand, R, rs, 0.58 + focusWeight * 0.32 + hov * 0.18);
      drawRimTransit(ctx, R, rs.aArm * 1.1, pal, 0.86);
      ctx.restore();
      return;
    }
    var cached = getCompassSprites(hand, mode, pal, baseR, isMobile);
    var sprites = cached.sprites;
    var drawScale = R / cached.qR;
    var drawSize = sprites.size * drawScale;
    var halfDraw = drawSize * 0.5;

    ctx.save();
    ctx.translate(cx, cy);

    // 1. 深邃多层灵光底晕（夜观星辉深邃，昼览克制雅致）
    var auraR = R * (1.32 + hov * 0.14);
    var aura = ctx.createRadialGradient(0, 0, R * 0.08, 0, 0, auraR);
    var coreA = (isNight ? 0.20 : 0.11) + hov * (isNight ? 0.18 : 0.09) + collapse * 0.24;
    var midA = (isNight ? 0.09 : 0.05) + hov * (isNight ? 0.085 : 0.045);
    aura.addColorStop(0, 'rgba(' + mainRgb + ', ' + coreA.toFixed(3) + ')');
    aura.addColorStop(0.46, 'rgba(' + accentRgb + ', ' + midA.toFixed(3) + ')');
    aura.addColorStop(0.84, 'rgba(' + mainRgb + ', ' + (midA * 0.35).toFixed(3) + ')');
    aura.addColorStop(1, 'rgba(' + mainRgb + ', 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 4 块离屏 HiDPI 精密盘片反向差速咬合运转（稳锁 60fps）
    var baseVis = (isNight ? 0.62 : 0.58) + hov * 0.36 + collapse * 0.20;
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';

    var layers = [
      { img: sprites.outer, ang: rs.aOuter, alpha: clamp(baseVis * 0.96, 0, 1) },
      { img: sprites.subOuter, ang: rs.aOuter2, alpha: clamp(baseVis * 0.86, 0, 1) },
      { img: sprites.mid, ang: rs.aMid, alpha: clamp(baseVis * 0.94, 0, 1) },
      { img: sprites.inner, ang: rs.aInner, alpha: clamp(baseVis * 0.80, 0, 1) }
    ];
    for (var li = 0; li < layers.length; li++) {
      var ly = layers[li];
      ctx.save();
      ctx.globalAlpha = ly.alpha;
      ctx.rotate(ly.ang);
      ctx.drawImage(ly.img, -halfDraw, -halfDraw, drawSize, drawSize);
      ctx.restore();
    }

    // 3. 3D 进动浑天椭圆黄道轨道（双倾角立体交错 + 游走日/月星珠）
    var orbAlpha = (isNight ? 0.36 : 0.30) + hov * 0.52 + collapse * 0.28;
    var tiltBase = isLeft ? -0.34 : 0.34;
    var breatheTilt = Math.sin(timeSec * 0.28 + (isLeft ? 0 : 1.7)) * 0.08;
    drawArmillaryOrbit(
      ctx,
      R * 1.15,
      R * 0.34,
      tiltBase + breatheTilt,
      rs.aArm * 1.1,
      mainRgb,
      pal.ringIvory,
      orbAlpha,
      isNight
    );
    drawArmillaryOrbit(
      ctx,
      R * 1.10,
      R * 0.29,
      -tiltBase * 1.45 - breatheTilt * 0.7,
      -rs.aArm * 0.85 + 2.1,
      accentRgb,
      cinnRgb,
      orbAlpha * 0.92,
      isNight
    );

    // 4. 传统罗盘「天心十道」朱砂准星细丝（静止雅致隐现，悬停清晰觉醒）
    var crossAlpha = (isNight ? 0.22 : 0.20) + hov * (isNight ? 0.56 : 0.48) + collapse * 0.22;
    var cIn = R * 0.24;
    var cOut = R * 1.135;
    ctx.save();
    ctx.strokeStyle = 'rgba(' + cinnRgb + ', ' + clamp(crossAlpha, 0, 0.88).toFixed(3) + ')';
    ctx.lineWidth = 0.65 + hov * 0.25;
    ctx.beginPath();
    ctx.moveTo(0, -cOut); ctx.lineTo(0, -cIn);
    ctx.moveTo(0, cIn); ctx.lineTo(0, cOut);
    ctx.moveTo(-cOut, 0); ctx.lineTo(-cIn, 0);
    ctx.moveTo(cIn, 0); ctx.lineTo(cOut, 0);
    ctx.stroke();

    // 天心十道四端极细准星箭头
    ctx.fillStyle = 'rgba(' + cinnRgb + ', ' + clamp(crossAlpha * 1.25, 0, 0.96).toFixed(3) + ')';
    for (var ca4 = 0; ca4 < 4; ca4++) {
      ctx.save();
      ctx.rotate(ca4 * Math.PI * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -cOut - 5.5);
      ctx.lineTo(2.4, -cOut + 1.5);
      ctx.lineTo(-2.4, -cOut + 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 5. 悬停 / 聚能三重亮金流光彗尾（差速扫过内外主轨）
    if (hov > 0.02 || collapse > 0.05) {
      var sweepAlpha = clamp(hov * 0.92 + collapse * 0.78, 0, 1);
      var sweepSpecs = [
        { rad: R * 1.045, speed: isLeft ? 1.25 : -1.25, span: 0.56, rgb: mainRgb, lw: 1.55, phase: 0 },
        { rad: R * 0.798, speed: isLeft ? -1.65 : 1.65, span: 0.68, rgb: accentRgb, lw: 1.35, phase: 2.1 },
        { rad: R * 0.640, speed: isLeft ? 2.15 : -2.15, span: 0.52, rgb: cinnRgb, lw: 1.25, phase: 4.2 }
      ];
      ctx.save();
      ctx.lineCap = 'round';
      for (var sw = 0; sw < sweepSpecs.length; sw++) {
        var sp = sweepSpecs[sw];
        for (var dup = 0; dup < 2; dup++) {
          var aStart = sp.phase + dup * Math.PI + timeSec * sp.speed;
          ctx.beginPath();
          ctx.arc(0, 0, sp.rad, aStart, aStart + sp.span);
          ctx.strokeStyle = 'rgba(' + sp.rgb + ', ' + (sweepAlpha * 0.82).toFixed(3) + ')';
          ctx.lineWidth = sp.lw;
          ctx.stroke();

          var ex = Math.cos(aStart + sp.span) * sp.rad;
          var ey = Math.sin(aStart + sp.span) * sp.rad;
          ctx.beginPath();
          ctx.arc(ex, ey, 2.0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + pal.ringIvory + ', ' + sweepAlpha.toFixed(3) + ')';
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 6. 悬停环周浮现朱砂方印 + 精密折线引导 + 动态周天经纬读数（始终正立清晰，失焦迅速清零无残影）
    var hz = state.hoverZone && state.hoverZone.hand === hand ? state.hoverZone : null;
    var badgeAlpha = smoothstep(0.16, 0.72, hov) * (1 - smoothstep(0.15, 0.45, collapse));
    if (badgeAlpha > 0.01 && !isMobile) {
      var sealAng = isLeft ? -Math.PI * 0.74 : -Math.PI * 0.26;
      var sx2 = Math.cos(sealAng) * (R * 1.13);
      var sy2 = Math.sin(sealAng) * (R * 1.13);
      drawCinnabarSealDot(ctx, sx2, sy2, 10.5, isLeft ? '乾' : '策', badgeAlpha * 0.95, pal);

      // 细金折线引出双行玄仪铭牌（主铭 + 实时周天度数）
      var dirX = isLeft ? -1 : 1;
      var kneeX = sx2 + dirX * 14;
      var kneeY = sy2 - 12;
      var endX = kneeX + dirX * 82;
      ctx.save();
      ctx.globalAlpha = badgeAlpha * 0.90;
      ctx.strokeStyle = 'rgba(' + mainRgb + ', 0.62)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(sx2 + dirX * 8, sy2 - 4);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(endX, kneeY);
      ctx.stroke();

      ctx.font = '500 11.5px ' + FONT_XIAOWEI;
      ctx.textAlign = isLeft ? 'right' : 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = isNight ? '#F2DCAA' : '#1A3E55';
      var activeLabel = hz ? hz.label : (isLeft ? '廿八宿 · 三合天机盘' : '经纬仪 · 唯物辩证盘');
      ctx.fillText(activeLabel, kneeX + dirX * 4, kneeY - 4);

      // 实时周天度数副铭文
      var degVal = (((rs.aOuter * 180 / Math.PI) % 360) + 360) % 360;
      var mIdx = Math.floor((degVal / 360) * 28) % 28;
      var sIdx = Math.floor((degVal / 360) * 24) % 24;
      var subText = isLeft
        ? ('周天 ' + degVal.toFixed(1) + '° · ' + RING_MANSIONS_28[mIdx] + '宿 · ' + RING_MOUNTAINS_24[sIdx] + '山')
        : ('经纬 ' + degVal.toFixed(1) + '° · ' + RING_STRAT_24[sIdx] + '策 · 十纲');
      ctx.font = '400 9.5px ' + FONT_UI;
      ctx.textBaseline = 'top';
      ctx.fillStyle = isNight ? 'rgba(' + accentRgb + ', 0.90)' : 'rgba(' + accentRgb + ', 0.84)';
      ctx.fillText(subText, kneeX + dirX * 4, kneeY + 4);
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // Layer 2：2K 超清双通道工笔手渲染与缓存引擎（体量剪影 + 刀刻极细线条 + 鎏金轮廓光）
  // =========================================================================
  // 静态 2K 缓存（按 colorMode + hand 缓存，静止/悬停 100% 零重算、60fps）
  var staticCache = {};
  // 离屏工作缓冲（仅在握拳动画播放时复用）
  var seqBuf = null;
  var seqCtx = null;
  var inkTintBuf = null;
  var inkTintCtx = null;
  var rimTintBuf = null;
  var rimTintCtx = null;
  var rimTintKey = '';
  var lastCachedMode = '';

  function releaseCanvas(c) {
    if (c) {
      c.width = 0;
      c.height = 0;
    }
  }

  function clearHandCaches() {
    var keys = Object.keys(staticCache);
    for (var i = 0; i < keys.length; i++) {
      var entry = staticCache[keys[i]];
      if (entry && entry.canvas) releaseCanvas(entry.canvas);
    }
    staticCache = {};
    releaseCanvas(seqBuf);
    seqBuf = null;
    seqCtx = null;
    releaseCanvas(inkTintBuf);
    inkTintBuf = null;
    inkTintCtx = null;
    releaseCanvas(rimTintBuf);
    rimTintBuf = null;
    rimTintCtx = null;
    rimTintKey = '';
  }

  // iOS WKWebView 切后台或热更恢复时可能回收离屏 GPU Canvas 导致全透明，回前台立即重建
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') clearHandCaches();
    });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pageshow', function (e) {
      if (e && e.persisted) clearHandCaches();
    });
  }

  function ensureCanvas(w, h, existing) {
    var c = existing || document.createElement('canvas');
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    return c;
  }

  function composeDualChannelHand(targetCtx, W, H, maskImg, inkImg, hand, pal, clench) {
    var isLeft = hand === 'left';
    var isNight = pal.isNight;

    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.globalAlpha = 1;
    targetCtx.clearRect(0, 0, W, H);
    targetCtx.imageSmoothingEnabled = true;
    if (targetCtx.imageSmoothingQuality) targetCtx.imageSmoothingQuality = 'high';

    // 右手在逻辑画布上水平镜像（与左手 100% 严格对称）
    if (!isLeft) {
      targetCtx.translate(W, 0);
      targetCtx.scale(-1, 1);
    }

    // Step 1: 绘制闭合体量剪影底，完美遮挡背后旋转星环，并赋予高级玉墨/宣纸体积明暗
    if (isImgReady(maskImg)) {
      targetCtx.drawImage(maskImg, 0, 0, W, H);

      targetCtx.save();
      targetCtx.globalCompositeOperation = 'source-atop';

      // 主体垂直玄玉 / 宣纸微渐变
      var bodyGrad = targetCtx.createLinearGradient(0, H * 0.08, 0, H);
      bodyGrad.addColorStop(0, pal.bodyTop);
      bodyGrad.addColorStop(0.55, pal.bodyMid);
      bodyGrad.addColorStop(1, pal.bodyBot);
      targetCtx.fillStyle = bodyGrad;
      targetCtx.fillRect(0, 0, W, H);

      // 圆柱侧光塑形（塑造高级雕塑/工笔立体层次）
      var sideGrad = targetCtx.createLinearGradient(W * 0.16, H * 0.15, W * 0.84, H * 0.88);
      if (isNight) {
        sideGrad.addColorStop(0, 'rgba(240, 224, 190, 0.095)');
        sideGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
        sideGrad.addColorStop(0.85, 'rgba(3, 4, 8, 0.34)');
        sideGrad.addColorStop(1, 'rgba(2, 3, 6, 0.48)');
      } else {
        sideGrad.addColorStop(0, 'rgba(255, 254, 248, 0.35)');
        sideGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0)');
        sideGrad.addColorStop(0.82, 'rgba(38, 42, 46, 0.09)');
        sideGrad.addColorStop(1, 'rgba(26, 30, 34, 0.15)');
      }
      targetCtx.fillStyle = sideGrad;
      targetCtx.fillRect(0, 0, W, H);

      // 掌心微凹暗部
      var px = (GEOM.left.palm[0] / IMG_W) * W;
      var py = ((GEOM.left.palm[1] + 12) / IMG_H) * H;
      var aoR = (210 / IMG_W) * W;
      var palmAo = targetCtx.createRadialGradient(px, py, aoR * 0.06, px, py, aoR);
      var aoA = (isNight ? 0.28 : 0.095) + clench * (isNight ? 0.24 : 0.15);
      palmAo.addColorStop(0, isNight ? 'rgba(2, 3, 7, ' + aoA.toFixed(3) + ')' : 'rgba(38, 30, 20, ' + aoA.toFixed(3) + ')');
      palmAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      targetCtx.fillStyle = palmAo;
      targetCtx.fillRect(0, 0, W, H);

      // 指节与大鱼际受光体积高光（塑造工笔玉雕立体感）
      var specX = (340 / IMG_W) * W;
      var specY = (375 / IMG_H) * H;
      var specR = (260 / IMG_W) * W;
      var ridgeSpec = targetCtx.createRadialGradient(specX, specY, specR * 0.05, specX, specY, specR);
      if (isNight) {
        ridgeSpec.addColorStop(0, isLeft ? 'rgba(244, 224, 178, 0.115)' : 'rgba(248, 214, 188, 0.11)');
        ridgeSpec.addColorStop(0.55, 'rgba(255, 245, 220, 0.03)');
        ridgeSpec.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        ridgeSpec.addColorStop(0, 'rgba(255, 254, 248, 0.42)');
        ridgeSpec.addColorStop(0.58, 'rgba(255, 252, 240, 0.12)');
        ridgeSpec.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      targetCtx.fillStyle = ridgeSpec;
      targetCtx.fillRect(0, 0, W, H);

      // 细腻宣纸 / 玄玉微肌理（程序化微粒，零额外大图开销）
      var grainPat = getHandGrainPattern(targetCtx, isNight);
      if (grainPat) {
        targetCtx.save();
        targetCtx.globalAlpha = isNight ? 0.055 : 0.075;
        targetCtx.fillStyle = grainPat;
        targetCtx.fillRect(0, 0, W, H);
        targetCtx.restore();
      }

      // 袖口下方微妙暗层
      var cuffGrad = targetCtx.createLinearGradient(0, H * 0.65, 0, H * 0.95);
      cuffGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      cuffGrad.addColorStop(0.55, isNight ? 'rgba(4, 6, 12, 0.34)' : 'rgba(28, 34, 42, 0.09)');
      cuffGrad.addColorStop(1, isNight ? 'rgba(4, 6, 12, 0.20)' : 'rgba(28, 34, 42, 0.045)');
      targetCtx.fillStyle = cuffGrad;
      targetCtx.fillRect(0, H * 0.65, W, H * 0.35);

      targetCtx.restore();
    }

    // Step 2: 对超清极细线稿着色后精准叠加（夜观：鎏金象牙白描金工笔；昼览：青金黛墨/焦墨）
    if (isImgReady(inkImg)) {
      inkTintBuf = ensureCanvas(W, H, inkTintBuf);
      inkTintCtx = inkTintBuf.getContext('2d');
      if (!inkTintCtx) {
        targetCtx.save();
        targetCtx.globalAlpha = isNight ? 0.98 : 0.96;
        targetCtx.drawImage(inkImg, 0, 0, W, H);
        targetCtx.restore();
      } else {
        inkTintCtx.setTransform(1, 0, 0, 1, 0, 0);
        inkTintCtx.globalCompositeOperation = 'source-over';
        inkTintCtx.globalAlpha = 1;
        inkTintCtx.clearRect(0, 0, W, H);
        inkTintCtx.drawImage(inkImg, 0, 0, W, H);

        inkTintCtx.globalCompositeOperation = 'source-in';
        var inkGrad = inkTintCtx.createLinearGradient(0, H * 0.08, 0, H * 0.96);
        if (isNight) {
          if (isLeft) {
            inkGrad.addColorStop(0, '#FDF5DF');
            inkGrad.addColorStop(0.40, '#EED69E');
            inkGrad.addColorStop(0.74, '#CFA862');
            inkGrad.addColorStop(1, '#9E8558');
          } else {
            inkGrad.addColorStop(0, '#FEF5E2');
            inkGrad.addColorStop(0.40, '#F0D7A2');
            inkGrad.addColorStop(0.74, '#D29F68');
            inkGrad.addColorStop(1, '#A27D5A');
          }
        } else {
          if (isLeft) {
            inkGrad.addColorStop(0, '#123146');
            inkGrad.addColorStop(0.55, '#1B445E');
            inkGrad.addColorStop(1, '#284E66');
          } else {
            inkGrad.addColorStop(0, '#171411');
            inkGrad.addColorStop(0.55, '#241F1B');
            inkGrad.addColorStop(1, '#342C26');
          }
        }
        inkTintCtx.fillStyle = inkGrad;
        inkTintCtx.fillRect(0, 0, W, H);
        inkTintCtx.globalCompositeOperation = 'source-over';

        // 刀刻锐利主线叠加 + 极微描金/墨心加强
        targetCtx.save();
        targetCtx.globalAlpha = isNight ? 1 : 0.98;
        targetCtx.drawImage(inkTintBuf, 0, 0, W, H);
        targetCtx.globalAlpha = isNight ? 0.24 : 0.16;
        targetCtx.drawImage(inkTintBuf, 0, 0, W, H);
        targetCtx.restore();
      }
    }

    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
  }

  var grainCache = { day: null, night: null };
  function getHandGrainPattern(ctx, isNight) {
    var key = isNight ? 'night' : 'day';
    if (!grainCache[key]) {
      var gc = document.createElement('canvas');
      gc.width = 96;
      gc.height = 96;
      var gctx = gc.getContext('2d');
      if (gctx) {
        var imgData = gctx.createImageData(96, 96);
        var d = imgData.data;
        var seed = isNight ? 1337 : 4219;
        for (var i = 0; i < d.length; i += 4) {
          seed = (seed * 1664525 + 1013904223) >>> 0;
          var v = (seed >>> 24) & 255;
          var tone = isNight ? (190 + (v % 65)) : (90 + (v % 90));
          d[i] = tone;
          d[i + 1] = Math.max(0, tone - 6);
          d[i + 2] = Math.max(0, tone - 16);
          d[i + 3] = v > 150 ? 110 : 35;
        }
        gctx.putImageData(imgData, 0, 0);
        // 极细宣纸横纤维
        gctx.strokeStyle = isNight ? 'rgba(240, 224, 188, 0.24)' : 'rgba(130, 108, 76, 0.26)';
        gctx.lineWidth = 0.6;
        for (var y = 6; y < 96; y += 16) {
          gctx.beginPath();
          gctx.moveTo(0, y);
          gctx.lineTo(96, y + 1);
          gctx.stroke();
        }
        grainCache[key] = gc;
      }
    }
    return grainCache[key] ? ctx.createPattern(grainCache[key], 'repeat') : null;
  }

  function getStatic2KHand(hand, mode, pal, isMobileHand) {
    if (lastCachedMode && lastCachedMode !== mode) {
      clearHandCaches();
    }
    lastCachedMode = mode;

    var inkImg = HD_ASSETS.openInk;
    var maskImg = HD_ASSETS.openMask;
    var ready2K = isImgReady(inkImg) && isImgReady(maskImg);
    var tier = isMobileHand ? '1.5k' : '2k';
    var key = mode + ':' + hand + ':' + (ready2K ? tier : 'fb');

    if (staticCache[key]) return staticCache[key];

    if (ready2K) {
      // 移动端 1.5K (1260x1980) 兼顾视网膜锐度与 WKWebView 显存安全；桌面端完整 2K (1680x2640)
      var W = isMobileHand ? Math.round(IMG_W * 1.5) : inkImg.naturalWidth;
      var H = isMobileHand ? Math.round(IMG_H * 1.5) : inkImg.naturalHeight;
      var c = ensureCanvas(W, H, null);
      var cCtx = c.getContext('2d');
      if (cCtx) {
        composeDualChannelHand(cCtx, W, H, maskImg, inkImg, hand, pal, 0);
        staticCache[key] = { canvas: c, maskImg: maskImg, is2K: true };
        return staticCache[key];
      }
    }

    // 兜底：若 2K 资产尚在网络加载中，用原始高锐度 v1-left-open.png 临时渲染，不缓存以便 2K 就绪即刻升级
    if (isImgReady(HD_ASSETS.fallbackOpen)) {
      var fb = ensureCanvas(IMG_W, IMG_H, null);
      var fbCtx = fb.getContext('2d');
      if (fbCtx) {
        composeDualChannelHand(fbCtx, IMG_W, IMG_H, null, HD_ASSETS.fallbackOpen, hand, pal, 0);
        return { canvas: fb, maskImg: null, is2K: false };
      }
    }
    return null;
  }

  function drawHandGraphic(ctx, hand, clench, mode, pal, hoverVal, screenScale, isMobileHand) {
    var isLeft = hand === 'left';
    var c = clamp(clench, 0, 1);
    var k = screenScale || 0.5;
    var canvasToDraw = null;
    var maskForRim = null;
    var seqIdx = 0;

    if (c <= 0.001) {
      // 静止与悬停态：锁死静态缓存，零切帧、零跳变、刀刻锐利
      var entry = getStatic2KHand(hand, mode, pal, isMobileHand);
      if (entry) {
        canvasToDraw = entry.canvas;
        maskForRim = entry.maskImg;
      }
      seqIdx = 0;
    } else {
      // 握拳动画态：优先当前帧，未解码时取最近已解码帧（严禁跳回张开帧导致抽搐闪烁）
      seqIdx = Math.round(c * (SEQ_COUNT - 1));
      ensureSeqFrame(seqIdx);
      ensureSeqFrame(seqIdx + 1);
      ensureSeqFrame(seqIdx + 2);
      var readyIdx = findNearestReadySeq(seqIdx);
      if (readyIdx >= 0) {
        var sInk = HD_ASSETS.seqInk[readyIdx];
        var sMask = HD_ASSETS.seqMask[readyIdx];
        var sw = isMobileHand ? Math.round(IMG_W * 1.25) : sInk.naturalWidth;
        var sh = isMobileHand ? Math.round(IMG_H * 1.25) : sInk.naturalHeight;
        seqBuf = ensureCanvas(sw, sh, seqBuf);
        seqCtx = seqBuf.getContext('2d');
        if (seqCtx) {
          composeDualChannelHand(seqCtx, sw, sh, sMask, sInk, hand, pal, c);
          canvasToDraw = seqBuf;
          maskForRim = sMask;
        }
      }
      if (!canvasToDraw) {
        var fbEntry = getStatic2KHand(hand, mode, pal, isMobileHand);
        if (fbEntry) {
          canvasToDraw = fbEntry.canvas;
          maskForRim = fbEntry.maskImg;
        }
      }
    }

    if (!canvasToDraw) return 0;

    // 1. 悬停外沿鎏金轮廓光（桌面端开启；移动端无悬停且省去离屏 shadowBlur）
    if (!isMobileHand && hoverVal > 0.015 && isImgReady(maskForRim)) {
      var rw = Math.round(IMG_W * 0.5);
      var rh = Math.round(IMG_H * 0.5);
      var rKey = mode + ':' + (c <= 0.001 ? 'open' : seqIdx);
      if (rimTintKey !== rKey || !rimTintBuf) {
        rimTintBuf = ensureCanvas(rw, rh, rimTintBuf);
        rimTintCtx = rimTintBuf.getContext('2d');
        rimTintCtx.setTransform(1, 0, 0, 1, 0, 0);
        rimTintCtx.globalCompositeOperation = 'source-over';
        rimTintCtx.clearRect(0, 0, rw, rh);
        rimTintCtx.drawImage(maskForRim, 0, 0, rw, rh);
        rimTintCtx.globalCompositeOperation = 'source-in';
        rimTintCtx.fillStyle = pal.bodyMid;
        rimTintCtx.fillRect(0, 0, rw, rh);
        rimTintCtx.globalCompositeOperation = 'source-over';
        rimTintKey = rKey;
      }
      ctx.save();
      ctx.globalAlpha = hoverVal * (pal.isNight ? 0.88 : 0.62);
      ctx.shadowColor = isLeft ? pal.rimLeft : pal.rimRight;
      ctx.shadowBlur = Math.max(10, 26 * k);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
      if (!isLeft) {
        ctx.translate(IMG_W, 0);
        ctx.scale(-1, 1);
      }
      // 微内缩 2px 绘制着色剪影：本体完全藏于主手稿实心内，仅投射纯净柔和鎏金外轮廓光
      ctx.drawImage(rimTintBuf, 2, 2, IMG_W - 4, IMG_H - 4);
      ctx.restore();
    }

    // 2. 单次 100% 锐利主手稿绘制（移动端跳过重型 CoreGraphics shadowBlur 显著提升帧率）
    ctx.save();
    if (!isMobileHand) {
      ctx.shadowColor = pal.isNight ? 'rgba(0, 0, 0, 0.64)' : 'rgba(28, 25, 20, 0.18)';
      ctx.shadowBlur = Math.max(8, (pal.isNight ? 24 : 16) * k);
      ctx.shadowOffsetX = (isLeft ? 7 : -7) * k;
      ctx.shadowOffsetY = (14 * (1 - c * 0.25)) * k;
    }
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvasToDraw, 0, 0, IMG_W, IMG_H);
    ctx.restore();

    // 返回映射到 0..50 的逻辑帧号（供光流文字追踪平滑同步）
    return Math.round(c * 50);
  }

  // =========================================================================
  // Layer 3：掌面文化符号（小六壬六宫 + 后天八卦 + 五指五论 + 实事求是）
  // =========================================================================
  var xlrCache = null;
  var xlrStamp = -1;
  function getXlr(now) {
    var minute = Math.floor(now / 60000);
    if (!xlrCache || minute !== xlrStamp) {
      xlrStamp = minute;
      xlrCache = ZQK.QiMen && ZQK.QiMen.divinateXiaoLiuRen ? ZQK.QiMen.divinateXiaoLiuRen('time') : null;
    }
    return xlrCache;
  }

  function palaceIndexOf(fingerId) {
    for (var i = 0; i < PALACES.length; i++) if (PALACES[i].fingerId === fingerId) return i;
    return 0;
  }

  var LOOP_SEC = 9;
  function jueTimeline(seq, t) {
    var cursor = 0.5;
    var pos = seq[0];
    var reached = [];
    for (var k = 1; k < seq.length; k++) {
      var steps = (seq[k] - seq[k - 1] + 6) % 6;
      var travel = steps * 0.32 + 0.25;
      if (t < cursor) break;
      if (t < cursor + travel) {
        var e = smoothstep(0, 1, (t - cursor) / travel);
        pos = seq[k - 1] + steps * e;
        break;
      }
      pos = seq[k - 1] + steps;
      reached.push(k);
      cursor += travel + 0.7;
    }
    return { pos: pos, reached: reached };
  }

  function drawAlongFinger(ctx, side, trackFrame, f, text, along, size, font, color, hover, glowRgb, brushLine, pal) {
    var w = warpAlong(side, trackFrame, f, along);
    var sc = 1 + hover * 0.16;
    ctx.save();
    ctx.translate(w.x, w.y - hover * 4);
    ctx.rotate(w.angle);
    ctx.scale(sc, sc * w.sy);

    if (hover > 0.02) {
      var gr = size * 1.4;
      var g = ctx.createRadialGradient(0, 0, 2, 0, 0, gr);
      g.addColorStop(0, 'rgba(' + glowRgb + ', ' + (pal.isNight ? 0.38 : 0.26) + ')');
      g.addColorStop(1, 'rgba(' + glowRgb + ', 0)');
      ctx.save();
      ctx.globalAlpha *= hover;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (brushLine) {
        var halfH = text.length * size * 0.52 * hover;
        ctx.save();
        ctx.strokeStyle = pal.cinnabar;
        ctx.globalAlpha *= hover * 0.85;
        ctx.lineWidth = 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(size * 0.62, -halfH);
        ctx.lineTo(size * 0.62, halfH);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.font = size + 'px ' + font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (pal.isNight) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 4;
    }
    ctx.fillStyle = color;
    var n = text.length;
    for (var i = 0; i < n; i++) {
      ctx.fillText(text.charAt(i), 0, (i - (n - 1) / 2) * size * 1.02);
    }
    ctx.restore();
  }

  function drawLeftSkinInk(ctx, trackFrame, clench, timeSec, now, isMobile, hoveredId, registerZone, pal) {
    var palmAlpha = 1 - smoothstep(20, 32, trackFrame);
    var fingerAlpha = 1 - smoothstep(12, 23, trackFrame);
    if (palmAlpha <= 0.01) return null;

    var fs = GEOM.left.fingers;
    var xlr = getXlr(now);
    var seq = [0, 0, 0, 0];
    if (xlr) seq = [0].concat(xlr.steps.map(function (s) { return palaceIndexOf(s.god.fingerId); }));
    var t = timeSec % LOOP_SEC;
    var tl = jueTimeline(seq, t);
    var loopFade = smoothstep(0, 0.4, t) * (1 - smoothstep(LOOP_SEC - 0.6, LOOP_SEC, t));

    ctx.save();
    ctx.globalAlpha = palmAlpha;

    // 1. 明堂中宫细金旋转环（点击直达紫微总台）
    var c = warpPt('left', trackFrame, GEOM.left.palm[0] + 4, GEOM.left.palm[1] + 2);
    var hCenter = hVal('left:mingtang');
    if (clench < 0.08) {
      registerZone('left:mingtang', 'left', '明堂中宫', '紫微排盘总台 · 十二宫全景', { view: 'qimen', tab: 'ziwei' }, c[0], c[1], 30);
    }
    ctx.save();
    ctx.translate(c[0], c[1]);
    ctx.rotate(timeSec * (0.30 + hCenter * 1.4));
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 23 + hCenter * 4, 0, Math.PI * 2);
    ctx.strokeStyle = hCenter > 0.2 ? pal.cinnabar : 'rgba(' + pal.goldRgb + ', ' + (pal.isNight ? 0.68 : 0.56) + ')';
    ctx.lineWidth = 1.4 + hCenter * 0.6;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, 2.8 + hCenter * 1.2, 0, Math.PI * 2);
    ctx.fillStyle = hCenter > 0.2 ? pal.cinnabar : 'rgba(' + pal.goldRgb + ', 0.85)';
    ctx.fill();
    ctx.restore();

    // 2. 掌面后天八卦
    for (var bi = 0; bi < BAGUA_PALM.length; bi++) {
      var g = BAGUA_PALM[bi];
      var wp = warpPt('left', trackFrame, g.p[0], g.p[1]);
      var hb = hVal(g.id);
      if (clench < 0.08) registerZone(g.id, 'left', g.name, g.hint, g.route, wp[0], wp[1] + 4, 32);

      ctx.save();
      ctx.translate(wp[0], wp[1] - hb * 3);
      var bsc = 1 + hb * 0.18;
      ctx.scale(bsc, bsc);

      if (hb > 0.02) {
        ctx.save();
        ctx.rotate(timeSec * 1.4);
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 3, 25 + hb * 4, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + pal.goldRgb + ', ' + (hb * 0.88) + ')';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      var breathe = (pal.isNight ? 0.78 : 0.68) + 0.16 * Math.sin(timeSec * 1.3 + bi * 0.8);
      ctx.fillStyle = hb > 0.2 ? pal.cinnabar : 'rgba(' + pal.goldRgb + ', ' + breathe + ')';
      drawTrigramCentered(ctx, g.lines, 0, isMobile ? 0 : -7, 25);
      if (!isMobile) {
        ctx.font = '20px ' + FONT_XIAOWEI;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = hb > 0.2 ? pal.cinnabar : pal.textLeftSub;
        ctx.fillText(g.name, 0, 19);
      }
      ctx.restore();
    }

    // 3. 小六壬六宫指节文字与节点
    var nodes = [];
    var hoveredPalaceIdx = -1;
    if (fingerAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = fingerAlpha;
      for (var i = 0; i < PALACES.length; i++) {
        var pl = PALACES[i];
        var f = fs[pl.finger];
        var rawNd = fingerPos(f, pl.node, 0);
        var nd = warpPt('left', trackFrame, rawNd[0], rawNd[1]);
        var lp = warpAlong('left', trackFrame, f, pl.label);
        nodes.push(nd);
        var hp = hVal(pl.id);
        if (pl.id === hoveredId) hoveredPalaceIdx = i;
        if (clench < 0.08) registerZone(pl.id, 'left', pl.name, pl.hint, pl.route, lp.x, lp.y, 42);

        var isLit = tl.reached.indexOf(3) >= 0 && seq[3] === i;
        var col = hp > 0.15 || isLit ? pal.cinnabar : pal.textLeft;
        drawAlongFinger(ctx, 'left', trackFrame, f, pl.name, pl.label, 29, FONT_MASHAN, col, hp, pal.goldRgb, false, pal);
      }

      // 六宫掐诀细虚线
      ctx.beginPath();
      for (var ni = 0; ni <= nodes.length; ni++) {
        var nn = nodes[ni % nodes.length];
        if (ni === 0) ctx.moveTo(nn[0], nn[1]);
        else ctx.lineTo(nn[0], nn[1]);
      }
      ctx.setLineDash([5, 7]);
      ctx.strokeStyle = 'rgba(' + pal.goldRgb + ', ' + (pal.isNight ? 0.52 : 0.44) + ')';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);

      var marks = ['', '初', '中', '终'];
      for (var j = 0; j < nodes.length; j++) {
        var hp2 = hVal(PALACES[j].id);
        var mark = '';
        for (var r = 0; r < tl.reached.length; r++) {
          if (seq[tl.reached[r]] === j) mark = marks[tl.reached[r]];
        }
        var pt = nodes[j];
        if (hp2 > 0.02) {
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 13 + hp2 * 9, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(' + pal.cinnabarRgb + ', ' + (hp2 * 0.72) + ')';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], mark ? 13.5 : 7.5 + hp2 * 2.5, 0, Math.PI * 2);
        if (mark) {
          var litMark = mark === '终' || hp2 > 0.2;
          ctx.strokeStyle = litMark ? pal.cinnabar : pal.textLeftSub;
          ctx.lineWidth = 1.8;
          ctx.globalAlpha = fingerAlpha * (0.45 + 0.55 * loopFade);
          ctx.stroke();
          ctx.font = '18px ' + FONT_XIAOWEI;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = litMark ? pal.cinnabar : pal.textLeft;
          ctx.fillText(mark, pt[0], pt[1] + 0.5);
          ctx.globalAlpha = fingerAlpha;
        } else {
          ctx.strokeStyle = hp2 > 0.2 ? pal.cinnabar : 'rgba(' + pal.goldRgb + ', 0.78)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(pt[0], pt[1], 2.2, 0, Math.PI * 2);
          ctx.fillStyle = hp2 > 0.2 ? pal.cinnabar : 'rgba(' + pal.goldRgb + ', 0.85)';
          ctx.fill();
        }
      }
      ctx.restore();
    }

    ctx.restore();
    return {
      nodes: nodes,
      hoveredPalaceIdx: hoveredPalaceIdx,
      tl: tl,
      loopFade: loopFade,
      alpha: fingerAlpha
    };
  }

  function drawLeftAirOverlay(ctx, trackFrame, meta, pal) {
    if (!meta || !meta.nodes || !meta.nodes.length || meta.alpha <= 0.01) return;
    var fs = GEOM.left.fingers;
    var nodes = meta.nodes;
    var hoveredPalaceIdx = meta.hoveredPalaceIdx;
    var gx, gy, threadAlpha;
    if (hoveredPalaceIdx >= 0) {
      gx = nodes[hoveredPalaceIdx][0];
      gy = nodes[hoveredPalaceIdx][1];
      threadAlpha = meta.alpha * 0.94;
    } else {
      var k0 = Math.floor(meta.tl.pos) % 6;
      var k1 = (k0 + 1) % 6;
      var fr = meta.tl.pos - Math.floor(meta.tl.pos);
      gx = lerp(nodes[k0][0], nodes[k1][0], fr);
      gy = lerp(nodes[k0][1], nodes[k1][1], fr);
      threadAlpha = meta.alpha * meta.loopFade * 0.86;
    }

    var rawThumb = fingerPos(fs.thumb, 0.92, 0);
    var thumbTip = warpPt('left', trackFrame, rawThumb[0], rawThumb[1]);
    ctx.save();
    ctx.globalAlpha = threadAlpha;
    ctx.beginPath();
    ctx.moveTo(thumbTip[0], thumbTip[1]);
    ctx.quadraticCurveTo((thumbTip[0] + gx) / 2 + 28, Math.min(thumbTip[1], gy) - 36, gx, gy);
    ctx.setLineDash(hoveredPalaceIdx >= 0 ? [4, 4] : [2, 5]);
    ctx.strokeStyle = hoveredPalaceIdx >= 0 ? pal.cinnabar : 'rgba(' + pal.goldRgb + ', 0.82)';
    ctx.lineWidth = hoveredPalaceIdx >= 0 ? 2.1 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    var glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, 22);
    glow.addColorStop(0, 'rgba(' + pal.goldRgb + ', 0.88)');
    glow.addColorStop(0.45, 'rgba(' + pal.goldRgb + ', 0.36)');
    glow.addColorStop(1, 'rgba(' + pal.goldRgb + ', 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(gx, gy, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(thumbTip[0], thumbTip[1], 3.8, 0, Math.PI * 2);
    ctx.fillStyle = hoveredPalaceIdx >= 0 ? pal.cinnabar : pal.gold;
    ctx.fill();
    ctx.restore();
  }

  function brushStroke(ctx, x1, y1, x2, y2, w) {
    var dx = x2 - x1, dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    var nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(x1 + dx * 0.25 + nx * w, y1 + dy * 0.25 + ny * w, x1 + dx * 0.6 + nx * w * 0.7, y1 + dy * 0.6 + ny * w * 0.7);
    ctx.quadraticCurveTo(x2 - dx * 0.05 + nx * w * 0.3, y2 - dy * 0.05 + ny * w * 0.3, x2, y2);
    ctx.quadraticCurveTo(x1 + dx * 0.5 - nx * w * 0.35, y1 + dy * 0.5 - ny * w * 0.35, x1, y1);
    ctx.closePath();
    ctx.fill();
  }

  function drawStar(ctx, cx, cy, r) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rr = i % 2 === 0 ? r : r * 0.42;
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var x = cx + Math.cos(ang) * rr;
      var y = cy + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  function drawRightSkinInk(ctx, trackFrame, clench, timeSec, registerZone, pal) {
    var palmAlpha = 1 - smoothstep(20, 32, trackFrame);
    var fingerAlpha = 1 - smoothstep(12, 23, trackFrame);
    if (palmAlpha <= 0.01) return;
    var fs = GEOM.right.fingers;

    ctx.save();

    var anyFingerHover = 0;
    if (fingerAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = fingerAlpha;
      for (var i = 0; i < RIGHT_FINGERS.length; i++) {
        var rf = RIGHT_FINGERS[i];
        var f = fs[rf.key];
        var along = rf.key === 'thumb' ? 0.50 : 0.48;
        var w = warpAlong('right', trackFrame, f, along);
        var hr = hVal(rf.id);
        if (hr > anyFingerHover) anyFingerHover = hr;
        if (clench < 0.08) registerZone(rf.id, 'right', rf.name, rf.hint, rf.route, w.x, w.y, 46);

        var col = hr > 0.15 ? pal.cinnabar : pal.textRight;
        drawAlongFinger(ctx, 'right', trackFrame, f, rf.name, along, 34, FONT_ZHIMANG, col, hr, pal.cinnabarRgb, true, pal);

        // 指尖朱笔点圈
        var rawTip = fingerPos(f, 0.89, 0);
        var tip = warpPt('right', trackFrame, rawTip[0], rawTip[1]);
        ctx.beginPath();
        ctx.arc(tip[0], tip[1], 6.8 + hr * 2.5, w.angle + 0.4, w.angle + 0.4 + Math.PI * 1.72);
        ctx.strokeStyle = 'rgba(' + pal.cinnabarRgb + ', ' + (0.76 + hr * 0.24) + ')';
        ctx.lineWidth = 2.0 + hr * 0.9;
        ctx.lineCap = 'round';
        ctx.stroke();

        if (hr > 0.02) {
          ctx.beginPath();
          ctx.arc(tip[0], tip[1], 12 + hr * 5, w.angle + 0.2, w.angle + 0.2 + Math.PI * 1.6 * hr);
          ctx.strokeStyle = 'rgba(' + pal.cinnabarRgb + ', ' + (hr * 0.52) + ')';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    ctx.globalAlpha = palmAlpha;

    // 2. 指根朱笔连弧
    var hPiano = hVal(RIGHT_PALM_ZONES.piano.id);
    var arcBoost = Math.max(hPiano, anyFingerHover * 0.65);
    var keys = ['little', 'ring', 'middle', 'index'];
    var basePts = [];
    for (var ki = 0; ki < keys.length; ki++) {
      var rb = fs[keys[ki]].b;
      var wb = warpPt('right', trackFrame, rb[0], rb[1] + 16);
      basePts.push([wb[0], wb[1] - Math.sin(timeSec * 6 + ki * 1.1) * arcBoost * 3.5]);
    }
    ctx.beginPath();
    for (var kj = 0; kj < basePts.length; kj++) {
      if (kj === 0) ctx.moveTo(basePts[kj][0], basePts[kj][1]);
      else {
        var prev = basePts[kj - 1];
        var cur = basePts[kj];
        ctx.quadraticCurveTo((prev[0] + cur[0]) / 2, Math.min(prev[1], cur[1]) - 8, cur[0], cur[1]);
      }
    }
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = 'rgba(' + pal.cinnabarRgb + ', ' + (0.48 + arcBoost * 0.38) + ')';
    ctx.lineWidth = 1.7 + arcBoost * 1.0;
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. 掌心草书「实事求是」与红星
    var hShishi = hVal(RIGHT_PALM_ZONES.shishi.id);
    var sp = warpPt('right', trackFrame, 412, 614);
    if (clench < 0.08) {
      registerZone(RIGHT_PALM_ZONES.shishi.id, 'right', RIGHT_PALM_ZONES.shishi.name, RIGHT_PALM_ZONES.shishi.hint, RIGHT_PALM_ZONES.shishi.route, sp[0], sp[1], 82);
    }

    ctx.save();
    ctx.translate(sp[0], sp[1] - hShishi * 4);
    ctx.rotate(-0.07);
    var ssc = 1 + hShishi * 0.10;
    ctx.scale(ssc, ssc);
    ctx.font = '58px ' + FONT_MAOCAO;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (pal.isNight) {
      ctx.shadowColor = 'rgba(238, 88, 74, 0.32)';
      ctx.shadowBlur = 10;
    }
    ctx.fillStyle = 'rgba(' + pal.cinnabarRgb + ', ' + (0.88 + hShishi * 0.12) + ')';
    ctx.fillText('实事求是', 0, 0);
    ctx.fillStyle = 'rgba(' + pal.cinnabarRgb + ', ' + (0.66 + hShishi * 0.25) + ')';
    brushStroke(ctx, -98, 34, 102 + hShishi * 12, 29, 5.2 + hShishi * 1.1);
    brushStroke(ctx, -60, 44, 78 + hShishi * 10, 41, 3.0 + hShishi * 0.8);
    ctx.restore();

    var starP = warpPt('right', trackFrame, 322, 554);
    ctx.save();
    var tw = 0.92 + Math.sin(timeSec * (2.0 + hShishi * 4)) * 0.07 + hShishi * 0.22;
    ctx.fillStyle = 'rgba(' + pal.cinnabarRgb + ', 0.90)';
    drawStar(ctx, starP[0], starP[1] - hShishi * 3, 12 * tw);
    ctx.restore();

    ctx.restore();
  }

  function drawRightAirOverlay(ctx, trackFrame, clench, isMobile, registerZone, pal) {
    if (isMobile) return;
    var a = 1 - smoothstep(10, 22, trackFrame);
    if (a <= 0.01) return;
    var fs = GEOM.right.fingers;
    var lf = fs.little;
    var hPiano = hVal(RIGHT_PALM_ZONES.piano.id);
    var w = warpAlong('right', trackFrame, lf, 0.44);
    var ox = -lf.v[0] * (lf.w + 38);
    var oy = -lf.v[1] * (lf.w + 38);
    var px = w.x + ox;
    var py = w.y + oy;
    if (clench < 0.08) {
      registerZone(RIGHT_PALM_ZONES.piano.id, 'right', RIGHT_PALM_ZONES.piano.name, RIGHT_PALM_ZONES.piano.hint, RIGHT_PALM_ZONES.piano.route, px, py, 48);
    }
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(px, py - hPiano * 4);
    ctx.rotate(w.angle);
    var psc = 1 + hPiano * 0.12;
    ctx.scale(psc, psc);
    ctx.font = '26px ' + FONT_ZHIMANG;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = hPiano > 0.15 ? pal.cinnabar : 'rgba(' + pal.cinnabarRgb + ', 0.84)';
    var txt = '学会弹钢琴';
    for (var k = 0; k < txt.length; k++) ctx.fillText(txt.charAt(k), 0, (k - 2) * 27);
    ctx.restore();
  }

  // 悬停微签浮标
  function drawHoverCallout(ctx, zone, w, h, pal) {
    if (!zone) return;
    var hv = hVal(zone.id);
    if (hv < 0.05) return;

    var isLeft = zone.hand === 'left';
    var text = zone.label + ' · ' + zone.hint;
    ctx.save();
    ctx.globalAlpha = smoothstep(0.05, 0.85, hv);
    ctx.font = '500 12px ' + FONT_UI;
    var tw = ctx.measureText(text).width + 26;
    var th = 28;
    var cx = clamp(zone.x, tw * 0.5 + 14, w - tw * 0.5 - 14);
    var cy = clamp(zone.y - zone.r - 56 - hv * 4, 54, h - 42);

    ctx.fillStyle = pal.calloutBg;
    ctx.strokeStyle = isLeft ? pal.calloutStrokeLeft : pal.calloutStrokeRight;
    ctx.lineWidth = 1;
    if (pal.isNight) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.roundRect(cx - tw / 2, cy - th / 2, tw, th, 999);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isLeft ? pal.calloutTextLeft : pal.calloutTextRight;
    ctx.fillText(text, cx, cy + 0.5);
    ctx.restore();
  }

  // 聚气星尘（握拳时向掌心高速螺旋坍缩汇聚）
  function drawGatherMotes(ctx, palm, clench, timeSec, isLeft, pal) {
    if (clench < 0.04 || clench > 0.995) return;
    var intensity = Math.sin(clamp(clench, 0, 1) * Math.PI);
    var color = isLeft ? pal.goldRgb : pal.cinnabarRgb;
    ctx.save();
    for (var m = 0; m < 16; m++) {
      var ang = (m / 16) * Math.PI * 2 + timeSec * (isLeft ? 1.8 : -1.8) + clench * 3.2 + m * 0.35;
      var dist = lerp(260, 20, smoothstep(0.03, 0.96, clench)) + Math.sin(timeSec * 4 + m) * 8;
      var mx = palm[0] + Math.cos(ang) * dist;
      var my = palm[1] + Math.sin(ang) * dist * 0.88;
      var r = 2.0 + (m % 3) * 1.1;
      ctx.fillStyle = 'rgba(' + color + ', ' + (0.62 * intensity).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 手机端中央浑天大星仪（待机主角 & 内页推进活体底座）
  var reduceDial = matchMedia('(prefers-reduced-motion: reduce)');
  var dial = { visit: 0, elapsed: 0, speed: 1, clock: 0, theme: null };
  var dialData = [RING_MANSIONS_28, RING_MOUNTAINS_24, RING_BAGUA, RING_BRANCHES,
    RING_STRAT_16, RING_STRAT_24, RING_STRAT_10];

  function stepDial(state, portrait, dt) {
    var visit = state.portalVisit || 0;
    if (dial.visit !== visit) {
      dial.visit = visit;
      dial.elapsed = 0;
    }
    if (!portrait || state.view !== 'portal' || reduceDial.matches) return;
    // Integrate one unwrapped clock. Pointer and tilt modulate speed only.
    var lift = Math.sin(Math.PI * (state.domainMorph || 0));
    var tilt = Math.abs(state.mobileSummon?.smoothTilt || 0);
    var target = 1 + lift * 2.1 + (state.mobileCompassHover ? 0.32 : 0) + Math.min(tilt, 0.5);
    dial.speed += (target - dial.speed) * (1 - Math.exp(-dt * 7));
    dial.clock += dt * dial.speed;
    if (dial.elapsed < 2.45) dial.elapsed += dt;
  }

  function dialAngles(t) {
    return {
      field: t * 0.052, rim: t * 0.099,
      outer: 0.12 - t * 0.045, middle: 0.28 + t * 0.072,
      trig: -0.4 - t * 0.112, inner: -0.5 + t * 0.175
    };
  }

  // Boundaries fall between the cached type baselines (180-unit dial).
  // Partition each row into disjoint runs so the inverse clip never reopens.
  var growthRuns = (function () {
    var edges = [0, 9, 16, 23, 30, 37, 44, 51, 58, 65, 70, 76, 82, 89,
      98, 105, 113, 122, 125, 133, 144, 150, 157, 166, 173, 180, 188, 202, 224, 270];
    var runs = [], seed = 731;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (var row = 1; row < edges.length; row++) {
      var radius = edges[row];
      var key = radius <= 76 ? null : radius <= 98 ? 'inner' : radius <= 125 ? 'trig' :
        radius <= 144 ? 'middle' : radius <= 166 ? 'outer' : radius <= 188 ? 'rim' : 'field';
      var count = 2 + Math.floor(random() * 3 + radius / 75);
      var origin = random() * Math.PI * 2;
      var width = Math.PI * 2 / count;
      var start = origin;
      for (var n = 1; n <= count; n++) {
        var end = origin + width * (n === count ? n : n + (random() - 0.5) * 0.55);
        var birth = random() * 0.53;
        runs.push({ lo: edges[row - 1], hi: radius, key: key, start: start, end: end,
          bud: lerp(start, end, random()), birth: birth,
          finish: lerp(birth + 0.34, 1, random()), bias: random() * 0.65 - 0.325 });
        start = end;
      }
    }
    return runs;
  })();

  function revealPath(x, y, r, progress, phase) {
    var path = new Path2D();
    var unit = r / 180;
    for (var i = 0; i < growthRuns.length; i++) {
      var run = growthRuns[i];
      if (progress <= run.birth) continue;
      var p = Math.min(1, (progress - run.birth) / (run.finish - run.birth));
      var drift = run.key ? phase[run.key] : 0;
      var bias = p * (1 - p) * run.bias;
      var a = drift + lerp(run.bud, run.start, p + bias);
      var b = drift + lerp(run.bud, run.end, p - bias);
      var outer = unit * run.hi;
      path.moveTo(x + outer * Math.cos(a), y + outer * Math.sin(a));
      path.arc(x, y, outer, a, b);
      if (run.lo) path.arc(x, y, unit * run.lo, b, a, true);
      else path.lineTo(x, y);
      path.closePath();
    }
    return path;
  }

  function drawHomeAstrolabe(ctx, w, h, timeSec, pal, state, alpha, scaleMul, isMobile, handBlend) {
    if (alpha <= 0.01) return null;
    var ms = state.mobileSummon || {};
    var px = (ms.parallaxX || 0) * (isMobile ? 9 : 14);
    var py = (ms.parallaxY || 0) * (isMobile ? 7 : 10);
    var tilt = ms.smoothTilt || 0;
    var hoverSide = state.mobileCompassHover || null;
    var rightWeight = clamp(state.domainMorph || 0, 0, 1);
    var cx = w * 0.5 + px;
    var cy = h * (isMobile ? 0.49 : 0.53) + py;
    var baseR = Math.min(w * (isMobile ? 0.445 : 0.32), h * (isMobile ? 0.295 : 0.38)) * (scaleMul || 1);
    if (baseR < 40) return null;

    var mode = pal.isNight ? 'night' : 'day';
    var monoMain = pal.isNight ? '228, 212, 178' : '116, 92, 54';
    var monoSub = pal.isNight ? '194, 180, 152' : '148, 122, 78';
    var monoDeep = pal.isNight ? '244, 232, 200' : '74, 58, 36';
    var glowCol = pal.isNight ? 'rgba(238, 214, 156, 0.68)' : 'rgba(196, 154, 78, 0.50)';
    var breathe = 0.5 + 0.5 * Math.sin(timeSec * 1.4);
    var liveGlow = (pal.isNight ? 5.2 : 3.6) + breathe * 2.4 + tapGlowImpulse * 5.2;
    var homeDial = isMobile && state.view === 'portal';
    var phase = homeDial ? dialAngles(dial.clock) : null;
    var mask = null;
    var ascii = ZQK.MobileAsciiCompass;
    var fusion = homeDial && state.viewport === 'mobile' && !!ascii;
    if (fusion) {
      var reveal = !reduceDial.matches ? clamp((dial.elapsed - 0.55) / 1.9, 0, 1) : 1;
      if (reduceDial.matches) dial.elapsed = 2.45;
      if (ascii.prepare(mode, dialData, reduceDial.matches)) dial.theme = mode;
      else if (!dial.theme) dial.elapsed = Math.min(dial.elapsed, 0.55);
      if (dial.theme && reveal > 0) {
        if (reveal < 1) {
          mask = revealPath(cx, cy, baseR, reveal, phase);
          ctx.save();
          ctx.clip(mask);
        }
        var glyphDial = ascii.render(ctx, cx, cy, baseR, timeSec, PALETTES[dial.theme],
          state, alpha, phase);
        if (!mask) return glyphDial;
        ctx.restore();
        mask.rect(0, 0, w, h);
        ctx.save();
        ctx.clip(mask, 'evenodd');
      }
    }

    if (isMobile && layoutFade.progress >= 1) prewarmCompass(baseR, false);
    var cachedL = getPortalCompassSprites('left', mode, pal, baseR, false);
    var cachedR = rightWeight > (homeDial ? 0 : 0.04) ? getPortalCompassSprites('right', mode, pal, baseR, false) : null;
    var tiltBoost = tilt * 0.85 + (hoverSide === 'left' ? 0.14 : (hoverSide === 'right' ? -0.14 : 0));
    var hoverGlow = hoverSide ? 0.85 : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.imageSmoothingEnabled = true;
    if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';

    // 融合原版通透暖金灵气柔晕（非实色涂块，极柔径向光雾从盘心向宣纸/玄墨自然呼吸晕散）
    if (!fusion) {
      var haloR = baseR * (1.36 + breathe * 0.04 + tapGlowImpulse * 0.08);
      var haloGrad = ctx.createRadialGradient(0, 0, baseR * 0.08, 0, 0, haloR);
      var haloCoreA = (pal.isNight ? 0.22 : 0.13) + breathe * 0.03 + tapGlowImpulse * 0.09;
      var haloMidA = (pal.isNight ? 0.095 : 0.062) + tapGlowImpulse * 0.045;
      haloGrad.addColorStop(0, 'rgba(' + pal.ringGold + ', ' + haloCoreA.toFixed(3) + ')');
      haloGrad.addColorStop(0.48, 'rgba(' + pal.ringGold + ', ' + haloMidA.toFixed(3) + ')');
      haloGrad.addColorStop(0.82, 'rgba(' + pal.ringGold + ', ' + (haloMidA * 0.28).toFixed(3) + ')');
      haloGrad.addColorStop(1, 'rgba(' + pal.ringGold + ', 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, haloR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 纯线刻天心十字准星基准丝（微发光渐隐，零底色涂抹）
    ctx.save();
    ctx.shadowColor = glowCol;
    ctx.shadowBlur = 0;
    var axisOut = baseR * 1.28;
    var axisGradH = ctx.createLinearGradient(-axisOut, 0, axisOut, 0);
    axisGradH.addColorStop(0, 'rgba(' + monoSub + ', 0)');
    axisGradH.addColorStop(0.14, 'rgba(' + monoSub + ', 0.28)');
    axisGradH.addColorStop(0.5, 'rgba(' + monoSub + ', 0.06)');
    axisGradH.addColorStop(0.86, 'rgba(' + monoSub + ', 0.28)');
    axisGradH.addColorStop(1, 'rgba(' + monoSub + ', 0)');
    ctx.beginPath();
    ctx.moveTo(-axisOut, 0);
    ctx.lineTo(axisOut, 0);
    ctx.strokeStyle = axisGradH;
    ctx.lineWidth = 0.65;
    ctx.stroke();

    var axisGradV = ctx.createLinearGradient(0, -axisOut, 0, axisOut);
    axisGradV.addColorStop(0, 'rgba(' + monoSub + ', 0)');
    axisGradV.addColorStop(0.14, 'rgba(' + monoSub + ', 0.28)');
    axisGradV.addColorStop(0.5, 'rgba(' + monoSub + ', 0.06)');
    axisGradV.addColorStop(0.86, 'rgba(' + monoSub + ', 0.28)');
    axisGradV.addColorStop(1, 'rgba(' + monoSub + ', 0)');
    ctx.beginPath();
    ctx.moveTo(0, -axisOut);
    ctx.lineTo(0, axisOut);
    ctx.strokeStyle = axisGradV;
    ctx.lineWidth = 0.65;
    ctx.stroke();
    ctx.restore();

    // 单一中央主星仪（昼夜切换与左右盘纹切换均平滑交叉叠化 + 扫光波环，告别生硬一帧硬切）
    var rsL = ringState.left;
    var rsR = ringState.right;
    var rightPanAlpha = homeDial ? rightWeight : smoothstep(0.08, 0.92, rightWeight);
    var leftPanAlpha = 1 - rightPanAlpha;
    var tfEaseC = themeFade.progress < 1 ? smoothstep(0, 1, themeFade.progress) : 1;

    function paintPlate(cached, weight, right) {
      if (!cached || weight <= 0) return;
      var a = right ? rsR : rsL;
      var b = right ? rsL : rsR;
      var sp = cached.sprites;
      var size = sp.size * (baseR / cached.qR);
      function layer(img, angle, opacity) {
        ctx.save();
        ctx.globalAlpha = clamp(alpha * weight * opacity, 0, 1);
        ctx.rotate(angle);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
      layer(sp.outer, phase ? phase.outer : a.aOuter + tiltBoost * 0.45, 0.96);
      layer(sp.subOuter, phase ? phase.middle : b.aOuter2 - tiltBoost * 0.72, 0.90);
      layer(sp.mid, phase ? phase.trig : a.aMid + tiltBoost * 1.05, 0.96);
      layer(sp.inner, phase ? phase.inner : b.aInner - tiltBoost * 1.4, 0.86);
    }

    if (themeFade.prev && tfEaseC < 0.995) {
      var prevPal = PALETTES[themeFade.prev];
      var prevLeft = getPortalCompassSprites('left', themeFade.prev, prevPal, baseR, false);
      paintPlate(prevLeft, (1 - tfEaseC) * (homeDial ? leftPanAlpha : 1), false);
      if (homeDial && rightPanAlpha > 0) {
        var prevRight = getPortalCompassSprites('right', themeFade.prev, prevPal, baseR, false);
        paintPlate(prevRight, (1 - tfEaseC) * rightPanAlpha, true);
      }
      var waveR = lerp(baseR * 0.36, baseR * 1.18, tfEaseC);
      var waveA = Math.sin(tfEaseC * Math.PI) * 0.52;
      ctx.save();
      ctx.shadowColor = glowCol;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, waveR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(' + monoDeep + ', ' + waveA.toFixed(3) + ')';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.restore();
    }

    if (homeDial || leftPanAlpha > 0.02) paintPlate(cachedL, tfEaseC * leftPanAlpha, false);
    if (homeDial || rightPanAlpha > 0.02) paintPlate(cachedR, tfEaseC * rightPanAlpha, true);

    answerTicks(ctx, baseR, rightWeight, pal, 0.96, phase);
    // 盘心精工纯线描「横向双鱼太极」天池（左鱼圆心 = (-halfTj, 0) 精确承托「术数」，右鱼圆心 = (+halfTj, 0) 精确承托「问策」，绝不切字！）
    var tianchiR = baseR * 0.415;
    var taijiR = tianchiR * 0.90;
    var halfTj = taijiR * 0.5;

    ctx.save();
    ctx.shadowColor = glowCol;
    ctx.shadowBlur = 0;

    // 外天池双细环 + 36 精密向心微刻度线
    ctx.beginPath();
    ctx.arc(0, 0, tianchiR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(' + monoMain + ', ' + (pal.isNight ? 0.78 : 0.72) + ')';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, tianchiR * 0.945, 0, Math.PI * 2);
    ctx.setLineDash([1.4, 4.0]);
    ctx.strokeStyle = 'rgba(' + monoSub + ', ' + (pal.isNight ? 0.48 : 0.42) + ')';
    ctx.lineWidth = 0.52;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    for (var tt = 0; tt < 36; tt++) {
      var tta = (tt / 36) * Math.PI * 2;
      var tLong = tt % 9 === 0;
      var tr0 = tLong ? tianchiR * 0.895 : tianchiR * 0.925;
      var tr1 = tianchiR;
      ctx.moveTo(Math.cos(tta) * tr0, Math.sin(tta) * tr0);
      ctx.lineTo(Math.cos(tta) * tr1, Math.sin(tta) * tr1);
    }
    ctx.strokeStyle = 'rgba(' + monoSub + ', ' + (pal.isNight ? 0.48 : 0.42) + ')';
    ctx.lineWidth = 0.52;
    ctx.stroke();

    // 线描横向太极本体（手机竖屏稳态守正，让 S 曲线优雅绕行「术数」下缘与「问策」上缘，零穿字）
    ctx.save();
    if (!(isMobile && state.view === 'portal')) {
      ctx.rotate(timeSec * 0.14);
    } else if (hoverSide) {
      ctx.scale(1.022, 1.022);
    }

    // 太极外细圈
    ctx.beginPath();
    ctx.arc(0, 0, taijiR, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(' + monoDeep + ', ' + (pal.isNight ? 0.74 : 0.66) + ')';
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // 横向太极主 S 线：左弧下绕兜住左圆心 (-halfTj, 0)，右弧上绕兜住右圆心 (+halfTj, 0)
    ctx.beginPath();
    ctx.arc(-halfTj, 0, halfTj, Math.PI, 0, true);
    ctx.arc(halfTj, 0, halfTj, Math.PI, 0, false);
    ctx.strokeStyle = 'rgba(' + monoDeep + ', ' + (pal.isNight ? 0.76 : 0.68) + ')';
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // 双勾极细虚伴丝（紧贴 S 曲线内侧勾勒版画微光精工感）
    ctx.beginPath();
    ctx.arc(-halfTj, 0, halfTj - 2.6, Math.PI * 0.92, Math.PI * 0.08, true);
    ctx.strokeStyle = 'rgba(' + monoSub + ', ' + (pal.isNight ? 0.38 : 0.34) + ')';
    ctx.lineWidth = 0.48;
    ctx.setLineDash([1.6, 3.2]);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(halfTj, 0, halfTj - 2.6, Math.PI * 1.08, Math.PI * 1.92, false);
    ctx.stroke();
    ctx.setLineDash([]);

    // 太极双鱼眼：非竖屏态显化双鱼眼，竖屏态则以左右微小阴阳星点落于上下鱼尾（不与「术数 / 问策」冲突）
    if (isMobile && state.view === 'portal') {
      var tailMarks = [
        { x: -halfTj * 0.52, y: -taijiR * 0.68, solid: true },
        { x: halfTj * 0.52, y: taijiR * 0.68, solid: false }
      ];
      for (var tmi = 0; tmi < tailMarks.length; tmi++) {
        var tm = tailMarks[tmi];
        ctx.beginPath();
        ctx.arc(tm.x, tm.y, 2.5, 0, Math.PI * 2);
        if (tm.solid) {
          ctx.fillStyle = 'rgba(' + monoDeep + ', ' + (pal.isNight ? 0.76 : 0.66) + ')';
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(' + monoDeep + ', ' + (pal.isNight ? 0.76 : 0.66) + ')';
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }
      }
    } else {
      var eyeR = Math.max(3.6, taijiR * 0.11);
      var eyeXs = [-halfTj, halfTj];
      for (var ei = 0; ei < 2; ei++) {
        var ex = eyeXs[ei];
        ctx.beginPath();
        ctx.arc(ex, 0, eyeR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + monoMain + ', ' + (pal.isNight ? 0.72 : 0.64) + ')';
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(ex, 0, eyeR * 0.42, 0, Math.PI * 2);
        if (ei === 0) {
          ctx.fillStyle = 'rgba(' + monoDeep + ', ' + (pal.isNight ? 0.78 : 0.68) + ')';
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(' + monoDeep + ', ' + (pal.isNight ? 0.78 : 0.68) + ')';
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // 立体进动黄道浑天环（微发光单色细线）
    var orbAlpha = clamp(alpha * (0.64 + hoverGlow * 0.16 + tapGlowImpulse * 0.18), 0, 1);
    if (isMobile && state.view === 'portal') {
      drawRimTransit(ctx, baseR, phase.rim, pal, alpha);
    } else if (orbAlpha > 0.03) {
      drawArmillaryOrbit(ctx, baseR * 1.09, baseR * (0.31 + Math.abs(ms.parallaxY || 0) * 0.05), 0.34 + tilt * 0.22, timeSec * 0.62, monoMain, monoDeep, orbAlpha, pal.isNight);
      drawArmillaryOrbit(ctx, baseR * 0.96, baseR * 0.25, -0.52 + tilt * 0.16, -timeSec * 0.78 + 1.4, monoSub, monoMain, orbAlpha * 0.86, pal.isNight);
    }
    ctx.restore();

    ctx.restore();
    if (mask) ctx.restore();
    return { x: cx, y: cy, r: baseR, tianchiR: tianchiR, taijiR: taijiR };
  }

  // =========================================================================
  // 单臂完整渲染（背后星环 → 超清2K双通道手 → 掌面书法与交互光效）
  // =========================================================================
  function drawCenterAstrolabe(ctx, w, h, timeSec, pal, state, alpha, scaleMul, isMobile, handBlend) {
    if (alpha <= 0.01) return;
    var ms = state.mobileSummon || {};
    var px = (ms.parallaxX || 0) * (isMobile ? 9 : 14);
    var py = (ms.parallaxY || 0) * (isMobile ? 7 : 10);
    var tilt = ms.smoothTilt || 0;
    var cx = w * 0.5 + px;
    var cy = h * (isMobile ? 0.485 : 0.53) + py;
    var baseR = Math.min(w * (isMobile ? 0.44 : 0.32), h * (isMobile ? 0.285 : 0.38)) * (scaleMul || 1);
    if (baseR < 40) return;

    var mode = pal.isNight ? 'night' : 'day';
    var rightWeight = handBlend ? clamp(handBlend.right || 0, 0, 1) : 0;
    var leftWeight = handBlend ? clamp(handBlend.left || 0, 0, 1) : 0;
    var activeHandSide = rightWeight > leftWeight ? 'right' : 'left';
    var cachedL = getCompassSprites('left', mode, pal, baseR, false);
    var cachedR = rightWeight > 0.04 ? getCompassSprites('right', mode, pal, baseR, false) : null;
    var sprites = cachedL.sprites;
    var drawScale = baseR / cachedL.qR;
    var drawSize = sprites.size * drawScale;
    var halfDraw = drawSize * 0.5;
    var tiltBoost = tilt * 0.85;
    var clutchGlow = ms.clutchActive ? 1 : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalAlpha = clamp(alpha, 0, 1);

    // 深邃星云光晕
    var auraR = baseR * (1.38 + clutchGlow * 0.10);
    var aura = ctx.createRadialGradient(0, 0, baseR * 0.05, 0, 0, auraR);
    var accentRgb = (rightWeight > 0.3 || tilt < -0.15) ? pal.ringCinnabar : (leftWeight > 0.3 || tilt > 0.15) ? pal.ringCyan : pal.ringGold;
    aura.addColorStop(0, 'rgba(' + pal.ringGold + ', ' + ((pal.isNight ? 0.24 : 0.12) + clutchGlow * 0.10).toFixed(3) + ')');
    aura.addColorStop(0.45, 'rgba(' + accentRgb + ', ' + ((pal.isNight ? 0.12 : 0.055) + clutchGlow * 0.07).toFixed(3) + ')');
    aura.addColorStop(1, 'rgba(' + pal.ringGold + ', 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // 单一中央主星仪（左右掌切换时平滑交叉渐变，彻底消除双轮盘重影）
    var rsL = ringState.left;
    var rsR = ringState.right;
    var leftPanAlpha = cachedR ? (1 - smoothstep(0.15, 0.85, rightWeight)) : 1;
    var rightPanAlpha = cachedR ? smoothstep(0.15, 0.85, rightWeight) : 0;

    if (leftPanAlpha > 0.02) {
      var layersL = [
        { img: sprites.outer, ang: rsL.aOuter + tiltBoost * 0.45, a: 0.92 },
        { img: sprites.subOuter, ang: rsR.aOuter2 - tiltBoost * 0.72, a: 0.84 },
        { img: sprites.mid, ang: rsL.aMid + tiltBoost * 1.05, a: 0.90 },
        { img: sprites.inner, ang: rsR.aInner - tiltBoost * 1.4, a: 0.80 }
      ];
      for (var i = 0; i < layersL.length; i++) {
        ctx.save();
        ctx.globalAlpha = clamp(alpha * leftPanAlpha * layersL[i].a, 0, 1);
        ctx.rotate(layersL[i].ang);
        ctx.drawImage(layersL[i].img, -halfDraw, -halfDraw, drawSize, drawSize);
        ctx.restore();
      }
    }

    if (cachedR && rightPanAlpha > 0.02) {
      var spR = cachedR.sprites;
      var scaleR = baseR / cachedR.qR;
      var sizeR = spR.size * scaleR;
      var halfR = sizeR * 0.5;
      var layersR = [
        { img: spR.outer, ang: rsR.aOuter + tiltBoost * 0.45, a: 0.92 },
        { img: spR.subOuter, ang: rsL.aOuter2 - tiltBoost * 0.72, a: 0.84 },
        { img: spR.mid, ang: rsR.aMid + tiltBoost * 1.05, a: 0.90 },
        { img: spR.inner, ang: rsL.aInner - tiltBoost * 1.4, a: 0.80 }
      ];
      for (var ri = 0; ri < layersR.length; ri++) {
        ctx.save();
        ctx.globalAlpha = clamp(alpha * rightPanAlpha * layersR[ri].a, 0, 1);
        ctx.rotate(layersR[ri].ang);
        ctx.drawImage(layersR[ri].img, -halfR, -halfR, sizeR, sizeR);
        ctx.restore();
      }
    }

    // 立体进动黄道浑天环（手掌完全显化后柔淡退居次层，保持画面干净利落）
    var revealMax = Math.max(leftWeight, rightWeight);
    var orbFade = 1 - smoothstep(0.25, 0.92, revealMax) * 0.58;
    var orbAlpha = clamp(alpha * orbFade * (0.64 + clutchGlow * 0.22), 0, 1);
    if (orbAlpha > 0.03) {
      drawArmillaryOrbit(ctx, baseR * 1.06, baseR * (0.32 + Math.abs(ms.parallaxY || 0) * 0.05), 0.34 + tilt * 0.22, timeSec * 0.62, pal.ringGold, pal.ringIvory, orbAlpha, pal.isNight);
      drawArmillaryOrbit(ctx, baseR * 0.94, baseR * 0.26, -0.52 + tilt * 0.16, -timeSec * 0.78 + 1.4, activeHandSide === 'right' ? pal.ringCinnabar : pal.ringCyan, pal.ringGold, orbAlpha * 0.88, pal.isNight);
    }

    // 中央玄金水准灵珠指针（仅手机首页中立/离合态显化，锁定单掌后随弧轨同步优雅淡隐）
    var levelGaugeAlpha = clutchGlow ? 1 : (1 - smoothstep(0.45, 0.82, revealMax));
    if (isMobile && state.view === 'portal' && levelGaugeAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha *= levelGaugeAlpha;
      var arcR = baseR * 1.18;
      // 底部弧形水平刻度线
      ctx.beginPath();
      ctx.arc(0, 0, arcR, Math.PI * 0.24, Math.PI * 0.76);
      ctx.strokeStyle = 'rgba(' + pal.ringGold + ', ' + (0.28 + clutchGlow * 0.42).toFixed(3) + ')';
      ctx.lineWidth = clutchGlow ? 1.5 : 1.0;
      ctx.stroke();

      // 刻度微齿
      for (var tk = -6; tk <= 6; tk++) {
        var ang = Math.PI * 0.5 - (tk / 6) * (Math.PI * 0.25);
        var innerT = tk === 0 || Math.abs(tk) === 4 ? arcR - 7 : arcR - 3.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * innerT, Math.sin(ang) * innerT);
        ctx.lineTo(Math.cos(ang) * (arcR + 2), Math.sin(ang) * (arcR + 2));
        ctx.strokeStyle = Math.abs(tk) === 4
          ? 'rgba(' + (tk < 0 ? pal.ringCinnabar : pal.ringCyan) + ', ' + (0.55 + clutchGlow * 0.35).toFixed(3) + ')'
          : 'rgba(' + pal.ringGold + ', ' + (0.32 + clutchGlow * 0.32).toFixed(3) + ')';
        ctx.lineWidth = tk === 0 ? 1.4 : 0.85;
        ctx.stroke();
      }

      // 实时水准灵珠（左倾 smoothTilt<0 珠滑向左弧→召右手；右倾 smoothTilt>0 珠滑向右弧→召左手）
      var beadAng = Math.PI * 0.5 - clamp(tilt, -1, 1) * (Math.PI * 0.24);
      var bx = Math.cos(beadAng) * arcR;
      var by = Math.sin(beadAng) * arcR;
      var beadRgb = tilt <= -0.5 ? pal.ringCinnabar : tilt >= 0.5 ? pal.ringCyan : pal.ringGold;
      var bg = ctx.createRadialGradient(bx, by, 0, bx, by, clutchGlow ? 16 : 11);
      bg.addColorStop(0, 'rgba(' + beadRgb + ', 0.92)');
      bg.addColorStop(0.5, 'rgba(' + beadRgb + ', 0.34)');
      bg.addColorStop(1, 'rgba(' + beadRgb + ', 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, clutchGlow ? 16 : 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(' + pal.ringIvory + ', 0.96)';
      ctx.beginPath();
      ctx.arc(bx, by, clutchGlow ? 4.2 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // =========================================================================
  // 单臂完整渲染（背后星环 → 超清2K双通道手 → 掌面书法与交互光效）
  // =========================================================================
  function drawArm(ctx, hand, anchorX, anchorY, drawW, rotRad, clench, timeSec, burstTime, bloomTime, now, isMobile, hoveredId, mode, pal, state, stageW, opts) {
    opts = opts || {};
    var armAlpha = typeof opts.alpha === 'number' ? clamp(opts.alpha, 0, 1) : 1;
    var allowZones = opts.registerZones !== false;
    var skipAxisClamp = !!opts.skipAxisClamp;
    if (armAlpha <= 0.015) {
      return { x: anchorX, y: anchorY, palmX: anchorX, palmY: anchorY, r: 0, badgeY: anchorY, visible: false };
    }

    var isLeft = hand === 'left';
    var geom = GEOM[hand];
    var k = drawW / IMG_W;
    var rs = ringState[hand];
    var hov = rs.hover;
    var c = clamp(clench, 0, 1);

    // 静止与悬停态（c < 0.001）100% 锁死手部坐标与倾角，确保指长与骨节 0.00px 零漂移！
    // 所有活态呼吸由背后八卦星环旋转、墨韵金粉微粒与明堂微环承载
    var swayRot = 0;
    var liveRot = rotRad + swayRot + (isLeft ? 1 : -1) * Math.sin(c * Math.PI) * 0.016;
    var cosR = Math.cos(liveRot);
    var sinR = Math.sin(liveRot);

    function toScreen(px, py, ax, ay) {
      var lx = (px - CUFF_X) * k;
      var ly = (py - CUFF_Y) * k;
      return [ax + lx * cosR - ly * sinR, ay + lx * sinR + ly * cosR];
    }

    var floatY = 0;
    // 握拳时手臂微收发力；静止与悬停态 c === 0 时 pullBack === 0, liftScale === 1（像素级锁死！）
    var anticipateLift = c > 0.001 ? -Math.sin(smoothstep(0, 0.18, c) * Math.PI) * 3.0 : 0;
    var pullBack = c > 0.001 ? smoothstep(0.08, 1, c) * 18 + anticipateLift : 0;
    var liftScale = c > 0.001 ? 1 + Math.sin(c * Math.PI) * 0.02 : 1;

    var jx = 0, jy = 0;
    if (c > 0.85 && c < 0.995) {
      var amp = smoothstep(0.85, 0.96, c) * (1 - smoothstep(0.96, 1.0, c)) * 1.5;
      jx = Math.sin(timeSec * 42) * amp;
      jy = Math.cos(timeSec * 36) * amp;
    }

    function registerZone(id, h, label, hint, route, ix, iy, ir) {
      if (!allowZones) return;
      var sp = toScreen(ix, iy + pullBack, anchorX, anchorY + floatY);
      hitZones.push({ id: id, hand: h, label: label, hint: hint, route: route, x: sp[0], y: sp[1], r: Math.max(18, ir * k) });
    }

    ctx.save();
    ctx.globalAlpha = armAlpha;

    // 背后星环圆心对齐掌心正中略偏上（手机端由中央唯一主星仪承载，彻底消除双轮盘重影）
    var ringBaseR = drawW * 0.48;
    if (!opts.skipRing) {
      var ringCenter = toScreen(geom.palm[0], geom.palm[1] - 42, anchorX, anchorY + floatY * 0.4);
      var desiredR = drawW * (skipAxisClamp ? 0.52 : (isMobile ? 0.45 : 0.545));
      ringBaseR = desiredR;
      if (stageW > 0) {
        var distToEdge = Math.min(ringCenter[0], stageW - ringCenter[0]);
        var maxEdgeR = Math.max(88, (distToEdge - (isMobile ? 6 : 14)) / 1.12);
        if (skipAxisClamp) {
          ringBaseR = Math.max(72, Math.min(desiredR, stageW * 0.46));
        } else {
          var distToAxis = Math.abs(stageW * 0.5 - ringCenter[0]);
          var maxAxisR = (distToAxis - (isMobile ? 8 : 16)) / 1.18;
          ringBaseR = Math.max(56, Math.min(desiredR, maxAxisR, maxEdgeR));
        }
      }
      drawBehindHaloRing(ctx, hand, ringCenter[0], ringCenter[1], ringBaseR, timeSec, pal, state, isMobile && !skipAxisClamp);
    }

    // 绘制超清 2K 双掌 + 掌面文化字墨
    ctx.save();
    ctx.translate(anchorX + jx, anchorY + floatY + jy);
    ctx.rotate(liveRot);
    ctx.scale(k * liftScale, k * liftScale);
    ctx.translate(-CUFF_X, -CUFF_Y + pullBack);

    drawGatherMotes(ctx, geom.palm, c, timeSec, isLeft, pal);
    var trackFrame = drawHandGraphic(ctx, hand, c, mode, pal, hov, k, isMobile);

    // 悬停时掌心微弱流光（位于清晰双掌之上，增强仪式感）
    if (hov > 0.02 && c < 0.15) {
      var pg = ctx.createRadialGradient(geom.palm[0], geom.palm[1], 10, geom.palm[0], geom.palm[1], 165);
      var glowCol = isLeft ? pal.goldRgb : pal.cinnabarRgb;
      pg.addColorStop(0, 'rgba(' + glowCol + ', ' + (hov * (pal.isNight ? 0.15 : 0.10)).toFixed(3) + ')');
      pg.addColorStop(1, 'rgba(' + glowCol + ', 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(geom.palm[0], geom.palm[1], 165, 0, Math.PI * 2);
      ctx.fill();
    }

    // 字墨入肤（昼览保留 multiply 宣纸渗墨；夜观采用清晰通透 source-over 鎏金象牙质感）
    var airMeta = null;
    ctx.save();
    ctx.globalCompositeOperation = pal.isNight ? 'source-over' : 'multiply';
    if (isLeft) airMeta = drawLeftSkinInk(ctx, trackFrame, c, timeSec, now, isMobile, hoveredId, registerZone, pal);
    else drawRightSkinInk(ctx, trackFrame, c, timeSec, registerZone, pal);
    ctx.restore();

    if (isLeft) drawLeftAirOverlay(ctx, trackFrame, airMeta, pal);
    else drawRightAirOverlay(ctx, trackFrame, c, isMobile, registerZone, pal);

    ctx.restore();

    // 攥拳爆发波纹 + 展掌唤页星环光晕
    var palmLive = toScreen(geom.palm[0], geom.palm[1] + pullBack, anchorX, anchorY + floatY);
    if (burstTime > 0 && now - burstTime < 900) {
      var bt = (now - burstTime) / 900;
      ctx.save();
      ctx.globalAlpha = (1 - bt) * 0.86;
      ctx.beginPath();
      ctx.arc(palmLive[0], palmLive[1], drawW * (0.06 + bt * 0.36), 0, Math.PI * 2);
      ctx.strokeStyle = isLeft ? pal.gold : pal.cinnabar;
      ctx.lineWidth = 2.0 * (1 - bt);
      ctx.stroke();
      ctx.restore();
    }

    if (bloomTime > 0 && now - bloomTime < 1250) {
      var bl = (now - bloomTime) / 1250;
      var easeBl = 1 - Math.pow(1 - bl, 2.5);
      var rgb = isLeft ? pal.goldRgb : pal.cinnabarRgb;
      ctx.save();
      var gr = drawW * (0.14 + easeBl * 0.44);
      var grad = ctx.createRadialGradient(palmLive[0], palmLive[1], 4, palmLive[0], palmLive[1], gr);
      grad.addColorStop(0, 'rgba(' + rgb + ', ' + (0.34 * (1 - bl)) + ')');
      grad.addColorStop(0.55, 'rgba(' + pal.ringIvory + ', ' + (0.14 * (1 - bl)) + ')');
      grad.addColorStop(1, 'rgba(' + rgb + ', 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(palmLive[0], palmLive[1], gr, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(' + rgb + ', ' + (0.62 * (1 - bl)) + ')';
      ctx.lineWidth = 1.4 * (1 - bl * 0.5);
      ctx.beginPath();
      ctx.arc(palmLive[0], palmLive[1], drawW * (0.09 + easeBl * 0.34), 0, Math.PI * 2);
      ctx.stroke();

      for (var bm = 0; bm < 10; bm++) {
        var bAng = -Math.PI * 0.88 + (bm / 9) * Math.PI * 0.76;
        var bDist = drawW * (0.06 + easeBl * 0.30) + (bm % 2) * 14;
        var bx = palmLive[0] + Math.cos(bAng) * bDist;
        var by = palmLive[1] + Math.sin(bAng) * bDist - easeBl * 52;
        ctx.fillStyle = 'rgba(' + rgb + ', ' + (0.65 * (1 - bl)) + ')';
        ctx.beginPath();
        ctx.arc(bx, by, 2.1 * (1 - bl * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    var hot = toScreen(geom.palm[0], 560, anchorX, anchorY);
    var badgePos = toScreen(geom.palm[0], isMobile ? 882 : 918, anchorX, anchorY);
    ctx.restore();
    return {
      x: hot[0],
      y: hot[1],
      palmX: palmLive[0],
      palmY: palmLive[1],
      r: skipAxisClamp ? drawW * 0.34 : (isMobile ? drawW * 0.25 : drawW * 0.34),
      badgeY: badgePos[1],
      visible: armAlpha >= 0.45 && allowZones
    };
  }

  function render(canvas, state, now) {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var cw = canvas.clientWidth || rect.width;
    var ch = canvas.clientHeight || rect.height;
    if (cw < 10 || ch < 10) return;

    var isMobileMode = state.viewport === 'mobile' || cw < 680;
    var isMobilePortrait = isMobileMode && !state.mobileLandscape;
    if (layoutFade.lastPortrait === null) {
      layoutFade.lastPortrait = isMobilePortrait;
    } else if (layoutFade.lastPortrait !== isMobilePortrait) {
      layoutFade.lastPortrait = isMobilePortrait;
      layoutFade.progress = 0;
      tapGlowImpulse = 0.75;
    }
    var layoutEase = layoutFade.progress < 1 ? (1 - Math.pow(1 - layoutFade.progress, 3)) : 1;
    var dpr = Math.min(window.devicePixelRatio || 1, isMobilePortrait ? 2.5 : 2.5);
    var w = Math.round(cw * dpr);
    var h = Math.round(ch * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    var dt = lastRenderTime ? Math.min(0.05, (now - lastRenderTime) * 0.001) : 0.016;
    lastRenderTime = now;

    var mode = state.colorMode === 'day' ? 'day' : 'night';
    var pal = PALETTES[mode];
    var hoveredId = state.hoverZone ? state.hoverZone.id : null;
    stepDynamics(state, hoveredId, dt);
    stepDial(state, isMobilePortrait, dt);
    hitZones = [];

    var timeSec = now * 0.001;
    var inWorkspace = state.view !== 'portal';
    var ms = state.mobileSummon || {};
    var paraX = (ms.parallaxX || 0) * (isMobilePortrait ? 9 : 14);
    var paraY = (ms.parallaxY || 0) * (isMobilePortrait ? 6 : 9);

    // Layer 0：墨韵金粉微粒与极细中轴星线
    drawAmbientMotes(ctx, cw, ch, timeSec, pal, isMobilePortrait);

    // 进入工作台且双手展掌动画收尾后：切换为中央大星仪作为全屏无框活体底座
    var handsAnimating = !!(state.clench && (state.clench.left > 0.004 || state.clench.right > 0.004));
    if (inWorkspace && !handsAnimating) {
      drawCenterAstrolabe(ctx, cw, ch, timeSec, pal, state, pal.isNight ? 0.56 : 0.44, isMobilePortrait ? 1.38 : 1.52, false);
      return {
        left: { x: cw * 0.25, y: ch * 0.5, palmX: cw * 0.25, palmY: ch * 0.5, r: 0, badgeY: ch * 0.7, visible: false },
        right: { x: cw * 0.75, y: ch * 0.5, palmX: cw * 0.75, palmY: ch * 0.5, r: 0, badgeY: ch * 0.7, visible: false },
        compassCenter: null
      };
    }

    var lp = GEOM.left.palm;
    var rp = GEOM.right.palm;
    var leftBox, rightBox;
    var compassCenter = null;

    if (isMobilePortrait) {
      // 手机端竖屏：暂取消双手，居中展现微发光单色线刻大罗盘，支持丝滑形态过渡
      compassCenter = drawHomeAstrolabe(
        ctx, cw, ch, timeSec, pal, state,
        layoutEase,
        lerp(0.92, 1.0, layoutEase),
        true,
        null
      );
      var ccx = compassCenter ? compassCenter.x : cw * 0.5;
      var ccy = compassCenter ? compassCenter.y : ch * 0.49;
      leftBox = { x: ccx - 42, y: ccy, palmX: ccx - 42, palmY: ccy, r: 0, badgeY: ccy, visible: false };
      rightBox = { x: ccx + 42, y: ccy, palmX: ccx + 42, palmY: ccy, r: 0, badgeY: ccy, visible: false };
    } else {
      // 桌面宽屏 & 手机沉浸横屏模式：大气对称双掌 + 双背后微发光罗盘（带切入过渡动画）
      var isCompactLandscape = ch < 500;
      var drawWDesktop = (isCompactLandscape
        ? Math.min(cw * 0.33, ch * 0.88)
        : Math.min(cw * 0.385, ch * 0.80)) * lerp(0.94, 1.0, layoutEase);
      var shiftIn = (1 - layoutEase) * cw * 0.045;
      var palmYDesktop = ch * (isCompactLandscape ? 0.655 : 0.615) + paraY * 0.65;
      var leftXDesktop = cw * (isCompactLandscape ? 0.265 : 0.272) + paraX * 0.7 - shiftIn;
      var rightXDesktop = cw * (isCompactLandscape ? 0.735 : 0.728) + paraX * 0.7 + shiftIn;
      var rotDesktop = 0.055;
      var kD = drawWDesktop / IMG_W;

      leftBox = drawArm(
        ctx, 'left',
        leftXDesktop - (lp[0] - CUFF_X) * kD,
        palmYDesktop + (CUFF_Y - lp[1]) * kD,
        drawWDesktop, rotDesktop,
        state.clench.left, timeSec,
        state.burstTime.left,
        state.bloomTime ? state.bloomTime.left : 0,
        now, false, hoveredId, mode, pal, state, cw,
        { alpha: layoutEase, registerZones: true }
      );

      rightBox = drawArm(
        ctx, 'right',
        rightXDesktop - (rp[0] - CUFF_X) * kD,
        palmYDesktop + (CUFF_Y - rp[1]) * kD,
        drawWDesktop, -rotDesktop,
        state.clench.right, timeSec,
        state.burstTime.right,
        state.bloomTime ? state.bloomTime.right : 0,
        now, false, hoveredId, mode, pal, state, cw,
        { alpha: layoutEase, registerZones: true }
      );
    }

    // 空白处手指点击东方星纹微光涟漪（最上层丝滑绘制）


    // 悬停微签浮标（最上层）
    if (state.hoverZone) {
      var activeZ = null;
      for (var zi = 0; zi < hitZones.length; zi++) {
        if (hitZones[zi].id === state.hoverZone.id) { activeZ = hitZones[zi]; break; }
      }
      if (activeZ) drawHoverCallout(ctx, activeZ, cw, ch, pal);
    }

    return { left: leftBox, right: rightBox, compassCenter: compassCenter };
  }

  ZQK.HandArtV1 = {
    render: render,
    hitTest: hitTest,
    preloadSequence: preloadSequence
  };
})(typeof window !== 'undefined' ? window : globalThis);
