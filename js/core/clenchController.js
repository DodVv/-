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

  // 每只手从当前姿态续接；只有最新的一次入局动作持有路由。
  var hands = ['left', 'right'];
  var motion = {left: null, right: null};
  var tapDown = {left: null, right: null};
  var owner = null;
  var reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function isLocked() { return !!owner; }
  function glide(hand, phase, target, ms) {
    var st = ZQK.State.data;
    var from = st.clench[hand];
    st.isCharging[hand] = phase === 'clench';
    st.targetClench[hand] = target;
    motion[hand] = {
      from: from, phase: phase, target: target, start: performance.now(),
      duration: reduced.matches ? 1 : ms * (phase === 'hold' ? 1 : Math.max(.18, Math.abs(target - from)))
    };
  }

  function resetSequence() {
    if (owner) ZQK.State.emit('clench:cancel');
    owner = null;
    hands.forEach(function(hand) {
      if (motion[hand] || ZQK.State.data.clench[hand] > 0) glide(hand, 'release', 0, 340);
    });
  }

  function triggerPalmEntry(hand, zone, customClenchMs) {
    var st = ZQK.State.data;
    if (st.view !== 'portal' || hands.indexOf(hand) < 0) return false;
    var reverse = owner && owner.hand === hand && motion[hand].phase !== 'open' &&
      (!zone || (owner.zone && zone.id === owner.zone.id));
    resetSequence();
    if (reverse) return true;
    st.activeZone = zone || null;
    owner = { hand: hand, zone: st.activeZone };
    glide(hand, 'clench', 1, customClenchMs || 420);
    playTone(hand, 'charge');
    vibrate(10);
    return true;
  }

  function startAutoClench(hand, durationMs) {
    return triggerPalmEntry(hand, ZQK.State.data.activeZone, durationMs && Math.min(440, Math.max(280, durationMs)));
  }

  function releaseToOpen(hand, durationMs, withBloomTone) {
    if (owner && owner.hand === hand) resetSequence();
    glide(hand, 'release', 0, durationMs || 420);
    if (withBloomTone) playTone(hand, 'open');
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
      if (st.view !== 'portal') return;
      tapDown[hand] = { x: e.clientX, y: e.clientY, time: performance.now() };
    });

    el.addEventListener('pointerup', function (e) {
      if (e.button && e.button !== 0) return;
      var st = ZQK.State.data;
      var start = tapDown[hand];
      tapDown[hand] = null;
      if (!start || st.view !== 'portal') return;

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
        if (ZQK.State.data.view === 'portal' && !e.repeat) {
          triggerPalmEntry(hand, null);
        }
      }
    });
  }

  function step(now, dtSec) {
    var st = ZQK.State.data;
    for (var i = 0; i < hands.length; i++) {
      var hand = hands[i], m = motion[hand];
      if (!m) continue;
      var t = Math.min(1, Math.max(0, (now - m.start) / m.duration));
      // 仅在首尾略微减速，避免中段高速跨过过多真实姿态。
      var k = t - .48 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
      st.clench[hand] = m.from + (m.target - m.from) * k;
      if (t < 1) continue;
      st.clench[hand] = m.target;
      motion[hand] = null;
      if (!owner || owner.hand !== hand) continue;
      if (m.phase === 'clench') {
        glide(hand, 'hold', 1, 75);
        st.burstTime[hand] = now;
        playTone(hand, 'burst');
        vibrate([14, 24, 28]);
        ZQK.State.emit('clench:fist', owner);
      } else if (m.phase === 'hold') {
        glide(hand, 'open', 0, 440);
        st.bloomTime[hand] = now;
        playTone(hand, 'open');
      } else {
        var entry = owner;
        owner = null;
        ZQK.State.emit('clench:complete', entry);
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
    resetSequence: resetSequence,
    isLocked: isLocked,
    step: step
  };
})(window);
