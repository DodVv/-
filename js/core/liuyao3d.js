(function (root) {
  'use strict';

  const ZQK = root.ZQK;
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const TRAY_RADIUS = 2.65;
  const DISK_RADIUS = 2.72;
  const COIN_RADIUS = 0.68;
  const COIN_THICKNESS = 0.12;
  const BOX_HALF = 54 * 1.08 * 2 / 512;
  const TIME_STEP = 1 / 120;
  const SHAKE_TIME = 0.52;
  const FIRST_RELEASE = 0.17;
  const RELEASE_GAP = 0.16;
  const TOSS_LIMIT = 2.4;
  const KAITI = '"Kaiti SC", STKaiti, KaiTi, "楷体", FangSong, serif';
  const ART = ['turtle-shell-mask', 'turtle-shell-ink', 'turtle-shell-accent',
    'coin-front-ink', 'coin-front-accent', 'coin-back-ink', 'coin-back-accent'];
  const TRIGRAMS = [
    ['离', '101'], ['坤', '000'], ['兑', '011'], ['乾', '111'],
    ['坎', '010'], ['艮', '100'], ['震', '001'], ['巽', '110']
  ];
  const DAY = {
    paper: '#FAF6EC', recess: '#EEE6D5', rim: '#E2D9C6', shell: '#FAF6EC',
    ink: '#26221E', shellInk: '#292520', gold: '#B6893E', red: '#AD4238',
    ring: 'rgba(176,134,62,0.34)', fine: 'rgba(176,134,62,0.22)',
    label: '#795E34', shadow: '#483A2C'
  };
  const NIGHT = {
    paper: '#111622', recess: '#202736', rim: '#353541', shell: '#111622',
    ink: '#F0E4C8', shellInk: '#F0E4C8', gold: '#E6C27A', red: '#EE584A',
    ring: 'rgba(230,194,122,0.48)', fine: 'rgba(230,194,122,0.28)',
    label: '#E6C27A', shadow: '#080B12'
  };
  let webGL2Supported;

  function isSupported() {
    if (!root.THREE || !root.CANNON) return false;
    if (webGL2Supported !== undefined) return webGL2Supported;
    try {
      const gl = root.document.createElement('canvas').getContext('webgl2');
      if (!gl || gl.isContextLost()) return false;
      const release = gl.getExtension('WEBGL_lose_context');
      if (release) release.loseContext();
      webGL2Supported = true;
      return true;
    } catch (error) {
      return false;
    }
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function ease(value) {
    const t = clamp(value, 0, 1);
    return t * t * (3 - 2 * t);
  }

  function random(min, max) {
    return min + Math.random() * (max - min);
  }

  function canvas2D(width, height) {
    const canvas = root.document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext('2d');
  }

  function strokeCircle(ctx, x, y, radius, width, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function paintTray(ctx, palette) {
    const center = 512;
    const paper = ctx.createRadialGradient(459, 427, 30, center, center, 515);
    paper.addColorStop(0, palette.paper);
    paper.addColorStop(0.84, palette.paper);
    paper.addColorStop(0.96, palette.recess);
    paper.addColorStop(0.985, palette.paper);
    paper.addColorStop(1, palette.recess);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, 1024, 1024);

    for (const radius of [240, 254, 321, 338, 432, 449, 493, 502]) {
      strokeCircle(ctx, center, center, radius, radius === 493 ? 2.2 : 1.35, palette.ring);
    }
    for (let i = 0; i < 64; i++) {
      const angle = i * TAU / 64 - Math.PI / 2;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const major = i % 8 === 0;
      const inner = major ? 460 : 471;
      ctx.beginPath();
      ctx.moveTo(center + x * inner, center + y * inner);
      ctx.lineTo(center + x * 488, center + y * 488);
      ctx.strokeStyle = major ? palette.ring : palette.fine;
      ctx.lineWidth = major ? 2.5 : 1.7;
      ctx.stroke();
    }

    ctx.font = '42px ' + KAITI;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    TRIGRAMS.forEach(function ([name, bars], i) {
      const angle = i * TAU / 8 - Math.PI / 2;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      const dx = center + x * 441;
      const dy = center + y * 441;
      ctx.beginPath();
      ctx.moveTo(dx + 8 * x, dy + 8 * y);
      ctx.lineTo(dx - 4.5 * y, dy + 4.5 * x);
      ctx.lineTo(dx - 8 * x, dy - 8 * y);
      ctx.lineTo(dx + 4.5 * y, dy - 4.5 * x);
      ctx.closePath();
      ctx.strokeStyle = palette.gold;
      ctx.lineWidth = 1.45;
      ctx.stroke();

      ctx.fillStyle = palette.label;
      ctx.fillText(name, center + x * 399, center + y * 399);
      ctx.fillStyle = palette.gold;
      const bx = center + x * 353 - 20;
      const by = center + y * 353 - 10;
      for (let row = 0; row < 3; row++) {
        ctx.fillRect(bx, by + 8 * row, bars[row] === '1' ? 40 : 16, 3.1);
        if (bars[row] === '0') ctx.fillRect(bx + 24, by + 8 * row, 16, 3.1);
      }
    });
  }

  function paintCoin(ctx, palette, images, back, tint) {
    const face = back ? 'coin-back' : 'coin-front';
    const center = ctx.canvas.width / 2;
    const half = BOX_HALF * center;
    const size = ctx.canvas.width * 1.08;
    const inset = center - size / 2;
    const paper = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
    paper.addColorStop(0, palette.paper);
    paper.addColorStop(0.55, palette.shell);
    paper.addColorStop(1, palette.recess);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

    if (images[face + '-ink']) {
      tint(ctx, images[face + '-ink'], palette.ink, inset, size, 1);
    } else {
      strokeCircle(ctx, center, center, center * 0.80, 2.8, palette.ink);
      strokeCircle(ctx, center, center, center * 0.76, 2, palette.gold);
      if (back) {
        strokeCircle(ctx, center, center, center * 0.60, 1.5, palette.gold);
        for (let i = 0; i < 8; i++) {
          const angle = i * TAU / 8;
          strokeCircle(ctx, center + Math.cos(angle) * center * 0.53,
            center + Math.sin(angle) * center * 0.53, 6, 2.5, palette.ink);
        }
      } else {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '112px ' + KAITI;
        ctx.fillStyle = palette.ink;
        Array.from('開通元寶').forEach(function (character, i) {
          const angle = i * TAU / 4 - Math.PI / 2;
          ctx.fillText(character, center + Math.cos(angle) * center * 0.52,
            center + Math.sin(angle) * center * 0.52);
        });
      }
    }
    strokeCircle(ctx, center, center, center * 0.979, 3.3, palette.ink);
    strokeCircle(ctx, center, center, center * 0.938, 2.4, palette.gold);
    tint(ctx, images[face + '-accent'], palette.gold, inset, size, 0.78);
    ctx.strokeStyle = back ? palette.ink : palette.red;
    ctx.lineWidth = 5;
    ctx.strokeRect(center - half - 2, center - half - 2, half * 2 + 4, half * 2 + 4);
    ctx.clearRect(center - half, center - half, half * 2, half * 2);
  }

  function paintShell(ctx, palette, images, tint) {
    const size = ctx.canvas.width;
    ctx.clearRect(0, 0, size, size);
    if (images['turtle-shell-mask']) {
      tint(ctx, images['turtle-shell-mask'], palette.shell, 0, size, 1);
    } else {
      ctx.beginPath();
      ctx.ellipse(512, 508, 320, 401, 0, 0, TAU);
      ctx.fillStyle = palette.shell;
      ctx.fill();
    }
    if (images['turtle-shell-ink']) {
      tint(ctx, images['turtle-shell-ink'], palette.shellInk, 0, size, 1);
      tint(ctx, images['turtle-shell-accent'], palette.gold, 0, size, 0.88);
      return;
    }

    ctx.strokeStyle = palette.shellInk;
    ctx.lineWidth = 4;
    for (const inset of [3, 18, 38]) {
      ctx.beginPath();
      ctx.ellipse(512, 508, 320 - inset, 401 - inset, 0, 0, TAU);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const y = 250 + i * 126;
      const width = i === 0 || i === 4 ? 70 : 105;
      ctx.beginPath();
      ctx.moveTo(512, y - 68);
      ctx.lineTo(512 + width, y - 27);
      ctx.lineTo(512 + width, y + 27);
      ctx.lineTo(512, y + 68);
      ctx.lineTo(512 - width, y + 27);
      ctx.lineTo(512 - width, y - 27);
      ctx.closePath();
      ctx.stroke();
      const side = Math.sqrt(1 - ((y - 508) / 363) ** 2) * 282;
      for (const sign of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(512 + sign * width, y - 27);
        ctx.quadraticCurveTo(512 + sign * side * 0.7, y - 8, 512 + sign * side, y);
        ctx.stroke();
      }
    }
    strokeCircle(ctx, 512, 508, 22, 3, palette.gold);
  }

  function createStage(canvas, options) {
    const THREE = root.THREE;
    const CANNON = root.CANNON;
    if (!THREE || !CANNON || !canvas) return null;

    let gl;
    try {
      gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    } catch (error) {
      return null;
    }
    if (!gl || gl.isContextLost()) return null;

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, context: gl, alpha: true });
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
    const sun = new THREE.DirectionalLight(0xfff7e8, 1.25);
    sun.position.set(-3.2, 8, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -3.7, right: 3.7, top: 3.7, bottom: -3.7, near: 0.5, far: 17 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.025;
    scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xc3b7a7, 1.65));

    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const tray = makeTexture(1024, 1024);
    const shellMap = makeTexture(1024, 1024);
    const front = makeTexture(1024, 1024);
    const back = makeTexture(1024, 1024);
    const rim = makeTexture(128, 64);
    const scratch = canvas2D(1024, 1024);
    const textures = [tray, shellMap, front, back, rim];

    const diskGeometry = new THREE.CircleGeometry(DISK_RADIUS, 96).rotateX(-Math.PI / 2);
    const disk = new THREE.Mesh(diskGeometry, new THREE.MeshBasicMaterial({ map: tray.texture }));
    const shadow = new THREE.Mesh(diskGeometry, new THREE.ShadowMaterial({ opacity: 0.16, depthWrite: false }));
    shadow.receiveShadow = true;
    shadow.position.y = 0.002;
    scene.add(disk, shadow);

    const shellGeometry = new THREE.PlaneGeometry(3.25, 3.25, 36, 36).rotateX(-Math.PI / 2);
    const shellVertices = shellGeometry.getAttribute('position');
    for (let i = 0; i < shellVertices.count; i++) {
      const x = shellVertices.getX(i) / 1.04;
      const z = shellVertices.getZ(i) / 1.30;
      shellVertices.setY(i, 0.60 * Math.max(0, 1 - x * x - z * z));
    }
    shellGeometry.computeVertexNormals();
    const shell = new THREE.Mesh(shellGeometry, new THREE.MeshStandardMaterial({
      map: shellMap.texture, alphaTest: 0.38, roughness: 1, side: THREE.DoubleSide
    }));
    shell.castShadow = true;
    scene.add(shell);

    const coinGeometry = new THREE.CylinderGeometry(COIN_RADIUS, COIN_RADIUS, COIN_THICKNESS, 64);
    const capUV = coinGeometry.getAttribute('uv');
    const normals = coinGeometry.getAttribute('normal');
    const coinVertices = coinGeometry.getAttribute('position');
    // Map each cap with +X to the right and with its own up direction when facing the camera.
    for (let i = 0; i < capUV.count; i++) {
      const side = normals.getY(i);
      if (side !== 0) capUV.setXY(i, 0.5 + coinVertices.getX(i) / (2 * COIN_RADIUS),
        0.5 - side * coinVertices.getZ(i) / (2 * COIN_RADIUS));
    }
    const coinMaterials = [
      new THREE.MeshStandardMaterial({ map: rim.texture, roughness: 0.85 }),
      new THREE.MeshBasicMaterial({ map: front.texture, alphaTest: 0.5 }),
      new THREE.MeshBasicMaterial({ map: back.texture, alphaTest: 0.5 })
    ];
    const holeWidth = 2 * BOX_HALF * COIN_RADIUS;
    const holeGeometry = new THREE.BoxGeometry(holeWidth, COIN_THICKNESS, holeWidth);
    const holeIndices = [];
    for (const group of holeGeometry.groups) {
      if (group.materialIndex === 2 || group.materialIndex === 3) continue;
      holeIndices.push(...holeGeometry.index.array.slice(group.start, group.start + group.count));
    }
    holeGeometry.setIndex(holeIndices);
    holeGeometry.clearGroups();
    const holeMaterial = new THREE.MeshStandardMaterial({ side: THREE.BackSide, roughness: 1 });

    const up = new CANNON.Vec3(0, 1, 0);
    const faceNormal = new CANNON.Vec3();
    const world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -24, 0),
      frictionGravity: new CANNON.Vec3(0, -24, 0),
      allowSleep: true
    });
    world.solver.iterations = 14;
    // Use one friction pair per contact patch so a face-down coin can slide under tilt.
    world.narrowphase.enableFrictionReduction = true;
    world.defaultContactMaterial.friction = 0.14;
    world.defaultContactMaterial.restitution = 0.22;
    world.defaultContactMaterial.contactEquationRelaxation = 5;
    const wall = new CANNON.Body();
    const floorRotation = new CANNON.Quaternion();
    floorRotation.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), -Math.PI / 2);
    wall.addShape(new CANNON.Plane(), new CANNON.Vec3(), floorRotation);
    const sides = 16;
    const apothem = TRAY_RADIUS * Math.cos(Math.PI / sides);
    for (let i = 0; i < sides; i++) {
      const angle = TAU * i / sides;
      const rotation = new CANNON.Quaternion();
      rotation.setFromAxisAngle(up, -angle - Math.PI / 2);
      wall.addShape(new CANNON.Plane(), new CANNON.Vec3(apothem * Math.cos(angle), 0,
        apothem * Math.sin(angle)), rotation);
    }
    world.addBody(wall);

    const coins = Array.from({ length: 3 }, function () {
      const body = new CANNON.Body({
        mass: 0.36, shape: new CANNON.Cylinder(COIN_RADIUS, COIN_RADIUS, COIN_THICKNESS, 24),
        linearDamping: 0.24, angularDamping: 0.38, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.32
      });
      body.addEventListener('collide', captureImpact);
      const mesh = new THREE.Mesh(coinGeometry, coinMaterials);
      mesh.add(new THREE.Mesh(holeGeometry, holeMaterial));
      mesh.castShadow = true;
      scene.add(mesh);
      return { body: body, mesh: mesh };
    });

    const ringGeometry = new THREE.RingGeometry(0.976, 1, 48).rotateX(-Math.PI / 2);
    const ripples = Array.from({ length: 9 }, function () {
      const ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({
        transparent: true, depthWrite: false
      }));
      ring.visible = false;
      ring.renderOrder = 1;
      scene.add(ring);
      return { mesh: ring, born: 0, strong: false, radius: 0 };
    });

    const mouth = new THREE.Vector3();
    const impacts = new Map();
    const impulse = new CANNON.Vec3();
    const impulseOffset = new CANNON.Vec3(0, 0.075, 0);
    const images = Object.create(null);
    const loading = [];
    let phase = 'idle';
    let phaseStart = 0;
    let pending = null;
    let released = 0;
    let releaseAt = 0;
    let tossDeadline = 0;
    let quietTime = 0;
    let lastFrame = null;
    let frameId;
    let rippleIndex = 0;
    let lastClink = -Infinity;
    let gammaOverride;
    let betaOverride;
    let night;
    let palette;
    let audio;
    let audioOutput;
    let artDirty = true;
    let dirty = true;
    let destroyed = false;

    loadArt();
    setSettled(options && options.initialYao);
    resize();
    const observer = root.ResizeObserver ? new root.ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    root.addEventListener('resize', resize);
    canvas.addEventListener('pointerdown', unlockAudio);
    frameId = root.requestAnimationFrame(frame);

    return {
      triggerToss: triggerToss,
      setSettled: setSettled,
      setTilt: setTilt,
      nudgeCoins: nudgeCoins,
      isBusy: isBusy,
      destroy: destroy
    };

    function makeTexture(width, height) {
      const ctx = canvas2D(width, height);
      const texture = new THREE.CanvasTexture(ctx.canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = anisotropy;
      return { ctx: ctx, texture: texture };
    }

    function loadArt() {
      const localFile = root.location.protocol === 'file:';
      const probe = localFile ? canvas2D(1, 1) : null;
      for (const name of ART) {
        const image = new root.Image();
        loading.push(image);
        image.onload = function () {
          if (probe) {
            // Some file origins allow image display while blocking its use as a WebGL texture.
            try {
              probe.drawImage(image, 0, 0, 1, 1);
              probe.getImageData(0, 0, 1, 1);
            } catch (error) {
              probe.canvas.width = 1;
              return;
            }
          }
          images[name] = image;
          artDirty = true;
        };
        image.src = 'assets/liuyao/' + name + '.webp';
      }
    }

    function tint(ctx, image, color, inset, size, opacity) {
      if (!image) return;
      scratch.globalCompositeOperation = 'source-over';
      scratch.clearRect(0, 0, 1024, 1024);
      scratch.drawImage(image, inset, inset, size, size);
      scratch.globalCompositeOperation = 'source-in';
      scratch.fillStyle = color;
      scratch.fillRect(0, 0, 1024, 1024);
      ctx.globalAlpha = opacity;
      ctx.drawImage(scratch.canvas, 0, 0);
      ctx.globalAlpha = 1;
    }

    function updatePalette() {
      const nextNight = ZQK.State.data.colorMode === 'night';
      if (night !== nextNight) {
        night = nextNight;
        palette = night ? NIGHT : DAY;
        paintTray(tray.ctx, palette);
        tray.texture.needsUpdate = true;
        rim.ctx.fillStyle = palette.rim;
        rim.ctx.fillRect(0, 0, 128, 64);
        rim.ctx.fillStyle = palette.ink;
        rim.ctx.fillRect(0, 4, 128, 4);
        rim.ctx.fillRect(0, 56, 128, 4);
        rim.texture.needsUpdate = true;
        holeMaterial.color.set(palette.rim);
        shadow.material.color.set(palette.shadow);
        shadow.material.opacity = night ? 0.22 : 0.16;
        for (const ripple of ripples) ripple.mesh.material.color.set(ripple.strong ? palette.red : palette.ink);
        artDirty = true;
      }
      if (artDirty) {
        paintShell(shellMap.ctx, palette, images, tint);
        paintCoin(front.ctx, palette, images, false, tint);
        paintCoin(back.ctx, palette, images, true, tint);
        shellMap.texture.needsUpdate = true;
        front.texture.needsUpdate = true;
        back.texture.needsUpdate = true;
        artDirty = false;
        dirty = true;
      }
    }

    function resize() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const distance = 10.4 * Math.max(1, 1 / camera.aspect);
      camera.position.set(0, 0.62 + distance * Math.sin(35 * DEG), distance * Math.cos(35 * DEG));
      camera.lookAt(0, 0.62, 0);
      camera.updateProjectionMatrix();
      dirty = true;
    }

    function isBusy() {
      return phase === 'shaking' || phase === 'pouring';
    }

    function triggerToss(hintYao, onDone) {
      if (destroyed || isBusy()) return;
      pending = { hint: hintYao, done: typeof onDone === 'function' ? onDone : null };
      phase = 'shaking';
      phaseStart = root.performance.now() / 1000;
      quietTime = 0;
      released = 0;
      lastClink = -Infinity;
      for (const coin of coins) {
        world.removeBody(coin.body);
        coin.mesh.visible = false;
      }
      for (const ripple of ripples) ripple.mesh.visible = false;
      if (root.navigator.vibrate && (!root.navigator.userActivation || root.navigator.userActivation.hasBeenActive)) {
        root.navigator.vibrate([10, 38, 8]);
      }
      openAudio(true);
      playBronze(480, 0.052, 0, 0.09);
      playBronze(540, 0.046, 0.073, 0.11);
      playBronze(620, 0.039, 0.146, 0.12);
      return hintYao;
    }

    function setSettled(yao) {
      if (destroyed) return;
      pending = null;
      phase = yao ? 'settled' : 'idle';
      const sides = yao && yao.coins ? yao.coins : [0, 0, 1];
      const positions = [[-1.21, 0.65], [0.50, 0.13], [0.40, 1.59]];
      for (let i = 0; i < coins.length; i++) {
        const coin = coins[i];
        const backUp = sides[i] === 1 || sides[i] === 3 || sides[i] === true;
        coin.body.position.set(positions[i][0], COIN_THICKNESS / 2 + 0.002, positions[i][1]);
        coin.body.quaternion.setFromEuler(backUp ? Math.PI : 0, (i - 1) * 0.23, 0, 'YXZ');
        coin.body.aabbNeedsUpdate = true;
        if (!coin.body.world) world.addBody(coin.body);
        coin.body.sleep();
        coin.mesh.visible = true;
      }
      poseShell(0);
      dirty = true;
    }

    function poseShell(elapsed) {
      let lift = 0;
      let tip = 0;
      let shake = 0;
      if (phase === 'shaking') {
        lift = 0.68 * ease(elapsed / 0.21);
        shake = Math.sin(Math.PI * clamp(elapsed / SHAKE_TIME, 0, 1));
      } else if (phase === 'pouring') {
        lift = 0.68 * (1 - ease((elapsed - 0.54) / 0.33));
        tip = ease(elapsed / FIRST_RELEASE) * (1 - ease((elapsed - 0.51) / 0.32));
      }
      shell.position.set(-1.26 + 0.16 * Math.sin(elapsed * 79) * shake + 0.13 * tip,
        0.44 + lift + 0.075 * Math.sin(elapsed * 92) * shake, -1.60 + 0.1 * tip);
      shell.rotation.set(-0.13 + 0.70 * tip + 0.24 * Math.sin(elapsed * 61) * shake,
        0.52 + 0.20 * Math.sin(elapsed * 75) * shake, 0.13 * Math.sin(elapsed * 87) * shake - 0.11);
    }

    function releaseCoin(index) {
      const coin = coins[index];
      const lane = index - 1;
      mouth.set(lane * 0.52, 0.30, 1.33);
      shell.localToWorld(mouth);
      coin.body.position.set(mouth.x, mouth.y + index * 0.15, mouth.z + 0.15);
      const flip = Math.random() < 0.5 ? 0 : Math.PI;
      coin.body.quaternion.setFromEuler(flip + random(-0.30, 0.30), random(-Math.PI, Math.PI),
        random(-0.25, 0.25), 'YXZ');
      coin.body.velocity.set(lane * 2.3 + random(-0.35, 0.35), random(1.1, 2.55), random(3.35, 4.05));
      coin.body.angularVelocity.set(random(7, 12) * (Math.random() < 0.5 ? -1 : 1),
        random(-7, 7), random(-7, 7));
      coin.body.aabbNeedsUpdate = true;
      world.addBody(coin.body);
      coin.body.wakeUp();
      coin.mesh.visible = true;
    }

    function finishToss(timedOut) {
      const toss = pending;
      const faces = coins.map(function (coin) {
        return coin.body.quaternion.vmult(up, faceNormal).dot(up);
      });
      // LiuYao stores side bits: 字面 = 0 (2), 背面 = 1 (3).
      const yao = faces.every(Number.isFinite)
        ? ZQK.LiuYao.buildYaoFromCoins(faces.map(function (dot) { return dot < 0 ? 1 : 0; }))
        : toss.hint;
      pending = null;
      phase = 'settled';
      if (timedOut) {
        setSettled(yao);
      } else {
        // 确保三枚铜钱在原地彻底放平，绝不立边卡停
        for (let i = 0; i < coins.length; i++) {
          const coin = coins[i];
          const backUp = faces[i] < 0;
          const yaw = Math.atan2(coin.body.position.x, coin.body.position.z) * 0.35 + (i - 1) * 0.28;
          coin.body.position.y = COIN_THICKNESS / 2 + 0.002;
          coin.body.velocity.set(0, 0, 0);
          coin.body.angularVelocity.set(0, 0, 0);
          coin.body.quaternion.setFromEuler(backUp ? Math.PI : 0, yaw, 0, 'YXZ');
          coin.body.aabbNeedsUpdate = true;
          coin.body.sleep();
          coin.mesh.position.copy(coin.body.position);
          coin.mesh.quaternion.copy(coin.body.quaternion);
        }
        dirty = true;
      }
      if (toss.done) toss.done(yao);
    }

    function setTilt(gamma, beta) {
      gammaOverride = Number.isFinite(gamma) ? gamma : undefined;
      betaOverride = Number.isFinite(beta) ? beta : undefined;
    }

    function lateral(angle) {
      const degrees = Math.max(0, Math.min(35, Math.abs(angle)) - 2);
      return 24 * Math.sin(degrees * DEG) * Math.sign(angle);
    }

    function updateGravity(dt) {
      if (isBusy()) {
        world.gravity.set(0, -24, 0);
        return;
      }
      const { gammaDeg, betaDeg } = ZQK.State.data.mobileSummon;
      const gx = lateral(gammaOverride ?? gammaDeg);
      const gz = lateral(betaOverride ?? betaDeg);
      const strength = Math.hypot(gx, gz);
      const scale = strength > 6.5 ? 6.5 / strength : 1;
      const blend = 1 - Math.exp(-dt * 9);
      world.gravity.x += (gx * scale - world.gravity.x) * blend;
      world.gravity.z += (gz * scale - world.gravity.z) * blend;
      if (Math.hypot(world.gravity.x, world.gravity.z) > 3.2) {
        for (const coin of coins) {
          if (coin.body.sleepState === CANNON.Body.SLEEPING) coin.body.wakeUp();
        }
      }
    }

    function nudgeCoins(dx, dz) {
      if (destroyed || isBusy() || !Number.isFinite(dx) || !Number.isFinite(dz)) return;
      const length = Math.hypot(dx, dz);
      if (length < 0.01) return;
      const scale = Math.min(1, 1.3 / length);
      for (let i = 0; i < coins.length; i++) {
        const body = coins[i].body;
        const strength = scale * (0.84 + i * 0.08);
        impulse.set(dx * strength, 0, dz * strength);
        body.applyImpulse(impulse, impulseOffset);
      }
    }

    function unlockAudio() {
      openAudio(false);
    }

    function captureImpact(event) {
      const contact = event.contact;
      const velocity = contact.getImpactVelocityAlongNormal();
      if (velocity <= 1.2) return;
      const key = Math.min(contact.bi.id, contact.bj.id) + ':' + Math.max(contact.bi.id, contact.bj.id);
      const previous = impacts.get(key);
      // Cannon dispatches one event per contact point on a new contact patch.
      if (!previous || velocity > previous.velocity) {
        impacts.set(key, { velocity: velocity, x: contact.bi.position.x + contact.ri.x,
          z: contact.bi.position.z + contact.ri.z });
      }
    }

    function showImpacts(now) {
      let loudest = 0;
      for (const impact of impacts.values()) {
        const ripple = ripples[rippleIndex];
        rippleIndex = (rippleIndex + 1) % ripples.length;
        const length = Math.hypot(impact.x, impact.z);
        const scale = length > 2.49 ? 2.49 / length : 1;
        ripple.mesh.position.set(impact.x * scale, 0.007, impact.z * scale);
        ripple.radius = Math.min(0.56 + 0.024 * impact.velocity, DISK_RADIUS - length * scale - 0.025);
        ripple.born = now;
        ripple.strong = impact.velocity > 3.2;
        ripple.mesh.material.color.set(ripple.strong ? palette.red : palette.ink);
        ripple.mesh.visible = true;
        loudest = Math.max(loudest, impact.velocity);
      }
      impacts.clear();
      if (loudest && now - lastClink > 0.047) {
        lastClink = now;
        playBronze(random(630, 880), clamp(loudest * 0.015, 0.023, 0.10), 0, 0.23);
      }
    }

    function updateRipples(now) {
      let changed = false;
      for (const ripple of ripples) {
        if (!ripple.mesh.visible) continue;
        changed = true;
        const progress = (now - ripple.born) / 0.47;
        ripple.mesh.visible = progress < 1;
        if (!ripple.mesh.visible) continue;
        ripple.mesh.scale.setScalar(ripple.radius * (0.18 + 0.82 * ease(progress)));
        ripple.mesh.material.opacity = (ripple.strong ? 0.34 : 0.24) * (1 - progress) ** 2;
      }
      return changed;
    }

    function openAudio(shake) {
      if (!ZQK.State.data.audioEnabled) return;
      if (root.navigator.userActivation && !root.navigator.userActivation.hasBeenActive) return;
      const AudioContext = root.AudioContext || root.webkitAudioContext;
      if (!AudioContext) return;
      try {
        if (!audio) {
          audio = new AudioContext();
          audioOutput = audio.createGain();
          audioOutput.connect(audio.destination);
        }
        audioOutput.gain.value = 1;
        if (audio.state !== 'running') {
          audio.resume().then(function () {
            if (!destroyed && shake && phase === 'shaking') playBronze(540, 0.067, 0, 0.14);
          }).catch(function () {});
        }
      } catch (error) {
        // Audio can be unavailable in embedded WebViews.
      }
    }

    function playBronze(pitch, level, delay, duration) {
      if (!audio || audio.state !== 'running' || !ZQK.State.data.audioEnabled) return;
      const start = audio.currentTime + delay;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 2350;
      filter.Q.value = 0.48;
      filter.connect(audioOutput);
      const partials = [1, 2.13, 3.39];
      partials.forEach(function (ratio, i) {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        const end = start + duration / (1 + i * 0.52);
        oscillator.type = i === 1 ? 'triangle' : 'sine';
        oscillator.frequency.value = pitch * ratio;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(level / (1 + 1.8 * i), start + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(gain);
        gain.connect(filter);
        oscillator.onended = function () {
          oscillator.disconnect();
          gain.disconnect();
          if (i === 0) filter.disconnect();
        };
        oscillator.start(start);
        oscillator.stop(end);
      });
    }

    function frame(timestamp) {
      frameId = root.requestAnimationFrame(frame);
      const now = timestamp / 1000;
      const dt = lastFrame === null ? 0 : clamp(now - lastFrame, 0, 0.065);
      lastFrame = now;
      updatePalette();
      if (audioOutput) audioOutput.gain.value = ZQK.State.data.audioEnabled ? 1 : 0;

      if (phase === 'shaking' && now - phaseStart >= SHAKE_TIME) {
        phase = 'pouring';
        phaseStart = now;
        releaseAt = now + FIRST_RELEASE;
      }
      const elapsed = now - phaseStart;
      if (isBusy()) poseShell(elapsed);
      if (phase === 'pouring' && released < coins.length && now >= releaseAt) {
        if (released === 0) tossDeadline = now + TOSS_LIMIT;
        releaseCoin(released++);
        releaseAt = now + RELEASE_GAP;
      }

      updateGravity(dt);
      const moving = coins.some(function (coin) {
        return coin.body.world && coin.body.sleepState !== CANNON.Body.SLEEPING;
      });
      if (moving) world.step(TIME_STEP, dt, 8);
      showImpacts(now);
      const fading = updateRipples(now);
      if (isBusy() || moving || fading || dirty) {
        for (const coin of coins) {
          coin.mesh.position.copy(coin.body.position);
          coin.mesh.quaternion.copy(coin.body.quaternion);
        }
        renderer.render(scene, camera);
        dirty = false;
      }

      if (phase === 'pouring' && released === coins.length) {
        let allFlatAndQuiet = true;
        for (let i = 0; i < coins.length; i++) {
          const body = coins[i].body;
          const speedSq = body.velocity.lengthSquared();
          const spinSq = body.angularVelocity.lengthSquared();
          const dot = Math.abs(body.quaternion.vmult(up, faceNormal).dot(up));
          if (dot < 0.82 && speedSq < 0.35 && spinSq < 1.2) {
            // 检测到铜钱即将立边卡住：立刻施加翻倒脉冲让其自然平躺
            body.wakeUp();
            body.angularVelocity.x += (Math.random() < 0.5 ? 1 : -1) * 4.5;
            body.angularVelocity.z += (Math.random() < 0.5 ? 1 : -1) * 3.2;
            allFlatAndQuiet = false;
          } else if (speedSq >= 0.24 ** 2 || spinSq >= 0.72 ** 2 || dot < 0.82) {
            allFlatAndQuiet = false;
          }
        }
        quietTime = allFlatAndQuiet ? quietTime + dt : 0;
        if (quietTime >= 0.22) finishToss(false);
        else if (now >= tossDeadline) finishToss(true);
      }
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      phase = 'idle';
      pending = null;
      root.cancelAnimationFrame(frameId);
      if (observer) observer.disconnect();
      root.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', unlockAudio);
      for (const image of loading) image.onload = null;
      for (const coin of coins) {
        coin.body.removeEventListener('collide', captureImpact);
        if (coin.body.world) world.removeBody(coin.body);
      }
      world.removeBody(wall);
      if (audio) audio.close().catch(function () {});

      const geometries = new Set();
      const materials = new Set();
      scene.traverse(function (object) {
        if (object.geometry) geometries.add(object.geometry);
        if (object.material) {
          for (const material of [].concat(object.material)) materials.add(material);
        }
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const { texture } of textures) texture.dispose();
      sun.shadow.dispose();
      scene.clear();
      renderer.dispose();
      root.queueMicrotask(function () {
        if (!canvas.isConnected && !gl.isContextLost()) renderer.forceContextLoss();
      });
    }
  }

  ZQK.LiuYao3D = { createStage: createStage, isSupported: isSupported };
}(window));
