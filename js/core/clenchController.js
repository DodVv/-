(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  function playTone(hand, type) {
    if (!ZQK.Sound) return;
    if (type === 'burst') ZQK.Sound.clenchBurst(hand);
    else if (type === 'open') ZQK.Sound.palmOpen(hand);
    else ZQK.Sound.clenchCharge(hand);
  }

  function vibrate(ms) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch (e) {}
    }
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  // 统一单击收放状态机：彻底消除长按/短按临界与移出回弹抽搐
  var seqState = {
    activeHand: null,
    phase: 'idle', // 'idle' | 'clench' | 'hold' | 'open'
    startTime: 0,
    zone: null,
    bloomEmitted: false,
    clenchMs: 380,
    holdMs: 75,
    openMs: 440
  };

  var pulseAnim = {
    left: null,
    right: null
  };

  var tapDown = {
    left: null,
    right: null
  };

  function isLocked() {
    return seqState.phase !== 'idle';
  }

  function resetSequence() {
    seqState.activeHand = null;
    seqState.phase = 'idle';
    seqState.startTime = 0;
    seqState.zone = null;
    seqState.bloomEmitted = false;
    var st = ZQK.State.data;
    st.isCharging.left = false;
    st.isCharging.right = false;
    st.targetClench.left = 0;
    st.targetClench.right = 0;
  }

  function triggerPalmEntry(hand, zone, customClenchMs) {
    var st = ZQK.State.data;
    if (st.view !== 'portal' || isLocked()) return false;

    pulseAnim.left = null;
    pulseAnim.right = null;
    st.isCharging.left = false;
    st.isCharging.right = false;
    st.clench.left = 0;
    st.clench.right = 0;
    st.targetClench.left = 0;
    st.targetClench.right = 0;
    st.activeZone = zone || null;

    // 触发瞬间预热 25 帧解码，避免首击跳帧
    if (ZQK.HandArtV1 && ZQK.HandArtV1.preloadSequence) {
      ZQK.HandArtV1.preloadSequence(true);
    }

    seqState.activeHand = hand;
    seqState.phase = 'clench';
    seqState.startTime = performance.now();
    seqState.zone = zone || null;
    seqState.bloomEmitted = false;
    seqState.clenchMs = customClenchMs || 380;
    seqState.holdMs = 75;
    seqState.openMs = 440;

    st.isCharging[hand] = true;
    st.targetClench[hand] = 1;
    playTone(hand, 'charge');
    vibrate(10);
    return true;
  }

  // 兼容旧调用签名
  function startAutoClench(hand, durationMs) {
    var st = ZQK.State.data;
    return triggerPalmEntry(hand, st.activeZone || null, durationMs ? Math.min(440, Math.max(280, durationMs)) : 380);
  }

  function releaseToOpen(hand, durationMs, withBloomTone) {
    var st = ZQK.State.data;
    st.isCharging[hand] = false;
    st.targetClench[hand] = 0;
    if (withBloomTone) playTone(hand, 'open');
    if (seqState.activeHand === hand && seqState.phase !== 'idle') {
      seqState.phase = 'open';
      seqState.startTime = performance.now();
      seqState.openMs = durationMs || 440;
      return;
    }
    pulseAnim[hand] = {
      mode: 'open',
      startVal: st.clench[hand],
      startTime: performance.now(),
      duration: durationMs || 420
    };
  }

  function palmPulse(hand) {
    var st = ZQK.State.data;
    resetSequence();
    st.clench[hand] = 0;
    pulseAnim[hand] = {
      mode: 'pulse',
      startVal: 0,
      startTime: performance.now(),
      duration: 460
    };
  }

  function bindHotspot(el, hand) {
    if (!el) return;

    el.addEventListener('pointerenter', function () {
      if (isLocked()) return;
      var st = ZQK.State.data;
      st.hoverHand = hand;
      if (st.view === 'portal') {
        st.targetClench[hand] = 0;
      }
    });

    el.addEventListener('pointerleave', function () {
      var st = ZQK.State.data;
      if (st.hoverHand === hand) st.hoverHand = null;
      tapDown[hand] = null;
      // 严禁在动画进行中因移出而打断或回弹
    });

    el.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      var st = ZQK.State.data;
      if (st.view !== 'portal' || isLocked()) return;
      tapDown[hand] = { x: e.clientX, y: e.clientY, time: performance.now() };
    });

    el.addEventListener('pointerup', function (e) {
      if (e.button && e.button !== 0) return;
      var st = ZQK.State.data;
      var start = tapDown[hand];
      tapDown[hand] = null;
      if (!start || st.view !== 'portal' || isLocked()) return;

      var moveDist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
      if (moveDist > 22) return; // 滑动不误触

      var hitNow = null;
      if (ZQK.HandArtV1 && ZQK.HandArtV1.hitTest) {
        var cvs = document.getElementById('canvasV1');
        var hHit = ZQK.HandArtV1.hitTest(cvs, e.clientX, e.clientY);
        if (hHit && hHit.hand === hand) hitNow = hHit;
      }
      var zone = hitNow || (st.hoverZone && st.hoverZone.hand === hand ? st.hoverZone : null);
      triggerPalmEntry(hand, zone);
    });

    el.addEventListener('pointercancel', function () {
      tapDown[hand] = null;
    });

    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (ZQK.State.data.view === 'portal' && !isLocked()) {
          triggerPalmEntry(hand, null);
        }
      }
    });
  }

  function step(now, dtSec) {
    var st = ZQK.State.data;

    if (seqState.phase !== 'idle' && seqState.activeHand) {
      var ah = seqState.activeHand;
      var other = ah === 'left' ? 'right' : 'left';
      st.clench[other] = 0;

      if (seqState.phase === 'clench') {
        var tc = Math.min(1, (now - seqState.startTime) / seqState.clenchMs);
        st.clench[ah] = easeInOutCubic(tc);
        if (tc >= 1) {
          st.clench[ah] = 1;
          st.isCharging[ah] = false;
          st.burstTime[ah] = now;
          playTone(ah, 'burst');
          vibrate([14, 24, 28]);
          ZQK.State.emit('clench:fist', { hand: ah, zone: seqState.zone });
          seqState.phase = 'hold';
          seqState.startTime = now;
        }
      } else if (seqState.phase === 'hold') {
        st.clench[ah] = 1;
        if (now - seqState.startTime >= seqState.holdMs) {
          seqState.phase = 'open';
          seqState.startTime = now;
          st.bloomTime[ah] = now;
          playTone(ah, 'open');
        }
      } else if (seqState.phase === 'open') {
        var to = Math.min(1, (now - seqState.startTime) / seqState.openMs);
        st.clench[ah] = Math.max(0, 1 - easeOutQuart(to));

        // 展掌舒展至约 28% 时从手心精准绽放弹出子页面，手掌继续在背后丝滑完全展开
        if (!seqState.bloomEmitted && to >= 0.28) {
          seqState.bloomEmitted = true;
          ZQK.State.emit('clench:complete', { hand: ah, zone: seqState.zone });
        }

        if (to >= 1) {
          st.clench[ah] = 0;
          resetSequence();
        }
      }
    } else {
      var hands = ['left', 'right'];
      for (var i = 0; i < hands.length; i++) {
        var h = hands[i];
        var anim = pulseAnim[h];
        if (anim) {
          var tp = Math.min(1, (now - anim.startTime) / anim.duration);
          if (anim.mode === 'pulse') {
            st.clench[h] = Math.sin(tp * Math.PI) * 0.16;
          } else {
            st.clench[h] = anim.startVal * (1 - easeOutQuart(tp));
          }
          if (tp >= 1) {
            st.clench[h] = 0;
            pulseAnim[h] = null;
          }
        } else {
          // 静止态严格归零，零弹簧抖动
          if (st.clench[h] !== 0) {
            st.clench[h] = st.clench[h] < 0.004 ? 0 : st.clench[h] * Math.max(0, 1 - dtSec * 14);
          }
        }
      }
    }

    var cam = st.camera;
    cam.yaw += (cam.targetYaw - cam.yaw) * Math.min(1, dtSec * 9);
    cam.pitch += (cam.targetPitch - cam.pitch) * Math.min(1, dtSec * 9);
    cam.zoom += (cam.targetZoom - cam.zoom) * Math.min(1, dtSec * 9);
  }

  ZQK.ClenchController = {
    bindHotspot: bindHotspot,
    triggerPalmEntry: triggerPalmEntry,
    startAutoClench: startAutoClench,
    releaseToOpen: releaseToOpen,
    palmPulse: palmPulse,
    resetSequence: resetSequence,
    isLocked: isLocked,
    step: step
  };
})(window);
