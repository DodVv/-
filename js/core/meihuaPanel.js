(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var QUICK_QUESTIONS = [
    '近期这个合作/项目推进是否顺利？',
    '这段时间换方向或跳槽合适吗？',
    '今天这件事接下来会怎么发展？'
  ];

  var state = {
    method: 'time', // 'time' | 'number' | 'text'
    question: '',
    num1: '',
    num2: '',
    num3: '',
    rawNumberText: '',
    includeHour: false,
    textInput: '',
    waiYing: '',
    lastPayload: null,
    chart: null,
    loadingCast: false,
    loadingInterpret: false,
    aiText: '',
    aiMeta: '',
    error: ''
  };

  var requestSeq = 0;
  var activeContainer = null;
  var activeOpts = {};

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function nowShanghaiIso() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var sh = new Date(d.getTime() + (d.getTimezoneOffset() + 480) * 60000);
    return (
      sh.getFullYear() + '-' +
      pad(sh.getMonth() + 1) + '-' +
      pad(sh.getDate()) + 'T' +
      pad(sh.getHours()) + ':' +
      pad(sh.getMinutes()) + ':' +
      pad(sh.getSeconds()) + '+08:00'
    );
  }

  function buildPayload() {
    var q = (state.question || '').trim();
    if (!q) {
      throw new Error('请先输入您想占问的事项');
    }
    var payload = {
      datetime: nowShanghaiIso(),
      question: q,
      method: state.method
    };
    if ((state.waiYing || '').trim()) {
      payload.waiYing = state.waiYing.trim();
    }

    if (state.method === 'number') {
      var n1 = parseInt(state.num1, 10);
      var n2 = parseInt(state.num2, 10);
      var n3 = parseInt(state.num3, 10);
      if (isFinite(n1) && n1 > 0 && isFinite(n2) && n2 > 0) {
        payload.numbers = isFinite(n3) && n3 > 0 ? [n1, n2, n3] : [n1, n2];
        payload.includeHour = !!state.includeHour;
      } else if ((state.rawNumberText || '').trim()) {
        payload.rawNumberText = state.rawNumberText.trim();
        payload.includeHour = !!state.includeHour;
      } else {
        throw new Error('请输入 2~3 个正整数，或直接输入一串 2 位以上数字');
      }
    } else if (state.method === 'text') {
      var t = (state.textInput || '').trim();
      if (!t) {
        throw new Error('请输入 1~16 个中文汉字（推荐 2~6 字）');
      }
      payload.text = t;
    }

    return payload;
  }

  function renderGuaBox(roleTitle, gua, opts) {
    opts = opts || {};
    var movingLine = opts.movingLine || 0;
    var showTiYong = !!opts.showTiYong;
    var tiPos = opts.tiPosition;
    var note = opts.note || '';

    // 自上爻(index 5)到初爻(index 0)展示
    var rowsHtml = '';
    for (var i = 5; i >= 0; i--) {
      var pos = i + 1;
      var isYang = gua.lines[i] === 1;
      var isMoving = movingLine === pos;
      rowsHtml +=
        '<div class="mh-line-row' + (isMoving ? ' is-moving' : '') + '">' +
        '<span class="mh-line-idx">' + pos + '</span>' +
        '<div class="mh-line-bar ' + (isYang ? 'is-yang' : 'is-yin') + '"></div>' +
        '<span class="mh-move-dot">' + (isMoving ? '●' : '') + '</span>' +
        '</div>';
    }

    var upperBadge = showTiYong
      ? (tiPos === 'upper'
          ? '<span class="mh-seal mh-seal--ti">体卦</span>'
          : '<span class="mh-seal mh-seal--yong">用卦</span>')
      : '';
    var lowerBadge = showTiYong
      ? (tiPos === 'lower'
          ? '<span class="mh-seal mh-seal--ti">体卦</span>'
          : '<span class="mh-seal mh-seal--yong">用卦</span>')
      : '';

    return (
      '<div class="mh-gua-box">' +
        '<div class="mh-gua-head">' +
          '<span class="mh-gua-role">' + esc(roleTitle) + '</span>' +
          '<span class="mh-gua-name">' + esc(gua.name) + '</span>' +
        '</div>' +
        (note ? '<div class="mh-gua-note">' + esc(note) + '</div>' : '') +
        '<div class="mh-gua-body">' +
          '<div class="mh-gua-tags">' +
            '<div class="mh-trigram-badge">' +
              upperBadge +
              '<span>上 · ' + esc(gua.upper.symbol + ' ' + gua.upper.name) + '(' + esc(gua.upper.element) + ')</span>' +
            '</div>' +
            '<div class="mh-trigram-badge">' +
              lowerBadge +
              '<span>下 · ' + esc(gua.lower.symbol + ' ' + gua.lower.name) + '(' + esc(gua.lower.element) + ')</span>' +
            '</div>' +
          '</div>' +
          '<div class="mh-lines">' + rowsHtml + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function renderResultHtml() {
    var c = state.chart;
    if (!c) return '';

    var verdictClass = function (v) {
      if (v === '大吉' || v === '次吉' || v === '小吉') return 'mh-verdict mh-verdict--good';
      return 'mh-verdict mh-verdict--bad';
    };

    var stagesHtml = c.analysis.stages.map(function (s) {
      return (
        '<div class="mh-stage-item">' +
          '<div class="mh-stage-top">' +
            '<span>' + esc(s.stage) + ' · ' + esc(s.relation) + '</span>' +
            '<span class="' + verdictClass(s.verdict) + '">' + esc(s.verdict) + '</span>' +
          '</div>' +
          '<div>' + esc(s.targetTrigramName + '（' + s.targetElement + '）— ' + s.summary) + '</div>' +
        '</div>'
      );
    }).join('');

    var strokeHint = '';
    if (c.calculation.textBreakdown && c.calculation.textBreakdown.length) {
      var hasApprox = c.calculation.textBreakdown.some(function (x) { return !x.exact; });
      strokeHint = '<span><strong>笔画拆解：</strong>' +
        c.calculation.textBreakdown.map(function (x) {
          return esc(x.char) + '(' + x.strokes + (x.exact ? '' : '约') + ')';
        }).join(' ') +
        (hasApprox ? '（含生僻字估算）' : '') +
      '</span>';
    }

    var aiCardHtml =
      '<div class="mh-card" data-mh-result>' +
        '<div class="mh-section-head">' +
          '<h3 class="mh-section-title">梅花解读</h3>' +
          '<div class="mh-actions" style="margin-top:0;">' +
            '<button type="button" class="mh-btn' + (state.aiText ? '' : ' mh-btn--primary') + '" id="btnMhInterpret"' + (state.loadingInterpret ? ' disabled' : '') + '>' +
              (state.loadingInterpret ? '正在解卦…' : (state.aiText ? '重新解卦' : '解读此卦')) +
            '</button>' +
            (state.aiText ? '<button type="button" class="mh-btn" id="btnMhFullscreen">全屏精读</button>' : '') +
            '<button type="button" class="mh-btn" id="btnMhPoster">生成长图</button>' +
            (typeof activeOpts.onBridgeToGuide === 'function'
              ? '<button type="button" class="mh-btn' + (state.aiText ? ' mh-btn--primary' : '') + '" id="btnMhBridgeGuide">带入问策</button>'
              : '') +
          '</div>' +
        '</div>' +
        (state.aiMeta ? '<div style="font-size:12px;opacity:.7;margin-bottom:8px;">' + esc(state.aiMeta) + '</div>' : '') +
        (state.aiText
          ? '<div class="mh-ai-body" id="mhAiBody" title="双击可全屏精读">' + esc(state.aiText) + '</div>'
          : '<div style="font-size:13px;opacity:.75;">想看体用和卦象怎么变，点「解读此卦」。也可以直接带着问题去问策。</div>') +
      '</div>';

    return (
      '<div class="mh-card" data-mh-result>' +
        '<div class="mh-section-head">' +
          '<h3 class="mh-section-title">排盘结果 · ' + esc(c.benGua.name + ' → ' + c.bianGua.name) + '</h3>' +
          '<span style="font-size:12.5px;opacity:.8;">动第 ' + c.movingLine + ' 爻 · 体卦【' + esc(c.tiTrigram.name + c.tiTrigram.element) + ' · ' + esc(c.analysis.tiQiState) + '】</span>' +
        '</div>' +
        '<div class="mh-meta-strip">' +
          '<span><strong>起卦历法：</strong>' + esc(c.calendar.lunarText) + '（' + esc(c.calendar.fourPillars.year + ' ' + c.calendar.fourPillars.month + ' ' + c.calendar.fourPillars.day + ' ' + c.calendar.fourPillars.hour) + '）</span>' +
          '<span><strong>数理依据：</strong>' + esc(c.calculation.formulaSummary) + '</span>' +
          strokeHint +
        '</div>' +
        '<div class="mh-triad-grid">' +
          renderGuaBox('本卦 · 现状', c.benGua, { movingLine: c.movingLine, showTiYong: true, tiPosition: c.tiPosition }) +
          renderGuaBox('互卦 · 过程', c.huGua, { note: c.huFromBian ? '乾坤无互，依古法互其变卦' : '' }) +
          renderGuaBox('变卦 · 结局', c.bianGua, {}) +
        '</div>' +
        '<div class="mh-stages">' + stagesHtml + '</div>' +
        '<div class="mh-summary-banner">' +
          '<div><strong>总体走势：</strong>' + esc(c.analysis.overallTrend) + '</div>' +
          '<div><strong>卦气旺衰：</strong>' + esc(c.analysis.tiQiSummary) + '</div>' +
          '<div><strong>应期与节奏：</strong>' + esc(c.analysis.timingHint) + '</div>' +
        '</div>' +
        '<div class="mh-lexicon-grid">' +
          '<div class="mh-lexicon-card">' +
            '<strong>体卦类象 · ' + esc(c.tiTrigram.symbol + ' ' + c.tiTrigram.name + '（' + c.tiTrigram.nature + '/' + c.tiTrigram.element + ' · ' + c.tiTrigram.direction + '）') + '</strong><br/>' +
            '性情：' + esc(c.tiTrigram.traits) + '<br/>' +
            '人物：' + esc(c.tiTrigram.people) + '<br/>' +
            '器物：' + esc(c.tiTrigram.objects) +
          '</div>' +
          '<div class="mh-lexicon-card">' +
            '<strong>用卦类象 · ' + esc(c.yongTrigram.symbol + ' ' + c.yongTrigram.name + '（' + c.yongTrigram.nature + '/' + c.yongTrigram.element + ' · ' + c.yongTrigram.direction + '）') + '</strong><br/>' +
            '性情：' + esc(c.yongTrigram.traits) + '<br/>' +
            '人物：' + esc(c.yongTrigram.people) + '<br/>' +
            '器物：' + esc(c.yongTrigram.objects) +
          '</div>' +
        '</div>' +
        '<details class="mh-details">' +
          '<summary>展开进阶参考：错卦（' + esc(c.cuoGua.name) + '）与综卦（' + esc(c.zongGua.name) + '）</summary>' +
          '<div style="margin-top:6px;line-height:1.7;">' +
            '<div><strong>错卦（对立面/盲区）：</strong>' + esc(c.cuoGua.name + '（上' + c.cuoGua.upper.name + '下' + c.cuoGua.lower.name + '）') + '</div>' +
            '<div><strong>综卦（换位视角）：</strong>' + esc(c.zongGua.name + '（上' + c.zongGua.upper.name + '下' + c.zongGua.lower.name + '）') + '</div>' +
          '</div>' +
        '</details>' +
      '</div>' +
      aiCardHtml
    );
  }

  function renderMethodInputsHtml() {
    if (state.method === 'time') {
      return '<div style="font-size:13px;opacity:.8;line-height:1.6;">将自动采用当前农历年支、月、日、时辰起卦（年支+月+日取上卦，加时辰取下卦与动爻），无需额外输入。</div>';
    }
    if (state.method === 'number') {
      return (
        '<div class="mh-row">' +
          '<div class="mh-field">' +
            '<label class="mh-label" for="mhNum1">第一数（上卦）</label>' +
            '<input class="mh-input" id="mhNum1" type="number" min="1" placeholder="如 18" value="' + esc(state.num1) + '" />' +
          '</div>' +
          '<div class="mh-field">' +
            '<label class="mh-label" for="mhNum2">第二数（下卦）</label>' +
            '<input class="mh-input" id="mhNum2" type="number" min="1" placeholder="如 27" value="' + esc(state.num2) + '" />' +
          '</div>' +
          '<div class="mh-field">' +
            '<label class="mh-label" for="mhNum3">第三数（动爻，选填）</label>' +
            '<input class="mh-input" id="mhNum3" type="number" min="1" placeholder="留空则按前两数之和" value="' + esc(state.num3) + '" />' +
          '</div>' +
        '</div>' +
        '<div class="mh-field">' +
          '<label class="mh-label" for="mhRawNum">或直接输入一串数字（自动拆分，如车牌/页码）</label>' +
          '<input class="mh-input" id="mhRawNum" type="text" maxlength="32" placeholder="如 202612 或 88 66" value="' + esc(state.rawNumberText) + '" />' +
        '</div>' +
        '<label class="mh-inline-check">' +
          '<input type="checkbox" id="mhIncludeHour"' + (state.includeHour ? ' checked' : '') + ' />' +
          '<span>两数起卦时，动爻加上当前时辰数</span>' +
        '</label>'
      );
    }
    return (
      '<div class="mh-field">' +
        '<label class="mh-label" for="mhTextInput">输入中文汉字（1~16 字，推荐 2~6 字，按奇偶“天轻地重”分上下卦）</label>' +
        '<input class="mh-input" id="mhTextInput" type="text" maxlength="24" placeholder="如：春风得意、前程、顺遂" value="' + esc(state.textInput) + '" />' +
      '</div>'
    );
  }

  function render() {
    if (!activeContainer) return;

    activeContainer.innerHTML =
      '<div class="mh-wrap">' +
        '<div class="mh-card">' +
          '<div class="mh-section-head">' +
            '<h3 class="mh-section-title">梅花易数 · 起卦台</h3>' +
            '<div class="mh-method-tabs" role="tablist">' +
              '<button type="button" class="mh-method-tab' + (state.method === 'time' ? ' is-active' : '') + '" data-mh-method="time">时间起卦</button>' +
              '<button type="button" class="mh-method-tab' + (state.method === 'number' ? ' is-active' : '') + '" data-mh-method="number">数字起卦</button>' +
              '<button type="button" class="mh-method-tab' + (state.method === 'text' ? ' is-active' : '') + '" data-mh-method="text">汉字起卦</button>' +
            '</div>' +
          '</div>' +
          '<div class="mh-form-grid">' +
            '<div class="mh-field">' +
              '<label class="mh-label" for="mhQuestion">所问事项（必填）</label>' +
              '<input class="mh-input" id="mhQuestion" type="text" maxlength="200" placeholder="写下你想占问的具体事项…" value="' + esc(state.question) + '" />' +
              '<div class="mh-chips">' +
                QUICK_QUESTIONS.map(function (q) {
                  return '<button type="button" class="mh-chip" data-mh-quick="' + esc(q) + '">' + esc(q) + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            renderMethodInputsHtml() +
            '<div class="mh-field">' +
              '<label class="mh-label" for="mhWaiYing">现场外应（选填，如声音、颜色、方位或所见物象）</label>' +
              '<input class="mh-input" id="mhWaiYing" type="text" maxlength="100" placeholder="如：窗外起风 / 看到红色车辆" value="' + esc(state.waiYing) + '" />' +
            '</div>' +
            (state.error ? '<div class="mh-error">' + esc(state.error) + '</div>' : '') +
            '<div class="mh-actions">' +
              '<button type="button" class="mh-btn mh-btn--primary" id="btnMhCast"' + (state.loadingCast || state.loadingInterpret ? ' disabled' : '') + '>' +
                (state.loadingCast ? '起卦排盘中…' : '起卦排盘') +
              '</button>' +
              '<button type="button" class="mh-btn" id="btnMhReset">清空重起</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        renderResultHtml() +
      '</div>';

    bindEvents();
  }

  // 输入一旦改变，旧盘和在途解读都不能再用于导出或带入问策。
  function invalidateResult() {
    requestSeq++;
    state.chart = state.lastPayload = null;
    state.aiText = state.aiMeta = state.error = '';
    state.loadingCast = state.loadingInterpret = false;
    var wrap = activeContainer.querySelector('.mh-wrap');
    wrap.querySelectorAll('[data-mh-result]').forEach(function (card) { card.remove(); });
    wrap.querySelector('.mh-error')?.remove();
    var cast = wrap.querySelector('#btnMhCast');
    cast.disabled = false;
    cast.textContent = '起卦排盘';
  }

  function handleCast() {
    if (state.loadingCast || state.loadingInterpret) return;
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.castMeihua !== 'function') {
      state.error = '接口客户端未就绪';
      render();
      return;
    }
    var payload;
    try {
      payload = buildPayload();
    } catch (err) {
      state.error = err.message || '输入有误';
      render();
      return;
    }

    invalidateResult();
    var request = requestSeq;
    state.loadingCast = true;
    render();

    ZQK.ApiClient.castMeihua(payload).then(function (res) {
      if (request !== requestSeq) return;
      state.loadingCast = false;
      state.lastPayload = payload;
      state.chart = (res && res.chart) || null;
      if (ZQK.Sound && ZQK.Sound.chartSettle) ZQK.Sound.chartSettle();
      render();
    }).catch(function (err) {
      if (request !== requestSeq) return;
      state.loadingCast = false;
      state.error = err instanceof TypeError ? '没连上服务，输入已保留。请联网后重新起卦。' : (err && err.message) || '排盘失败，请重试。';
      render();
    });
  }

  function handleInterpret(refresh) {
    if (state.loadingInterpret || state.loadingCast || !state.lastPayload || !ZQK.ApiClient || typeof ZQK.ApiClient.interpretMeihua !== 'function') return;
    state.error = '';
    var request = ++requestSeq;
    state.loadingInterpret = true;
    render();

    var reqBody = Object.assign({}, state.lastPayload, { refresh: !!refresh });
    ZQK.ApiClient.interpretMeihua(reqBody).then(function (res) {
      if (request !== requestSeq) return;
      state.loadingInterpret = false;
      if (res && res.chart) state.chart = res.chart;
      state.aiText = (res && res.text) || '';
      var modeLabel = res && res.mode === 'llm' ? ('DeepSeek · ' + (res.model || 'deepseek-chat')) : '规则解读';
      var cacheLabel = res && res.cached ? '（上次的解读）' : '';
      state.aiMeta = modeLabel + cacheLabel;
      if (ZQK.Sound && ZQK.Sound.cinnabarSeal) ZQK.Sound.cinnabarSeal();
      render();
    }).catch(function (err) {
      if (request !== requestSeq) return;
      state.loadingInterpret = false;
      state.error = err instanceof TypeError ? '没连上服务，排盘还在。请联网后再试。' : (err && err.message) || '解读失败，请稍后重试。';
      render();
    });
  }

  function bindEvents() {
    if (!activeContainer) return;

    var methodBtns = activeContainer.querySelectorAll('[data-mh-method]');
    for (var i = 0; i < methodBtns.length; i++) {
      methodBtns[i].addEventListener('click', function () {
        var next = this.getAttribute('data-mh-method');
        if (next && next !== state.method) {
          invalidateResult();
          state.method = next;
          state.error = '';
          render();
        }
      });
    }

    activeContainer.querySelector('.mh-form-grid').addEventListener('input', invalidateResult);
    var qInput = activeContainer.querySelector('#mhQuestion');
    if (qInput) {
      qInput.addEventListener('input', function () { state.question = this.value; });
    }
    var wInput = activeContainer.querySelector('#mhWaiYing');
    if (wInput) {
      wInput.addEventListener('input', function () { state.waiYing = this.value; });
    }
    var n1 = activeContainer.querySelector('#mhNum1');
    if (n1) n1.addEventListener('input', function () { state.num1 = this.value; });
    var n2 = activeContainer.querySelector('#mhNum2');
    if (n2) n2.addEventListener('input', function () { state.num2 = this.value; });
    var n3 = activeContainer.querySelector('#mhNum3');
    if (n3) n3.addEventListener('input', function () { state.num3 = this.value; });
    var rawNum = activeContainer.querySelector('#mhRawNum');
    if (rawNum) rawNum.addEventListener('input', function () { state.rawNumberText = this.value; });
    var incHour = activeContainer.querySelector('#mhIncludeHour');
    if (incHour) incHour.addEventListener('change', function () { state.includeHour = !!this.checked; });
    var txtInput = activeContainer.querySelector('#mhTextInput');
    if (txtInput) txtInput.addEventListener('input', function () { state.textInput = this.value; });

    var quickBtns = activeContainer.querySelectorAll('[data-mh-quick]');
    for (var qi = 0; qi < quickBtns.length; qi++) {
      quickBtns[qi].addEventListener('click', function () {
        invalidateResult();
        state.question = this.getAttribute('data-mh-quick') || '';
        if (qInput) qInput.value = state.question;
      });
    }

    var btnCast = activeContainer.querySelector('#btnMhCast');
    if (btnCast) btnCast.addEventListener('click', handleCast);

    var btnReset = activeContainer.querySelector('#btnMhReset');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        invalidateResult();
        state.question = state.waiYing = state.textInput = state.rawNumberText = '';
        state.num1 = state.num2 = state.num3 = '';
        state.includeHour = false;
        render();
      });
    }

    var btnInterpret = activeContainer.querySelector('#btnMhInterpret');
    if (btnInterpret) {
      btnInterpret.addEventListener('click', function () {
        handleInterpret(!!state.aiText);
      });
    }

    var openReader = function () {
      if (!state.chart || !state.aiText) return;
      if (typeof activeOpts.onOpenFullscreen === 'function') {
        activeOpts.onOpenFullscreen({
          title: '梅花易数 · ' + state.chart.benGua.name + ' → ' + state.chart.bianGua.name,
          badge: '梅花解读',
          plainText: state.aiText,
          html: esc(state.aiText).replace(/\n/g, '<br>')
        });
      }
    };

    var btnFs = activeContainer.querySelector('#btnMhFullscreen');
    if (btnFs) btnFs.addEventListener('click', openReader);

    var aiBody = activeContainer.querySelector('#mhAiBody');
    if (aiBody) aiBody.addEventListener('dblclick', openReader);

    var btnPoster = activeContainer.querySelector('#btnMhPoster');
    if (btnPoster) {
      btnPoster.addEventListener('click', function () {
        if (!state.chart || !ZQK.PosterExporter || typeof ZQK.PosterExporter.openInkPoster !== 'function') return;
        var c = state.chart;
        var bodyText = state.aiText || (
          '本卦：' + c.benGua.name + '  互卦：' + c.huGua.name + '  变卦：' + c.bianGua.name + '\n\n' +
          c.analysis.highlights.join('\n') + '\n\n' +
          '总体走势：' + c.analysis.overallTrend + '\n' +
          '应期参考：' + c.analysis.timingHint
        );
        ZQK.PosterExporter.openInkPoster({
          title: '梅花易数 · ' + c.benGua.name + ' → ' + c.bianGua.name,
          subtitle: '所问：' + c.question,
          text: bodyText,
          badge: state.aiText ? '梅花解读' : '梅花排盘'
        });
      });
    }

    var btnBridge = activeContainer.querySelector('#btnMhBridgeGuide');
    if (btnBridge && typeof activeOpts.onBridgeToGuide === 'function') {
      btnBridge.addEventListener('click', function () {
        if (!state.chart) return;
        var c = state.chart;
        activeOpts.onBridgeToGuide(c.question, {
          branch: 'divine',
          statement: '梅花易数：' + c.benGua.name + '之' + c.bianGua.name +
            '（体' + c.tiTrigram.name + c.tiTrigram.element + '、用' + c.yongTrigram.name + c.yongTrigram.element +
            '，' + c.analysis.overallTrend + '）。仅作传统文化假说参考。',
          source: { endpoint: '/api/divine/meihua' }
        });
      });
    }
  }

  ZQK.MeihuaPanel = {
    mount: function (container, opts) {
      activeContainer = container;
      activeOpts = opts || {};
      render();
    },
    unmount: function () {
      activeContainer = null;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
