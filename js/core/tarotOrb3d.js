(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var ZODIAC_GLYPHS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
  var OCCULT_RUNES = [
    'ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ',
    'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛏ', 'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ', 'ᛜ', 'ᛞ', 'ᛟ',
    '☉', '☽', '☿', '♀', '♂', '♃', '♄', '⚸'
  ];
  var LATIN_INSCRIPTIONS = [
    'ARCANA', 'SOL', 'LUNA', 'IGNIS', 'AQUA', 'AER', 'TERRA', 'FATUM',
    'ASTRUM', 'LUX', 'UMBRA', 'AETHER'
  ];

  function createMistTexture(THREE, mode, isLite) {
    var w = isLite ? 256 : 512;
    var h = isLite ? 128 : 256;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    var scale = isLite ? 0.5 : 1;
    var blobs = isLite ? 32 : 54;
    for (var i = 0; i < blobs; i++) {
      var x = Math.random() * w;
      var y = Math.random() * h;
      var rx = (30 + Math.random() * 82) * scale;
      var ry = (16 + Math.random() * 44) * scale;
      var grad = ctx.createRadialGradient(x, y, 2 * scale, x, y, rx);
      if (mode === 'outer') {
        grad.addColorStop(0, 'rgba(216, 224, 248, 0.28)');
        grad.addColorStop(0.5, 'rgba(136, 150, 206, 0.13)');
        grad.addColorStop(1, 'rgba(18, 22, 48, 0)');
      } else {
        grad.addColorStop(0, 'rgba(255, 226, 148, 0.44)');
        grad.addColorStop(0.4, 'rgba(162, 108, 255, 0.28)');
        grad.addColorStop(0.75, 'rgba(84, 156, 255, 0.12)');
        grad.addColorStop(1, 'rgba(14, 12, 36, 0)');
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createBandTexture(THREE, glyphs, accentColor, glowColor, lineColor, mode) {
    var w = 1536;
    var h = 200;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    // 华丽双金边 + 内刻刻度线（收紧 shadowBlur 让手机高分屏字形与刻度更锐利）
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 6;
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(w, 14);
    ctx.moveTo(0, h - 14); ctx.lineTo(w, h - 14);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(0, 26); ctx.lineTo(w, 26);
    ctx.moveTo(0, h - 26); ctx.lineTo(w, h - 26);
    ctx.stroke();

    // 细密星象刻度齿
    for (var tk = 0; tk < 96; tk++) {
      var tx = (tk / 96) * w;
      var len = tk % 4 === 0 ? 12 : 6;
      ctx.beginPath();
      ctx.moveTo(tx, 26); ctx.lineTo(tx, 26 + len);
      ctx.moveTo(tx, h - 26); ctx.lineTo(tx, h - 26 - len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    var count = glyphs.length;
    var step = w / count;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;

    for (var i = 0; i < count; i++) {
      var x = i * step + step / 2;
      if (mode === 'zodiac') {
        // 每个黄道符号配微型发光魔法圆框
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(x, h / 2, 46, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = accentColor;
      ctx.font =
        mode === 'zodiac'
          ? 'bold 66px Georgia, "Segoe UI Symbol", serif'
          : mode === 'latin'
            ? 'bold 36px Georgia, "Times New Roman", serif'
            : 'bold 54px Georgia, "Segoe UI Symbol", serif';
      ctx.fillText(glyphs[i], x, h / 2 + 2);

      // 分隔八芒星点
      var sepX = i * step;
      ctx.fillStyle = accentColor;
      ctx.beginPath();
      ctx.moveTo(sepX, h / 2 - 10);
      ctx.lineTo(sepX + 4, h / 2 - 4);
      ctx.lineTo(sepX + 10, h / 2);
      ctx.lineTo(sepX + 4, h / 2 + 4);
      ctx.lineTo(sepX, h / 2 + 10);
      ctx.lineTo(sepX - 4, h / 2 + 4);
      ctx.lineTo(sepX - 10, h / 2);
      ctx.lineTo(sepX - 4, h / 2 - 4);
      ctx.closePath();
      ctx.fill();
    }

    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  // 1024x1024 高清锐利西幻大魔法阵纹理（移动端与桌面端统一 1024x1024 + 各向异性过滤，绝不发糊）
  function createGrandMagicCircleTexture(THREE) {
    var size = 1024;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var c = size / 2;

    ctx.clearRect(0, 0, size, size);
    ctx.shadowColor = 'rgba(255, 206, 108, 0.9)';
    ctx.shadowBlur = 9;

    // 柔和魔力底晕
    var bgGlow = ctx.createRadialGradient(c, c, 120, c, c, 495);
    bgGlow.addColorStop(0, 'rgba(176, 122, 255, 0.22)');
    bgGlow.addColorStop(0.55, 'rgba(246, 204, 114, 0.14)');
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bgGlow;
    ctx.beginPath();
    ctx.arc(c, c, 495, 0, Math.PI * 2);
    ctx.fill();

    // 同心精雕魔力环
    var rings = [
      { r: 492, w: 4.0, col: '#ffe8a8' },
      { r: 474, w: 1.8, col: 'rgba(255, 224, 146, 0.8)' },
      { r: 406, w: 3.0, col: '#ffd98a' },
      { r: 386, w: 1.4, col: 'rgba(206, 168, 255, 0.85)' },
      { r: 320, w: 2.4, col: '#d8b4ff' },
      { r: 248, w: 2.0, col: '#ffe19c' },
      { r: 170, w: 1.6, col: 'rgba(148, 214, 255, 0.85)' }
    ];
    for (var i = 0; i < rings.length; i++) {
      ctx.strokeStyle = rings[i].col;
      ctx.lineWidth = rings[i].w;
      ctx.beginPath();
      ctx.arc(c, c, rings[i].r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 72 等分外环星象精细刻度
    ctx.strokeStyle = 'rgba(255, 226, 154, 0.72)';
    for (var tk = 0; tk < 72; tk++) {
      var ta = (tk * Math.PI * 2) / 72;
      var innerR = tk % 6 === 0 ? 406 : 458;
      ctx.lineWidth = tk % 6 === 0 ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(ta) * innerR, c + Math.sin(ta) * innerR);
      ctx.lineTo(c + Math.cos(ta) * 474, c + Math.sin(ta) * 474);
      ctx.stroke();
    }

    // 交叠双正方形（古典八芒星大法阵）
    ctx.strokeStyle = '#ffe59f';
    ctx.lineWidth = 2.6;
    for (var sq = 0; sq < 2; sq++) {
      ctx.beginPath();
      for (var v = 0; v <= 4; v++) {
        var sa = (v * Math.PI) / 2 + (sq === 0 ? 0 : Math.PI / 4);
        var sx = c + Math.cos(sa) * 386;
        var sy = c + Math.sin(sa) * 386;
        if (v === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // 交叠双等边三角形（炼金六芒星）
    ctx.strokeStyle = '#d4b0ff';
    ctx.lineWidth = 2.2;
    for (var tri = 0; tri < 2; tri++) {
      ctx.beginPath();
      for (var tv = 0; tv <= 3; tv++) {
        var tra = (tv * 2 * Math.PI) / 3 + (tri === 0 ? -Math.PI / 2 : Math.PI / 2);
        var tx = c + Math.cos(tra) * 320;
        var ty = c + Math.sin(tra) * 320;
        if (tv === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
    }

    // 6 个节点子法阵圆
    for (var n = 0; n < 6; n++) {
      var na = (n * Math.PI) / 3 - Math.PI / 2;
      var nx = c + Math.cos(na) * 320;
      var ny = c + Math.sin(na) * 320;
      ctx.fillStyle = 'rgba(18, 16, 44, 0.72)';
      ctx.beginPath();
      ctx.arc(nx, ny, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe29c';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = '#fff1c4';
      ctx.font = 'bold 30px Georgia, "Segoe UI Symbol", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(OCCULT_RUNES[24 + n], nx, ny + 1);
    }

    // 外环 12 黄道十二宫金符
    ctx.fillStyle = '#fff0be';
    ctx.font = 'bold 42px Georgia, "Segoe UI Symbol", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var z = 0; z < 12; z++) {
      var za = (z * Math.PI) / 6 + Math.PI / 12;
      ctx.save();
      ctx.translate(c + Math.cos(za) * 440, c + Math.sin(za) * 440);
      ctx.rotate(za + Math.PI / 2);
      ctx.fillText(ZODIAC_GLYPHS[z], 0, 0);
      ctx.restore();
    }

    // 内环 24 古卢恩秘法铭文
    ctx.fillStyle = '#e3ccff';
    ctx.font = 'bold 28px Georgia, "Segoe UI Symbol", serif';
    for (var r = 0; r < 24; r++) {
      var ra = (r * Math.PI * 2) / 24;
      ctx.save();
      ctx.translate(c + Math.cos(ra) * 210, c + Math.sin(ra) * 210);
      ctx.rotate(ra + Math.PI / 2);
      ctx.fillText(OCCULT_RUNES[r], 0, 0);
      ctx.restore();
    }

    return new THREE.CanvasTexture(canvas);
  }

  // 128x128 锐利璀璨四芒星芒纹理（针尖亮核 + 纤细十字星芒，彻底告别糊成一团的软圆点）
  function createSparkTexture(THREE) {
    var size = 128;
    var c = size / 2;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // 极薄紧致光晕（不发糊）
    var halo = ctx.createRadialGradient(c, c, 1, c, c, 34);
    halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
    halo.addColorStop(0.22, 'rgba(255, 255, 255, 0.72)');
    halo.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
    halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(c, c, 34, 0, Math.PI * 2);
    ctx.fill();

    // 清晰纤细的十字四芒星射线
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(c, 4);
    ctx.quadraticCurveTo(c + 3.5, c - 3.5, size - 4, c);
    ctx.quadraticCurveTo(c + 3.5, c + 3.5, c, size - 4);
    ctx.quadraticCurveTo(c - 3.5, c + 3.5, 4, c);
    ctx.quadraticCurveTo(c - 3.5, c - 3.5, c, 4);
    ctx.closePath();
    ctx.fill();

    // 45° 次级微星芒
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(Math.PI / 4);
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(2.5, -2.5, 26, 0);
    ctx.quadraticCurveTo(2.5, 2.5, 0, 26);
    ctx.quadraticCurveTo(-2.5, 2.5, -26, 0);
    ctx.quadraticCurveTo(-2.5, -2.5, 0, -26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 极亮星核
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c, c, 6.5, 0, Math.PI * 2);
    ctx.fill();

    return new THREE.CanvasTexture(canvas);
  }

  // 高级西幻星界宝石四色盘（鎏金 42% / 冰青蓝宝 26% / 秘紫 20% / 玫瑰星云 12%）
  function pickCelestialColor(THREE, idx) {
    var r = (idx * 37) % 100;
    if (r < 42) return new THREE.Color(0xffe69c);      // 圣光鎏金
    if (r < 68) return new THREE.Color(0x6ee4ff);      // 星界冰青
    if (r < 88) return new THREE.Color(0xcf92ff);      // 秘法紫晶
    return new THREE.Color(0xff8cb8);                  // 玫瑰星云点缀
  }

  function create(canvasEl) {
    var THREE = root.THREE;
    if (!THREE || !canvasEl) return null;

    var isCoarse = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
    var isSmallScreen = (root.innerWidth || 1280) <= 820;
    var isLite = isCoarse || isSmallScreen;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch (_) {
      return null;
    }

    // 移动端也保留高清 DPR（上限 2）+ 抗锯齿，依靠精简材质/休眠跳过/降 overdraw 保流畅而不降画质
    renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
    var maxAniso = (renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function')
      ? Math.min(4, renderer.capabilities.getMaxAnisotropy())
      : 1;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    var CAM_Z = 8.4;
    camera.position.set(0, 0, CAM_Z);
    camera.lookAt(0, 0, 0);

    // 灯光：昏暗冷月底光 + 炙热可调魔力点光
    scene.add(new THREE.AmbientLight(0x464e7a, 0.8));

    var moonLight = new THREE.DirectionalLight(0xc8daff, 1.35);
    moonLight.position.set(-3.5, 4.8, 4.0);
    scene.add(moonLight);

    var goldRim = new THREE.DirectionalLight(0xf6cf7e, 1.0);
    goldRim.position.set(4.0, 1.8, -2.5);
    scene.add(goldRim);

    var coreLight = new THREE.PointLight(0xd9b3ff, 0.85, 14);
    coreLight.position.set(0, 0.08, 0);
    scene.add(coreLight);

    var stageGroup = new THREE.Group();
    scene.add(stageGroup);

    // ── 1. 3D 水晶球本体 ──
    var orbGroup = new THREE.Group();
    orbGroup.position.set(0, 0.1, 0);
    stageGroup.add(orbGroup);

    var sphereSeg = isLite ? 28 : 36;
    var glassSeg = isLite ? 36 : 48;
    var cylSeg = isLite ? 56 : 72;

    var innerDark = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, sphereSeg, sphereSeg),
      new THREE.MeshBasicMaterial({ color: 0x090c20, transparent: true, opacity: 0.94 })
    );
    orbGroup.add(innerDark);

    var innerMistTex = createMistTexture(THREE, 'inner', isLite);
    var innerMistMat = new THREE.MeshBasicMaterial({
      map: innerMistTex,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var innerMist = new THREE.Mesh(new THREE.SphereGeometry(1.02, sphereSeg, sphereSeg), innerMistMat);
    orbGroup.add(innerMist);

    var outerMistTex = createMistTexture(THREE, 'outer', isLite);
    var outerMistMat = new THREE.MeshBasicMaterial({
      map: outerMistTex,
      transparent: true,
      opacity: 0.74,
      depthWrite: false
    });
    var outerMist = new THREE.Mesh(new THREE.SphereGeometry(1.17, sphereSeg, sphereSeg), outerMistMat);
    orbGroup.add(outerMist);

    var coreGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfff3cf,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.36, isLite ? 16 : 24, isLite ? 16 : 24), coreGlowMat);
    orbGroup.add(coreGlow);

    var glassMat = isLite
      ? new THREE.MeshPhongMaterial({
          color: 0xdce8ff,
          specular: 0xffffff,
          shininess: 140,
          transparent: true,
          opacity: 0.28,
          depthWrite: false
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0xdce8ff,
          metalness: 0.06,
          roughness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
          transparent: true,
          opacity: 0.25,
          reflectivity: 1.0
        });
    var glassSphere = new THREE.Mesh(new THREE.SphereGeometry(1.24, glassSeg, glassSeg), glassMat);
    orbGroup.add(glassSphere);

    // 球内锐利多色星界粒子（移动端分级减载保 60fps）
    var sparkTex = createSparkTexture(THREE);
    var insideCount = isLite ? 110 : 260;
    var insidePos = new Float32Array(insideCount * 3);
    var insideCol = new Float32Array(insideCount * 3);
    var insideMeta = [];
    for (var i = 0; i < insideCount; i++) {
      var rad = 0.16 + Math.random() * 0.92;
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.acos(2 * Math.random() - 1);
      var cIn = pickCelestialColor(THREE, i);
      insideMeta.push({
        rad: rad,
        theta: theta,
        phi: phi,
        speed: (0.28 + Math.random() * 0.75) * (i % 2 === 0 ? 1 : -1)
      });
      insidePos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      insidePos[i * 3 + 1] = rad * Math.cos(phi);
      insidePos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
      insideCol[i * 3] = cIn.r;
      insideCol[i * 3 + 1] = cIn.g;
      insideCol[i * 3 + 2] = cIn.b;
    }
    var insideGeo = new THREE.BufferGeometry();
    insideGeo.setAttribute('position', new THREE.BufferAttribute(insidePos, 3));
    insideGeo.setAttribute('color', new THREE.BufferAttribute(insideCol, 3));
    var insideMat = new THREE.PointsMaterial({
      size: 0.145,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    orbGroup.add(new THREE.Points(insideGeo, insideMat));

    // ── 2. 3D 雕花古铜月相底座 ──
    var pedestalGroup = new THREE.Group();
    pedestalGroup.position.set(0, -1.28, 0);
    stageGroup.add(pedestalGroup);

    var bronzeMat = new THREE.MeshStandardMaterial({ color: 0xc99a4a, metalness: 0.85, roughness: 0.26 });
    var darkBronzeMat = new THREE.MeshStandardMaterial({ color: 0x624419, metalness: 0.8, roughness: 0.36 });

    var cradleRing = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.068, 16, 48), bronzeMat);
    cradleRing.rotation.x = Math.PI / 2;
    cradleRing.position.y = 0.24;
    pedestalGroup.add(cradleRing);

    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1.08, 0.38, 36), darkBronzeMat);
    stem.position.y = 0.02;
    pedestalGroup.add(stem);

    var baseRim = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.058, 14, 48), bronzeMat);
    baseRim.rotation.x = Math.PI / 2;
    baseRim.position.y = -0.16;
    pedestalGroup.add(baseRim);

    var moonGem = new THREE.Mesh(
      new THREE.SphereGeometry(0.092, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0x825712, metalness: 0.72, roughness: 0.18 })
    );
    moonGem.position.set(0, 0.04, 0.94);
    pedestalGroup.add(moonGem);

    // ── 3. 华丽西幻 3D 大魔法阵、三层立体符文环、浮游魔导水晶与魔力电弧 ──
    var runeGroup = new THREE.Group();
    runeGroup.position.set(0, 0.1, 0);
    runeGroup.scale.setScalar(0.55);
    stageGroup.add(runeGroup);

    // 3a. 外层立体 3D 黄道十二宫炽金环带
    var zodiacTex = createBandTexture(THREE, ZODIAC_GLYPHS, '#fff0ba', '#ffbf47', 'rgba(255, 212, 118, 0.92)', 'zodiac');
    zodiacTex.anisotropy = maxAniso;
    var zodiacMat = new THREE.MeshBasicMaterial({
      map: zodiacTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var zodiacBand = new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.02, 0.44, cylSeg, 1, true), zodiacMat);
    zodiacBand.rotation.set(0.32, 0, -0.18);
    runeGroup.add(zodiacBand);

    // 3b. 中层立体倾斜 3D 古卢恩神秘学符文紫金环带
    var occultTex = createBandTexture(THREE, OCCULT_RUNES, '#e6cbff', '#a864ff', 'rgba(196, 146, 255, 0.9)', 'runes');
    occultTex.anisotropy = maxAniso;
    var occultMat = new THREE.MeshBasicMaterial({
      map: occultTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var occultBand = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.34, cylSeg, 1, true), occultMat);
    occultBand.rotation.set(-0.68, 0.42, 0.46);
    runeGroup.add(occultBand);

    // 3c. 第三层反倾拉丁咒文星界圣蓝环带
    var latinTex = createBandTexture(THREE, LATIN_INSCRIPTIONS, '#b9e8ff', '#5cb8ff', 'rgba(130, 210, 255, 0.85)', 'latin');
    latinTex.anisotropy = maxAniso;
    var latinMat = new THREE.MeshBasicMaterial({
      map: latinTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var latinBand = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 0.25, cylSeg, 1, true), latinMat);
    latinBand.rotation.set(1.06, -0.35, 0.52);
    runeGroup.add(latinBand);

    // 3d. 底部/赤道华丽大魔法阵（双层逆向叠转，开启各向异性过滤保证斜视角极致清晰）
    var grandTex = createGrandMagicCircleTexture(THREE);
    grandTex.anisotropy = maxAniso;
    grandTex.minFilter = THREE.LinearMipmapLinearFilter;
    grandTex.magFilter = THREE.LinearFilter;
    var grandMat1 = new THREE.MeshBasicMaterial({
      map: grandTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var grandCircle1 = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 5.1), grandMat1);
    grandCircle1.rotation.x = -Math.PI / 2 + 0.26;
    grandCircle1.position.y = -0.78;
    runeGroup.add(grandCircle1);

    var grandMat2 = new THREE.MeshBasicMaterial({
      map: grandTex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    var grandCircle2 = new THREE.Mesh(new THREE.PlaneGeometry(3.55, 3.55), grandMat2);
    grandCircle2.rotation.x = -Math.PI / 2 - 0.14;
    grandCircle2.position.y = 0.92;
    runeGroup.add(grandCircle2);

    // 3e. 6 枚 3D 浮游魔导水晶棱柱（Floating Arcane Shards）
    var shardGeo = new THREE.OctahedronGeometry(0.14, 0);
    shardGeo.scale(0.62, 1.75, 0.62);
    var shardMat = new THREE.MeshStandardMaterial({
      color: 0xe3ccff,
      emissive: 0x7b42d6,
      emissiveIntensity: 0.9,
      metalness: 0.45,
      roughness: 0.15,
      transparent: true,
      opacity: 0
    });
    var shards = [];
    for (var s = 0; s < 6; s++) {
      var sh = new THREE.Mesh(shardGeo, shardMat);
      runeGroup.add(sh);
      shards.push({
        mesh: sh,
        baseAngle: (s / 6) * Math.PI * 2,
        yOffset: (s % 2 === 0 ? 0.48 : -0.34),
        orbitR: 2.38
      });
    }

    // 3f. 6 条实时跃动的 3D 秘法魔力电弧（Arcane Lightning Filaments）
    var arcSegs = isLite ? 7 : 12;
    var arcs = [];
    var arcMat = new THREE.LineBasicMaterial({
      color: 0xffe6a6,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending
    });
    for (var a = 0; a < 6; a++) {
      var aPos = new Float32Array((arcSegs + 1) * 3);
      var aGeo = new THREE.BufferGeometry();
      aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
      var line = new THREE.Line(aGeo, arcMat);
      runeGroup.add(line);
      arcs.push({ geo: aGeo, shardIdx: a });
    }

    // 3g. 球外双层星界粒子：细密锐利多色星尘 + 璀璨主星芒（移动端分级保流畅）
    var outerCount = isLite ? 90 : 220;
    var outerPos = new Float32Array(outerCount * 3);
    var outerCol = new Float32Array(outerCount * 3);
    var outerMeta = [];
    for (var j = 0; j < outerCount; j++) {
      var orad = 1.48 + Math.random() * 1.65;
      var oang = Math.random() * Math.PI * 2;
      var oy = (Math.random() - 0.5) * 2.6;
      var cOut = pickCelestialColor(THREE, j + 11);
      outerMeta.push({
        rad: orad,
        ang: oang,
        y: oy,
        speed: (0.4 + Math.random() * 0.95) * (j % 2 === 0 ? 1 : -1)
      });
      outerPos[j * 3] = Math.cos(oang) * orad;
      outerPos[j * 3 + 1] = oy;
      outerPos[j * 3 + 2] = Math.sin(oang) * orad;
      outerCol[j * 3] = cOut.r;
      outerCol[j * 3 + 1] = cOut.g;
      outerCol[j * 3 + 2] = cOut.b;
    }
    var outerGeo = new THREE.BufferGeometry();
    outerGeo.setAttribute('position', new THREE.BufferAttribute(outerPos, 3));
    outerGeo.setAttribute('color', new THREE.BufferAttribute(outerCol, 3));
    var outerPointsMat = new THREE.PointsMaterial({
      size: 0.16,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    runeGroup.add(new THREE.Points(outerGeo, outerPointsMat));

    var heroCount = isLite ? 20 : 42;
    var heroPos = new Float32Array(heroCount * 3);
    var heroCol = new Float32Array(heroCount * 3);
    var heroMeta = [];
    for (var h = 0; h < heroCount; h++) {
      var hrad = 1.62 + Math.random() * 1.8;
      var hang = (h / heroCount) * Math.PI * 2;
      var hy = (Math.random() - 0.5) * 2.4;
      var cHero = pickCelestialColor(THREE, h * 3 + 5);
      heroMeta.push({ rad: hrad, ang: hang, y: hy, speed: (0.3 + Math.random() * 0.55) * (h % 2 === 0 ? 1 : -1) });
      heroPos[h * 3] = Math.cos(hang) * hrad;
      heroPos[h * 3 + 1] = hy;
      heroPos[h * 3 + 2] = Math.sin(hang) * hrad;
      heroCol[h * 3] = cHero.r;
      heroCol[h * 3 + 1] = cHero.g;
      heroCol[h * 3 + 2] = cHero.b;
    }
    var heroGeo = new THREE.BufferGeometry();
    heroGeo.setAttribute('position', new THREE.BufferAttribute(heroPos, 3));
    heroGeo.setAttribute('color', new THREE.BufferAttribute(heroCol, 3));
    var heroPointsMat = new THREE.PointsMaterial({
      size: 0.34,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    runeGroup.add(new THREE.Points(heroGeo, heroPointsMat));

    // 3h. 三重立体 3D 爆发光环
    var burstRings = [];
    var burstConfigs = [
      { color: 0xfff0be, rotX: 0, rotY: 0, speed: 3.1 },
      { color: 0xd09eff, rotX: 0.72, rotY: 0.4, speed: 2.5 },
      { color: 0x8cd8ff, rotX: -0.68, rotY: -0.5, speed: 2.1 }
    ];
    for (var br = 0; br < burstConfigs.length; br++) {
      var bMat = new THREE.MeshBasicMaterial({
        color: burstConfigs[br].color,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var bMesh = new THREE.Mesh(new THREE.RingGeometry(1.14, 1.38, 64), bMat);
      bMesh.position.set(0, 0.1, 0.15);
      bMesh.rotation.set(burstConfigs[br].rotX, burstConfigs[br].rotY, 0);
      stageGroup.add(bMesh);
      burstRings.push({ mesh: bMesh, mat: bMat, speed: burstConfigs[br].speed });
    }

    var ctrl = {
      holding: false,
      awake: false,
      charge: 0,
      burst: 0,
      reveal: 0,
      elapsed: 0,
      pointerX: 0,
      pointerY: 0,
      anchorX: 0.5,
      anchorY: 0.45,
      anchorPx: 230,
      anchorVisible: true,
      destroyed: false
    };

    var viewW = root.innerWidth || 1280;
    var viewH = root.innerHeight || 720;

    function resize() {
      if (ctrl.destroyed) return;
      viewW = root.innerWidth || canvasEl.clientWidth || 1280;
      viewH = root.innerHeight || canvasEl.clientHeight || 720;
      renderer.setSize(viewW, viewH, false);
      camera.aspect = viewW / Math.max(1, viewH);
      camera.updateProjectionMatrix();
    }
    resize();

    function setAnchor(cx, cy, sizePx, visible) {
      ctrl.anchorX = cx;
      ctrl.anchorY = cy;
      ctrl.anchorPx = sizePx || 230;
      ctrl.anchorVisible = visible !== false;
    }

    function setPointer(nx, ny) {
      ctrl.pointerX = Math.max(-1, Math.min(1, nx || 0));
      ctrl.pointerY = Math.max(-1, Math.min(1, ny || 0));
    }

    function setState(patch) {
      if (!patch) return;
      if (typeof patch.holding === 'boolean') ctrl.holding = patch.holding;
      if (typeof patch.awake === 'boolean') ctrl.awake = patch.awake;
      if (typeof patch.charge === 'number') ctrl.charge = patch.charge;
      if (typeof patch.burst === 'number') ctrl.burst = patch.burst;
    }

    var frameCounter = 0;
    var smoothScale = 0;

    function renderStep(dt) {
      if (ctrl.destroyed) return;
      ctrl.elapsed += dt;
      frameCounter += 1;

      if (!ctrl.anchorVisible) {
        renderer.clear();
        return;
      }

      // 将全屏 WebGL 中的 3D 水晶球精准锚定到屏幕上水晶球触控区的实时坐标，特效完全不受任何盒子裁切！
      var visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * CAM_Z;
      var visW = visH * (viewW / Math.max(1, viewH));
      var worldX = ((ctrl.anchorX / Math.max(1, viewW)) - 0.5) * visW;
      var worldY = (0.5 - (ctrl.anchorY / Math.max(1, viewH))) * visH;
      var unitsPerPx = visH / Math.max(1, viewH);
      // 同时按触控区高度与屏幕可用宽度约束，确保手机竖屏下水晶球精致、外层魔法阵完整不溢出屏幕
      var heightScale = (ctrl.anchorPx * (isLite ? 0.62 : 0.72) * unitsPerPx) / 2.48;
      var widthLimitScale = (visW * (isLite ? 0.86 : 0.92)) / 5.2;
      var targetScale = Math.max(0.24, Math.min(1.42, heightScale, widthLimitScale));

      if (!smoothScale) smoothScale = targetScale;
      else smoothScale += (targetScale - smoothScale) * Math.min(1, dt * 10);

      stageGroup.position.set(worldX, worldY, 0);
      stageGroup.scale.setScalar(smoothScale);

      var targetReveal = (ctrl.holding || ctrl.awake || ctrl.charge > 0.04 || ctrl.burst > 0.05) ? 1 : 0;
      var lerpSpeed = targetReveal > ctrl.reveal ? 4.2 : 1.7;
      ctrl.reveal += (targetReveal - ctrl.reveal) * Math.min(1, dt * lerpSpeed);

      var c = ctrl.charge;
      var b = ctrl.burst;
      var rv = ctrl.reveal;
      var spinBoost = 1 + c * 6.8 + b * 5.2;

      // 鼠标微视差 + 高蓄能时的轻微魔力震颤
      var tremorX = c > 0.45 ? (Math.random() - 0.5) * 0.035 * c : 0;
      var tremorY = c > 0.45 ? (Math.random() - 0.5) * 0.035 * c : 0;
      orbGroup.position.set(tremorX, 0.1 + tremorY, 0);

      stageGroup.rotation.y += (ctrl.pointerX * 0.24 - stageGroup.rotation.y) * Math.min(1, dt * 4);
      stageGroup.rotation.x += (ctrl.pointerY * 0.15 - stageGroup.rotation.x) * Math.min(1, dt * 4);

      // 球内星雾涌动
      outerMistTex.offset.x += dt * 0.048 * spinBoost;
      outerMistTex.offset.y += dt * 0.02 * spinBoost;
      innerMistTex.offset.x -= dt * 0.11 * spinBoost;
      innerMistTex.offset.y += dt * 0.042 * spinBoost;

      outerMistMat.opacity = Math.max(0.14, (isLite ? 0.54 : 0.68) - c * 0.36);
      innerMistMat.opacity = Math.min(1, 0.38 + c * 0.62 + b * 0.4);
      coreGlowMat.opacity = Math.min(1, 0.14 + c * 0.8 + b * 0.95);
      coreGlow.scale.setScalar(0.9 + c * 1.05 + b * 1.6);

      coreLight.intensity = 0.85 + rv * 1.15 + c * 4.2 + b * 5.0;
      coreLight.color.setHex(c > 0.3 || b > 0.15 ? 0xffe092 : 0xc0a0ff);

      // 球内螺旋星尘
      var posArr = insideGeo.attributes.position.array;
      for (var i = 0; i < insideCount; i++) {
        var m = insideMeta[i];
        m.theta += dt * m.speed * (0.5 + c * 6.2 + b * 4.2);
        var curR = m.rad * (1 - c * 0.45 + b * 0.28);
        posArr[i * 3] = curR * Math.sin(m.phi) * Math.cos(m.theta);
        posArr[i * 3 + 1] = curR * Math.cos(m.phi);
        posArr[i * 3 + 2] = curR * Math.sin(m.phi) * Math.sin(m.theta);
      }
      insideGeo.attributes.position.needsUpdate = true;

      // ── 3D 西幻魔法阵 & 三层符文星环舒展（未唤醒时完全隐藏并跳过计算，省电防卡顿） ──
      var runesActive = rv > 0.012;
      runeGroup.visible = runesActive;

      if (runesActive) {
        var ringScale = 0.54 + rv * 0.46 + c * 0.11;
        runeGroup.scale.setScalar(ringScale);

        zodiacMat.opacity = rv * (0.78 + c * 0.22);
        occultMat.opacity = rv * (0.72 + c * 0.28);
        latinMat.opacity = rv * (0.52 + c * 0.44);
        grandMat1.opacity = rv * (0.64 + c * 0.36);
        grandMat2.opacity = rv * (0.36 + c * 0.52);
        outerPointsMat.opacity = rv * (0.78 + c * 0.22);
        heroPointsMat.opacity = rv * (0.72 + Math.sin(ctrl.elapsed * 5.2) * 0.16 + c * 0.25);

        zodiacBand.rotation.y += dt * (0.36 + c * 2.1);
        occultBand.rotation.y -= dt * (0.52 + c * 2.6);
        occultBand.rotation.z += dt * (0.14 + c * 0.55);
        latinBand.rotation.y += dt * (0.44 + c * 2.4);
        latinBand.rotation.x += dt * (0.08 + c * 0.32);
        grandCircle1.rotation.z += dt * (0.26 + c * 1.65);
        grandCircle2.rotation.z -= dt * (0.38 + c * 2.1);

        // 浮游魔导水晶公转 + 炙金发光
        shardMat.opacity = rv * (0.82 + c * 0.18);
        shardMat.emissive.setHex(c > 0.35 || b > 0.15 ? 0xffb83d : 0x8b4eff);
        shardMat.emissiveIntensity = 0.7 + rv * 0.6 + c * 2.6 + b * 3.0;
        for (var s = 0; s < shards.length; s++) {
          var sd = shards[s];
          var ang = sd.baseAngle + ctrl.elapsed * (0.55 + c * 2.2);
          var sr = sd.orbitR * (1 - c * 0.12 + b * 0.26);
          var sy = sd.yOffset + Math.sin(ctrl.elapsed * 2.4 + s) * 0.18;
          sd.mesh.position.set(Math.cos(ang) * sr, sy, Math.sin(ang) * sr);
          sd.mesh.rotation.y += dt * (1.4 + c * 5.0);
          sd.mesh.rotation.z = Math.sin(ctrl.elapsed * 1.8 + s) * 0.25;
        }

        // 实时跃动 3D 秘法魔力电弧（移动端隔帧更新抖动，减半 GPU 缓冲上传）
        arcMat.opacity = rv * (c > 0.05 || b > 0.05 ? Math.min(0.95, 0.28 + c * 0.72 + b * 0.8) : 0.16);
        arcMat.color.setHex(c > 0.45 ? 0xfff0b8 : 0xd0a2ff);
        if (!isLite || (frameCounter & 1) === 0) {
          for (var a = 0; a < arcs.length; a++) {
            var targetPos = shards[arcs[a].shardIdx].mesh.position;
            var aArr = arcs[a].geo.attributes.position.array;
            for (var seg = 0; seg <= arcSegs; seg++) {
              var t = seg / arcSegs;
              var jitter = (seg === 0 || seg === arcSegs) ? 0 : (0.08 + c * 0.18) * Math.sin(t * Math.PI);
              aArr[seg * 3] = targetPos.x * t + (Math.random() - 0.5) * jitter;
              aArr[seg * 3 + 1] = targetPos.y * t + (Math.random() - 0.5) * jitter;
              aArr[seg * 3 + 2] = targetPos.z * t + (Math.random() - 0.5) * jitter;
            }
            arcs[a].geo.attributes.position.needsUpdate = true;
          }
        }

        // 球外双层多色星尘旋涡 + 璀璨主星芒
        var oArr = outerGeo.attributes.position.array;
        for (var j = 0; j < outerCount; j++) {
          var om = outerMeta[j];
          om.ang += dt * om.speed * (0.55 + c * 3.1 + b * 2.2);
          var radPull = om.rad * (1 - c * 0.26 + b * 0.48);
          oArr[j * 3] = Math.cos(om.ang) * radPull;
          oArr[j * 3 + 1] = om.y + Math.sin(om.ang * 2.2) * 0.12;
          oArr[j * 3 + 2] = Math.sin(om.ang) * radPull;
        }
        outerGeo.attributes.position.needsUpdate = true;

        var hArr = heroGeo.attributes.position.array;
        for (var h = 0; h < heroCount; h++) {
          var hm = heroMeta[h];
          hm.ang += dt * hm.speed * (0.5 + c * 2.6 + b * 2.5);
          var hPull = hm.rad * (1 - c * 0.22 + b * 0.55);
          hArr[h * 3] = Math.cos(hm.ang) * hPull;
          hArr[h * 3 + 1] = hm.y + Math.cos(hm.ang * 2.0 + h) * 0.16;
          hArr[h * 3 + 2] = Math.sin(hm.ang) * hPull;
        }
        heroGeo.attributes.position.needsUpdate = true;
      }

      // 三重 3D 爆发光环
      var hasBurst = b > 0.01;
      for (var br = 0; br < burstRings.length; br++) {
        var ring = burstRings[br];
        ring.mesh.visible = hasBurst;
        if (hasBurst) {
          ring.mat.opacity = b * 0.95;
          ring.mesh.scale.setScalar(0.95 + (1 - b) * ring.speed);
        }
      }

      renderer.render(scene, camera);
    }

    function destroy() {
      ctrl.destroyed = true;
      innerMistTex.dispose();
      outerMistTex.dispose();
      zodiacTex.dispose();
      occultTex.dispose();
      latinTex.dispose();
      grandTex.dispose();
      sparkTex.dispose();
      insideGeo.dispose();
      outerGeo.dispose();
      heroGeo.dispose();
      shardGeo.dispose();
      for (var a = 0; a < arcs.length; a++) arcs[a].geo.dispose();
      renderer.dispose();
    }

    return {
      resize: resize,
      setAnchor: setAnchor,
      setState: setState,
      setPointer: setPointer,
      renderStep: renderStep,
      destroy: destroy
    };
  }

  ZQK.TarotOrb3D = {
    create: create
  };
})(typeof window !== 'undefined' ? window : globalThis);
