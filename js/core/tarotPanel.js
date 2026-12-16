(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var DEFAULT_SPREADS = [
    { id: 'single', name: '单牌指引', cardCount: 1, description: '抽取 1 张牌，快速聚焦当下核心提醒。' },
    { id: 'three-time', name: '圣三角 · 时间流', cardCount: 3, description: '经典三牌阵，梳理过去起因、当下处境与近期趋势。' },
    { id: 'three-mind', name: '现状拆解三牌', cardCount: 3, description: '拆解现状核心、潜在阻碍与行动建议。' },
    { id: 'choice', name: '二选一抉择阵', cardCount: 5, description: '对比方案 A 与方案 B 的过程体验与阶段趋势。' },
    { id: 'five-core', name: '综合五牌阵', cardCount: 5, description: '兼顾核心、内在诉求、外部环境、阻力与走向。' }
  ];

  var SUIT_STYLE = {
    major: { color: '#9a6b24', bg: 'rgba(154,107,36,0.12)', badge: '大阿卡纳' },
    wands: { color: '#b3452e', bg: 'rgba(179,69,46,0.11)', badge: '权杖 · 火' },
    cups: { color: '#2b6a7c', bg: 'rgba(43,106,124,0.11)', badge: '圣杯 · 水' },
    swords: { color: '#465466', bg: 'rgba(70,84,102,0.11)', badge: '宝剑 · 风' },
    pentacles: { color: '#566f3e', bg: 'rgba(86,111,62,0.11)', badge: '星币 · 土' }
  };

  var CHARGE_DURATION_MS = 1400;
  var MIN_HOLD_SUMMON = 0.25;

  var state = {
    spreads: DEFAULT_SPREADS,
    spreadsLoaded: false,
    spreadId: 'three-time',
    question: '',
    allowReversed: true,
    majorOnly: false,
    loadingDraw: false,
    loadingInterpret: false,
    error: '',
    reading: null,
    revealed: {},
    interpretResult: null
  };

  var orbAnim = {
    rafId: 0,
    lastTs: 0,
    holding: false,
    awake: false,     // 点击一次后唤醒 3D 黄道与符文特效
    charge: 0,        // 0..1
    burst: 0,         // 1..0
    triggeredInHold: false,
    instance3d: null
  };

  var activeMountEl = null;
  var activeOnBridge = null;
  var fsFxEl = null;
  var fsOrbCanvasEl = null;
  var fsBurstTimer = 0;
  var deferOrbTimer = 0;
  var flightTimers = [];
  var resizeHandler = null;

  function clearFlightTimers() {
    for (var i = 0; i < flightTimers.length; i++) clearTimeout(flightTimers[i]);
    flightTimers = [];
  }
  var scrollSyncHandler = null;
  var anchorDirty = true;
  var cachedAnchor = { x: 0, y: 0, h: 180, inView: true };
  var hudCache = {
    isAwake: null,
    holding: null,
    isCharging: null,
    meterVis: null,
    pct: -1,
    hint: '',
    veilOp: ''
  };

  function resetHudCache() {
    hudCache.isAwake = null;
    hudCache.holding = null;
    hudCache.isCharging = null;
    hudCache.meterVis = null;
    hudCache.pct = -1;
    hudCache.hint = '';
    hudCache.veilOp = '';
    anchorDirty = true;
  }

  function haptic(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern != null ? pattern : 12);
      }
    } catch (_) {}
  }

  function isMobileViewport() {
    return (window.innerWidth || 1280) <= 820 || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  function ensureFullscreenOrbCanvas() {
    if (fsOrbCanvasEl && document.body.contains(fsOrbCanvasEl)) return fsOrbCanvasEl;
    fsOrbCanvasEl = document.createElement('canvas');
    fsOrbCanvasEl.id = 'trOrbCanvas3d';
    fsOrbCanvasEl.className = 'tr-orb-canvas-fs';
    document.body.appendChild(fsOrbCanvasEl);
    return fsOrbCanvasEl;
  }

  function removeFullscreenOrbCanvas() {
    if (resizeHandler) {
      window.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
    }
    if (scrollSyncHandler) {
      var scroller = document.querySelector('#viewTarot .tr-workspace-scroll');
      if (scroller) scroller.removeEventListener('scroll', scrollSyncHandler);
      scrollSyncHandler = null;
    }
    if (fsOrbCanvasEl && fsOrbCanvasEl.parentNode) {
      fsOrbCanvasEl.parentNode.removeChild(fsOrbCanvasEl);
    }
    fsOrbCanvasEl = null;
  }

  function ensureFullscreenFx() {
    if (fsFxEl && document.body.contains(fsFxEl)) return fsFxEl;
    fsFxEl = document.createElement('div');
    fsFxEl.id = 'trFullscreenFx';
    fsFxEl.className = 'tr-fs-fx';
    fsFxEl.innerHTML =
      '<div class="tr-fs-charge-veil" id="trFsChargeVeil"></div>' +
      '<div class="tr-fs-wash"></div>' +
      '<div class="tr-fs-wave tr-fs-wave--gold"></div>' +
      '<div class="tr-fs-wave tr-fs-wave--violet"></div>' +
      '<div class="tr-fs-wave tr-fs-wave--astral"></div>' +
      '<div class="tr-fs-flare"></div>' +
      '<div class="tr-fs-sparks" id="trFsSparks"></div>';
    document.body.appendChild(fsFxEl);
    return fsFxEl;
  }

  function removeFullscreenFx() {
    if (fsBurstTimer) {
      clearTimeout(fsBurstTimer);
      fsBurstTimer = 0;
    }
    if (fsFxEl && fsFxEl.parentNode) {
      fsFxEl.parentNode.removeChild(fsFxEl);
    }
    fsFxEl = null;
  }

  function getOrbScreenCenter() {
    var orbBtn = document.getElementById('trOrbBtn');
    if (!orbBtn) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    var rect = orbBtn.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height * 0.48
    };
  }

  function fireFullscreenArcaneBurst() {
    var fx = ensureFullscreenFx();
    var center = getOrbScreenCenter();
    fx.style.setProperty('--fx-x', center.x.toFixed(1) + 'px');
    fx.style.setProperty('--fx-y', center.y.toFixed(1) + 'px');

    var sparksHost = document.getElementById('trFsSparks');
    if (sparksHost) {
      var colors = ['#fff5cc', '#ffe082', '#6ee4ff', '#cf92ff', '#ff8cb8'];
      var maxDist = Math.hypot(window.innerWidth, window.innerHeight) * 0.7;
      var sparkTotal = isMobileViewport() ? 14 : 44;
      var html = '';
      for (var i = 0; i < sparkTotal; i++) {
        var ang = (i / sparkTotal) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        var dist = maxDist * (0.32 + Math.random() * 0.68);
        var dx = (Math.cos(ang) * dist).toFixed(1) + 'px';
        var dy = (Math.sin(ang) * dist).toFixed(1) + 'px';
        var size = (7 + Math.random() * 8).toFixed(1) + 'px';
        var dur = (0.78 + Math.random() * 0.52).toFixed(2) + 's';
        var delay = (Math.random() * 0.1).toFixed(2) + 's';
        var col = colors[i % colors.length];
        html += '<span class="tr-fs-spark" style="--sp-dx:' + dx + ';--sp-dy:' + dy + ';--sp-size:' + size + ';--sp-dur:' + dur + ';--sp-delay:' + delay + ';--sp-col:' + col + ';"></span>';
      }
      sparksHost.innerHTML = html;
    }

    fx.classList.remove('is-bursting');
    requestAnimationFrame(function () {
      if (fsFxEl) fsFxEl.classList.add('is-bursting');
    });

    if (fsBurstTimer) clearTimeout(fsBurstTimer);
    fsBurstTimer = setTimeout(function () {
      if (fsFxEl) fsFxEl.classList.remove('is-bursting');
      var sh = document.getElementById('trFsSparks');
      if (sh) sh.innerHTML = '';
    }, 1250);
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function destroyOrb3d() {
    clearFlightTimers();
    if (deferOrbTimer) {
      clearTimeout(deferOrbTimer);
      deferOrbTimer = 0;
    }
    if (orbAnim.rafId) {
      cancelAnimationFrame(orbAnim.rafId);
      orbAnim.rafId = 0;
    }
    if (orbAnim.instance3d) {
      try { orbAnim.instance3d.destroy(); } catch (_) {}
      orbAnim.instance3d = null;
    }
    removeFullscreenOrbCanvas();
    orbAnim.holding = false;
  }

  function updateOrbHud() {
    var isCharging = orbAnim.holding || orbAnim.charge > 0.08;
    var isAwake = orbAnim.awake || isCharging || orbAnim.burst > 0.05;
    var pct = Math.min(100, Math.round(orbAnim.charge * 100));
    var meterVis = orbAnim.holding || orbAnim.charge > 0.02;

    if (hudCache.isAwake !== isAwake || hudCache.holding !== orbAnim.holding) {
      var stageEl = activeMountEl ? activeMountEl.querySelector('.tr-stage') : null;
      if (stageEl) {
        stageEl.classList.toggle('is-orb-awake', isAwake);
        stageEl.classList.toggle('is-orb-charging', orbAnim.holding);
      }
      hudCache.isAwake = isAwake;
      hudCache.holding = orbAnim.holding;
    }

    if (hudCache.isCharging !== isCharging) {
      var assemblyEl = document.getElementById('trOrbAssembly');
      if (assemblyEl) {
        assemblyEl.classList.toggle('is-awake', isAwake);
        assemblyEl.classList.toggle('is-charging', isCharging);
      }
      hudCache.isCharging = isCharging;
    }

    if (hudCache.meterVis !== meterVis || hudCache.pct !== pct) {
      var meterEl = document.getElementById('trChargeMeter');
      var fillEl = document.getElementById('trChargeFill');
      if (meterEl && fillEl) {
        if (hudCache.meterVis !== meterVis) {
          meterEl.classList.toggle('is-visible', meterVis);
        }
        fillEl.style.width = pct + '%';
      }
      hudCache.meterVis = meterVis;
      hudCache.pct = pct;
    }

    var nextVeilOp = meterVis ? String(Math.min(0.9, Math.round(orbAnim.charge * 90) / 100)) : '0';
    if (hudCache.veilOp !== nextVeilOp) {
      var veilEl = document.getElementById('trFsChargeVeil');
      if (veilEl && fsFxEl) {
        if (meterVis && cachedAnchor.x > 0) {
          fsFxEl.style.setProperty('--fx-x', cachedAnchor.x.toFixed(1) + 'px');
          fsFxEl.style.setProperty('--fx-y', cachedAnchor.y.toFixed(1) + 'px');
        }
        veilEl.style.opacity = nextVeilOp;
      }
      hudCache.veilOp = nextVeilOp;
    }

    var nextHint = '';
    if (state.loadingDraw) {
      nextHint = '黄道星环共鸣中，正在从球心唤出命定之牌…';
    } else if (orbAnim.holding) {
      nextHint = pct >= 25
        ? ('星雾涌动 · 符文共鸣 ' + pct + '%（松手即可飞牌）')
        : ('黄道十二宫与符文浮现中… ' + pct + '%');
    } else if (orbAnim.awake) {
      nextHint = state.reading
        ? '星环已唤醒 · 长按或轻触水晶球重新抽牌，或点击下方卡牌翻面'
        : '黄道与符文已浮现 · 再次点击或长按水晶球即可飞出命定之牌';
    } else if (state.reading) {
      nextHint = '轻触或长按水晶球重新占卜 · 点击下方卡牌翻面';
    } else {
      nextHint = '轻触水晶球唤醒黄道与神秘学符文 · 长按松手飞出卡牌';
    }

    if (hudCache.hint !== nextHint) {
      var hintEl = document.getElementById('trOrbHint');
      if (hintEl) hintEl.textContent = nextHint;
      hudCache.hint = nextHint;
    }
  }

  function refreshOrbAnchor() {
    var orbBtn = document.getElementById('trOrbBtn');
    if (!orbBtn) {
      cachedAnchor.inView = false;
      return;
    }
    var rect = orbBtn.getBoundingClientRect();
    cachedAnchor.x = rect.left + rect.width / 2;
    cachedAnchor.y = rect.top + rect.height * 0.5;
    cachedAnchor.h = rect.height;
    cachedAnchor.inView = rect.width > 0 && rect.bottom > -80 && rect.top < (window.innerHeight + 80);
    anchorDirty = false;
  }

  function initOrb3d() {
    destroyOrb3d();
    resetHudCache();
    var canvas = ensureFullscreenOrbCanvas();
    if (!canvas) return;
    if (ZQK.TarotOrb3D && typeof ZQK.TarotOrb3D.create === 'function') {
      orbAnim.instance3d = ZQK.TarotOrb3D.create(canvas);
    }
    resizeHandler = function () {
      anchorDirty = true;
      if (orbAnim.instance3d) orbAnim.instance3d.resize();
    };
    window.addEventListener('resize', resizeHandler);

    scrollSyncHandler = function () {
      anchorDirty = true;
    };
    var scroller = document.querySelector('#viewTarot .tr-workspace-scroll');
    if (scroller) scroller.addEventListener('scroll', scrollSyncHandler, { passive: true });

    orbAnim.lastTs = 0;
    var tickCount = 0;

    function tick(ts) {
      if (!activeMountEl) {
        orbAnim.rafId = 0;
        return;
      }
      if (document.hidden) {
        orbAnim.lastTs = 0;
        orbAnim.rafId = requestAnimationFrame(tick);
        return;
      }

      var dt = orbAnim.lastTs ? Math.min(0.05, (ts - orbAnim.lastTs) / 1000) : 0.016;
      orbAnim.lastTs = ts;
      tickCount += 1;

      if (orbAnim.holding && !state.loadingDraw) {
        var prevCharge = orbAnim.charge;
        orbAnim.charge = Math.min(1, orbAnim.charge + (dt * 1000) / CHARGE_DURATION_MS);
        if (prevCharge < MIN_HOLD_SUMMON && orbAnim.charge >= MIN_HOLD_SUMMON) {
          haptic(16);
        }
        if (orbAnim.charge >= 1 && !orbAnim.triggeredInHold) {
          orbAnim.triggeredInHold = true;
          orbAnim.holding = false;
          haptic(28);
          triggerSummonDraw();
        }
      } else if (!state.loadingDraw && orbAnim.charge > 0) {
        orbAnim.charge = Math.max(0, orbAnim.charge - dt * 1.65);
      }

      if (orbAnim.burst > 0) {
        orbAnim.burst = Math.max(0, orbAnim.burst - dt * 1.15);
      }

      // 仅在滚动、窗口变化或每 10 帧采样一次布局位置，彻底消除每帧同步重排
      if (anchorDirty || (tickCount % 10 === 0)) {
        refreshOrbAnchor();
      }

      updateOrbHud();

      if (orbAnim.instance3d) {
        orbAnim.instance3d.setAnchor(
          cachedAnchor.x,
          cachedAnchor.y,
          cachedAnchor.h,
          cachedAnchor.inView
        );
        orbAnim.instance3d.setState({
          holding: orbAnim.holding,
          awake: orbAnim.awake,
          charge: orbAnim.charge,
          burst: orbAnim.burst
        });
        orbAnim.instance3d.renderStep(dt);
      }

      orbAnim.rafId = requestAnimationFrame(tick);
    }

    orbAnim.rafId = requestAnimationFrame(tick);
  }

  function cornerSvg(cls) {
    return (
      '<svg class="tr-corner ' + cls + '" viewBox="0 0 32 32" aria-hidden="true">' +
      '  <path d="M2 28 V8 C2 4.5 4.5 2 8 2 H28" fill="none" stroke="#d6b26e" stroke-width="1.3"/>' +
      '  <path d="M6 22 V10 C6 7.8 7.8 6 10 6 H22" fill="none" stroke="#d6b26e" stroke-width="0.8" opacity="0.65"/>' +
      '  <circle cx="9.5" cy="9.5" r="2" fill="#f3d999"/>' +
      '</svg>'
    );
  }

  function cardBackSealSvg() {
    return (
      '<svg class="tr-back-seal" viewBox="0 0 88 88" aria-hidden="true">' +
      '  <circle cx="44" cy="44" r="39" fill="none" stroke="#d6b26e" stroke-width="0.9" stroke-dasharray="2 3"/>' +
      '  <circle cx="44" cy="44" r="31" fill="none" stroke="#e8c882" stroke-width="1"/>' +
      '  <polygon points="44,9 49,35 75,44 49,53 44,79 39,53 13,44 39,35" fill="rgba(232,200,130,0.14)" stroke="#f0d38e" stroke-width="1.1" stroke-linejoin="round"/>' +
      '  <polygon points="44,20 64,55 24,55" fill="none" stroke="rgba(196,154,255,0.65)" stroke-width="0.9"/>' +
      '  <polygon points="44,68 64,33 24,33" fill="none" stroke="rgba(196,154,255,0.65)" stroke-width="0.9"/>' +
      '  <circle cx="44" cy="44" r="6" fill="rgba(243,217,153,0.22)" stroke="#f5dc9b" stroke-width="1.1"/>' +
      '  <circle cx="44" cy="44" r="2.2" fill="#fff1c4"/>' +
      '  <text x="44" y="18" text-anchor="middle" font-size="7" fill="#e8c882">🜂</text>' +
      '  <text x="44" y="76" text-anchor="middle" font-size="7" fill="#9cdbff">🜄</text>' +
      '  <text x="15" y="47" text-anchor="middle" font-size="7" fill="#d8b8ff">🜁</text>' +
      '  <text x="73" y="47" text-anchor="middle" font-size="7" fill="#c8de9a">🜃</text>' +
      '</svg>'
    );
  }

  function suitEmblemSvg(suit, color, reversed) {
    var rot = reversed ? ' style="transform:rotate(180deg);"' : '';
    var inner = '';
    if (suit === 'major') {
      inner =
        '<polygon points="24,4 28,18 42,18 31,26 35,40 24,31 13,40 17,26 6,18 20,18" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<circle cx="24" cy="24" r="4.5" fill="' + color + '" opacity="0.22" stroke="' + color + '" stroke-width="1.4"/>';
    } else if (suit === 'wands') {
      inner =
        '<line x1="24" y1="8" x2="24" y2="42" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M24 14 C18 12,16 17,20 19 M24 22 C30 20,32 25,28 27" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M24 4 C27 8,27 11,24 13 C21 11,21 8,24 4 Z" fill="' + color + '" opacity="0.78"/>';
    } else if (suit === 'cups') {
      inner =
        '<path d="M13 11 H35 C35 23,30 28,24 28 C18 28,13 23,13 11 Z" fill="' + color + '" fill-opacity="0.14" stroke="' + color + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<line x1="24" y1="28" x2="24" y2="38" stroke="' + color + '" stroke-width="2.2"/>' +
        '<line x1="16" y1="39" x2="32" y2="39" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>';
    } else if (suit === 'swords') {
      inner =
        '<path d="M24 6 L27 12 L26 31 H22 L21 12 Z" fill="' + color + '" fill-opacity="0.16" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<line x1="14" y1="31" x2="34" y2="31" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<line x1="24" y1="31" x2="24" y2="41" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="24" cy="42" r="2.2" fill="' + color + '"/>';
    } else {
      inner =
        '<circle cx="24" cy="24" r="16" fill="' + color + '" fill-opacity="0.12" stroke="' + color + '" stroke-width="2"/>' +
        '<polygon points="24,11 27,20 36,20 29,25 31,34 24,29 17,34 19,25 12,20 21,20" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round"/>';
    }
    return '<svg width="40" height="40" viewBox="0 0 48 48" aria-hidden="true"' + rot + '>' + inner + '</svg>';
  }

  function loadSpreadsIfNeeded() {
    if (state.spreadsLoaded || !ZQK.ApiClient || typeof ZQK.ApiClient.getTarotSpreads !== 'function') return;
    state.spreadsLoaded = true;
    ZQK.ApiClient.getTarotSpreads().then(function (data) {
      if (data && Array.isArray(data.spreads) && data.spreads.length) {
        state.spreads = data.spreads;
        if (activeMountEl) render();
      }
    }).catch(function () {});
  }

  function allRevealed() {
    if (!state.reading || !Array.isArray(state.reading.cards) || !state.reading.cards.length) return false;
    for (var i = 0; i < state.reading.cards.length; i++) {
      if (!state.revealed[i]) return false;
    }
    return true;
  }

  function launchCardFlightAnimation() {
    var orbBtn = document.getElementById('trOrbBtn');
    var slots = activeMountEl ? activeMountEl.querySelectorAll('.tr-card-slot') : [];
    if (!slots.length) return;

    // 第一阶段：批量读取全部布局坐标（零读写交替，彻底避免 Forced Synchronous Layout）
    var orbRect = orbBtn ? orbBtn.getBoundingClientRect() : null;
    var orbCx = orbRect ? orbRect.left + orbRect.width / 2 : window.innerWidth / 2;
    var orbCy = orbRect ? orbRect.top + orbRect.height * 0.48 : 220;
    var measures = [];
    for (var i = 0; i < slots.length; i++) {
      var r = slots[i].getBoundingClientRect();
      measures.push({
        slot: slots[i],
        dx: orbCx - (r.left + r.width / 2),
        dy: orbCy - (r.top + r.height / 2),
        rot: (i - (slots.length - 1) / 2) * 14
      });
    }

    // 第二阶段：批量写入初始飞出位置
    for (var j = 0; j < measures.length; j++) {
      var m = measures[j];
      m.slot.classList.add('is-flying');
      m.slot.style.transform = 'translate3d(' + m.dx.toFixed(1) + 'px,' + m.dy.toFixed(1) + 'px,0) scale(0.18) rotate(' + m.rot + 'deg)';
    }

    // 第三阶段：下一帧依次丝滑飞出落位 + 触觉节拍震动（飞牌轻震 + 末牌落定收官双震）
    clearFlightTimers();
    var total = measures.length;
    requestAnimationFrame(function () {
      for (var k = 0; k < total; k++) {
        (function (slot, idx) {
          var tId = setTimeout(function () {
            slot.classList.remove('is-flying');
            slot.classList.add('is-landed');
            haptic(idx === total - 1 ? 22 : 14);
          }, 45 + idx * 120);
          flightTimers.push(tId);
        })(measures[k].slot, k);
      }
      // 最后一张牌落位定格的收官双击震动反馈
      var finaleId = setTimeout(function () {
        if (activeMountEl) haptic([24, 40, 38]);
      }, 45 + Math.max(0, total - 1) * 120 + 440);
      flightTimers.push(finaleId);
    });
  }

  function triggerSummonDraw() {
    if (state.loadingDraw) return;
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.drawTarot !== 'function') {
      state.error = '接口客户端未就绪';
      render();
      return;
    }

    orbAnim.awake = true;
    orbAnim.burst = 1;
    haptic([20, 32, 42]);
    fireFullscreenArcaneBurst();
    state.loadingDraw = true;
    state.error = '';
    state.interpretResult = null;
    updateOrbHud();

    ZQK.ApiClient.drawTarot({
      spreadId: state.spreadId,
      question: state.question.trim() || undefined,
      allowReversed: state.allowReversed,
      majorOnly: state.majorOnly
    }).then(function (res) {
      state.loadingDraw = false;
      state.reading = res;
      state.revealed = {};
      if (orbAnim.burst < 0.35) orbAnim.burst = 0.55;
      if (activeMountEl) {
        renderBoardOnly(true);
      }
    }).catch(function (err) {
      state.loadingDraw = false;
      state.error = (err && err.message) || '抽牌失败';
      if (activeMountEl) renderBoardOnly(false);
    });
  }

  function scrollInterpretIntoView() {
    var box = document.getElementById('trInterpretBox');
    if (box && typeof box.scrollIntoView === 'function') {
      box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function handleInterpret() {
    if (!state.reading || !Array.isArray(state.reading.cards) || !state.reading.cards.length) return;
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.interpretTarot !== 'function') return;

    // 若本次牌阵已生成解析，直接定位展示解析窗口
    if (state.interpretResult && !state.loadingInterpret) {
      state.interpretClosed = false;
      renderBoardOnly(false);
      requestAnimationFrame(scrollInterpretIntoView);
      return;
    }

    for (var i = 0; i < state.reading.cards.length; i++) state.revealed[i] = true;

    state.interpretClosed = false;
    state.loadingInterpret = true;
    state.error = '';
    renderBoardOnly(false);
    requestAnimationFrame(scrollInterpretIntoView);

    var payload = {
      spreadId: state.reading.spread.id,
      question: state.reading.question,
      cards: state.reading.cards.map(function (item) {
        return {
          cardId: item.card.id,
          orientation: item.orientation,
          positionIndex: item.positionIndex,
          positionTitle: item.positionTitle
        };
      })
    };

    ZQK.ApiClient.interpretTarot(payload).then(function (res) {
      state.loadingInterpret = false;
      state.interpretResult = res;
      if (activeMountEl) {
        renderBoardOnly(false);
        requestAnimationFrame(scrollInterpretIntoView);
      }
    }).catch(function (err) {
      state.loadingInterpret = false;
      state.error = (err && err.message) || '获取解析失败';
      if (activeMountEl) renderBoardOnly(false);
    });
  }

  function renderCardSlotHtml(item, idx) {
    var isOpen = Boolean(state.revealed[idx]);
    var card = item.card;
    var isRev = item.orientation === 'reversed';
    var style = SUIT_STYLE[card.suit] || SUIT_STYLE.major;
    var kws = isRev ? card.reversedKeywords : card.uprightKeywords;
    var meaning = isRev ? card.reversedMeaning : card.uprightMeaning;

    return (
      '<div class="tr-card-slot" data-slot-idx="' + idx + '">' +
      '  <div class="tr-card-3d' + (isOpen ? ' is-flipped' : '') + '" data-tarot-flip="' + idx + '" role="button" tabindex="0" aria-label="翻开第' + (idx + 1) + '张牌">' +
      '    <div class="tr-card-face tr-card-back">' +
      '      <div class="tr-back-pos">位 ' + (idx + 1) + ' · ' + escHtml(item.positionTitle) + '</div>' +
      cardBackSealSvg() +
      '      <div class="tr-back-cta">轻触翻启</div>' +
      '    </div>' +
      '    <div class="tr-card-face tr-card-front" style="--tr-suit-color:' + style.color + ';--tr-suit-bg:' + style.bg + ';">' +
      '      <div class="tr-front-top">' +
      '        <span class="tr-code-pill">' + escHtml(card.code) + ' · ' + escHtml(card.suitZh) + '</span>' +
      '        <span class="tr-orient-pill ' + (isRev ? 'is-rev' : 'is-up') + '">' + (isRev ? '逆位' : '正位') + '</span>' +
      '      </div>' +
      '      <div class="tr-front-mid">' +
      '        <div class="tr-art-frame">' +
      '          <img class="tr-art-img' + (isRev ? ' is-rev' : '') + '" src="assets/tarot/' + escHtml(card.id) + '.webp" data-fallback-jpg="assets/tarot/' + escHtml(card.id) + '.jpg" alt="' + escHtml(card.nameZh) + '" loading="lazy" />' +
      '          <div class="tr-art-fallback">' + suitEmblemSvg(card.suit, style.color, isRev) + '</div>' +
      '        </div>' +
      '        <div class="tr-front-name">' + escHtml(card.nameZh) + '</div>' +
      '        <div class="tr-front-en">' + escHtml(card.nameEn) + ' · ' + escHtml(card.element) + '</div>' +
      '      </div>' +
      '      <div class="tr-front-foot">' +
      '        <div class="tr-front-pos">位 ' + (idx + 1) + '：' + escHtml(item.positionTitle) + '</div>' +
      '        <div class="tr-front-kw">' + escHtml((kws || []).join(' · ')) + '</div>' +
      '        <div class="tr-front-mean">' + escHtml(meaning) + '</div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '</div>'
    );
  }

  function buildBoardSectionHtml() {
    var reading = state.reading;
    var hasReading = Boolean(reading && Array.isArray(reading.cards) && reading.cards.length);
    var flippedAll = allRevealed();

    var html = '';
    if (state.error) {
      html += '<div class="tr-error">' + escHtml(state.error) + '</div>';
    }
    if (hasReading) {
      var ec = (reading.summary && reading.summary.elementCounts) || {};
      html +=
        '<div class="tr-occult-divider">✦ 🜂 · 🜄 · 🜁 · 🜃 ✦</div>' +
        '<div class="tr-board-bar">' +
        '  <div class="tr-element-strip">' +
        '    <span class="tr-board-meta">' + escHtml(reading.spread.name) + ' · 大阿卡纳 ' + reading.summary.majorCount + ' · 逆位 ' + reading.summary.reversedCount + '</span>' +
        '    <span class="tr-el-chip">🜂 火 ' + (ec['火'] || 0) + '</span>' +
        '    <span class="tr-el-chip">🜄 水 ' + (ec['水'] || 0) + '</span>' +
        '    <span class="tr-el-chip">🜁 风 ' + (ec['风'] || 0) + '</span>' +
        '    <span class="tr-el-chip">🜃 土 ' + (ec['土'] || 0) + '</span>' +
        '  </div>' +
        '  <div class="tr-board-actions">' +
        (!flippedAll ? '<button class="tr-ghost-btn" id="btnTarotFlipAll">一键全翻</button>' : '') +
        '    <button class="tr-ghost-btn" id="btnTarotPoster">生成长图</button>' +
        '    <button class="tr-ghost-btn" id="btnTarotReset">收起牌阵</button>' +
        '    <button class="tr-gold-btn" id="btnTarotInterpret" ' + (state.loadingInterpret ? 'disabled' : '') + '>' +
        (state.loadingInterpret ? '解析推演中…' : '查看解析') + '</button>' +
        '  </div>' +
        '</div>' +
        '<div class="tr-cards-grid" id="trCardsGrid">' +
        reading.cards.map(renderCardSlotHtml).join('') +
        '</div>';
    }
    if ((state.loadingInterpret || state.interpretResult) && !state.interpretClosed) {
      html +=
        '<div class="tr-interpret-box" id="trInterpretBox" title="双击放大至全屏阅读">' +
        '  <div class="tr-interpret-head">' +
        '    <span class="tr-interpret-title">✦ 塔罗牌阵解析 <small style="font-size:11px;font-weight:400;opacity:0.65;">（双击放大）</small></span>' +
        '    <div style="display:flex;align-items:center;gap:8px;">' +
        (state.interpretResult
          ? '<span class="tr-pill is-active" style="pointer-events:none;font-size:11px;padding:3px 9px;">' + escHtml(state.interpretResult.spreadName || '牌阵解析') + (state.interpretResult.fallback ? ' · 规则版' : '') + '</span>' +
            '<button type="button" class="tr-ghost-btn" id="btnTarotFullscreen" style="padding:3px 10px;font-size:11.5px;">⛶ 全屏</button>'
          : '<span class="tr-pill is-active" style="pointer-events:none;font-size:11px;padding:3px 9px;">推演中…</span>') +
        '      <button type="button" class="tr-ghost-btn" id="btnTarotCloseInterpret" style="padding:3px 10px;font-size:11.5px;">收起</button>' +
        '    </div>' +
        '  </div>' +
        (state.loadingInterpret
          ? '  <div class="tr-interpret-loading"><span class="tr-loading-dot"></span>正在结合所抽牌面与牌位脉络生成解析，请稍候…</div>'
          : '  <div class="tr-interpret-text">' + escHtml(state.interpretResult.text) + '</div>' +
            '  <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap;">' +
            '    <button class="tr-gold-btn" id="btnTarotToGuide">结合塔罗带入右掌问策 →</button>' +
            '  </div>' +
            '  <div class="tr-disclaimer">' + escHtml(state.interpretResult.disclaimer) + '</div>') +
        '</div>';
    }
    return html;
  }

  // 仅更新牌阵区，不销毁正在运行的 3D WebGL 水晶球，保证星环与飞牌无缝衔接！
  function renderBoardOnly(withFlight) {
    var boardHost = document.getElementById('trBoardHost');
    var altarEl = document.getElementById('trAltar');
    var hasReading = Boolean(state.reading && Array.isArray(state.reading.cards) && state.reading.cards.length);
    if (altarEl) {
      altarEl.classList.toggle('is-compact', hasReading);
      // 仅刷新锚点坐标，绝不在飞牌期间调用 renderer.setSize() 重建 WebGL 帧缓冲！
      anchorDirty = true;
    }
    if (boardHost) {
      boardHost.innerHTML = buildBoardSectionHtml();
      bindBoardEvents();
      if (withFlight) {
        requestAnimationFrame(function () {
          launchCardFlightAnimation();
        });
      }
    }
    updateOrbHud();
  }

  function render() {
    if (!activeMountEl) return;

    var curSpread = state.spreads.filter(function (s) { return s.id === state.spreadId; })[0] || state.spreads[0];
    var hasReading = Boolean(state.reading && Array.isArray(state.reading.cards) && state.reading.cards.length);

    activeMountEl.innerHTML =
      '<div class="tr-stage">' +
      cornerSvg('tr-corner--tl') +
      cornerSvg('tr-corner--tr') +
      cornerSvg('tr-corner--bl') +
      cornerSvg('tr-corner--br') +
      '  <div class="tr-inner">' +
      '    <div class="tr-header">' +
      '      <div class="tr-brand">' +
      '        <span class="tr-brand-latin">ARCANA · ASTROLABIUM TAROT</span>' +
      '        <span class="tr-brand-title">幽夜星盘 · 3D 水晶球占卜台</span>' +
      '      </div>' +
      '      <div class="tr-spread-pills">' +
      state.spreads.map(function (sp) {
        return '<button type="button" class="tr-pill ' + (sp.id === state.spreadId ? 'is-active' : '') + '" data-tarot-spread="' + escHtml(sp.id) + '">' + escHtml(sp.name) + '（' + sp.cardCount + '）</button>';
      }).join('') +
      '      </div>' +
      '    </div>' +
      '    <div class="tr-controls">' +
      '      <input class="tr-input" id="tarotQuestionInput" placeholder="默念你的问题（例如：这段合作近期推进重心是什么？）" value="' + escHtml(state.question) + '" />' +
      '      <label class="tr-toggle"><input type="checkbox" id="tarotAllowReversed"' + (state.allowReversed ? ' checked' : '') + ' /> 含逆位</label>' +
      '      <label class="tr-toggle"><input type="checkbox" id="tarotMajorOnly"' + (state.majorOnly ? ' checked' : '') + ' /> 仅大阿卡纳(22张)</label>' +
      '    </div>' +
      (curSpread ? '<div class="tr-spread-desc" id="trSpreadDesc">✦ ' + escHtml(curSpread.name) + '：' + escHtml(curSpread.description) + '</div>' : '') +
      '    <div class="tr-altar' + (hasReading ? ' is-compact' : '') + '" id="trAltar">' +
      '      <div class="tr-orb-assembly" id="trOrbAssembly">' +
      '        <button type="button" class="tr-orb-btn" id="trOrbBtn" aria-label="点击或长按3D水晶球唤醒黄道与符文并抽牌"></button>' +
      '      </div>' +
      '      <div class="tr-charge-meter" id="trChargeMeter"><div class="tr-charge-fill" id="trChargeFill"></div></div>' +
      '      <div class="tr-orb-hint" id="trOrbHint">轻触水晶球唤醒黄道与神秘学符文 · 长按松手飞出卡牌</div>' +
      '      <div class="tr-orb-subhint">标准 78 张伟特塔罗 · 3D 黄道十二宫与古卢恩符文星环</div>' +
      '    </div>' +
      '    <div id="trBoardHost">' + buildBoardSectionHtml() + '</div>' +
      '  </div>' +
      '</div>';

    bindTopEvents();
    bindBoardEvents();
    updateOrbHud();

    // 跳转进场期间延后初始化 3D WebGL（避开页面滑入动画，彻底消除主页跳塔罗首帧卡顿）
    if (deferOrbTimer) {
      clearTimeout(deferOrbTimer);
      deferOrbTimer = 0;
    }
    var delayMs = (render._defer3dMs || 0);
    render._defer3dMs = 0;
    if (delayMs > 0) {
      deferOrbTimer = setTimeout(function () {
        deferOrbTimer = 0;
        if (activeMountEl) initOrb3d();
      }, delayMs);
    } else {
      initOrb3d();
    }
  }

  function bindTopEvents() {
    var spreadBtns = activeMountEl.querySelectorAll('[data-tarot-spread]');
    for (var i = 0; i < spreadBtns.length; i++) {
      spreadBtns[i].addEventListener('click', function () {
        var nextId = this.getAttribute('data-tarot-spread');
        if (!nextId || nextId === state.spreadId) return;
        state.spreadId = nextId;
        state.reading = null;
        state.revealed = {};
        state.interpretResult = null;
        state.error = '';

        for (var k = 0; k < spreadBtns.length; k++) {
          spreadBtns[k].classList.toggle('is-active', spreadBtns[k].getAttribute('data-tarot-spread') === nextId);
        }
        var sp = state.spreads.filter(function (s) { return s.id === nextId; })[0];
        var descEl = document.getElementById('trSpreadDesc');
        if (sp && descEl) descEl.textContent = '✦ ' + sp.name + '：' + sp.description;
        renderBoardOnly(false);
      });
    }

    var qInput = document.getElementById('tarotQuestionInput');
    if (qInput) {
      qInput.addEventListener('input', function (e) {
        state.question = e.target.value || '';
      });
    }

    var revChk = document.getElementById('tarotAllowReversed');
    if (revChk) {
      revChk.addEventListener('change', function (e) {
        state.allowReversed = Boolean(e.target.checked);
      });
    }

    var majChk = document.getElementById('tarotMajorOnly');
    if (majChk) {
      majChk.addEventListener('change', function (e) {
        state.majorOnly = Boolean(e.target.checked);
      });
    }

    var orbBtn = document.getElementById('trOrbBtn');
    if (orbBtn) {
      orbBtn.addEventListener('pointermove', function (ev) {
        if (!orbAnim.instance3d) return;
        var rect = orbBtn.getBoundingClientRect();
        var nx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        var ny = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
        orbAnim.instance3d.setPointer(nx, ny);
      });

      orbBtn.addEventListener('pointerleave', function () {
        if (orbAnim.instance3d) orbAnim.instance3d.setPointer(0, 0);
      });

      var beginHold = function (ev) {
        if (ev && ev.button !== undefined && ev.button !== 0) return;
        if (state.loadingDraw) return;
        if (ev && ev.cancelable) ev.preventDefault();
        anchorDirty = true;
        orbAnim.wasAwakeBeforeDown = orbAnim.awake;
        orbAnim.awake = true;
        orbAnim.holding = true;
        orbAnim.triggeredInHold = false;
        haptic(10);
        if (orbBtn.setPointerCapture && ev && ev.pointerId !== undefined) {
          try { orbBtn.setPointerCapture(ev.pointerId); } catch (_) {}
        }
        updateOrbHud();
      };

      var endHold = function () {
        if (!orbAnim.holding) return;
        orbAnim.holding = false;
        if (orbAnim.triggeredInHold || state.loadingDraw) return;

        // 情况 1：长按蓄能达到阈值 -> 松手立即飞牌
        // 情况 2：已唤醒星环后再次轻触 -> 直接飞牌
        // 情况 3：首次轻触 -> 唤醒周身 3D 黄道与神秘学符文星环供欣赏，待再次点击或长按飞牌
        if (orbAnim.charge >= MIN_HOLD_SUMMON || orbAnim.wasAwakeBeforeDown) {
          orbAnim.triggeredInHold = true;
          haptic(24);
          triggerSummonDraw();
        } else {
          orbAnim.awake = true;
          updateOrbHud();
        }
      };

      orbBtn.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
      orbBtn.addEventListener('pointerdown', beginHold);
      orbBtn.addEventListener('pointerup', endHold);
      orbBtn.addEventListener('pointercancel', endHold);
    }
  }

  function openCardLightbox(item) {
    if (!item || !item.card) return;
    var card = item.card;
    var isRev = item.orientation === 'reversed';
    var kws = isRev ? card.reversedKeywords : card.uprightKeywords;
    var meaning = isRev ? card.reversedMeaning : card.uprightMeaning;
    var old = document.getElementById('trCardLightbox');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var box = document.createElement('div');
    box.id = 'trCardLightbox';
    box.className = 'tr-card-lightbox';
    box.innerHTML =
      '<div class="tr-card-lightbox-inner" role="dialog" aria-modal="true">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '    <span style="font-size:12px;color:#e6c67e;letter-spacing:0.08em;">位 ' + (item.positionIndex + 1) + ' · ' + escHtml(item.positionTitle) + '</span>' +
      '    <button type="button" class="tr-ghost-btn" id="btnCloseCardLightbox" style="padding:3px 10px;min-height:28px;">✕</button>' +
      '  </div>' +
      '  <img class="tr-card-lightbox-img' + (isRev ? ' is-rev' : '') + '" id="trLightboxImg" src="assets/tarot/' + escHtml(card.id) + '.webp" data-fallback-jpg="assets/tarot/' + escHtml(card.id) + '.jpg" alt="' + escHtml(card.nameZh) + '" />' +
      '  <div style="font-size:18px;font-weight:700;color:#fff2cf;letter-spacing:0.08em;">' + escHtml(card.code) + ' · ' + escHtml(card.nameZh) + '（' + (isRev ? '逆位' : '正位') + '）</div>' +
      '  <div style="font-size:11.5px;color:rgba(226,208,168,0.72);margin-top:2px;">' + escHtml(card.nameEn) + ' · ' + escHtml(card.suitZh) + ' / ' + escHtml(card.element) + '元素</div>' +
      '  <div style="margin-top:10px;font-size:12.5px;color:#f0d491;">关键词：' + escHtml((kws || []).join(' · ')) + '</div>' +
      '  <div style="margin-top:8px;font-size:13px;line-height:1.7;color:#ede2c8;text-align:left;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.05);">' + escHtml(meaning) + '</div>' +
      '</div>';

    document.body.appendChild(box);
    var img = document.getElementById('trLightboxImg');
    if (img) {
      img.addEventListener('error', function () {
        var jpg = img.getAttribute('data-fallback-jpg');
        if (jpg && img.getAttribute('data-tried-jpg') !== '1') {
          img.setAttribute('data-tried-jpg', '1');
          img.src = jpg;
        } else {
          img.style.display = 'none';
        }
      });
    }
    var close = function () {
      if (box.parentNode) box.parentNode.removeChild(box);
    };
    box.addEventListener('click', function (ev) { if (ev.target === box) close(); });
    var btnClose = document.getElementById('btnCloseCardLightbox');
    if (btnClose) btnClose.addEventListener('click', close);
  }

  function bindBoardEvents() {
    var boardHost = document.getElementById('trBoardHost');
    if (!boardHost) return;

    // 自动加载高清艺术卡面：优先 .webp -> 自动回退 .jpg -> 无图无缝回退 SVG 徽记
    var artImgs = boardHost.querySelectorAll('.tr-art-img');
    for (var a = 0; a < artImgs.length; a++) {
      (function (imgEl) {
        var frame = imgEl.closest ? imgEl.closest('.tr-art-frame') : imgEl.parentNode;
        imgEl.addEventListener('load', function () {
          if (frame) frame.classList.add('has-art');
        });
        imgEl.addEventListener('error', function () {
          var jpg = imgEl.getAttribute('data-fallback-jpg');
          if (jpg && imgEl.getAttribute('data-tried-jpg') !== '1') {
            imgEl.setAttribute('data-tried-jpg', '1');
            imgEl.src = jpg;
          } else if (frame) {
            frame.classList.remove('has-art');
          }
        });
        if (imgEl.complete && imgEl.naturalWidth > 0 && frame) {
          frame.classList.add('has-art');
        }
      })(artImgs[a]);
    }

    var flipEls = boardHost.querySelectorAll('[data-tarot-flip]');
    for (var j = 0; j < flipEls.length; j++) {
      flipEls[j].addEventListener('click', function () {
        var idx = Number(this.getAttribute('data-tarot-flip'));
        if (state.revealed[idx]) {
          if (state.reading && state.reading.cards && state.reading.cards[idx]) {
            openCardLightbox(state.reading.cards[idx]);
          }
          return;
        }
        state.revealed[idx] = true;
        haptic(10);
        this.classList.add('is-flipped');
        if (allRevealed()) {
          var flipAllBtn = document.getElementById('btnTarotFlipAll');
          if (flipAllBtn) flipAllBtn.style.display = 'none';
        }
      });
    }

    var btnPoster = document.getElementById('btnTarotPoster');
    if (btnPoster && state.reading) {
      btnPoster.addEventListener('click', function () {
        if (ZQK.PosterExporter && typeof ZQK.PosterExporter.openTarotPoster === 'function') {
          ZQK.PosterExporter.openTarotPoster({
            reading: state.reading,
            interpretText: state.interpretResult ? state.interpretResult.text : ''
          });
        }
      });
    }

    var btnFlipAll = document.getElementById('btnTarotFlipAll');
    if (btnFlipAll && state.reading) {
      btnFlipAll.addEventListener('click', function () {
        var cards = boardHost.querySelectorAll('[data-tarot-flip]');
        for (var k = 0; k < cards.length; k++) {
          (function (el, idx) {
            setTimeout(function () {
              state.revealed[idx] = true;
              el.classList.add('is-flipped');
            }, idx * 110);
          })(cards[k], k);
        }
        btnFlipAll.style.display = 'none';
      });
    }

    var btnReset = document.getElementById('btnTarotReset');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        state.reading = null;
        state.revealed = {};
        state.interpretResult = null;
        state.error = '';
        orbAnim.awake = false;
        renderBoardOnly(false);
      });
    }

    var btnInterp = document.getElementById('btnTarotInterpret');
    if (btnInterp) btnInterp.addEventListener('click', handleInterpret);

    var btnCloseInterp = document.getElementById('btnTarotCloseInterpret');
    if (btnCloseInterp) {
      btnCloseInterp.addEventListener('click', function () {
        state.interpretClosed = true;
        renderBoardOnly(false);
      });
    }

    var openTarotFs = function () {
      if (!state.interpretResult || !ZQK.openFullscreenReader) return;
      var bodyHtml =
        '<div style="white-space:pre-wrap;line-height:1.95;">' + escHtml(state.interpretResult.text) + '</div>' +
        (state.interpretResult.disclaimer
          ? '<div style="margin-top:16px;padding-top:10px;border-top:1px dashed rgba(214,178,110,0.28);font-size:12px;opacity:0.7;">' + escHtml(state.interpretResult.disclaimer) + '</div>'
          : '');
      ZQK.openFullscreenReader({
        title: '✦ 塔罗牌阵解析',
        badge: state.interpretResult.spreadName || '塔罗星盘',
        html: bodyHtml,
        theme: 'arcane'
      });
    };
    var btnTarotFs = document.getElementById('btnTarotFullscreen');
    var tarotBoxEl = document.getElementById('trInterpretBox');
    if (btnTarotFs) btnTarotFs.addEventListener('click', openTarotFs);
    if (tarotBoxEl) tarotBoxEl.addEventListener('dblclick', openTarotFs);

    var btnGuide = document.getElementById('btnTarotToGuide');
    if (btnGuide && typeof activeOnBridge === 'function' && state.reading) {
      btnGuide.addEventListener('click', function () {
        var cardList = state.reading.cards.map(function (it) {
          return it.positionTitle + '：' + it.card.nameZh + '(' + (it.orientation === 'reversed' ? '逆位' : '正位') + ')';
        }).join('；');
        var summary = [
          '【塔罗牌阵背景】' + state.reading.spread.name + '｜' + cardList,
          '【当前问题】' + (state.reading.question || '请结合以上牌面启示，帮我拆解近期最关键的现实行动方案')
        ].join('\n');
        activeOnBridge(summary);
      });
    }
  }

  function mount(containerEl, opts) {
    activeMountEl = containerEl;
    activeOnBridge = (opts && typeof opts.onBridgeToGuide === 'function') ? opts.onBridgeToGuide : null;
    render._defer3dMs = (opts && typeof opts.defer3dMs === 'number') ? opts.defer3dMs : 0;
    ensureFullscreenFx();
    loadSpreadsIfNeeded();
    render();
  }

  function unmount() {
    destroyOrb3d();
    removeFullscreenFx();
    activeMountEl = null;
    activeOnBridge = null;
  }

  // 返回键逐层回退：抽牌/解读请求中先消化；已抽牌 → 回牌阵选择；星环已唤醒 → 先收星环。
  function goBack() {
    if (!activeMountEl) return false;
    if (state.loadingDraw || state.loadingInterpret) return true;
    if (state.reading || state.interpretResult) {
      state.reading = null;
      state.revealed = {};
      state.interpretResult = null;
      state.error = '';
      orbAnim.awake = false;
      renderBoardOnly(false);
      return true;
    }
    if (orbAnim.awake) {
      orbAnim.awake = false;
      updateOrbHud();
      return true;
    }
    return false;
  }

  ZQK.TarotPanel = {
    mount: mount,
    unmount: unmount,
    back: goBack
  };
})(typeof window !== 'undefined' ? window : globalThis);
