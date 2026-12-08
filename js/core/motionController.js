(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var MAX_TILT_DEG = 26;
  var SNAP_THRESHOLD = 0.54;
  var RELEASE_THRESHOLD = 0.26;
  var DRAG_FULL_PX = 82;

  var listenersBound = false;
  var gyroSeen = false;
  var rawGamma = 0;
  var rawBeta = 35;
  var baseGamma = 0;
  var dragPointerId = null;
  var dragStartX = 0;
  var dragStartY = 0;
  var dragActive = false;
  var dragTilt = 0;
  var clutchDownTime = 0;
  var clutchHadMove = false;

  // 摇一摇加速度高通滤波
  var lastAcc = { x: 0, y: 0, z: 0, ready: false };
  var lastShakeAt = 0;
  var lastHapticZone = null;

  // 桌面指针视差目标
  var pointerParallaxX = 0;
  var pointerParallaxY = 0;
  var pointerParallaxActive = false;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function vibrate(pattern) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  function playDetentTone(hand) {
    var st = ZQK.State && ZQK.State.data;
    if (!st || !st.audioEnabled || typeof window === 'undefined') return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!playDetentTone._ctx) playDetentTone._ctx = new Ctx();
      var ctx = playDetentTone._ctx;
      if (ctx.state === 'suspended') ctx.resume();
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = hand === 'right' ? 'triangle' : 'sine';
      var baseF = hand === 'left' ? 587 : hand === 'right' ? 330 : 440;
      osc.frequency.setValueAtTime(baseF, now);
      osc.frequency.exponentialRampToValueAtTime(baseF * 1.15, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.042, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch (e) {}
  }

  function onDeviceOrientation(ev) {
    if (typeof ev.gamma !== 'number' || isNaN(ev.gamma)) return;
    gyroSeen = true;
    rawGamma = clamp(ev.gamma, -85, 85);
    rawBeta = typeof ev.beta === 'number' && !isNaN(ev.beta) ? clamp(ev.beta, -90, 90) : 35;
    var ms = ZQK.State.data.mobileSummon;
    ms.gammaDeg = rawGamma;
    ms.betaDeg = rawBeta;
    if (ms.sensorSource !== 'drag') {
      ms.sensorSource = 'gyro';
    }
  }

  function onDeviceMotion(ev) {
    var st = ZQK.State.data;
    if (!st.sensorEnabled) return;
    var acc = ev.acceleration && (ev.acceleration.x !== null || ev.acceleration.y !== null)
      ? ev.acceleration
      : ev.accelerationIncludingGravity;
    if (!acc) return;
    var ax = acc.x || 0;
    var ay = acc.y || 0;
    var az = acc.z || 0;

    if (!lastAcc.ready) {
      lastAcc = { x: ax, y: ay, z: az, ready: true };
      return;
    }

    var dx = ax - lastAcc.x;
    var dy = ay - lastAcc.y;
    var dz = az - lastAcc.z;
    lastAcc.x = ax;
    lastAcc.y = ay;
    lastAcc.z = az;

    var deltaMag = Math.sqrt(dx * dx + dy * dy + dz * dz);
    var now = performance.now();
    // 摇晃阈值：真机明显摇动触发六爻摇龟，避免走路微抖误触
    if (deltaMag > 16.5 && now - lastShakeAt > 920) {
      lastShakeAt = now;
      vibrate([16, 26, 22]);
      ZQK.State.emit('sensor:shake', { intensity: clamp(deltaMag / 28, 0.5, 1.5) });
    }
  }

  function bindNativeSensors() {
    if (listenersBound || typeof window === 'undefined') return;
    listenersBound = true;
    window.addEventListener('deviceorientation', onDeviceOrientation, true);
    window.addEventListener('devicemotion', onDeviceMotion, true);
  }

  function requestSensorPermission() {
    var ms = ZQK.State.data.mobileSummon;
    if (typeof window === 'undefined') return Promise.resolve(false);

    if (window.isSecureContext === false && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
      ms.sensorSource = 'insecure';
      return Promise.resolve(false);
    }

    var tasks = [];
    if (typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      tasks.push(window.DeviceOrientationEvent.requestPermission().catch(function () { return 'denied'; }));
    }
    if (typeof window.DeviceMotionEvent !== 'undefined' && typeof window.DeviceMotionEvent.requestPermission === 'function') {
      tasks.push(window.DeviceMotionEvent.requestPermission().catch(function () { return 'denied'; }));
    }

    if (!tasks.length) {
      ms.permissionState = 'granted';
      bindNativeSensors();
      return Promise.resolve(true);
    }

    return Promise.all(tasks).then(function (results) {
      var ok = results.some(function (r) { return r === 'granted'; });
      ms.permissionState = ok ? 'granted' : 'denied';
      if (ok) {
        bindNativeSensors();
      } else {
        ms.sensorSource = 'denied';
      }
      return ok;
    });
  }

  function engageClutch(pointerEvent) {
    var st = ZQK.State.data;
    var ms = st.mobileSummon;
    if (st.view !== 'portal') return;

    if (st.sensorEnabled) {
      requestSensorPermission();
    }

    ms.clutchActive = true;
    clutchDownTime = performance.now();
    clutchHadMove = false;
    lastHapticZone = ms.lockedHand;

    // 仅在中立态记录握持偏置基线（防止已锁单手时重新归零影响直觉）
    baseGamma = ms.lockedHand === null ? clamp(rawGamma, -14, 14) : 0;

    if (pointerEvent) {
      dragPointerId = pointerEvent.pointerId;
      dragStartX = pointerEvent.clientX;
      dragStartY = pointerEvent.clientY;
      dragActive = false;
      dragTilt = ms.lockedHand === 'right' ? -0.78 : ms.lockedHand === 'left' ? 0.78 : 0;
    }

    vibrate(10);
    ZQK.State.emit('summon:clutch', { active: true });
  }

  function updateClutchPointer(pointerEvent) {
    var ms = ZQK.State.data.mobileSummon;
    if (!ms.clutchActive || !pointerEvent) return;
    if (dragPointerId !== null && pointerEvent.pointerId !== dragPointerId) return;

    var dx = pointerEvent.clientX - dragStartX;
    var dy = pointerEvent.clientY - dragStartY;
    if (Math.abs(dx) > 9 || Math.abs(dy) > 14) {
      clutchHadMove = true;
      dragActive = true;
      ms.sensorSource = 'drag';
      var startBias = ms.lockedHand === 'right' ? -0.75 : ms.lockedHand === 'left' ? 0.75 : 0;
      dragTilt = clamp(startBias + dx / DRAG_FULL_PX, -1, 1);
    }
  }

  function releaseClutch() {
    var ms = ZQK.State.data.mobileSummon;
    if (!ms.clutchActive) return;

    var elapsed = performance.now() - clutchDownTime;
    var prevLocked = ms.lockedHand;
    var nextLocked = prevLocked;

    if (elapsed < 230 && !clutchHadMove && Math.abs(ms.liveTilt) < SNAP_THRESHOLD && prevLocked !== null) {
      // 轻点玄印：若当前已有伸出手掌，一键归盘回中立大罗盘
      nextLocked = null;
    } else if (ms.liveTilt <= -SNAP_THRESHOLD) {
      nextLocked = 'right';
    } else if (ms.liveTilt >= SNAP_THRESHOLD) {
      nextLocked = 'left';
    } else if (Math.abs(ms.liveTilt) <= RELEASE_THRESHOLD) {
      nextLocked = null;
    } else {
      nextLocked = ms.candidateHand;
    }

    ms.clutchActive = false;
    dragPointerId = null;
    dragActive = false;
    ms.lockedHand = nextLocked;
    ms.candidateHand = nextLocked;

    if (nextLocked !== prevLocked) {
      vibrate(nextLocked ? [12, 22, 16] : 10);
      playDetentTone(nextLocked);
    }
    ZQK.State.emit('summon:change', { lockedHand: nextLocked });
  }

  function setLockedHand(hand) {
    var ms = ZQK.State.data.mobileSummon;
    var next = hand === 'left' || hand === 'right' ? hand : null;
    ms.clutchActive = false;
    dragActive = false;
    ms.lockedHand = next;
    ms.candidateHand = next;
    ms.liveTilt = next === 'right' ? -1 : next === 'left' ? 1 : 0;
    vibrate(12);
    playDetentTone(next);
    ZQK.State.emit('summon:change', { lockedHand: next });
  }

  function simulateTilt(tiltValue, keepClutch) {
    var ms = ZQK.State.data.mobileSummon;
    var v = clamp(tiltValue, -1, 1);
    ms.clutchActive = !!keepClutch;
    dragActive = true;
    dragTilt = v;
    ms.liveTilt = v;
    ms.sensorSource = 'drag';
    if (!keepClutch) {
      if (v <= -SNAP_THRESHOLD) ms.lockedHand = 'right';
      else if (v >= SNAP_THRESHOLD) ms.lockedHand = 'left';
      else ms.lockedHand = null;
      ms.candidateHand = ms.lockedHand;
      ZQK.State.emit('summon:change', { lockedHand: ms.lockedHand });
    }
  }

  function setPointerParallax(nx, ny) {
    pointerParallaxX = clamp(nx, -1, 1);
    pointerParallaxY = clamp(ny, -1, 1);
    pointerParallaxActive = true;
  }

  function step(dt) {
    var st = ZQK.State.data;
    var ms = st.mobileSummon;

    // 1) 计算实时融合倾角 liveTilt（负=左倾召右手，正=右倾召左手）
    var targetTilt = 0;
    if (ms.clutchActive) {
      if (dragActive) {
        targetTilt = dragTilt;
      } else if (st.sensorEnabled && gyroSeen) {
        targetTilt = clamp((rawGamma - baseGamma) / MAX_TILT_DEG, -1, 1);
      } else {
        targetTilt = ms.lockedHand === 'right' ? -0.82 : ms.lockedHand === 'left' ? 0.82 : 0;
      }
      ms.liveTilt = targetTilt;

      var cand = ms.candidateHand;
      if (targetTilt <= -SNAP_THRESHOLD) cand = 'right';
      else if (targetTilt >= SNAP_THRESHOLD) cand = 'left';
      else if (Math.abs(targetTilt) <= RELEASE_THRESHOLD) cand = null;

      if (cand !== lastHapticZone) {
        lastHapticZone = cand;
        ms.candidateHand = cand;
        vibrate(14);
        playDetentTone(cand);
      }
    } else {
      targetTilt = ms.lockedHand === 'right' ? -1 : ms.lockedHand === 'left' ? 1 : 0;
      ms.liveTilt = targetTilt;
      ms.candidateHand = ms.lockedHand;
    }

    var tiltRate = Math.min(1, dt * (ms.clutchActive ? 14 : 9.5));
    ms.smoothTilt += (targetTilt - ms.smoothTilt) * tiltRate;
    if (Math.abs(ms.smoothTilt - targetTilt) < 0.001) ms.smoothTilt = targetTilt;

    // 2) 左右手伸出进度（手机单掌召出：左倾 smoothTilt<0 召右手，右倾 smoothTilt>0 召左手）
    var targetRightReveal = ms.clutchActive
      ? clamp((-ms.smoothTilt - 0.08) / 0.72, 0, 1)
      : (ms.lockedHand === 'right' ? 1 : 0);
    var targetLeftReveal = ms.clutchActive
      ? clamp((ms.smoothTilt - 0.08) / 0.72, 0, 1)
      : (ms.lockedHand === 'left' ? 1 : 0);

    var revRate = Math.min(1, dt * 10.5);
    ms.rightReveal += (targetRightReveal - ms.rightReveal) * revRate;
    ms.leftReveal += (targetLeftReveal - ms.leftReveal) * revRate;
    if (ms.rightReveal < 0.002 && targetRightReveal === 0) ms.rightReveal = 0;
    if (ms.leftReveal < 0.002 && targetLeftReveal === 0) ms.leftReveal = 0;
    if (ms.rightReveal > 0.998 && targetRightReveal === 1) ms.rightReveal = 1;
    if (ms.leftReveal > 0.998 && targetLeftReveal === 1) ms.leftReveal = 1;

    // 3) 轻度 3D 视差（背景星仪与器物层次，正文层不晃动）
    var pxTarget = 0;
    var pyTarget = 0;
    if (st.sensorEnabled) {
      if (gyroSeen) {
        pxTarget = clamp(rawGamma / 32, -1, 1);
        pyTarget = clamp((rawBeta - 42) / 36, -1, 1);
      } else if (pointerParallaxActive) {
        pxTarget = pointerParallaxX;
        pyTarget = pointerParallaxY;
      }
    }
    var pRate = Math.min(1, dt * 6.5);
    ms.parallaxX += (pxTarget - ms.parallaxX) * pRate;
    ms.parallaxY += (pyTarget - ms.parallaxY) * pRate;

    var stage = document.getElementById('appStage');
    if (stage) {
      stage.style.setProperty('--tilt-x', ms.parallaxX.toFixed(4));
      stage.style.setProperty('--tilt-y', ms.parallaxY.toFixed(4));
    }
  }

  // 非 iOS 浏览器直接预绑定（无需显式权限弹窗的安卓 Chrome 立即生效）
  if (typeof window !== 'undefined' && typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
    if (window.isSecureContext !== false || location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      bindNativeSensors();
    } else if (ZQK.State && ZQK.State.data && ZQK.State.data.mobileSummon) {
      ZQK.State.data.mobileSummon.sensorSource = 'insecure';
    }
  }

  ZQK.Motion = {
    requestPermission: requestSensorPermission,
    engageClutch: engageClutch,
    updateClutchPointer: updateClutchPointer,
    releaseClutch: releaseClutch,
    setLockedHand: setLockedHand,
    simulateTilt: simulateTilt,
    setPointerParallax: setPointerParallax,
    step: step,
    SNAP_THRESHOLD: SNAP_THRESHOLD
  };
})(typeof window !== 'undefined' ? window : globalThis);
