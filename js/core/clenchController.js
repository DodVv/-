(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var audioCtx = null;

  function playTone(hand, type) {
    if (!ZQK.State.data.audioEnabled) return;
    if (typeof window === 'undefined') return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;

    try {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();

      if (hand === 'left') {
        // 左掌：古玉清磬微鸣
        osc.type = 'sine';
        var freq = type === 'burst' ? 660 : type === 'open' ? 528 : 440;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * (type === 'open' ? 1.25 : 1.12), now + (type === 'open' ? 0.36 : 0.25));
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(type === 'open' ? 0.055 : 0.075, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + (type === 'open' ? 0.52 : 0.45));
      } else {
        // 右掌：朱砂印鉴沉稳落印声 / 展掌舒音
        osc.type = type === 'open' ? 'sine' : 'triangle';
        var f2 = type === 'burst' ? 148 : type === 'open' ? 396 : 196;
        osc.frequency.setValueAtTime(f2, now);
        osc.frequency.exponentialRampToValueAtTime(type === 'open' ? 528 : 74, now + (type === 'open' ? 0.34 : 0.22));
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(type === 'open' ? 0.055 : 0.11, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + (type === 'open' ? 0.48 : 0.34));
      }

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.48);
    } catch (e) {
      // 忽略自动播放策略限制
    }
  }

  function vibrate(ms) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch (e) {}
    }
  }

  var pressMeta = {
    left: { downTime: 0, active: false, triggered: false },
    right: { downTime: 0, active: false, triggered: false }
  };

  var autoClenchAnim = {
    left: null,
    right: null
  };

  var springVel = {
    left: 0,
    right: 0
  };

  function onComplete(hand) {
    if (pressMeta[hand].triggered) return;
    pressMeta[hand].triggered = true;
    pressMeta[hand].active = false;
    ZQK.State.data.isCharging[hand] = false;
    ZQK.State.data.burstTime[hand] = performance.now();
    playTone(hand, 'burst');
    vibrate([18, 28, 35]);

    ZQK.State.emit('clench:complete', { hand: hand, zone: ZQK.State.data.activeZone });
  }

  function startAutoClench(hand, durationMs) {
    var st = ZQK.State.data;
    pressMeta[hand].active = false;
    pressMeta[hand].triggered = false;
    springVel[hand] = 0;
    st.isCharging[hand] = false;
    st.targetClench[hand] = 1;
    autoClenchAnim[hand] = {
      mode: 'clench',
      startVal: st.clench[hand],
      targetVal: 1,
      startTime: performance.now(),
      duration: durationMs || 560,
      enterOnFinish: true
    };
  }

  function releaseToOpen(hand, durationMs, withBloomTone) {
    var st = ZQK.State.data;
    pressMeta[hand].triggered = false;
    pressMeta[hand].active = false;
    springVel[hand] = 0;
    st.isCharging[hand] = false;
    st.targetClench[hand] = 0;
    if (withBloomTone) playTone(hand, 'open');
    autoClenchAnim[hand] = {
      mode: 'open',
      startVal: st.clench[hand],
      targetVal: 0,
      startTime: performance.now(),
      duration: durationMs || 520,
      enterOnFinish: false
    };
  }

  function palmPulse(hand) {
    var st = ZQK.State.data;
    pressMeta[hand].triggered = false;
    pressMeta[hand].active = false;
    springVel[hand] = 0;
    st.isCharging[hand] = false;
    st.targetClench[hand] = 0;
    autoClenchAnim[hand] = {
      mode: 'pulse',
      startVal: st.clench[hand],
      targetVal: 0,
      startTime: performance.now(),
      duration: 500,
      enterOnFinish: false
    };
  }

  function bindHotspot(el, hand) {
    if (!el) return;

    el.addEventListener('pointerenter', function () {
      var st = ZQK.State.data;
      st.hoverHand = hand;
      // 静止与悬停态 100% 锁死 targetClench = 0，严禁切帧造成手指长度/比例跳动
      if (!st.isCharging[hand] && !autoClenchAnim[hand] && st.view === 'portal') {
        st.targetClench[hand] = 0;
      }
    });

    el.addEventListener('pointerleave', function () {
      var st = ZQK.State.data;
      if (st.hoverHand === hand) st.hoverHand = null;
      if (autoClenchAnim[hand]) return;
      if (pressMeta[hand].active) {
        pressMeta[hand].active = false;
        st.isCharging[hand] = false;
        st.targetClench[hand] = 0;
      } else if (st.view === 'portal') {
        st.targetClench[hand] = 0;
      }
    });

    el.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      var st = ZQK.State.data;
      if (st.view !== 'portal') return;

      e.preventDefault();
      autoClenchAnim[hand] = null;
      var hitNow = null;
      if (ZQK.HandArtV1 && ZQK.HandArtV1.hitTest) {
        var cvs = document.getElementById('canvasV1');
        var hHit = ZQK.HandArtV1.hitTest(cvs, e.clientX, e.clientY);
        if (hHit && hHit.hand === hand) hitNow = hHit;
      }
      st.activeZone = hitNow || (st.hoverZone && st.hoverZone.hand === hand ? st.hoverZone : null);
      pressMeta[hand].downTime = performance.now();
      pressMeta[hand].active = true;
      pressMeta[hand].triggered = false;
      st.isCharging[hand] = true;
      playTone(hand, 'charge');
      vibrate(10);
    });

    function handleRelease() {
      var st = ZQK.State.data;
      if (!pressMeta[hand].active) return;
      pressMeta[hand].active = false;
      st.isCharging[hand] = false;

      if (pressMeta[hand].triggered) return;

      var elapsed = performance.now() - pressMeta[hand].downTime;
      if (elapsed < 340) {
        // 单击/短按：匀速顺滑收指落拳后展掌浮页
        startAutoClench(hand, 560);
      } else if (st.clench[hand] >= 0.72) {
        // 长按接近满格直接补满入局
        startAutoClench(hand, 200);
      } else {
        // 长按中途松手：阻尼弹簧松掌回弹至完全静止基准态 0
        st.targetClench[hand] = 0;
      }
    }

    function handleCancel() {
      var st = ZQK.State.data;
      pressMeta[hand].active = false;
      pressMeta[hand].triggered = false;
      st.isCharging[hand] = false;
      if (st.view === 'portal') {
        st.targetClench[hand] = 0;
      }
    }

    el.addEventListener('pointerup', handleRelease);
    el.addEventListener('pointercancel', handleCancel);

    // 键盘回车/空格无障碍触发
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (ZQK.State.data.view === 'portal') {
          pressMeta[hand].triggered = false;
          startAutoClench(hand, 560);
        }
      }
    });
  }

  function step(now, dtSec) {
    var st = ZQK.State.data;
    var hands = ['left', 'right'];

    for (var i = 0; i < hands.length; i++) {
      var h = hands[i];
      if (st.isCharging[h]) {
        // 长按实时蓄力：约 1.2s 从 0 逐指攥紧到 1.0
        st.clench[h] = Math.min(1, st.clench[h] + dtSec * 0.85);
        st.targetClench[h] = st.clench[h];
        if (st.clench[h] >= 1) {
          onComplete(h);
        }
      } else if (autoClenchAnim[h]) {
        var anim = autoClenchAnim[h];
        var t = Math.min(1, (now - anim.startTime) / anim.duration);
        if (anim.mode === 'pulse') {
          // 收页归掌微收再舒展（轻触收势反馈）
          st.clench[h] = Math.sin(t * Math.PI) * 0.18;
        } else {
          // 匀速为主、首尾极微柔化（10% 起势 + 80% 恒速 + 10% 收势），配合弧长重映射实现逐帧等距移动
          var easeEven = t < 0.1
            ? (t * t) / 0.18
            : t > 0.9
              ? 1 - ((1 - t) * (1 - t)) / 0.18
              : (t - 0.05) / 0.9;
          st.clench[h] = anim.startVal + (anim.targetVal - anim.startVal) * easeEven;
        }
        if (t >= 1) {
          var shouldEnter = anim.enterOnFinish;
          autoClenchAnim[h] = null;
          st.clench[h] = anim.targetVal;
          if (shouldEnter) onComplete(h);
        }
      } else {
        // 二阶阻尼弹簧插值（悬停微抬、松手回弹更柔和自然）
        var diff = st.targetClench[h] - st.clench[h];
        if (Math.abs(diff) > 0.0006 || Math.abs(springVel[h]) > 0.0008) {
          var accel = diff * 145 - springVel[h] * 20;
          springVel[h] += accel * dtSec;
          st.clench[h] = Math.max(0, Math.min(1, st.clench[h] + springVel[h] * dtSec));
        } else {
          st.clench[h] = st.targetClench[h];
          springVel[h] = 0;
        }
      }
    }

    // 相机平滑插值（V2 3D视角）
    var cam = st.camera;
    cam.yaw += (cam.targetYaw - cam.yaw) * Math.min(1, dtSec * 9);
    cam.pitch += (cam.targetPitch - cam.pitch) * Math.min(1, dtSec * 9);
    cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, dtSec * 9);
  }

  ZQK.ClenchController = {
    bindHotspot: bindHotspot,
    startAutoClench: startAutoClench,
    releaseToOpen: releaseToOpen,
    palmPulse: palmPulse,
    step: step
  };
})(typeof window !== 'undefined' ? window : globalThis);
