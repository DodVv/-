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
    major: { color: '#9a6b24', bg: 'rgba(154,107,36,0.08)', badge: '大阿卡纳' },
    wands: { color: '#b3452e', bg: 'rgba(179,69,46,0.08)', badge: '权杖 · 火' },
    cups: { color: '#2b6a7c', bg: 'rgba(43,106,124,0.08)', badge: '圣杯 · 水' },
    swords: { color: '#465466', bg: 'rgba(70,84,102,0.08)', badge: '宝剑 · 风' },
    pentacles: { color: '#566f3e', bg: 'rgba(86,111,62,0.08)', badge: '星币 · 土' }
  };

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

  var activeMountEl = null;
  var activeOnBridge = null;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function suitEmblemSvg(suit, color, reversed) {
    var rot = reversed ? ' style="transform:rotate(180deg);"' : '';
    var inner = '';
    if (suit === 'major') {
      // 八芒星 + 中心圆（大阿卡纳辨识徽记）
      inner =
        '<polygon points="24,4 28,18 42,18 31,26 35,40 24,31 13,40 17,26 6,18 20,18" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<circle cx="24" cy="24" r="4.5" fill="' + color + '" opacity="0.22" stroke="' + color + '" stroke-width="1.4"/>';
    } else if (suit === 'wands') {
      // 权杖 + 芽叶/火焰
      inner =
        '<line x1="24" y1="8" x2="24" y2="42" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round"/>' +
        '<path d="M24 14 C18 12,16 17,20 19 M24 22 C30 20,32 25,28 27" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round"/>' +
        '<path d="M24 4 C27 8,27 11,24 13 C21 11,21 8,24 4 Z" fill="' + color + '" opacity="0.75"/>';
    } else if (suit === 'cups') {
      // 圣杯
      inner =
        '<path d="M13 11 H35 C35 23,30 28,24 28 C18 28,13 23,13 11 Z" fill="' + color + '" fill-opacity="0.14" stroke="' + color + '" stroke-width="2" stroke-linejoin="round"/>' +
        '<line x1="24" y1="28" x2="24" y2="38" stroke="' + color + '" stroke-width="2.2"/>' +
        '<line x1="16" y1="39" x2="32" y2="39" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>';
    } else if (suit === 'swords') {
      // 宝剑
      inner =
        '<path d="M24 6 L27 12 L26 31 H22 L21 12 Z" fill="' + color + '" fill-opacity="0.15" stroke="' + color + '" stroke-width="1.8" stroke-linejoin="round"/>' +
        '<line x1="14" y1="31" x2="34" y2="31" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<line x1="24" y1="31" x2="24" y2="41" stroke="' + color + '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="24" cy="42" r="2.2" fill="' + color + '"/>';
    } else {
      // 星币（五芒星圆币）
      inner =
        '<circle cx="24" cy="24" r="16" fill="' + color + '" fill-opacity="0.12" stroke="' + color + '" stroke-width="2"/>' +
        '<polygon points="24,11 27,20 36,20 29,25 31,34 24,29 17,34 19,25 12,20 21,20" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round"/>';
    }
    return '<svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true"' + rot + '>' + inner + '</svg>';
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

  function handleDraw() {
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.drawTarot !== 'function') {
      state.error = '接口客户端未就绪';
      render();
      return;
    }
    state.loadingDraw = true;
    state.error = '';
    state.interpretResult = null;
    render();

    ZQK.ApiClient.drawTarot({
      spreadId: state.spreadId,
      question: state.question.trim() || undefined,
      allowReversed: state.allowReversed,
      majorOnly: state.majorOnly
    }).then(function (res) {
      state.loadingDraw = false;
      state.reading = res;
      state.revealed = {};
      if (activeMountEl) render();
    }).catch(function (err) {
      state.loadingDraw = false;
      state.error = (err && err.message) || '抽牌失败';
      if (activeMountEl) render();
    });
  }

  function handleInterpret() {
    if (!state.reading || !Array.isArray(state.reading.cards) || !state.reading.cards.length) return;
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.interpretTarot !== 'function') return;

    // 触发解牌时自动翻开所有牌
    for (var i = 0; i < state.reading.cards.length; i++) state.revealed[i] = true;

    state.loadingInterpret = true;
    state.error = '';
    render();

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
      if (activeMountEl) render();
    }).catch(function (err) {
      state.loadingInterpret = false;
      state.error = (err && err.message) || '解牌失败';
      if (activeMountEl) render();
    });
  }

  function renderCardHtml(item, idx) {
    var isOpen = Boolean(state.revealed[idx]);
    var card = item.card;
    var isRev = item.orientation === 'reversed';
    var style = SUIT_STYLE[card.suit] || SUIT_STYLE.major;

    if (!isOpen) {
      return (
        '<button type="button" data-tarot-flip="' + idx + '" style="appearance:none;text-align:center;cursor:pointer;padding:14px 10px;min-height:196px;border-radius:10px;border:1.5px solid var(--ws-gold-line);background:linear-gradient(155deg,rgba(48,40,31,0.92),rgba(78,64,46,0.92));color:#f3ead8;display:flex;flex-direction:column;align-items:center;justify-content:space-between;box-shadow:0 4px 12px rgba(40,30,18,0.12);">' +
        '  <div style="font-size:11px;opacity:0.85;">位 ' + (idx + 1) + ' · ' + escHtml(item.positionTitle) + '</div>' +
        '  <div style="width:46px;height:46px;border:1px dashed rgba(243,234,216,0.55);border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;">✦</div>' +
        '  <div style="font-size:12px;letter-spacing:0.12em;">点击翻牌</div>' +
        '</button>'
      );
    }

    var kws = isRev ? card.reversedKeywords : card.uprightKeywords;
    var meaning = isRev ? card.reversedMeaning : card.uprightMeaning;

    return (
      '<div style="padding:10px;min-height:196px;border-radius:10px;border:1.5px solid ' + style.color + ';background:rgba(255,253,248,0.94);display:flex;flex-direction:column;justify-content:space-between;gap:6px;box-shadow:0 4px 12px rgba(40,30,18,0.06);">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;">' +
      '    <span style="font-size:11px;font-weight:700;color:' + style.color + ';padding:1px 6px;border-radius:999px;background:' + style.bg + ';">' + escHtml(card.code) + ' · ' + escHtml(card.suitZh) + '</span>' +
      '    <span style="font-size:11px;font-weight:600;padding:1px 6px;border-radius:999px;color:' + (isRev ? '#b3452e' : '#2d6a4f') + ';background:' + (isRev ? 'rgba(179,69,46,0.1)' : 'rgba(45,106,79,0.1)') + ';">' + (isRev ? '逆位' : '正位') + '</span>' +
      '  </div>' +
      '  <div style="text-align:center;padding:4px 0;">' +
      suitEmblemSvg(card.suit, style.color, isRev) +
      '    <div style="font-size:15px;font-weight:700;margin-top:2px;color:var(--ws-ink);">' + escHtml(card.nameZh) + '</div>' +
      '    <div style="font-size:11px;color:var(--ws-ink-muted);">' + escHtml(card.nameEn) + ' · ' + escHtml(card.element) + '</div>' +
      '  </div>' +
      '  <div style="border-top:1px dashed var(--ws-border);padding-top:6px;font-size:11.5px;line-height:1.45;">' +
      '    <div style="color:' + style.color + ';font-weight:600;">位 ' + (idx + 1) + '：' + escHtml(item.positionTitle) + '</div>' +
      '    <div style="color:var(--ws-ink-muted);margin-top:2px;">' + escHtml((kws || []).join(' · ')) + '</div>' +
      '    <div style="margin-top:3px;color:var(--ws-ink);">' + escHtml(meaning) + '</div>' +
      '  </div>' +
      '</div>'
    );
  }

  function render() {
    if (!activeMountEl) return;

    var curSpread = state.spreads.filter(function (s) { return s.id === state.spreadId; })[0] || state.spreads[0];
    var reading = state.reading;
    var hasReading = Boolean(reading && Array.isArray(reading.cards) && reading.cards.length);
    var flippedAll = allRevealed();

    var cardsAreaHtml = !hasReading
      ? '<div style="padding:26px 14px;border:1px dashed var(--ws-border-strong);border-radius:8px;text-align:center;color:var(--ws-ink-muted);font-size:13px;line-height:1.7;">' +
        '  <div><strong>标准 78 张伟特塔罗牌库（22 大阿卡纳 + 56 小阿卡纳）</strong></div>' +
        '  <div style="margin-top:4px;">选好上方牌阵并输入所问事项后，点击「洗牌抽牌」即可开始翻牌。</div>' +
        '</div>'
      : '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '  <span style="font-size:12.5px;color:var(--ws-ink-muted);">' +
        escHtml(reading.spread.name) + ' · 大阿卡纳 ' + reading.summary.majorCount + ' 张 · 逆位 ' + reading.summary.reversedCount + ' 张 · 主导元素「' + escHtml(reading.summary.dominantElement) + '」</span>' +
        '  <div style="display:flex;gap:6px;">' +
        (!flippedAll ? '<button class="ws-ghost-btn" id="btnTarotFlipAll">一键全翻</button>' : '') +
        '    <button class="ws-primary-btn ws-primary-btn--qimen" id="btnTarotInterpret" style="margin-top:0;padding:6px 12px;font-size:12.5px;" ' + (state.loadingInterpret ? 'disabled' : '') + '>' +
        (state.loadingInterpret ? '正在结合牌阵解牌…' : 'AI 深度解牌') + '</button>' +
        '  </div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;">' +
        reading.cards.map(renderCardHtml).join('') +
        '</div>';

    var interpretHtml = state.interpretResult
      ? '<div class="zw-interpret-folio" style="margin-top:12px;">' +
        '  <div class="zw-section-kicker">' +
        '    <span class="zw-section-title">★ 塔罗牌阵解读</span>' +
        '    <span class="ws-badge">' + escHtml(state.interpretResult.model) + (state.interpretResult.fallback ? ' · 规则兜底' : '') + '</span>' +
        '  </div>' +
        '  <div style="white-space:pre-wrap;font-size:13px;line-height:1.7;margin-top:6px;">' + escHtml(state.interpretResult.text) + '</div>' +
        '  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">' +
        '    <button class="ws-primary-btn ws-primary-btn--mao" id="btnTarotToGuide" style="margin-top:0;">结合塔罗带入右掌问策 →</button>' +
        '  </div>' +
        '  <div style="font-size:11.5px;color:var(--ws-ink-muted);margin-top:8px;border-top:1px dashed var(--ws-border);padding-top:6px;">' +
        escHtml(state.interpretResult.disclaimer) + '</div>' +
        '</div>'
      : '';

    activeMountEl.innerHTML =
      '<div class="zw-folio-stage">' +
      '  <div style="display:flex;flex-direction:column;gap:10px;">' +
      '    <div style="display:flex;gap:6px;flex-wrap:wrap;">' +
      state.spreads.map(function (sp) {
        return '<button class="ws-pill-btn ' + (sp.id === state.spreadId ? 'is-active' : '') + '" data-tarot-spread="' + escHtml(sp.id) + '">' + escHtml(sp.name) + '（' + sp.cardCount + '张）</button>';
      }).join('') +
      '    </div>' +
      (curSpread ? '<div style="font-size:12px;color:var(--ws-ink-muted);">' + escHtml(curSpread.description) + '</div>' : '') +
      '    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '      <input class="ws-input" id="tarotQuestionInput" style="flex:1;min-width:180px;padding:7px 10px;font-size:13px;" placeholder="输入你想占卜的问题（例如：这段合作近期推进重心是什么？）" value="' + escHtml(state.question) + '" />' +
      '      <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;cursor:pointer;">' +
      '        <input type="checkbox" id="tarotAllowReversed"' + (state.allowReversed ? ' checked' : '') + ' /> 含逆位' +
      '      </label>' +
      '      <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;cursor:pointer;">' +
      '        <input type="checkbox" id="tarotMajorOnly"' + (state.majorOnly ? ' checked' : '') + ' /> 仅大阿卡纳(22张)' +
      '      </label>' +
      '      <button class="ws-primary-btn ws-primary-btn--qimen" id="btnTarotDraw" style="margin-top:0;" ' + (state.loadingDraw ? 'disabled' : '') + '>' +
      (state.loadingDraw ? '洗牌中…' : (hasReading ? '重新洗牌抽牌' : '洗牌抽牌')) +
      '</button>' +
      '    </div>' +
      (state.error ? '<div class="ws-error-bar"><div>' + escHtml(state.error) + '</div></div>' : '') +
      cardsAreaHtml +
      interpretHtml +
      '  </div>' +
      '</div>';

    bindEvents();
  }

  function bindEvents() {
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
        render();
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

    var btnDraw = document.getElementById('btnTarotDraw');
    if (btnDraw) btnDraw.addEventListener('click', handleDraw);

    var flipBtns = activeMountEl.querySelectorAll('[data-tarot-flip]');
    for (var j = 0; j < flipBtns.length; j++) {
      flipBtns[j].addEventListener('click', function () {
        var idx = Number(this.getAttribute('data-tarot-flip'));
        state.revealed[idx] = true;
        render();
      });
    }

    var btnFlipAll = document.getElementById('btnTarotFlipAll');
    if (btnFlipAll && state.reading) {
      btnFlipAll.addEventListener('click', function () {
        for (var k = 0; k < state.reading.cards.length; k++) state.revealed[k] = true;
        render();
      });
    }

    var btnInterp = document.getElementById('btnTarotInterpret');
    if (btnInterp) btnInterp.addEventListener('click', handleInterpret);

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
    loadSpreadsIfNeeded();
    render();
  }

  function unmount() {
    activeMountEl = null;
    activeOnBridge = null;
  }

  ZQK.TarotPanel = {
    mount: mount,
    unmount: unmount
  };
})(typeof window !== 'undefined' ? window : globalThis);
