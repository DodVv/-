/* ==========================================================================
 * 掌中乾坤 · 紫微经折乙版（甲版平面精雕圆盘质感 × 有序嵌套浑天仪）
 * 特点：
 *   1. 每圈皆为平面状环形圆盘（RingGeometry），彻底摒弃杂乱的竖直纽带
 *   2. 6 圈字段盘按精密浑天万向节（Gimbal）同心嵌套，内径严格大于内邻外径，
 *      各环以克制有序的浑天倾角舒展，互不穿插打架、层次清爽高级
 *   3. 平面极坐标 1:1 原生刻字（零拉伸、零背面镜像透字），辅以纯 3D 矢量双边细环、
 *      外缘精密放射刻度尺、环间枢轴铜钉与专属朱红游标指针
 *   4. 大比例偏置右上角裁切，左下角开阔留白给精密天文仪表铭牌机关刻度条
 * ========================================================================== */
(function (global) {
  'use strict';

  var ZQK = global.ZQK = global.ZQK || {};

  var SERIF_FONT = '"STSong", "Songti SC", "Noto Serif SC", "SimSun", serif';
  var MONO_FONT = '"JetBrains Mono", "Consolas", monospace';

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var MONTH_JIAN = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
  var MONTH_CN = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '臘月'];
  var SHICHEN = [
    { name: '子時', range: '23-01', h: 0 },
    { name: '丑時', range: '01-03', h: 2 },
    { name: '寅時', range: '03-05', h: 4 },
    { name: '卯時', range: '05-07', h: 6 },
    { name: '辰時', range: '07-09', h: 8 },
    { name: '巳時', range: '09-11', h: 10 },
    { name: '午時', range: '11-13', h: 12 },
    { name: '未時', range: '13-15', h: 14 },
    { name: '申時', range: '15-17', h: 16 },
    { name: '酉時', range: '17-19', h: 18 },
    { name: '戌時', range: '19-21', h: 20 },
    { name: '亥時', range: '21-23', h: 22 }
  ];
  var PALACES_12 = ['命宮', '兄弟', '夫妻', '子女', '財帛', '疾厄', '遷移', '交友', '官祿', '田宅', '福德', '父母'];
  var DAY_CN = [
    '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十', '卅一'
  ];

  var DEFAULT_CITIES = [
    { name: '北京', lng: 116.40, lat: 39.90 },
    { name: '上海', lng: 121.47, lat: 31.23 },
    { name: '廣州', lng: 113.26, lat: 23.13 },
    { name: '深圳', lng: 114.06, lat: 22.54 },
    { name: '杭州', lng: 120.15, lat: 30.28 },
    { name: '南京', lng: 118.80, lat: 32.06 },
    { name: '成都', lng: 104.07, lat: 30.67 },
    { name: '重慶', lng: 106.55, lat: 29.56 },
    { name: '武漢', lng: 114.30, lat: 30.59 },
    { name: '西安', lng: 108.94, lat: 34.34 },
    { name: '瀋陽', lng: 123.43, lat: 41.80 },
    { name: '烏魯木齊', lng: 87.62, lat: 43.83 }
  ];

  function getYearGanzhi(y) {
    var idx = ((y - 4) % 60 + 60) % 60;
    return STEMS[idx % 10] + BRANCHES[idx % 12];
  }

  function getShichenIndex(hour) {
    var h = ((parseInt(hour, 10) || 0) % 24 + 24) % 24;
    return Math.floor(((h + 1) % 24) / 2);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function shortestAngleDelta(current, target) {
    var diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  // 博物馆级雅集双主题调色板：昼览素宣淡墨金 / 夜观纯玄星银（轻透线刻、零塑料感）
  function getPalette(theme) {
    if (theme === 'day') {
      return {
        isNight: false,
        blending: 'normal',
        washStart: 'rgba(248, 242, 229, 0.56)',
        washMid: 'rgba(252, 248, 239, 0.34)',
        washEnd: 'rgba(241, 231, 210, 0.54)',
        innerLinerHex: 0xcab691,
        innerLinerOpacity: 0.24,
        flangeHex: 0x8f6f3c,
        flangeActiveHex: 0xa82e26,
        flangeOpacity: 0.26,
        textPrimary: 'rgba(28, 21, 14, 0.96)',
        textSecondary: 'rgba(68, 52, 34, 0.84)',
        textGold: 'rgba(136, 94, 32, 0.94)',
        textMuted: 'rgba(104, 82, 54, 0.66)',
        textHalo: 'rgba(249, 244, 233, 0.72)',
        cinnabarCss: '#A82E26',
        taijiLight: '#F9F4E8',
        taijiDark: '#1F1710',
        taijiRim: 'rgba(42, 32, 22, 0.92)',
        ringHex: 0x5c462b,
        ringRimHex: 0x2b1e11,
        spokeHex: 0x7a5d34,
        rulerMajorHex: 0x2c1f12,
        rulerMinorHex: 0x947444,
        armillaryHex: 0x4b361f,
        armillaryInnerHex: 0x8f6c38,
        cinnabarHex: 0xa82e26,
        goldHex: 0x966b28,
        particleHex: 0x9c783b,
        glowColorA: [0.76, 0.58, 0.28],
        glowColorB: [0.66, 0.18, 0.15],
        ringOpacityRim: 0.82,
        ringOpacitySub: 0.42,
        armillaryOpacity: 0.68
      };
    }
    return {
      isNight: true,
      blending: 'additive',
      washStart: 'rgba(10, 14, 24, 0.52)',
      washMid: 'rgba(6, 9, 16, 0.30)',
      washEnd: 'rgba(12, 16, 28, 0.52)',
      innerLinerHex: 0x162036,
      innerLinerOpacity: 0.32,
      flangeHex: 0x9ab5dc,
      flangeActiveHex: 0xe25648,
      flangeOpacity: 0.24,
      textPrimary: 'rgba(246, 249, 255, 0.98)',
      textSecondary: 'rgba(214, 226, 246, 0.84)',
      textGold: 'rgba(232, 198, 128, 0.96)',
      textMuted: 'rgba(176, 194, 224, 0.68)',
      textHalo: 'rgba(5, 7, 12, 0.86)',
      cinnabarCss: '#E25648',
      taijiLight: '#F6F9FF',
      taijiDark: '#05070C',
      taijiRim: 'rgba(246, 250, 255, 0.94)',
      ringHex: 0xd4e2f6,
      ringRimHex: 0xf0f6ff,
      spokeHex: 0xc2d4ee,
      rulerMajorHex: 0xf0f6ff,
      rulerMinorHex: 0xa4bce0,
      armillaryHex: 0xe6eefc,
      armillaryInnerHex: 0xd4bd8c,
      cinnabarHex: 0xe25648,
      goldHex: 0xe2be74,
      particleHex: 0xdbe6f6,
      glowColorA: [0.85, 0.91, 1.0],
      glowColorB: [0.88, 0.72, 0.42],
      ringOpacityRim: 0.88,
      ringOpacitySub: 0.46,
      armillaryOpacity: 0.78
    };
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

  // 在平面圆盘环外缘绘制极细 3D 矢量放射刻度齿（纯矢量，零糊）
  function createFlatEdgeTicks(THREE, rIn, rOut, count, majorEvery, pal, isActive) {
    var bl = pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
    var majPts = [];
    var minPts = [];
    var y = 0.012;
    for (var i = 0; i < count; i++) {
      var a = (i / count) * Math.PI * 2;
      var ca = Math.cos(a), sa = Math.sin(a);
      var isMaj = i % majorEvery === 0;
      var tickLen = isMaj ? (rOut - rIn) * 0.17 : (rOut - rIn) * 0.085;
      var arr = isMaj ? majPts : minPts;
      arr.push(ca * rOut, y, sa * rOut, ca * (rOut - tickLen), y, sa * (rOut - tickLen));
      if (isMaj) {
        var inLen = (rOut - rIn) * 0.10;
        arr.push(ca * rIn, y, sa * rIn, ca * (rIn + inLen), y, sa * (rIn + inLen));
      }
    }
    var grp = new THREE.Group();
    if (majPts.length) {
      var g1 = new THREE.BufferGeometry();
      g1.setAttribute('position', new THREE.Float32BufferAttribute(majPts, 3));
      grp.add(new THREE.LineSegments(g1, new THREE.LineBasicMaterial({
        color: isActive ? pal.cinnabarHex : pal.rulerMajorHex,
        transparent: true,
        opacity: isActive ? 0.94 : (pal.isNight ? 0.72 : 0.62),
        depthWrite: false,
        blending: bl
      })));
    }
    if (minPts.length) {
      var g2 = new THREE.BufferGeometry();
      g2.setAttribute('position', new THREE.Float32BufferAttribute(minPts, 3));
      grp.add(new THREE.LineSegments(g2, new THREE.LineBasicMaterial({
        color: isActive ? pal.cinnabarHex : pal.rulerMinorHex,
        transparent: true,
        opacity: isActive ? 0.52 : (pal.isNight ? 0.34 : 0.30),
        depthWrite: false,
        blending: bl
      })));
    }
    return grp;
  }

  // 创建标准极坐标平面 UV 的 RingGeometry（Canvas 极角 a 精确映射至 3D XZ 的 (cos a, 0, sin a)）
  function createPlanarRingGeometry(THREE, rIn, rOut, segs) {
    var geo = new THREE.RingGeometry(rIn, rOut, segs || 160, 1);
    var pos = geo.attributes.position;
    var uv = geo.attributes.uv;
    for (var i = 0; i < pos.count; i++) {
      var x = pos.getX(i);
      var y = pos.getY(i);
      uv.setXY(i, 0.5 + x / (rOut * 2), 0.5 + y / (rOut * 2));
    }
    uv.needsUpdate = true;
    return geo;
  }

  // 轻雅浑天外经纬骨架（仅保留 2 道极细正交子午弧与 4 极铜钉，衬托空间而不遮挡盘面）
  function createMeridianCage(THREE, radius, pal) {
    var grp = new THREE.Group();
    var bl = pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
    var c1 = createVectorCircle(THREE, radius, 180, pal.armillaryInnerHex, pal.armillaryOpacity * 0.34, 0, bl);
    c1.rotation.x = Math.PI / 2;
    grp.add(c1);

    var c2 = createVectorCircle(THREE, radius, 180, pal.armillaryInnerHex, pal.armillaryOpacity * 0.34, 0, bl);
    c2.rotation.z = Math.PI / 2;
    grp.add(c2);

    var studGeo = new THREE.OctahedronGeometry(0.085, 0);
    var studMat = new THREE.MeshBasicMaterial({
      color: pal.goldHex,
      transparent: true,
      opacity: pal.isNight ? 0.78 : 0.68
    });
    [[0, radius, 0], [0, -radius, 0], [radius, 0, 0], [-radius, 0, 0]].forEach(function (p) {
      var m = new THREE.Mesh(studGeo, studMat);
      m.position.set(p[0], p[1], p[2]);
      grp.add(m);
    });
    return grp;
  }

  function createZiweiV2Astrolabe(canvas, options) {
    var THREE = global.THREE;
    if (!canvas || !THREE) return null;

    var opts = options || {};
    var cities = opts.cities && opts.cities.length ? opts.cities : DEFAULT_CITIES;
    var onSelectTrack = typeof opts.onSelectTrack === 'function' ? opts.onSelectTrack : function () {};
    var onScrubTrack = typeof opts.onScrubTrack === 'function' ? opts.onScrubTrack : function () {};
    var onAnchorUpdate = typeof opts.onAnchorUpdate === 'function' ? opts.onAnchorUpdate : function () {};

    var isMobile = (global.innerWidth || 1280) < 900;
    var discTexSize = isMobile ? 1536 : 2560;

    var renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, isMobile ? 2 : 3));
    renderer.setClearColor(0x000000, 0);
    var maxAniso = renderer.capabilities && renderer.capabilities.getMaxAnisotropy
      ? renderer.capabilities.getMaxAnisotropy()
      : 8;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(35, 1, 0.1, 180);

    var worldRoot = new THREE.Group();
    scene.add(worldRoot);

    var assembly = new THREE.Group();
    worldRoot.add(assembly);

    var tracksRoot = new THREE.Group();
    assembly.add(tracksRoot);

    var outerArmillaryRoot = new THREE.Group();
    assembly.add(outerArmillaryRoot);

    var dustGroup = new THREE.Group();
    scene.add(dustGroup);

    var state = {
      theme: opts.theme === 'night' ? 'night' : 'day',
      explode: typeof opts.explode === 'number' ? opts.explode : 0.85, // 浑天交错张角因子
      activeKey: null,
      lockedFlash: 0,
      form: Object.assign({
        name: '演示盘',
        gender: 'male',
        year: 2002,
        month: 6,
        day: 15,
        hour: 10,
        minute: 30,
        city: '北京'
      }, opts.form || {})
    };

    // ==================== 6 圈平面圆盘：由内而外倾斜角单调递进加大（如星轨折扇层层舒展） ====================
    // tiltX / tiltZ 严格由内而外递增，既有雕塑级空间纵深与优雅交错感，又秩序井然绝不杂乱
    var TRACK_DEFS = [
      { key: 'gender', code: '01', title: '乾坤', rIn:  4.40, rOut:  5.45, tiltX: -0.05, tiltY: 0, tiltZ: 0.04, anchorTheta: 2.16, ticks: 72 },
      { key: 'year',   code: '02', title: '生年', rIn:  5.68, rOut:  6.78, tiltX: -0.14, tiltY: 0, tiltZ: 0.11, anchorTheta: 2.24, ticks: 96 },
      { key: 'month',  code: '03', title: '生月', rIn:  7.02, rOut:  8.12, tiltX: -0.25, tiltY: 0, tiltZ: 0.20, anchorTheta: 2.34, ticks: 96 },
      { key: 'day',    code: '04', title: '生日', rIn:  8.36, rOut:  9.48, tiltX: -0.37, tiltY: 0, tiltZ: 0.29, anchorTheta: 2.44, ticks: 124 },
      { key: 'time',   code: '05', title: '生時', rIn:  9.72, rOut: 10.88, tiltX: -0.50, tiltY: 0, tiltZ: 0.39, anchorTheta: 2.58, ticks: 120 },
      { key: 'city',   code: '06', title: '輿地', rIn: 11.12, rOut: 12.30, tiltX: -0.64, tiltY: 0, tiltZ: 0.50, anchorTheta: 2.72, ticks: 144 }
    ];

    // ==================== GLSL 天心径向辉光底盘（甲版同款 shader） ====================
    var glowUniforms = {
      uColorA: { value: new THREE.Vector3(0.74, 0.56, 0.25) },
      uColorB: { value: new THREE.Vector3(0.72, 0.22, 0.18) },
      uOpacity: { value: 0.22 },
      uTime: { value: 0 }
    };
    var glowMat = new THREE.ShaderMaterial({
      uniforms: glowUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'varying vec2 vUv;',
        'uniform vec3 uColorA; uniform vec3 uColorB; uniform float uOpacity; uniform float uTime;',
        'void main(){',
        '  vec2 p = (vUv - 0.5) * 2.0;',
        '  float d = length(p);',
        '  float core = exp(-d * d * 2.4);',
        '  float halo = smoothstep(0.96, 0.78, d) * smoothstep(0.36, 0.76, d) * 0.36;',
        '  float pulse = 0.92 + 0.08 * sin(uTime * 1.1);',
        '  vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.85, d));',
        '  float a = (core * 0.65 + halo) * uOpacity * pulse * smoothstep(1.0, 0.70, d);',
        '  gl_FragColor = vec4(col, a);',
        '}'
      ].join('\n')
    });
    var glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 16.0), glowMat);
    glowPlane.position.z = -3.0;
    worldRoot.add(glowPlane);

    // ==================== 浑天球心：甲版黑白太极 + 朱砂名讳印 + 微型经纬笼 ====================
    var coreGroup = new THREE.Group();
    assembly.add(coreGroup);

    var coreCanvas = document.createElement('canvas');
    coreCanvas.width = 1024;
    coreCanvas.height = 1024;
    var coreTex = makeTexture(THREE, coreCanvas, maxAniso);
    var coreMat = new THREE.MeshBasicMaterial({
      map: coreTex,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    // 平面圆盘太极盘心（平置于 XZ 平面，与 6 圈平面环保持一致的罗盘语汇）
    var coreDisk = new THREE.Mesh(new THREE.CircleGeometry(1.22, 96), coreMat);
    coreDisk.rotation.x = -Math.PI / 2;
    coreGroup.add(coreDisk);

    var coreCageGroup = new THREE.Group();
    coreGroup.add(coreCageGroup);

    function drawCoreSeal() {
      var pal = getPalette(state.theme);
      var ctx = coreCanvas.getContext('2d');
      var S = coreCanvas.width;
      var cx = S / 2, cy = S / 2, r = S * 0.42;
      ctx.clearRect(0, 0, S, S);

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
      ctx.arc(cx, cy - r / 2, r * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = pal.taijiDark;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + r / 2, r * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = pal.taijiLight;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = pal.taijiRim;
      ctx.stroke();

      var nameText = (state.form.name || '演示盘').trim().slice(0, 4) || '演示盘';
      var bw = S * 0.34, bh = S * 0.17;
      ctx.fillStyle = pal.isNight ? 'rgba(8, 12, 22, 0.86)' : 'rgba(250, 245, 232, 0.92)';
      ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
      ctx.lineWidth = 4;
      ctx.strokeStyle = pal.cinnabarCss;
      ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);

      ctx.fillStyle = pal.cinnabarCss;
      ctx.font = '700 ' + (nameText.length <= 2 ? 64 : 46) + 'px ' + SERIF_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(nameText, cx, cy + 2);
      ctx.restore();

      coreTex.needsUpdate = true;

      while (coreCageGroup.children.length) coreCageGroup.remove(coreCageGroup.children[0]);
      var bl = pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
      coreCageGroup.add(createVectorCircle(THREE, 1.24, 128, pal.ringRimHex, pal.ringOpacityRim, 0.01, bl));
      coreCageGroup.add(createVectorCircle(THREE, 1.32, 128, pal.armillaryInnerHex, pal.ringOpacitySub, 0.01, bl));
    }

    // ==================== 6 条三维浑天字段环构造 ====================
    var tracks = [];
    var pickMeshes = [];

    function getTrackSegments(def) {
      if (def.key === 'gender') {
        var segs = [];
        for (var g = 0; g < 8; g++) {
          var isMale = g % 2 === 0;
          segs.push({
            value: isMale ? 'male' : 'female',
            main: isMale ? '乾造 · 男' : '坤造 · 女',
            sub: isMale ? '☰ 陽儀' : '☷ 陰儀'
          });
        }
        return segs;
      }
      if (def.key === 'year') {
        var baseYear = Math.round((state.form.year || 2002) / 12) * 12;
        var ySegs = [];
        for (var i = 0; i < 24; i++) {
          var yr = baseYear - 12 + i;
          ySegs.push({ value: yr, main: String(yr), sub: getYearGanzhi(yr) + '年' });
        }
        return ySegs;
      }
      if (def.key === 'month') {
        return MONTH_CN.map(function (m, idx) {
          return { value: idx + 1, main: m, sub: pad2(idx + 1) + '月 · 建' + MONTH_JIAN[idx] };
        });
      }
      if (def.key === 'day') {
        return DAY_CN.map(function (d, idx) {
          return { value: idx + 1, main: d, sub: pad2(idx + 1) + '日' };
        });
      }
      if (def.key === 'time') {
        return SHICHEN.map(function (s, idx) {
          return { value: idx, main: s.name, sub: s.range + '時' };
        });
      }
      return cities.map(function (c) {
        return { value: c.name, main: c.name, sub: c.lng.toFixed(1) + '°E' };
      });
    }

    function getCurrentValueForTrack(key) {
      if (key === 'gender') return state.form.gender;
      if (key === 'year') return state.form.year;
      if (key === 'month') return state.form.month;
      if (key === 'day') return state.form.day;
      if (key === 'time') return getShichenIndex(state.form.hour);
      return state.form.city;
    }

    function drawTrackBandTexture(track) {
      var pal = getPalette(state.theme);
      var def = track.def;
      var segs = getTrackSegments(def);
      track.segments = segs;

      var ctx = track.canvas.getContext('2d');
      var S = track.canvas.width;
      var cx = S / 2, cy = S / 2;
      var R = S * 0.5;
      var pxOut = R * 0.996;
      var pxIn = R * (def.rIn / def.rOut);
      var pxBand = pxOut - pxIn;

      ctx.clearRect(0, 0, S, S);

      var isAct = state.activeKey === def.key;
      var curVal = getCurrentValueForTrack(def.key);

      // 1. 平面圆环径向通透宣纸/玄墨底洗
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, pxOut, 0, Math.PI * 2, false);
      ctx.arc(cx, cy, pxIn, 0, Math.PI * 2, true);
      ctx.closePath();
      var rGrad = ctx.createRadialGradient(cx, cy, pxIn, cx, cy, pxOut);
      rGrad.addColorStop(0, pal.washStart);
      rGrad.addColorStop(0.5, pal.washMid);
      rGrad.addColorStop(1, pal.washEnd);
      ctx.fillStyle = rGrad;
      ctx.fill();
      ctx.restore();

      // 2. 盘面内外双道细金刻线
      ctx.strokeStyle = isAct ? pal.cinnabarCss : pal.textGold;
      ctx.lineWidth = isAct ? 3.0 : 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy, pxOut - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, pxIn + 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = pal.isNight ? 'rgba(218, 232, 252, 0.24)' : 'rgba(92, 68, 38, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, pxOut - pxBand * 0.12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, pxIn + pxBand * 0.12, 0, Math.PI * 2);
      ctx.stroke();

      var count = segs.length;
      var stepA = (Math.PI * 2) / count;

      for (var i = 0; i < count; i++) {
        var seg = segs[i];
        var a0 = i * stepA;
        var a1 = (i + 1) * stepA;
        var ac = a0 + stepA * 0.5;
        var isCur = seg.value === curVal;

        // 选中扇格：淡朱砂宣印高光 + 朱红边廓
        if (isCur) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, pxOut - 4, a0, a1, false);
          ctx.arc(cx, cy, pxIn + 4, a1, a0, true);
          ctx.closePath();
          ctx.fillStyle = pal.isNight ? 'rgba(240, 99, 86, 0.24)' : 'rgba(184, 56, 47, 0.15)';
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = pal.cinnabarCss;
          ctx.stroke();
          ctx.restore();
        }

        // 放射分格细线
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a0) * (pxIn + 4), cy + Math.sin(a0) * (pxIn + 4));
        ctx.lineTo(cx + Math.cos(a0) * (pxOut - 4), cy + Math.sin(a0) * (pxOut - 4));
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = pal.isNight ? 'rgba(220, 234, 255, 0.28)' : 'rgba(84, 62, 34, 0.28)';
        ctx.stroke();

        // 平面极坐标 1:1 原生刻字（沿左下象限弧正立排版：rotate(ac - PI/2)，内排主字在上、外排副字在下）
        var rMain = pxIn + pxBand * 0.40;
        var rSub = pxIn + pxBand * 0.72;
        var arcLenMain = rMain * stepA;
        var maxByBand = pxBand * 0.36;
        var maxByArc = (arcLenMain * 0.74) / Math.max(2, seg.main.length);
        var mainFs = Math.max(16, Math.min(maxByBand, maxByArc, 50));
        var subFs = Math.max(12, Math.min(pxBand * 0.20, mainFs * 0.58, 26));

        ctx.save();
        ctx.translate(cx + Math.cos(ac) * rMain, cy + Math.sin(ac) * rMain);
        ctx.rotate(ac - Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = (isCur ? '700 ' : '600 ') + mainFs.toFixed(1) + 'px ' + SERIF_FONT;
        ctx.lineJoin = 'round';
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = pal.textHalo;
        ctx.strokeText(seg.main, 0, 0);
        ctx.fillStyle = isCur ? pal.cinnabarCss : pal.textPrimary;
        ctx.fillText(seg.main, 0, 0);
        ctx.restore();

        ctx.save();
        ctx.translate(cx + Math.cos(ac) * rSub, cy + Math.sin(ac) * rSub);
        ctx.rotate(ac - Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '600 ' + subFs.toFixed(1) + 'px ' + (def.key === 'city' ? MONO_FONT : SERIF_FONT);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = pal.textHalo;
        ctx.strokeText(seg.sub, 0, 0);
        ctx.fillStyle = isCur ? pal.cinnabarCss : pal.textGold;
        ctx.fillText(seg.sub, 0, 0);
        ctx.restore();
      }

      track.texture.needsUpdate = true;
      track.bandMesh.material.blending = THREE.NormalBlending;
      // 1 主 5 退高级层次：当前激活环满锐度聚焦，其余 5 环清晰退淡衬底（锐利不发灰）
      track.baseOpacity = isAct ? 1.0 : (state.activeKey ? 0.42 : 0.88);
      track.bandMesh.material.opacity = track.baseOpacity * (typeof track.introAlpha === 'number' ? track.introAlpha : 1);
      track.bandMesh.material.needsUpdate = true;
    }

    function disposeGroupChildren(grp) {
      while (grp.children.length) {
        var ch = grp.children[0];
        grp.remove(ch);
        if (ch.children && ch.children.length) disposeGroupChildren(ch);
        if (ch.geometry && typeof ch.geometry.dispose === 'function') ch.geometry.dispose();
        if (ch.material && typeof ch.material.dispose === 'function') ch.material.dispose();
      }
    }

    function rebuildTrackVectors(track, pal) {
      disposeGroupChildren(track.vecGroup);
      var def = track.def;
      var isAct = state.activeKey === def.key;
      var bl = pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
      var rimCol = isAct ? pal.cinnabarHex : pal.ringRimHex;
      var subCol = isAct ? pal.cinnabarHex : pal.ringHex;
      var rimOp = isAct ? 0.96 : (state.activeKey ? pal.ringOpacityRim * 0.34 : pal.ringOpacityRim * 0.72);
      var subOp = isAct ? 0.64 : (state.activeKey ? pal.ringOpacitySub * 0.28 : pal.ringOpacitySub * 0.56);

      // 1. 平面圆盘内外 3D 矢量双边细环
      track.vecGroup.add(createVectorCircle(THREE, def.rOut, 180, rimCol, rimOp, 0.016, bl));
      track.vecGroup.add(createVectorCircle(THREE, def.rOut, 180, subCol, subOp * 0.65, -0.02, bl));
      track.vecGroup.add(createVectorCircle(THREE, def.rIn, 180, subCol, subOp, 0.016, bl));

      // 2. 平面外缘与内缘 3D 矢量精密放射刻度尺
      track.vecGroup.add(createFlatEdgeTicks(THREE, def.rIn, def.rOut, def.ticks, 4, pal, isAct));
    }

    // 环上专属朱红游标指针（紧贴平面圆盘外缘，指向卡位格）
    function createCursorMarker(THREE, rIn, rOut, anchorTheta, pal) {
      var grp = new THREE.Group();
      var ca = Math.cos(anchorTheta), sa = Math.sin(anchorTheta);
      var rTip = rOut + 0.09;
      var x = ca * rTip;
      var z = sa * rTip;
      var mat = new THREE.MeshBasicMaterial({ color: pal.cinnabarHex, transparent: true, opacity: 0.96 });

      // 朝向圆心的扁平菱形指针
      var pointer = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.20, 4), mat);
      pointer.position.set(x, 0.035, z);
      pointer.rotation.order = 'YXZ';
      pointer.rotation.y = -anchorTheta - Math.PI / 2;
      pointer.rotation.x = Math.PI / 2;
      grp.add(pointer);

      // 横跨盘面的极细朱砂准线
      var lGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(ca * (rIn - 0.03), 0.025, sa * (rIn - 0.03)),
        new THREE.Vector3(ca * (rOut + 0.05), 0.025, sa * (rOut + 0.05))
      ]);
      var line = new THREE.Line(lGeo, new THREE.LineBasicMaterial({ color: pal.cinnabarHex, transparent: true, opacity: 0.78 }));
      grp.add(line);

      return { group: grp, mat: mat, lineMat: line.material, x: x, z: z };
    }

    TRACK_DEFS.forEach(function (def, idx) {
      // 外层倾斜容器（承担该平面圆盘独有的克制浑天倾角）
      var tiltGroup = new THREE.Group();
      tiltGroup.rotation.set(def.tiltX * state.explode, def.tiltY, def.tiltZ * state.explode);
      tracksRoot.add(tiltGroup);

      // 内层旋转容器（绕圆盘法线 Y 轴丝滑旋转卡位）
      var spinGroup = new THREE.Group();
      tiltGroup.add(spinGroup);

      var c = document.createElement('canvas');
      c.width = discTexSize;
      c.height = discTexSize;
      var tex = makeTexture(THREE, c, maxAniso);

      // 平面环形圆盘（RingGeometry，DoubleSide 保证仰俯视角皆自然完整）
      var mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false
      });

      var ringGeo = createPlanarRingGeometry(THREE, def.rIn, def.rOut, 160);
      var bandMesh = new THREE.Mesh(ringGeo, mat);
      bandMesh.rotation.x = -Math.PI / 2;
      bandMesh.userData = { trackKey: def.key, trackIndex: idx };
      spinGroup.add(bandMesh);
      pickMeshes.push(bandMesh);

      var vecGroup = new THREE.Group();
      spinGroup.add(vecGroup);

      var cursor = createCursorMarker(THREE, def.rIn, def.rOut, def.anchorTheta, getPalette(state.theme));
      tiltGroup.add(cursor.group);

      tracks.push({
        def: def,
        index: idx,
        tiltGroup: tiltGroup,
        spinGroup: spinGroup,
        bandMesh: bandMesh,
        vecGroup: vecGroup,
        cursor: cursor,
        canvas: c,
        texture: tex,
        segments: [],
        currentAngle: 0,
        targetAngle: 0,
        currentScale: 1,
        baseOpacity: 0.88,
        introAlpha: 0
      });
    });

    // ==================== 外围 1 道平面 360° 周天十二宫大环 + 极简经纬细弧 ====================
    var outerSpinners = [];

    function buildOuterFlatRingTexture(pal) {
      var S = isMobile ? 1280 : 2048;
      var c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      var ctx = c.getContext('2d');
      var cx = S / 2, cy = S / 2, R = S * 0.5;
      var rIn = R * (12.80 / 13.85), rOut = R * 0.994;

      ctx.beginPath();
      ctx.arc(cx, cy, rOut, 0, Math.PI * 2, false);
      ctx.arc(cx, cy, rIn, 0, Math.PI * 2, true);
      ctx.closePath();
      ctx.fillStyle = pal.washMid;
      ctx.fill();

      ctx.strokeStyle = pal.textMuted;
      for (var d = 0; d < 360; d += 2) {
        var a = (d * Math.PI) / 180;
        var isTen = d % 10 === 0;
        var len = isTen ? (rOut - rIn) * 0.34 : (rOut - rIn) * 0.16;
        ctx.lineWidth = isTen ? 2.2 : 1.0;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
        ctx.lineTo(cx + Math.cos(a) * (rOut - len), cy + Math.sin(a) * (rOut - len));
        ctx.stroke();
        if (d % 30 === 0) {
          var pIdx = (d / 30) % 12;
          var aMid = ((d + 15) * Math.PI) / 180;
          ctx.save();
          ctx.translate(cx + Math.cos(aMid) * (rIn + (rOut - rIn) * 0.44), cy + Math.sin(aMid) * (rIn + (rOut - rIn) * 0.44));
          ctx.rotate(aMid - Math.PI / 2);
          ctx.font = '600 ' + Math.round(S * 0.015) + 'px ' + SERIF_FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = pal.textGold;
          ctx.fillText(BRANCHES[pIdx] + ' · ' + PALACES_12[pIdx], 0, 0);
          ctx.restore();
        }
      }
      return makeTexture(THREE, c, maxAniso);
    }

    function rebuildOuterArmillary(pal) {
      while (outerArmillaryRoot.children.length) outerArmillaryRoot.remove(outerArmillaryRoot.children[0]);
      outerSpinners = [];
      var bl = pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;

      // 1. 极简外经纬细弧（r = 12.70，轻描淡写不抢主戏）
      outerArmillaryRoot.add(createMeridianCage(THREE, 12.70, pal));

      // 2. 单道平面 360° + 紫微十二宫大外盘（顺延递进倾角，收束外缘）
      var gFlat = new THREE.Group();
      gFlat.rotation.set(-0.74 * state.explode, 0.0, 0.58 * state.explode);
      outerArmillaryRoot.add(gFlat);
      gFlat.add(createVectorCircle(THREE, 13.85, 220, pal.armillaryHex, pal.armillaryOpacity * 0.44, 0.012, bl));
      gFlat.add(createVectorCircle(THREE, 12.80, 220, pal.armillaryInnerHex, pal.armillaryOpacity * 0.28, 0.012, bl));

      var flatGeo = createPlanarRingGeometry(THREE, 12.80, 13.85, 180);
      var flatMesh = new THREE.Mesh(flatGeo, new THREE.MeshBasicMaterial({
        map: buildOuterFlatRingTexture(pal),
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.NormalBlending,
        opacity: 0.54
      }));
      flatMesh.rotation.x = -Math.PI / 2;
      gFlat.add(flatMesh);
      outerSpinners.push({ obj: gFlat, mesh: flatMesh, baseOpacity: 0.54, speed: 0.004 });
    }

    // ==================== 稀疏星尘 ====================
    var dustCount = isMobile ? 160 : 320;
    var dustPos = new Float32Array(dustCount * 3);
    for (var d = 0; d < dustCount; d++) {
      dustPos[d * 3] = (Math.random() - 0.5) * 32;
      dustPos[d * 3 + 1] = (Math.random() - 0.5) * 22;
      dustPos[d * 3 + 2] = (Math.random() - 0.5) * 18 - 4;
    }
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    var dustMat = new THREE.PointsMaterial({ color: 0x9c783b, size: 0.055, transparent: true, opacity: 0.34 });
    var dustPoints = new THREE.Points(dustGeo, dustMat);
    dustGroup.add(dustPoints);

    // ==================== 计算旋转目标角（将选中扇格精准转到各盘的朱红游标指针处） ====================
    // 平面 RingGeometry 经 rotation.x = -PI/2 后，Canvas 极角 aSeg 对应 XZ 坐标 (cos aSeg, 0, sin aSeg)
    // spinGroup.rotation.y = rotY 使该点转至角度 (aSeg - rotY)，令其等于 anchorTheta 即 rotY = aSeg - anchorTheta
    function computeTargetAngles(immediate) {
      tracks.forEach(function (track) {
        var segs = track.segments;
        if (!segs.length) return;
        var curVal = getCurrentValueForTrack(track.def.key);
        var idx = 0;
        for (var i = 0; i < segs.length; i++) {
          if (segs[i].value === curVal) { idx = i; break; }
        }
        var aSeg = ((idx + 0.5) / segs.length) * Math.PI * 2;
        var targetY = aSeg - track.def.anchorTheta;
        track.targetAngle = targetY;
        if (immediate) {
          track.currentAngle = targetY;
          track.spinGroup.rotation.y = targetY;
        }
      });
    }

    function applyTheme() {
      var pal = getPalette(state.theme);
      glowUniforms.uColorA.value.set(pal.glowColorA[0], pal.glowColorA[1], pal.glowColorA[2]);
      glowUniforms.uColorB.value.set(pal.glowColorB[0], pal.glowColorB[1], pal.glowColorB[2]);
      glowUniforms.uOpacity.value = pal.isNight ? 0.34 : 0.22;
      glowMat.blending = pal.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending;
      glowMat.needsUpdate = true;

      dustMat.color.setHex(pal.particleHex);
      dustMat.opacity = pal.isNight ? 0.65 : 0.32;

      tracks.forEach(function (t) {
        t.cursor.mat.color.setHex(pal.cinnabarHex);
        t.cursor.lineMat.color.setHex(pal.cinnabarHex);
        rebuildTrackVectors(t, pal);
        drawTrackBandTexture(t);
      });
      drawCoreSeal();
      rebuildOuterArmillary(pal);
    }

    applyTheme();
    computeTargetAngles(true);

    // ==================== 偏隅构图自适应 ====================
    var viewW = 1, viewH = 1;
    var userTiltX = 0, userTiltY = 0, targetTiltX = 0, targetTiltY = 0;

    function resize() {
      var rect = canvas.getBoundingClientRect();
      viewW = Math.max(1, Math.round(rect.width || global.innerWidth || 1280));
      viewH = Math.max(1, Math.round(rect.height || global.innerHeight || 800));
      isMobile = viewW < 900;
      renderer.setSize(viewW, viewH, false);
      camera.aspect = viewW / viewH;
      camera.updateProjectionMatrix();

      if (isMobile) {
        // 移动端：圆心藏于右上角外，巨幅象限弧舒展铺陈于天心中枢之后
        worldRoot.position.set(8.2, 0, -7.4);
        worldRoot.scale.setScalar(1.18);
        camera.position.set(0, 15.0, 11.2);
        camera.lookAt(0, 0, 0.25);
      } else {
        // 桌面端：宋画对角压韵构图——圆心隐于右上角外，巨弧放大 ~22% 气势横扫中下视域，与左下竖排题跋压角印遥相呼应
        worldRoot.position.set(11.6, 0, -8.4);
        worldRoot.scale.setScalar(1.42);
        camera.position.set(0, 14.0, 10.6);
        camera.lookAt(0, 0, 0.25);
      }
    }
    resize();

    // ==================== 指针交互：点选浑天环 + 拖拽调整观察视角 / 拨动激活环 ====================
    var raycaster = new THREE.Raycaster();
    var pointerNdc = new THREE.Vector2();
    var dragging = false, dragMoved = false, dragTrack = null;
    var dragStartX = 0, dragStartY = 0, dragAccum = 0;

    function updatePointerNdc(e) {
      var rect = canvas.getBoundingClientRect();
      var cx = (e.touches && e.touches[0] ? e.touches[0].clientX : e.clientX);
      var cy = (e.touches && e.touches[0] ? e.touches[0].clientY : e.clientY);
      pointerNdc.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((cy - rect.top) / rect.height) * 2 + 1;
      return { x: cx, y: cy };
    }

    function onPointerDown(e) {
      if (e.button && e.button !== 0) return;
      var pt = updatePointerNdc(e);
      dragging = true;
      dragMoved = false;
      dragStartX = pt.x;
      dragStartY = pt.y;
      dragAccum = 0;

      raycaster.setFromCamera(pointerNdc, camera);
      var hits = raycaster.intersectObjects(pickMeshes, false);
      dragTrack = hits.length ? hits[0].object.userData.trackKey : null;
    }

    function onPointerMove(e) {
      if (!dragging) return;
      var pt = updatePointerNdc(e);
      var dx = pt.x - dragStartX;
      var dy = pt.y - dragStartY;
      if (Math.abs(dx) + Math.abs(dy) > 5) dragMoved = true;

      if (dragTrack && state.activeKey === dragTrack) {
        dragAccum += dx;
        dragStartX = pt.x;
        dragStartY = pt.y;
        if (Math.abs(dragAccum) >= 22) {
          var steps = Math.trunc(dragAccum / 22);
          dragAccum -= steps * 22;
          onScrubTrack(dragTrack, steps);
        }
      } else {
        targetTiltY = Math.max(-0.55, Math.min(0.55, targetTiltY + dx * 0.0036));
        targetTiltX = Math.max(-0.42, Math.min(0.42, targetTiltX + dy * 0.0032));
        dragStartX = pt.x;
        dragStartY = pt.y;
      }
    }

    function onPointerUp() {
      if (dragging && !dragMoved && dragTrack) onSelectTrack(dragTrack);
      dragging = false;
      dragTrack = null;
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    global.addEventListener('pointermove', onPointerMove);
    global.addEventListener('pointerup', onPointerUp);
    global.addEventListener('resize', resize);

    var tmpVec = new THREE.Vector3();
    function emitAnchors() {
      var anchors = {};
      tracks.forEach(function (t) {
        tmpVec.set(t.cursor.x, 0, t.cursor.z);
        t.tiltGroup.localToWorld(tmpVec);
        tmpVec.project(camera);
        anchors[t.def.key] = {
          x: (tmpVec.x * 0.5 + 0.5) * viewW,
          y: (-tmpVec.y * 0.5 + 0.5) * viewH
        };
      });
      onAnchorUpdate(anchors);
    }

    // ==================== 动画循环（含由内而外层层绽放启动动画） ====================
    var rafId = 0, lastTime = performance.now(), elapsed = 0, anchorFrame = 0;
    var introElapsed = 0;

    function easeOutCubic(x) {
      var c = Math.max(0, Math.min(1, x));
      return 1 - Math.pow(1 - c, 3);
    }

    // 初始将各圈设为微缩透明，等待由内而外依次显影
    function replayIntro() {
      var reduced = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
      lastTime = performance.now();
      introElapsed = reduced ? 2.1 : 0;
      coreGroup.scale.setScalar(0.35);
      coreMat.opacity = 0;
      outerArmillaryRoot.scale.setScalar(0.84);
      tracks.forEach(function (t, i) {
        t.introAlpha = 0;
        t.bandMesh.material.opacity = 0;
        t.tiltGroup.scale.setScalar(0.76);
        t.currentScale = 1;
        t.currentAngle = t.targetAngle + (reduced ? 0 : i % 2 === 0 ? -0.34 : 0.34);
        t.spinGroup.rotation.y = t.currentAngle;
      });
    }
    replayIntro();

    function tick(now) {
      rafId = global.requestAnimationFrame(tick);
      var dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      introElapsed += dt;
      glowUniforms.uTime.value = elapsed;

      // 1. 太极盘心率先点亮浮现 (0.00s ~ 0.45s)
      var coreP = easeOutCubic(introElapsed / 0.45);
      coreGroup.scale.setScalar(0.35 + 0.65 * coreP);
      coreMat.opacity = coreP;

      userTiltX += (targetTiltX - userTiltX) * Math.min(1, dt * 6);
      userTiltY += (targetTiltY - userTiltY) * Math.min(1, dt * 6);

      // 浑天仪整体缓慢玄微呼吸（幅度极克制，保持左下象限稳定构图）
      assembly.rotation.x = 0.03 + userTiltX * 0.45 + Math.sin(elapsed * 0.30) * 0.012;
      assembly.rotation.y = userTiltY * 0.45 + Math.cos(elapsed * 0.22) * 0.015;

      coreDisk.rotation.z = elapsed * 0.08;
      coreCageGroup.rotation.y = -elapsed * 0.08;

      var lockPulse = state.lockedFlash > 0 ? Math.sin(state.lockedFlash * Math.PI) : 0;
      if (state.lockedFlash > 0) state.lockedFlash = Math.max(0, state.lockedFlash - dt * 1.8);

      // 2. 六圈字段盘由内而外层层绽放 (0.14s 起，每圈间隔 0.11s，展开历时 0.52s)
      tracks.forEach(function (t, i) {
        var isAct = state.activeKey === t.def.key;
        var ringP = easeOutCubic((introElapsed - (0.14 + i * 0.11)) / 0.52);
        t.introAlpha = ringP;

        // 浑天交错张角随启动进度与 explode 平滑舒展 + 极缓慢微摆
        var sway = Math.sin(elapsed * (0.28 + i * 0.05) + i) * 0.024 * ringP;
        var targetRx = t.def.tiltX * state.explode * ringP + sway;
        var targetRz = t.def.tiltZ * state.explode * ringP - sway * 0.8;
        t.tiltGroup.rotation.x += (targetRx - t.tiltGroup.rotation.x) * Math.min(1, dt * 7);
        t.tiltGroup.rotation.z += (targetRz - t.tiltGroup.rotation.z) * Math.min(1, dt * 7);

        // 激活环微幅舒展（+3.5%）凸显主次；启动期从 0.76 舒展至 1.0
        var targetS = ((isAct ? 1.035 : 1.0) - lockPulse * 0.04) * (0.76 + 0.24 * ringP);
        t.currentScale += (targetS - t.currentScale) * Math.min(1, dt * 8);
        t.tiltGroup.scale.setScalar(t.currentScale);

        t.bandMesh.material.opacity = (t.baseOpacity || 0.88) * ringP;
        t.vecGroup.visible = ringP > 0.04;

        // 绕自身浑天轴阻尼旋转卡入游标
        var diff = shortestAngleDelta(t.currentAngle, t.targetAngle);
        t.currentAngle += diff * Math.min(1, dt * (ringP < 0.99 ? 5.5 : 8.5));
        t.spinGroup.rotation.y = t.currentAngle;

        t.cursor.mat.opacity = (isAct ? 1.0 : 0.42) * ringP;
        t.cursor.lineMat.opacity = (isAct ? 0.95 : 0.28) * ringP;
      });

      // 3. 最外周天十二宫大盘收尾显影 (0.86s ~ 1.48s)
      var outerP = easeOutCubic((introElapsed - 0.86) / 0.62);
      outerArmillaryRoot.scale.setScalar(0.84 + 0.16 * outerP);
      outerArmillaryRoot.visible = outerP > 0.02;
      outerSpinners.forEach(function (item) {
        item.obj.rotation.y += item.speed * dt;
        if (item.mesh && item.mesh.material) {
          item.mesh.material.opacity = (item.baseOpacity || 0.54) * outerP;
        }
      });

      dustPoints.rotation.y = elapsed * 0.016;
      renderer.render(scene, camera);

      anchorFrame++;
      if (anchorFrame % 2 === 0) emitAnchors();
    }
    rafId = global.requestAnimationFrame(tick);

    var pendingRedrawKeys = {};
    var redrawRafId = 0;

    function scheduleTrackRedraw(key) {
      if (!key) return;
      pendingRedrawKeys[key] = true;
      if (redrawRafId) return;
      redrawRafId = global.requestAnimationFrame(function () {
        redrawRafId = 0;
        var keys = Object.keys(pendingRedrawKeys);
        pendingRedrawKeys = {};
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          for (var j = 0; j < tracks.length; j++) {
            if (tracks[j].def.key === k) {
              drawTrackBandTexture(tracks[j]);
              break;
            }
          }
        }
      });
    }

    return {
      replayIntro: replayIntro,
      setForm: function (nextForm, changedKey) {
        var prevName = state.form.name;
        Object.assign(state.form, nextForm || {});
        if (state.form.name !== prevName) drawCoreSeal();
        if (changedKey) {
          scheduleTrackRedraw(changedKey);
        } else {
          tracks.forEach(function (t) { drawTrackBandTexture(t); });
        }
        computeTargetAngles(false);
      },

      setActiveTrack: function (key) {
        var nextKey = key || null;
        if (state.activeKey === nextKey) return;
        var prevKey = state.activeKey;
        state.activeKey = nextKey;
        var pal = getPalette(state.theme);
        // 零重绘切换：仅更新 3D 矢量高亮（前/后 2 轨）与材质透明度，避免点击按钮时重绘 6 张 2K 贴图造成卡顿
        tracks.forEach(function (t) {
          var isAct = state.activeKey === t.def.key;
          t.baseOpacity = isAct ? 1.0 : (state.activeKey ? 0.42 : 0.88);
          t.bandMesh.material.opacity = t.baseOpacity * (typeof t.introAlpha === 'number' ? t.introAlpha : 1);
          if (t.def.key === prevKey || t.def.key === nextKey) {
            rebuildTrackVectors(t, pal);
          }
        });
      },

      setExplode: function (val) {
        state.explode = Math.max(0, Math.min(1.25, Number(val)));
      },

      setTheme: function (mode) {
        state.theme = mode === 'night' ? 'night' : 'day';
        applyTheme();
      },

      triggerLockSequence: function (onDone) {
        state.lockedFlash = 1;
        tracks.forEach(function (t, i) {
          t.currentAngle += (i % 2 === 0 ? 0.42 : -0.42);
        });
        if (typeof onDone === 'function') global.setTimeout(onDone, 520);
      },

      destroy: function () {
        global.cancelAnimationFrame(rafId);
        canvas.removeEventListener('pointerdown', onPointerDown);
        global.removeEventListener('pointermove', onPointerMove);
        global.removeEventListener('pointerup', onPointerUp);
        global.removeEventListener('resize', resize);
        renderer.dispose();
      }
    };
  }

  ZQK.ZiweiV2Astrolabe = {
    create: createZiweiV2Astrolabe,
    CITIES: DEFAULT_CITIES,
    getYearGanzhi: getYearGanzhi,
    getShichenIndex: getShichenIndex,
    SHICHEN: SHICHEN,
    MONTH_CN: MONTH_CN,
    MONTH_JIAN: MONTH_JIAN,
    DAY_CN: DAY_CN,
    PALACES_12: PALACES_12
  };
})(window);
