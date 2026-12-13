(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var listeners = {};

  var initAudio = true;
  try {
    var savedAudio = root.localStorage && root.localStorage.getItem('zqk_audio_enabled_v1');
    if (savedAudio === '0' || savedAudio === 'false') initAudio = false;
  } catch (_) {}

  var state = {
    theme: 'v1', // 'v1' (绢本金石)
    colorMode: 'day', // 'day' (暖白素宣，默认) | 'night' (夜观玄墨)
    viewport: 'wide', // 'wide' | 'mobile'
    view: 'portal', // 'portal' | 'qimen' | 'strategy'
    activeHand: null, // null | 'left' | 'right'
    hoverHand: null,
    hoverZone: null, // 当前鼠标悬停的掌上字区对象 { id, hand, label, hint, route }
    activeZone: null, // 点击触发攥拳时锁定的字区对象（用于分区路由）
    clench: {
      left: 0,
      right: 0
    },
    targetClench: {
      left: 0,
      right: 0
    },
    isCharging: {
      left: false,
      right: false
    },
    burstTime: {
      left: 0,
      right: 0
    },
    bloomTime: {
      left: 0,
      right: 0
    },
    audioEnabled: initAudio,
    sensorEnabled: true,
    mobileLandscape: false,
    mobileCompassHover: null,
    previewDomain: 'shushu',
    domainMorph: 0,
    v2ShowLabels: true,
    sessionCount: 2,
    mobileSummon: {
      clutchActive: false,
      lockedHand: null, // null | 'left' | 'right'
      candidateHand: null,
      liveTilt: 0, // [-1, 1], negative = tilt left => summon right hand; positive = tilt right => summon left hand
      smoothTilt: 0,
      leftReveal: 0,
      rightReveal: 0,
      sensorSource: 'idle', // 'idle' | 'gyro' | 'drag' | 'denied' | 'insecure'
      permissionState: 'unknown',
      gammaDeg: 0,
      betaDeg: 0,
      parallaxX: 0,
      parallaxY: 0
    },
    camera: {
      yaw: 0.08,
      pitch: 0.14,
      zoom: 1.0,
      targetYaw: 0.08,
      targetPitch: 0.14,
      targetZoom: 1.0
    }
  };

  function emit(event, payload) {
    var list = listeners[event];
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      try {
        list[i](payload, state);
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error('[ZQK.State]', event, err);
        }
      }
    }
  }

  function on(event, handler) {
    if (!listeners[event]) listeners[event] = [];
    listeners[event].push(handler);
    return function off() {
      var idx = listeners[event].indexOf(handler);
      if (idx > -1) listeners[event].splice(idx, 1);
    };
  }

  function set(patch) {
    var changed = [];
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k) && state[k] !== patch[k]) {
        state[k] = patch[k];
        changed.push(k);
      }
    }
    if (changed.length > 0) {
      emit('change', { keys: changed, state: state });
    }
  }

  ZQK.State = {
    data: state,
    on: on,
    emit: emit,
    set: set
  };
})(typeof window !== 'undefined' ? window : globalThis);
