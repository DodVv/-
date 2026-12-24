(function () {
  'use strict';
  var ZQK = window.ZQK;
  var State = ZQK.State;
  var QiMen = ZQK.QiMen;
  var LiuYao = ZQK.LiuYao;
  var MaoEngine = ZQK.MaoEngine;
  var ApiClient = ZQK.ApiClient;
  var Clench = ZQK.ClenchController;
  var Motion = ZQK.Motion;
  var Sound = ZQK.Sound;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // 通用全屏解析阅读卷轴（支持紫微 / 塔罗 / 面相双击放大与一键全屏）
  var activeReaderOverlay = null;

  function closeFullscreenReader() {
    if (activeReaderOverlay && activeReaderOverlay.parentNode) {
      activeReaderOverlay.parentNode.removeChild(activeReaderOverlay);
    }
    activeReaderOverlay = null;
  }

  function openFullscreenReader(opts) {
    closeFullscreenReader();
    var o = opts || {};
    var overlay = document.createElement('div');
    overlay.className = 'zqk-reader-overlay' + (o.theme === 'arcane' ? ' zqk-reader-overlay--arcane' : '');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML =
      '<div class="zqk-reader-card">' +
      '  <div class="zqk-reader-head">' +
      '    <div class="zqk-reader-title-wrap">' +
      '      <span class="zqk-reader-title">' + escHtml(o.title || '深度解析') + '</span>' +
      (o.badge ? '<span class="zqk-reader-badge">' + escHtml(o.badge) + '</span>' : '') +
      '    </div>' +
      '    <div style="display:flex;align-items:center;gap:8px;">' +
      '      <button type="button" class="zqk-reader-close" id="btnReaderPosterModal">生成长图</button>' +
      '      <button type="button" class="zqk-reader-close" id="btnCloseReaderModal">✕ 收起全屏</button>' +
      '    </div>' +
      '  </div>' +
      '  <div class="zqk-reader-body" id="zqkReaderBody">' + (o.html || '') + '</div>' +
      '  <div class="zqk-reader-foot">双击正文、点击空白处或按 Esc 即可收起全屏 · 右上角可一键生成高清长图</div>' +
      '</div>';

    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) closeFullscreenReader();
    });
    var posterBtn = overlay.querySelector('#btnReaderPosterModal');
    if (posterBtn) {
      posterBtn.addEventListener('click', function () {
        var bodyNode = overlay.querySelector('#zqkReaderBody');
        var rawText = (o.plainText || (bodyNode ? bodyNode.innerText : '') || '').trim();
        if (ZQK.PosterExporter && typeof ZQK.PosterExporter.openInkPoster === 'function' && rawText) {
          ZQK.PosterExporter.openInkPoster({
            title: o.title || '掌中乾坤 · 签文手稿',
            badge: o.badge || '深度解析',
            text: rawText
          });
        }
      });
    }
    var closeBtn = overlay.querySelector('#btnCloseReaderModal');
    if (closeBtn) closeBtn.addEventListener('click', closeFullscreenReader);
    var bodyEl = overlay.querySelector('#zqkReaderBody');
    if (bodyEl) bodyEl.addEventListener('dblclick', closeFullscreenReader);

    document.body.appendChild(overlay);
    activeReaderOverlay = overlay;
  }

  ZQK.openFullscreenReader = openFullscreenReader;
  ZQK.closeFullscreenReader = closeFullscreenReader;

  // DOM 引用
  var canvasV1 = document.getElementById('canvasV1');
  var hotspotLeft = document.getElementById('hotspotLeft');
  var hotspotRight = document.getElementById('hotspotRight');
  var badgeLeft = document.getElementById('badgeLeft');
  var badgeRight = document.getElementById('badgeRight');
  var viewPortal = document.getElementById('viewPortal');
  var viewQimen = document.getElementById('viewQimen');
  var viewStrategy = document.getElementById('viewStrategy');
  var viewTarot = document.getElementById('viewTarot');
  var transitionVeil = document.getElementById('transitionVeil');

  var portalCelestialOrbit = document.getElementById('portalCelestialOrbit');
  var portalOrbitRing = document.getElementById('portalOrbitRing');
  var btnPortalCelestial = document.getElementById('btnPortalCelestial');

  var v1Clock = document.getElementById('v1GanzhiClock');
  var leftWsHeading = document.getElementById('leftWsHeading');
  var leftWsSub = document.getElementById('leftWsSub');
  var leftWsNav = document.getElementById('leftWsNav');
  var rightWsHeading = document.getElementById('rightWsHeading');
  var rightWsSub = document.getElementById('rightWsSub');
  var rightWsNav = document.getElementById('rightWsNav');
  var qimenMount = document.getElementById('qimenWorkspaceMount');
  var strategyMount = document.getElementById('strategyWorkspaceMount');
  var tarotMount = document.getElementById('tarotWorkspaceMount');

  // 手机水平仪离合召手玄印台 DOM
  var summonDock = document.getElementById('mobileSummonDock');
  var btnSummonClutch = document.getElementById('btnSummonClutch');
  var btnQuickRight = document.getElementById('btnQuickRight');
  var btnQuickLeft = document.getElementById('btnQuickLeft');
  var summonReadout = document.getElementById('summonReadout');
  var summonArcFill = document.getElementById('summonArcFill');
  var summonBead = document.getElementById('summonBead');
  var clutchGlyph = document.getElementById('clutchGlyph');
  var clutchLabel = document.getElementById('clutchLabel');
  var summonSubhint = document.getElementById('summonSubhint');

  // 紫微由独立经折处理，不让旧表单在后台重复建盘。
  var qimenUi = { tab: 'ziwei', route: null };
  var zwFrame = null;

  var BRANCH_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZIWEI_TOPICS = [
    { id: 'overview', label: '命格总览' },
    { id: 'personality', label: '性格特质' },
    { id: 'love', label: '感情婚姻' },
    { id: 'career', label: '事业职业' },
    { id: 'wealth', label: '财富运势' },
    { id: 'health', label: '健康状况' },
    { id: 'family', label: '兄弟合伙' },
    { id: 'children', label: '子女缘分' },
    { id: 'move', label: '迁移外出' },
    { id: 'friends', label: '人际贵人' },
    { id: 'home', label: '田宅不动产' },
    { id: 'spirit', label: '精神福德' },
    { id: 'parents', label: '父母长辈' }
  ];
  var ZIWEI_CITIES = [
    { name: '北京', lng: 116.40, lat: 39.90 },
    { name: '上海', lng: 121.47, lat: 31.23 },
    { name: '广州', lng: 113.26, lat: 23.13 },
    { name: '深圳', lng: 114.06, lat: 22.54 },
    { name: '杭州', lng: 120.15, lat: 30.28 },
    { name: '南京', lng: 118.80, lat: 32.06 },
    { name: '成都', lng: 104.07, lat: 30.67 },
    { name: '重庆', lng: 106.55, lat: 29.56 },
    { name: '武汉', lng: 114.30, lat: 30.59 },
    { name: '西安', lng: 108.94, lat: 34.34 },
    { name: '沈阳', lng: 123.43, lat: 41.80 },
    { name: '乌鲁木齐', lng: 87.62, lat: 43.83 },
    { name: '自定义坐标', lng: null, lat: null }
  ];

  var ziweiUi = {
    form: { name: '演示盘', gender: 'male', year: 2002, month: 6, day: 15, clockHour: 10, clockMinute: 30, unknownTime: false, city: '北京', longitude: 116.40, latitude: 39.90 },
    chartId: null,
    chartData: null,
    analysis: null,
    selectedBranch: null,
    history: [],
    topic: 'overview',
    targetYear: new Date().getFullYear(),
    question: '',
    interpretText: '',
    interpretMeta: '',
    lastChartHash: '',
    lastModel: '',
    lastPromptVersion: '',
    promptPreview: '',
    loadingPrompt: false,
    loadingChart: false,
    loadingInterpret: false,
    drawerMode: null, // null | 'history'
    viewMode: 'wheel', // 'wheel' (可旋转环形十二宫天盘) | 'classic' (无框金丝古制盘)
    astrolabePreset: 'armillary', // 'armillary' | 'exploded' | 'topdown'
    activeTuner: null, // null | 'gender' | 'hour' | 'day' | 'month' | 'city'
    readingOpen: false, // 是否展开「展卷观命」全展经折抽屉
    readingWide: false, // 抽屉是否切至「全卷精读」超宽/全屏态
    error: ''
  };
  var ziweiAstrolabeCtrl = null;
  function destroyZiweiAstrolabe() {
    if (ziweiAstrolabeCtrl) {
      try { ziweiAstrolabeCtrl.destroy(); } catch (_) {}
      ziweiAstrolabeCtrl = null;
    }
  }

  // 传统紫微四边十二宫 4×4 排盘坐标（地支 0=子..11=亥 -> [col, row]，正中 2×2 为中宫星坛）
  var ZIWEI_GRID_POS = {
    5: [1, 1], 6: [2, 1], 7: [3, 1], 8: [4, 1],
    4: [1, 2],                        9: [4, 2],
    3: [1, 3],                       10: [4, 3],
    2: [1, 4], 1: [2, 4], 0: [3, 4], 11: [4, 4]
  };
  function siHuaClass(sh) {
    if (sh === '禄') return 'zw-sihua zw-sihua-lu';
    if (sh === '权') return 'zw-sihua zw-sihua-quan';
    if (sh === '科') return 'zw-sihua zw-sihua-ke';
    if (sh === '忌') return 'zw-sihua zw-sihua-ji';
    return 'zw-sihua';
  }

  // 六爻玄龟摇钱状态
  var liuyaoUi = {
    question: '',
    yaos: [],
    result: null,
    autoRolling: false,
    sourceLabel: '本地六十四卦',
    serverChart: null,
    aiText: '',
    aiError: '',
    guideSeed: null,
    fallbackReason: null,
    loadingBackend: false,
    requestSeq: 0,
    stage: null,
    autoTimer: null
  };

  // 右掌状态（实事问策 / 今日待办 / 历史档案）
  var strategyUi = {
    tab: 'ask', // 'ask' | 'today' | 'history'
    selectedPresetId: 'career',
    customQuery: null,
    mood: 'unknown',
    horizon: 'week',
    bridge: null, // { label, branch, topic, statement, chartId, source, structuredHint }
    report: null,
    guideId: null,
    mainAction: '',
    localDetail: false,
    checkedPhases: {},
    loading: false,
    streaming: false,
    aiText: '',
    source: 'mock',
    error: '',
    reviewNote: '',
    reviewBusy: false,
    reviewFeedback: '',
    reviewFollowup: null,
    guideMode: null,
    guideReference: null,
    todayDate: '',
    todayItems: [],
    loadingToday: false,
    historyItems: [],
    loadingHistory: false,
    // 方法论说明：后端唯一允许携带经典原文的字段，默认折叠展示
    methodologyNotes: [],
    methodologyOpen: false
  };

  var nextSteps = ZQK.NextStep;
  var continueStep = document.getElementById('continueStep');
  var guideRequest = 0;
  var listRequest = 0;

  function refreshContinue() {
    var row;
    try { row = nextSteps.latest(); } catch (_) { /* Storage disabled. */ }
    continueStep.hidden = !row;
    continueStep.querySelector('span').textContent = row ? row.step : '';
    continueStep.onclick = row ? function () {
      strategyUi.tab = 'ask';
      switchView('strategy', 'right');
      openGuideDetailById(row.id, true);
    } : null;
  }

  function resetGuide() {
    guideRequest++;
    strategyUi.guideId = null;
    strategyUi.dialogueMessages = null;
    strategyUi.mainAction = '';
    strategyUi.localDetail = false;
    strategyUi.detailOriginTab = null;
    strategyUi.reviewBusy = false;
    strategyUi.failedDetail = null;
    strategyUi.loading = strategyUi.streaming = false;
  }

  function selectStepIdentity() {
    resetGuide();
    nextSteps.selectIdentity(ApiClient.getConfig()).then(refreshContinue, refreshContinue);
    refreshContinue();
  }
  selectStepIdentity();
  State.on('api:config', function () {
    selectStepIdentity();
    listRequest++;
    strategyUi.listFailure = '';
    strategyUi.loadingToday = strategyUi.loadingHistory = false;
    strategyUi.historyItems = strategyUi.todayItems = [];
    renderStrategyWorkspace();
  });
  window.addEventListener('storage', function (event) {
    if (nextSteps.isStepKey(event.key)) refreshContinue();
  });
  window.addEventListener('pageshow', refreshContinue);

  // Keep local text out of the question, follow-up and online review fields.
  function mountNextStep() {
    var panel = strategyMount.querySelector('.next-step');
    var id = strategyUi.guideId;
    var original = strategyUi.mainAction;
    if (!panel || !id || !original) return;
    panel.hidden = false;
    var row;
    try { row = nextSteps.read(id); } catch (_) {
      panel.textContent = '无法读取本机记录，请检查浏览器存储权限。';
      return;
    }
    function render(editing) {
      var finished = row && row.result;
      var editStep = editing || !row;
      panel.innerHTML = '<div class="next-step-heading"><strong>我的下一步</strong><small>仅保存在此设备</small></div>' +
        (row && !editing ? '<p data-step-text>' + escHtml(row.step) + '</p>' : '') +
        (finished ? '<strong>后来怎么样</strong><p data-step-result>' + escHtml(row.result) + '</p>' :
          (!row && !editing ? '<button type="button" class="ws-ghost-btn" data-edit-step>用这条建议</button>' :
            (editStep ? '' : '<button type="button" class="ws-ghost-btn" data-edit-step>修改下一步</button>') +
            '<form><label>' + (editStep ? '可以改成自己的话' : '后来怎么样') +
            '<textarea class="ws-input" autocomplete="off" required maxlength="1000" rows="2">' +
            (editStep ? escHtml(row ? row.step : original) : '') + '</textarea></label>' +
            '<button class="ws-ghost-btn" type="submit">' + (editStep ? '保存下一步' : '保存结果并完成') + '</button> ' +
            (editStep ? '<button type="button" class="ws-ghost-btn" data-cancel-step>取消</button>' : '') +
            '<div role="alert"></div></form>'));
      var edit = panel.querySelector('[data-edit-step]');
      if (edit) edit.onclick = function () { render(true); panel.querySelector('textarea').focus(); };
      var cancel = panel.querySelector('[data-cancel-step]');
      if (cancel) cancel.onclick = function () { render(false); };
      var form = panel.querySelector('form');
      if (form) form.onsubmit = function (event) {
        event.preventDefault();
        if (!form.isConnected || strategyUi.guideId !== id) return;
        var text = form.querySelector('textarea').value.trim();
        var alert = form.querySelector('[role=alert]');
        if (!text) { alert.textContent = '请先写一句话。'; return; }
        try {
          row = nextSteps.save(id, original, editStep ? 'step' : 'result', text);
        } catch (_) {
          alert.textContent = '未保存，请检查本机存储权限或剩余空间。';
          return;
        }
        render(false);
        refreshContinue();
      };
    }
    render(false);
  }


  function destroyLiuyaoStage() {
    if (liuyaoUi.autoTimer) {
      clearTimeout(liuyaoUi.autoTimer);
      liuyaoUi.autoTimer = null;
    }
    liuyaoUi.autoRolling = false;
    if (liuyaoUi.stage) {
      liuyaoUi.stage.destroy();
      liuyaoUi.stage = null;
    }
  }

  // 更新干支时钟
  function updateGanzhiClock() {
    var info = QiMen.getShichenInfo(new Date());
    if (v1Clock) v1Clock.textContent = info.displayText + ' · 掌中星仪';
  }

  // 同步左右手热区与蓄力徽章位置（仅尺寸/坐标变化时更新 DOM，零每帧抖动）
  var lastHotspotRect = { left: '', right: '' };
  var lastCompassHubRect = '';
  var lastPalmPos = { left: null, right: null };
  var mobileCompassHubEl = document.getElementById('mobileCompassHub');
  function syncHotspots(layout) {
    if (!layout) return;
    if (mobileCompassHubEl && layout.compassCenter && State.data.view === 'portal' && !State.data.mobileLandscape) {
      var cc = layout.compassCenter;
      var hubD = Math.max(108, Math.min(168, Math.round((cc.taijiR || cc.tianchiR * 0.90 || cc.r * 0.37) * 2)));
      var hubKey = Math.round(cc.x) + ',' + Math.round(cc.y) + ',' + hubD;
      if (lastCompassHubRect !== hubKey) {
        lastCompassHubRect = hubKey;
        mobileCompassHubEl.style.left = Math.round(cc.x) + 'px';
        mobileCompassHubEl.style.top = Math.round(cc.y) + 'px';
        mobileCompassHubEl.style.width = hubD + 'px';
        mobileCompassHubEl.style.height = hubD + 'px';
      }
    }
    if (layout.left && typeof layout.left.palmX === 'number') {
      lastPalmPos.left = { x: layout.left.palmX, y: layout.left.palmY };
    }
    if (layout.right && typeof layout.right.palmX === 'number') {
      lastPalmPos.right = { x: layout.right.palmX, y: layout.right.palmY };
    }
    var isCompact = !State.data.mobileLandscape && (State.data.viewport === 'mobile' || (canvasV1 && canvasV1.clientWidth < 680));
    var pairs = [
      { hand: 'left', el: hotspotLeft, badge: badgeLeft, box: layout.left, baseLabel: isCompact ? '术数' : '术数入局' },
      { hand: 'right', el: hotspotRight, badge: badgeRight, box: layout.right, baseLabel: isCompact ? '问策' : '问策入局' }
    ];

    var maxCompactW = canvasV1 ? Math.floor(canvasV1.clientWidth * 0.72) : 260;
    for (var i = 0; i < pairs.length; i++) {
      var p = pairs[i];
      var isVis = p.box && p.box.visible !== false && p.box.r > 20;
      p.el.style.opacity = isVis ? '1' : '0';
      p.el.style.pointerEvents = isVis && State.data.view === 'portal' ? 'auto' : 'none';
      var focusIndex = isVis ? 0 : -1;
      if (p.el.tabIndex !== focusIndex) p.el.tabIndex = focusIndex;
      if (!isVis) continue;

      var size = Math.max(128, p.box.r * 1.9);
      if (isCompact) size = Math.min(size, maxCompactW);
      var l = Math.round(p.box.x - size * 0.5);
      var t = Math.round(p.box.y - size * 0.68);
      var w = Math.round(size);
      var bottomY = p.box.badgeY ? Math.round(p.box.badgeY + 22) : Math.round(t + size * 1.24);
      var h = Math.max(Math.round(size * 1.15), bottomY - t);
      var key = l + ',' + t + ',' + w + ',' + h;
      if (lastHotspotRect[p.hand] !== key) {
        lastHotspotRect[p.hand] = key;
        p.el.style.left = l + 'px';
        p.el.style.top = t + 'px';
        p.el.style.width = w + 'px';
        p.el.style.height = h + 'px';
      }

      var c = State.data.clench[p.hand];
      var txt = p.badge.querySelector('.badge-text');
      var hz = State.data.hoverZone && State.data.hoverZone.hand === p.hand ? State.data.hoverZone : null;
      var busy = Clench.isLocked && Clench.isLocked();
      p.badge.classList.toggle('badge-context', Boolean(hz || busy));
      if (busy) {
        var busyLabel = State.data.isCharging[p.hand] ? '收掌凝势…' : (c > 0.04 ? '展掌启卷…' : p.baseLabel);
        if (txt.textContent !== busyLabel) txt.textContent = busyLabel;
        p.badge.style.transform = c > 0.04 ? 'scale(' + (1 + c * 0.05).toFixed(3) + ')' : '';
      } else if (hz) {
        var zLabel = hz.label;
        if (txt.textContent !== zLabel) txt.textContent = zLabel;
        p.badge.style.transform = 'scale(1.04)';
      } else {
        if (txt.textContent !== p.baseLabel) txt.textContent = p.baseLabel;
        if (p.badge.style.transform !== '') p.badge.style.transform = '';
      }
    }
  }

  // 同步手机底部水平仪离合玄印台 UI
  var lastSummonSig = '';
  function syncMobileSummonUi() {
    if (!summonDock || !State.data.mobileSummon) return;
    var ms = State.data.mobileSummon;
    var tilt = ms.smoothTilt || 0;
    var pct = 50 + tilt * 38;

    if (summonBead) {
      summonBead.style.left = pct.toFixed(2) + '%';
    }
    if (summonArcFill) {
      if (tilt < 0) {
        summonArcFill.style.left = pct.toFixed(2) + '%';
        summonArcFill.style.width = (50 - pct).toFixed(2) + '%';
        summonArcFill.style.background = 'linear-gradient(90deg, rgba(184, 56, 47, 0.78), rgba(182, 137, 62, 0.68))';
      } else {
        summonArcFill.style.left = '50%';
        summonArcFill.style.width = (pct - 50).toFixed(2) + '%';
        summonArcFill.style.background = 'linear-gradient(90deg, rgba(182, 137, 62, 0.68), rgba(36, 76, 99, 0.76))';
      }
    }

    var degShow = Math.round((ms.sensorSource === 'gyro' ? ms.gammaDeg : tilt * 26) || 0);
    var activeZone = ms.clutchActive ? ms.candidateHand : ms.lockedHand;
    var sig = (ms.clutchActive ? '1' : '0') + '|' + (activeZone || 'mid') + '|' + (ms.lockedHand || 'mid') + '|' + degShow + '|' + ms.sensorSource + '|' + (State.data.sensorEnabled ? 's1' : 's0');
    if (sig === lastSummonSig) return;
    lastSummonSig = sig;

    summonDock.classList.toggle('is-clutch', !!ms.clutchActive);
    if (ms.lockedHand) summonDock.setAttribute('data-locked-hand', ms.lockedHand);
    else summonDock.removeAttribute('data-locked-hand');

    if (btnQuickRight) btnQuickRight.classList.toggle('is-active', activeZone === 'right');
    if (btnQuickLeft) btnQuickLeft.classList.toggle('is-active', activeZone === 'left');

    if (summonReadout) {
      var zoneText = activeZone === 'right' ? '右掌 · 问策' : activeZone === 'left' ? '左掌 · 天机' : '双掌合仪';
      summonReadout.textContent = zoneText + ' · ' + (degShow > 0 ? '+' : '') + degShow + '°';
    }

    if (clutchGlyph && clutchLabel) {
      if (ms.clutchActive) {
        clutchGlyph.textContent = activeZone === 'right' ? '右掌' : activeZone === 'left' ? '左掌' : '乾坤';
        clutchLabel.textContent = activeZone === 'right'
          ? '松手定右掌'
          : activeZone === 'left'
            ? '松手定左掌'
            : '轻摆选掌…';
      } else if (ms.lockedHand === 'right') {
        clutchGlyph.textContent = '右掌';
        clutchLabel.textContent = '按住换掌 · 轻点归盘';
      } else if (ms.lockedHand === 'left') {
        clutchGlyph.textContent = '左掌';
        clutchLabel.textContent = '按住换掌 · 轻点归盘';
      } else {
        clutchGlyph.textContent = '乾坤';
        clutchLabel.textContent = '按住 · 召掌';
      }
    }

    if (summonSubhint) {
      if (!State.data.sensorEnabled) {
        summonSubhint.textContent = '传感已静默 · 按住玄印左右轻拖（或点两侧）召出单掌';
      } else if (ms.lockedHand) {
        summonSubhint.textContent = '点按掌上字铭入局 · 按住玄印换掌';
      } else if (ms.sensorSource === 'insecure') {
        summonSubhint.textContent = '轻点左右掌或按住玄印左右轻拖 · 切换单掌';
      } else {
        summonSubhint.textContent = '轻点左右掌或按住玄印轻摆 · 切换单掌入局';
      }
    }
  }

  var clenchTimers = [];
  function clearClenchTimers() {
    while (clenchTimers.length) clearTimeout(clenchTimers.pop());
  }

  // 计算浮页从手掌中心飞入的精确初始偏移
  function setPalmOrigin(layerEl, hand) {
    if (!layerEl) return;
    var stage = document.getElementById('appStage');
    var stageRect = stage ? stage.getBoundingClientRect() : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    var canvasRect = canvasV1 ? canvasV1.getBoundingClientRect() : stageRect;
    var p = lastPalmPos[hand] || { x: canvasRect.width * (hand === 'left' ? 0.29 : 0.71), y: canvasRect.height * 0.58 };
    var palmClientX = canvasRect.left + p.x;
    var palmClientY = canvasRect.top + p.y;

    var layerRect = layerEl.getBoundingClientRect();
    var cs = window.getComputedStyle(layerEl);
    var padL = parseFloat(cs.paddingLeft) || 0;
    var padR = parseFloat(cs.paddingRight) || 0;
    var padT = parseFloat(cs.paddingTop) || 0;
    var padB = parseFloat(cs.paddingBottom) || 0;
    var sheetCenterX = layerRect.left + padL + (layerRect.width - padL - padR) * 0.5;
    var sheetCenterY = layerRect.top + padT + (layerRect.height - padT - padB) * 0.5;

    var dx = Math.round(palmClientX - sheetCenterX);
    var dy = Math.round(palmClientY - sheetCenterY);
    layerEl.style.setProperty('--palm-dx', dx + 'px');
    layerEl.style.setProperty('--palm-dy', dy + 'px');
  }

  var portalReturnFocus = null;
  function turnWorkspaceFolio(mount) {
    if (!mount) return;
    var scroll = mount.parentElement;
    if (scroll) scroll.scrollTop = 0;
    mount.classList.remove('is-folio-turn');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // 移动端直接跳过翻页强制重排动画，保证跳转首帧零卡顿
    if (window.innerWidth <= 820 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return;
    mount.getBoundingClientRect(); // Restart only on explicit navigation, not result/form rerenders.
    mount.classList.add('is-folio-turn');
  }

  var viewSwitchSeq = 0;

  function switchView(nextView, fromHand) {
    var previousView = State.data.view;
    if (nextView === 'portal' && previousView !== 'portal') {
      State.data.portalVisit = (State.data.portalVisit || 0) + 1;
    }
    if (nextView !== 'qimen') chartVisible = false;
    if (nextView === 'tarot' && document.body.classList.contains('is-immersive')) leaveImmersive();
    var seq = ++viewSwitchSeq;
    if (nextView !== 'portal') hideBackExitHint();
    if (previousView === 'portal' && nextView !== 'portal') {
      if (Clench.isLocked()) Clench.resetSequence();
      portalReturnFocus = viewPortal.contains(document.activeElement) ? document.activeElement : null;
    }
    if (nextView !== 'qimen') {
      destroyLiuyaoStage();
      if (ZQK.FacePanel && ZQK.FacePanel.unmount) ZQK.FacePanel.unmount();
      if (ZQK.MeihuaPanel && ZQK.MeihuaPanel.unmount) ZQK.MeihuaPanel.unmount();
    }
    if (nextView !== 'tarot') {
      if (ZQK.TarotPanel && ZQK.TarotPanel.unmount) ZQK.TarotPanel.unmount();
    }
    document.body.dataset.section = nextView;
    State.set({ view: nextView, activeHand: nextView === 'portal' ? null : (fromHand || (nextView === 'qimen' ? 'left' : nextView === 'strategy' ? 'right' : null)) });

    // 切离首页时立即停止底层 2K 双掌画布抢占主线程与 GPU
    if (nextView !== 'portal') {
      portalAnimUntil = 0;
    }

    if (nextView === 'qimen') {
      setPalmOrigin(viewQimen, fromHand || 'left');
    } else if (nextView === 'strategy') {
      setPalmOrigin(viewStrategy, fromHand || 'right');
    } else if (nextView === 'tarot' && viewTarot) {
      viewTarot.style.setProperty('--palm-dx', '0px');
      viewTarot.style.setProperty('--palm-dy', '-18px');
    }

    // 1. 先立即切换视图类名，让纯 GPU 进场动画在首帧 (<2ms) 丝滑启动
    viewPortal.classList.add('is-active');
    viewPortal.classList.toggle('has-floating-sheet', nextView !== 'portal');
    viewQimen.classList.toggle('is-active', nextView === 'qimen');
    viewStrategy.classList.toggle('is-active', nextView === 'strategy');
    viewQimen.inert = nextView !== 'qimen';
    viewStrategy.inert = nextView !== 'strategy';
    viewPortal.inert = nextView !== 'portal';
    if (viewTarot) {
      viewTarot.classList.toggle('is-active', nextView === 'tarot');
      viewTarot.inert = nextView !== 'tarot';
    }
    document.body.classList.toggle('is-tarot-view', nextView === 'tarot');

    if (nextView === 'strategy' && strategyUi.source === 'pending') {
      resetGuide();
      strategyUi.guideReference = null;
      strategyUi.aiText = strategyUi.reviewNote = strategyUi.reviewFeedback = strategyUi.error = '';
      if (strategyUi.customQuery != null) strategyUi.report = null;
    }
    if (nextView === 'portal') {
      refreshContinue();
      if (previousView !== nextView) {
        if (portalReturnFocus && portalReturnFocus.isConnected) portalReturnFocus.focus({ preventScroll: true });
        portalReturnFocus = null;
      }
      return;
    }

    // 2. 将重型工作台渲染 / 3D WebGL 挂载延后到进场动画启动后的下一帧，彻底消除跳转首帧卡死
    requestAnimationFrame(function () {
      if (seq !== viewSwitchSeq) return;
      if (nextView === 'qimen') {
        renderQimenWorkspace();
      } else if (nextView === 'strategy') {
        renderStrategyWorkspace();
        if (strategyUi.tab === 'today') {
          loadTodayGuides();
        } else if (strategyUi.tab === 'history') {
          loadGuideHistory();
        }
        // 跨卷带入仅填草稿，提交后才发起问策；紫微由内嵌经折自己负责起局。
      } else if (nextView === 'tarot') {
        if (tarotMount && ZQK.TarotPanel && typeof ZQK.TarotPanel.mount === 'function') {
          ZQK.TarotPanel.mount(tarotMount, {
            defer3dMs: 180,
            onBridgeToGuide: function (summaryText) {
              strategyUi.bridge = null;
              strategyUi.tab = 'ask';
              strategyUi.customQuery = summaryText;
              strategyUi.source = 'pending';
              switchView('strategy', 'right');
            }
          });
        }
      }

      if (previousView !== nextView && (nextView === 'qimen' || nextView === 'strategy')) {
        var mount = document.getElementById(nextView === 'qimen' ? 'qimenWorkspaceMount' : 'strategyWorkspaceMount');
        var heading = nextView === 'qimen' ? leftWsHeading : rightWsHeading;
        turnWorkspaceFolio(mount);
        if (heading) heading.focus({ preventScroll: true });
      }
    });
  }

  var portalAnimUntil = 0;

  // 攥拳落定：以手心精确坐标绽放微光涟漪
  State.on('clench:cancel', function () { transitionVeil.classList.remove('is-entering'); });
  State.on('clench:fist', function (payload) {
    var hand = payload.hand;
    var canvasRect = canvasV1 ? canvasV1.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    var p = lastPalmPos[hand] || { x: canvasRect.width * (hand === 'left' ? 0.29 : 0.71), y: canvasRect.height * 0.58 };
    var px = Math.round((p.x / Math.max(1, canvasRect.width)) * 100);
    var py = Math.round((p.y / Math.max(1, canvasRect.height)) * 100);
    var color = hand === 'left' ? 'rgba(184, 138, 62, 0.16)' : 'rgba(183, 40, 31, 0.15)';
    transitionVeil.style.background = 'radial-gradient(circle at ' + px + '% ' + py + '%, ' + color + ' 0%, transparent 56%)';
    transitionVeil.classList.add('is-entering');
  });

  // 展掌绽放 → 从手心精确位置丝滑弹出对应子页面
  State.on('clench:complete', function (payload) {
    var hand = payload.hand;
    var zone = payload.zone;
    clearClenchTimers();
    State.data.sessionCount += 1;

    var route = (zone && zone.route) || (hand === 'left' ? {view:'qimen', tab:'ziwei'} : null);
    if (route && route.tab === 'xiaoliuren') route = {view:'qimen', tab:'ziwei', focus:'setup'};
    if (route) {
      if (route.view === 'qimen') {
        qimenUi.tab = ['ziwei', 'liuyao', 'face', 'meihua'].includes(route.tab) ? route.tab : 'ziwei';
        qimenUi.route = {focus: route.focus || 'setup', topic: route.topic || 'overview'};
        if (route.topic) ziweiUi.topic = route.topic;
      } else if (route.view === 'strategy') {
        strategyUi.tab = route.tab || 'ask';
        if (route.horizon) strategyUi.horizon = route.horizon;
        if (route.mood) strategyUi.mood = route.mood;
        if (route.presetId) {
          strategyUi.selectedPresetId = route.presetId;
          strategyUi.customQuery = null;
          strategyUi.report = MaoEngine.analyze('', route.presetId);
          strategyUi.source = 'pending';
        }
      }
    }

    // 展掌结束后才挂载工作台，不再重绘已隐藏的门户。
    portalAnimUntil = 0;
    transitionVeil.classList.remove('is-entering');

    var targetView = (route && route.view) || (hand === 'left' ? 'qimen' : 'strategy');
    switchView(targetView, hand);
  });

  function releaseToHome() {
    if (State.data.view === 'portal') return;
    clearClenchTimers();
    destroyLiuyaoStage();
    if (ApiClient) {
      ApiClient.abortChannel('qimen');
      ApiClient.abortChannel('strategy');
    }
    guideRequest++;
    strategyUi.reviewBusy = false;
    strategyUi.loading = false;
    strategyUi.streaming = false;
    var fromHand = State.data.activeHand || (State.data.view === 'qimen' ? 'left' : 'right');
    if (Sound) Sound.returnHome(fromHand);
    if (State.data.view === 'qimen' || State.data.view === 'strategy') {
      setPalmOrigin(State.data.view === 'qimen' ? viewQimen : viewStrategy, fromHand);
    }
    switchView('portal');
    portalAnimUntil = performance.now() + 520;
    Clench.resetSequence();
  }

  // =========================================================================
  // 左掌工作台：紫微、六爻、观面
  function updateStreamNode(elId, text, isStreaming) {
    var node = document.getElementById(elId);
    if (!node) return;
    node.innerHTML = escHtml(text).replace(/\n/g, '<br/>') + (isStreaming ? '<span class="ws-stream-cursor"></span>' : '');
  }

  // ----- 紫微排盘与全量后端/离线操作 -----
  function loadZiweiHistory() {
    if (!ApiClient) return;
    ApiClient.listCharts(10).then(function (res) {
      ziweiUi.history = (res && Array.isArray(res.items)) ? res.items : [];
      if (State.data.view === 'qimen' && qimenUi.tab === 'ziwei') renderQimenWorkspace();
    }).catch(function () {});
  }

  function runZiweiChart(saveChart) {
    if (!ApiClient) return;
    ziweiUi.loadingChart = true;
    ziweiUi.error = '';
    ziweiUi.promptPreview = '';
    renderQimenWorkspace();
    var f = ziweiUi.form;
    var reqPayload = {
      name: f.name || '未命名',
      gender: f.gender,
      year: f.year,
      month: f.month,
      day: f.day,
      unknownTime: Boolean(f.unknownTime),
      city: f.city,
      longitude: f.longitude,
      save: saveChart !== false
    };
    if (!f.unknownTime) {
      reqPayload.clockHour = f.clockHour;
      reqPayload.clockMinute = f.clockMinute;
    }
    ApiClient.createChart(reqPayload).then(function (res) {
      ziweiUi.chartId = res.chartId || null;
      ziweiUi.chartData = res.chart || null;
      ziweiUi.analysis = res.analysis || null;
      ziweiUi.selectedBranch = res.chart ? res.chart.mingGongBranch : null;
      ziweiUi.interpretText = '';
      ziweiUi.interpretMeta = res.fallbackNotice ? '本地紫微离线引擎' : (res.source === 'mock' ? '本地紫微引擎 · 13 专题' : '');
      ziweiUi.lastChartHash = '';
      ziweiUi.loadingChart = false;
      if (saveChart !== false && Sound) Sound.chartSettle();
      renderQimenWorkspace();
      if (saveChart !== false) loadZiweiHistory();
    }).catch(function (err) {
      if (err && err.isAbort) return;
      ziweiUi.loadingChart = false;
      ziweiUi.error = (err && err.message) || '紫微排盘调用失败';
      renderQimenWorkspace();
    });
  }

  function loadZiweiChartById(id) {
    if (!ApiClient || !id) return;
    ziweiUi.loadingChart = true;
    ziweiUi.error = '';
    ziweiUi.promptPreview = '';
    renderQimenWorkspace();
    ApiClient.getChart(id).then(function (res) {
      ziweiUi.chartId = res.id || id;
      ziweiUi.chartData = res.chart || null;
      ziweiUi.analysis = res.analysis || null;
      ziweiUi.selectedBranch = res.chart ? res.chart.mingGongBranch : null;
      ziweiUi.interpretText = '';
      ziweiUi.interpretMeta = '';
      ziweiUi.loadingChart = false;
      if (Sound) Sound.chartSettle();
      renderQimenWorkspace();
    }).catch(function (err) {
      ziweiUi.loadingChart = false;
      ziweiUi.error = (err && err.message) || '加载历史命盘失败';
      renderQimenWorkspace();
    });
  }

  function removeZiweiChartById(id) {
    if (!ApiClient || !id) return;
    ApiClient.deleteChart(id).then(function () {
      if (ziweiUi.chartId === id) {
        ziweiUi.chartId = null;
      }
      ziweiUi.history = ziweiUi.history.filter(function (x) { return x.id !== id; });
      renderQimenWorkspace();
    }).catch(function (err) {
      ziweiUi.error = (err && err.message) || '删除命盘失败';
      renderQimenWorkspace();
    });
  }

  function buildZiweiInterpretPayload() {
    var body = {
      topic: ziweiUi.topic || 'overview',
      targetYear: ziweiUi.targetYear || new Date().getFullYear()
    };
    if (ziweiUi.chartId) body.chartId = ziweiUi.chartId;
    else body.chart = ziweiUi.chartData;
    if (ziweiUi.question && ziweiUi.question.trim()) body.question = ziweiUi.question.trim().slice(0, 200);
    return body;
  }

  function runZiweiInterpret() {
    if (!ApiClient || (!ziweiUi.chartId && !ziweiUi.chartData)) return;
    ziweiUi.loadingInterpret = true;
    ziweiUi.error = '';
    renderQimenWorkspace();

    ApiClient.interpretChart(buildZiweiInterpretPayload()).then(function (res) {
      ziweiUi.interpretText = (res && res.text) || '';
      ziweiUi.lastChartHash = (res && res.chartHash) || '';
      ziweiUi.lastModel = (res && res.model) || '';
      ziweiUi.lastPromptVersion = (res && res.promptVersion) || '';
      var modelShort = (res && res.model) ? String(res.model).replace('本地紫微引擎', '本地引擎') : 'LLM';
      ziweiUi.interpretMeta = modelShort +
        (res && res.targetYear ? (' · ' + res.targetYear + '年') : '') +
        (res && res.cached ? ' · 缓存' : '') +
        (res && res.fallbackNotice ? (' · 降级(' + res.fallbackNotice + ')') : '');
      ziweiUi.loadingInterpret = false;
      if (Sound) Sound.cinnabarSeal();
      renderQimenWorkspace();
    }).catch(function (err) {
      if (err && err.isAbort) return;
      ziweiUi.loadingInterpret = false;
      ziweiUi.error = (err && err.message) || '大模型解盘失败';
      renderQimenWorkspace();
    });
  }

  function runZiweiPromptPreview() {
    if (!ApiClient || (!ziweiUi.chartId && !ziweiUi.chartData)) return;
    if (ziweiUi.promptPreview) {
      ziweiUi.promptPreview = '';
      renderQimenWorkspace();
      return;
    }
    ziweiUi.loadingPrompt = true;
    renderQimenWorkspace();
    ApiClient.previewChartPrompt(buildZiweiInterpretPayload()).then(function (res) {
      ziweiUi.loadingPrompt = false;
      var previewText = '';
      if (res) {
        if (typeof res.user === 'string' && res.user.trim()) previewText = res.user;
        else if (typeof res.userPrompt === 'string' && res.userPrompt.trim()) previewText = res.userPrompt;
        else if (typeof res.basis === 'string' && res.basis.trim()) previewText = res.basis;
        else previewText = JSON.stringify(res.basis || res, null, 2);
      }
      ziweiUi.promptPreview = previewText || '无依据文本';
      renderQimenWorkspace();
    }).catch(function (err) {
      ziweiUi.loadingPrompt = false;
      ziweiUi.error = (err && err.message) || '获取解读依据失败';
      renderQimenWorkspace();
    });
  }

  function syncLeftHeaderNav() {
    if (leftWsHeading) {
      leftWsHeading.textContent = qimenUi.tab === 'ziwei'
        ? '紫微经折'
        : qimenUi.tab === 'liuyao'
          ? '纸上六爻'
          : qimenUi.tab === 'face'
            ? '观面相法'
            : qimenUi.tab === 'meihua'
              ? '梅花易数'
              : '紫微经折';
    }
    if (leftWsSub) {
      leftWsSub.textContent = qimenUi.tab === 'ziwei'
        ? '定盘起局 · 十二宫盘 · 朱笔论命'
        : qimenUi.tab === 'liuyao'
          ? '三钱起卦 · 自下而上'
          : qimenUi.tab === 'face'
            ? '三停五官 · 取像与批注'
            : qimenUi.tab === 'meihua'
              ? '万物皆数 · 体用互变'
              : '紫微 · 六爻 · 观面 · 梅花';
    }
    if (leftWsNav) {
      var btns = leftWsNav.querySelectorAll('[data-left-tab]');
      for (var i = 0; i < btns.length; i++) {
        var active = btns[i].getAttribute('data-left-tab') === qimenUi.tab;
        btns[i].classList.toggle('is-active', active);
        btns[i].setAttribute('aria-pressed', String(active));
      }
    }
  }

  var ZW_PALACE_MOTTO = {
    '命宫': '「立定中枢，万象归心」',
    '兄弟': '「择善并肩，同声相应」',
    '夫妻': '「和而不同，久敬如初」',
    '子女': '「培根固本，静待花开」',
    '财帛': '「开源有道，蓄势待发」',
    '疾厄': '「调和起居，养神为先」',
    '迁移': '「行远自迩，动中求机」',
    '交友': '「广结良缘，远佞亲贤」',
    '官禄': '「执简驭繁，功在关键」',
    '田宅': '「安土重迁，厚积成业」',
    '福德': '「心宽境阔，自得清欢」',
    '父母': '「承前启后，明礼致远」'
  };

  var ziweiDialCleanup = null;

  var STEM_NAMES = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

  function formatRichProse(raw) {
    if (!raw) return '';
    var lines = String(raw).replace(/\r\n/g, '\n').split('\n');
    var html = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var hMatch = /^#{1,4}\s+(.+)$/.exec(line);
      if (hMatch) {
        html.push('<div class="zw-prose-h">' + escHtml(hMatch[1].replace(/\*\*/g, '')) + '</div>');
        continue;
      }
      var bulletMatch = /^(?:[-*•]|\d+[.、)])\s+(.+)$/.exec(line);
      var body = bulletMatch ? bulletMatch[1] : line;
      var formatted = escHtml(body).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      if (bulletMatch) {
        html.push('<div class="zw-prose-li"><span class="zw-prose-dot">◆</span><span>' + formatted + '</span></div>');
      } else {
        html.push('<p class="zw-prose-p">' + formatted + '</p>');
      }
    }
    return html.join('');
  }

  function computeZiweiFolioData(chart, palaces, byBranch, patterns, selBranch) {
    var selPalace = byBranch[selBranch] || palaces[0] || null;
    var sanfangSet = {};
    if (selPalace) {
      sanfangSet[selBranch] = true;
      sanfangSet[(selBranch + 6) % 12] = true;
      sanfangSet[(selBranch + 4) % 12] = true;
      sanfangSet[(selBranch + 8) % 12] = true;
    }
    var palaceTitle = selPalace ? selPalace.name : '命宫';
    var shortSeal = palaceTitle.replace(/宫$/, '').slice(0, 1) || '命';
    var branchCh = BRANCH_NAMES[selBranch] || '子';
    var stemCh = selPalace && typeof selPalace.stem === 'number'
      ? (STEM_NAMES[selPalace.stem] || '')
      : (selPalace && typeof selPalace.stem === 'string' ? selPalace.stem : '');
    var ganZhi = stemCh + branchCh;
    var allStars = (selPalace && Array.isArray(selPalace.stars)) ? selPalace.stars : [];
    var majors = allStars.filter(function (s) { return s.type === 'major'; });
    var minors = allStars.filter(function (s) { return s.type === 'minor' || (!s.type && s.type !== 'major' && s.type !== 'sha'); });
    var shas = allStars.filter(function (s) { return s.type === 'sha'; });
    var mainStarsText = majors.length
      ? majors.map(function (s) {
          return s.name + (s.brightnessRaw ? '(' + s.brightnessRaw + ')' : '') + (s.siHua ? '·化' + s.siHua : '');
        }).join('  ')
      : '空宫（借对宫主星）';
    var daXianText = (selPalace && Array.isArray(selPalace.daXianAge) && selPalace.daXianAge.length === 2)
      ? ('大限 ' + selPalace.daXianAge[0] + '~' + selPalace.daXianAge[1] + '岁')
      : '';
    var badges = [];
    if (selPalace && selPalace.isMingGong) badges.push('命宫');
    if (selPalace && selPalace.isShenGong) badges.push('身宫');
    if (selPalace && selPalace.isCurrentDaXian) badges.push('当前大限');

    var motto = ZW_PALACE_MOTTO[palaceTitle] || '「观象察微，顺势而行」';
    var oppPalace = byBranch[(selBranch + 6) % 12];
    var triA = byBranch[(selBranch + 4) % 12];
    var triB = byBranch[(selBranch + 8) % 12];
    var palaceBrief = function (p) {
      if (!p) return '-';
      var ms = (p.stars || []).filter(function (s) { return s.type === 'major'; }).map(function (s) { return s.name; });
      return p.name + '(' + (ms.length ? ms.join('·') : '空宫') + ')';
    };
    var sfSummary = '三方四正：对宫 ' + palaceBrief(oppPalace) + ' ｜ 三合 ' + palaceBrief(triA) + ' · ' + palaceBrief(triB);

    var topPattern = patterns[0];
    var proseText = (selPalace && selPalace.isMingGong && topPattern && topPattern.description)
      ? topPattern.description
      : ('本宫干支为「' + ganZhi + '」，' + (daXianText ? daXianText + '，' : '') +
        (majors.length ? ('主星 ' + majors.map(function (s) { return s.name; }).join('、') + ' 坐守') : '本宫无主星，宜参看对宫主星气势') +
        (minors.length ? ('，会辅星 ' + minors.slice(0, 4).map(function (s) { return s.name; }).join('、')) : '') +
        (shas.length ? ('，见煞曜 ' + shas.slice(0, 3).map(function (s) { return s.name; }).join('、')) : '') + '。');

    return {
      selPalace: selPalace,
      sanfangSet: sanfangSet,
      palaceTitle: palaceTitle,
      shortSeal: shortSeal,
      branchCh: branchCh,
      ganZhi: ganZhi,
      daXianText: daXianText,
      badges: badges,
      majors: majors,
      minors: minors,
      shas: shas,
      mainStarsText: mainStarsText,
      motto: motto,
      proseText: proseText,
      sfSummary: sfSummary,
      wuxingJu: (chart && chart.wuxingJuName) || '紫微天盘'
    };
  }

  function renderZiweiFolioInner(info) {
    var minorHtml = info.minors.length
      ? info.minors.map(function (s) {
          return '<span class="zw-mini-tag zw-mini-tag--minor">' + escHtml(s.name + (s.siHua ? '·' + s.siHua : '')) + '</span>';
        }).join('')
      : '<span class="zw-mini-tag zw-mini-tag--empty">无辅星</span>';

    var shaHtml = info.shas.length
      ? info.shas.map(function (s) {
          return '<span class="zw-mini-tag zw-mini-tag--sha">' + escHtml(s.name) + '</span>';
        }).join('')
      : '';

    return (
      '<div class="zw-folio-kicker">' +
      '  <span class="ws-seal-stamp">' + escHtml(info.shortSeal) + '</span>' +
      '  <span>' + escHtml(info.wuxingJu) + ' · ' + escHtml(info.ganZhi) + '宫</span>' +
      (info.daXianText ? '<span class="zw-daxian-pill">' + escHtml(info.daXianText) + '</span>' : '') +
      info.badges.map(function (b) { return '<span class="zw-flag-pill">' + escHtml(b) + '</span>'; }).join('') +
      '</div>' +
      '<div class="zw-big-palace">' + escHtml(info.palaceTitle) + '</div>' +
      '<div class="zw-star-pills">' +
      '  <span class="zw-star-chip">' + escHtml(info.mainStarsText) + '</span>' +
      '</div>' +
      '<div class="zw-substar-row">' + minorHtml + shaHtml + '</div>' +
      '<div class="zw-folio-divider"></div>' +
      '<p class="zw-folio-prose">' + escHtml(info.proseText) + '</p>' +
      '<div class="zw-folio-motto">' + escHtml(info.motto) + '</div>' +
      '<div class="zw-folio-sanfang">' + escHtml(info.sfSummary) + '</div>'
    );
  }

  function mountZiweiThumbArc(dialRail, canvas, hitsWrap, chart, palaces, byBranch, patterns, initialBranch) {
    if (ziweiDialCleanup) {
      ziweiDialCleanup();
      ziweiDialCleanup = null;
    }
    if (!dialRail || !canvas || !hitsWrap) return;

    var ctx = canvas.getContext('2d');
    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var STEP_ANGLE = 0.22; // 相邻宫位沿半截圆弧的角距（弧度）
    var currentPos = initialBranch;
    var targetPos = initialBranch;
    var activeBranch = initialBranch;
    var velocity = 0;
    var dragging = false;
    var dragStartY = 0;
    var dragLastY = 0;
    var dragLastT = 0;
    var dragMoved = 0;
    var dragPointerId = null;
    var rafId = 0;
    var startTime = performance.now();
    var lastFrameT = startTime;

    var w = 215, h = 420, dpr = Math.min(window.devicePixelRatio || 1, 2);
    function measure() {
      var rect = canvas.getBoundingClientRect();
      w = Math.max(180, Math.round(rect.width || 215));
      h = Math.max(360, Math.round(rect.height || 420));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    measure();

    function mod12(n) {
      return ((n % 12) + 12) % 12;
    }
    function shortestDelta(from, to) {
      var d = mod12(to - from);
      return d > 6 ? d - 12 : d;
    }

    // 预建 12 宫固定按钮节点，每帧沿圆弧实时更新位置与透明度
    hitsWrap.innerHTML = '';
    var hitBtns = [];
    for (var b = 0; b < 12; b++) {
      var pItem = byBranch[b];
      var label = pItem ? pItem.name.replace(/宫$/, '') : BRANCH_NAMES[b];
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zw-dial-hit';
      btn.setAttribute('data-zw-branch', String(b));
      btn.textContent = label;
      hitsWrap.appendChild(btn);
      hitBtns.push(btn);
    }

    function syncActiveFolio(branchIdx) {
      activeBranch = branchIdx;
      ziweiUi.selectedBranch = branchIdx;
      var folioEl = document.getElementById('zwLeftFolio');
      var info = computeZiweiFolioData(chart, palaces, byBranch, patterns, branchIdx);
      if (folioEl) {
        folioEl.innerHTML = renderZiweiFolioInner(info);
      }
      for (var i = 0; i < 12; i++) {
        var isSel = i === branchIdx;
        var isSf = !!info.sanfangSet[i];
        hitBtns[i].classList.toggle('is-selected', isSel);
        hitBtns[i].classList.toggle('is-sanfang', isSf && !isSel);
      }
    }
    syncActiveFolio(initialBranch);

    function drawFrame(now) {
      if (!document.body.contains(canvas)) {
        cleanup();
        return;
      }
      var dt = Math.min(0.05, Math.max(0.001, (now - lastFrameT) / 1000));
      lastFrameT = now;

      // 惯性滑行 + 分档弹簧阻尼吸附（融合 Motion Folio #10 Detent Dial 曲线）
      if (!dragging) {
        if (Math.abs(velocity) > 0.04) {
          currentPos += velocity * dt;
          velocity *= Math.pow(0.08, dt);
          targetPos = Math.round(currentPos);
        } else {
          velocity = 0;
          var diff = targetPos - currentPos;
          if (Math.abs(diff) > 0.0008) {
            var easeK = 1 - Math.exp(-12.5 * dt);
            currentPos += diff * easeK;
          } else {
            currentPos = targetPos;
          }
        }
      }

      var nearestBranch = mod12(Math.round(currentPos));
      if (nearestBranch !== activeBranch) {
        if (Sound) Sound.woodenRatchet(Math.abs(velocity) || 1.25);
        syncActiveFolio(nearestBranch);
      }

      var elapsed = reducedMotion ? 0 : (now - startTime) / 1000;
      var isNight = State.data.colorMode === 'night';
      var goldRgba = isNight ? '223, 185, 110' : '176, 134, 62';
      var redRgba = isNight ? '230, 90, 78' : '184, 56, 47';

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      var cx = w + 62;
      var cy = h * 0.5;
      var R = Math.min(252, h * 0.62);
      // 拨盘真实角位移（随 currentPos 旋转，同时叠极克制的浑天仪星环自转）
      var dialAngle = -currentPos * STEP_ANGLE;
      var ambientSlow = elapsed * 0.085;
      var ambientReverse = -elapsed * 0.12;

      ctx.save();
      ctx.translate(cx, cy);

      // 1. 静态外框基准弧
      var rings = [1.0, 0.93, 0.84, 0.72, 0.58];
      rings.forEach(function (f, idx) {
        ctx.save();
        if (idx === 3) ctx.rotate(dialAngle * 0.65 + ambientReverse);
        else if (idx === 1) ctx.rotate(dialAngle + ambientSlow * 0.25);
        ctx.beginPath();
        ctx.arc(0, 0, R * f, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + goldRgba + ', ' + (idx % 2 === 0 ? '0.28' : '0.16') + ')';
        ctx.lineWidth = idx === 0 ? 0.9 : 0.6;
        if (idx === 3) ctx.setLineDash([2.5, 4.5]);
        else if (idx === 1) ctx.setLineDash([12, 5]);
        else ctx.setLineDash([]);
        ctx.stroke();
        ctx.restore();
      });
      ctx.setLineDash([]);

      // 2. 可转动外圈 72 格天文放射刻度（真正随拨盘旋转！）
      ctx.save();
      ctx.rotate(dialAngle);
      for (var t = 0; t < 72; t++) {
        var a = (t / 72) * Math.PI * 2;
        var isMaj = t % 6 === 0;
        var isMid = t % 3 === 0;
        var r1 = isMaj ? R * 0.83 : (isMid ? R * 0.89 : R * 0.935);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
        ctx.strokeStyle = 'rgba(' + goldRgba + ', ' + (isMaj ? '0.36' : '0.16') + ')';
        ctx.lineWidth = isMaj ? 0.85 : 0.45;
        ctx.stroke();
      }
      ctx.restore();

      // 3. 十二宫刻度珠（随 currentPos 绕弧真转动）
      for (var s = 0; s < 12; s++) {
        var rel = shortestDelta(currentPos, s);
        if (Math.abs(rel) > 4.2) continue;
        var sa = Math.PI + rel * STEP_ANGLE;
        var distFromCenter = Math.abs(rel);
        var focusK = Math.max(0, 1 - distFromCenter * 1.15);
        var fade = Math.max(0, 1 - Math.max(0, distFromCenter - 2.4) / 1.8);
        var dotR = 2.0 + focusK * 2.0;
        ctx.beginPath();
        ctx.arc(Math.cos(sa) * R * 0.93, Math.sin(sa) * R * 0.93, dotR, 0, Math.PI * 2);
        ctx.fillStyle = focusK > 0.45
          ? 'rgba(' + redRgba + ', ' + (0.45 + focusK * 0.48) * fade + ')'
          : 'rgba(' + goldRgba + ', ' + (0.48 * fade) + ')';
        ctx.fill();
      }

      // 4. 融合 Motion Folio #31 半影弧 + #36 轨道光点：沿外弧游走的极淡泥金星轨
      if (!reducedMotion) {
        var orbitPhase = (elapsed * 0.14) % 1;
        var headA = Math.PI * 0.68 + orbitPhase * (Math.PI * 0.64);
        var trailLen = 0.28;
        for (var seg = 0; seg < 14; seg++) {
          var q = seg / 13;
          var a0 = headA - trailLen * (1 - q);
          var a1 = a0 + trailLen / 12;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.995, a0, a1);
          ctx.strokeStyle = 'rgba(' + goldRgba + ', ' + (0.06 + q * 0.34).toFixed(3) + ')';
          ctx.lineWidth = 0.7 + q * 1.1;
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(Math.cos(headA) * R * 0.995, Math.sin(headA) * R * 0.995, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + goldRgba + ', 0.72)';
        ctx.fill();
      }

      // 5. 焦点手绘朱笔不规则红圈（微呼吸动感）+ 指向左侧正文的虚线引线
      var fx = -R * 0.78;
      var fy = 0;
      var snapPulse = 1 + Math.min(0.06, Math.abs(targetPos - currentPos) * 0.08);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(-0.06 + Math.sin(elapsed * 1.2) * 0.012);
      ctx.scale(snapPulse, snapPulse);
      ctx.strokeStyle = 'rgba(' + redRgba + ', 0.78)';
      ctx.lineCap = 'round';
      for (var pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        ctx.lineWidth = pass === 0 ? 1.8 : 0.95;
        ctx.globalAlpha = pass === 0 ? 0.84 : 0.42;
        for (var i = 0; i <= 44; i++) {
          var ang = (i / 44) * Math.PI * 2.08 + pass * 0.2;
          var wob = 1 + Math.sin(ang * 3 + pass) * 0.04 + Math.cos(ang * 2) * 0.025;
          var px = Math.cos(ang) * 28 * wob;
          var py = Math.sin(ang) * 18 * wob;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();

      // 极细朱砂引导虚线向左侧延伸
      ctx.beginPath();
      ctx.moveTo(fx - 34, 0);
      ctx.lineTo(-cx + 6, 0);
      ctx.strokeStyle = 'rgba(' + redRgba + ', 0.34)';
      ctx.lineWidth = 0.85;
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 内侧极细上下拨动弧线
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.59, Math.PI - 0.32, Math.PI + 0.32);
      ctx.strokeStyle = 'rgba(' + redRgba + ', 0.34)';
      ctx.lineWidth = 0.85;
      ctx.stroke();

      ctx.restore();

      // 6. 同步 12 宫按钮沿半截圆弧实时位置与淡入淡出
      var arcR = R * 0.78;
      for (var j = 0; j < 12; j++) {
        var relJ = shortestDelta(currentPos, j);
        var btnEl = hitBtns[j];
        if (Math.abs(relJ) > 3.6) {
          btnEl.style.opacity = '0';
          btnEl.style.pointerEvents = 'none';
          continue;
        }
        var angJ = Math.PI + relJ * STEP_ANGLE;
        var leftPx = cx + Math.cos(angJ) * arcR;
        var topPx = cy + Math.sin(angJ) * arcR;
        var op = Math.max(0, Math.min(1, 1 - Math.max(0, Math.abs(relJ) - 2.1) / 1.5));
        btnEl.style.left = leftPx.toFixed(1) + 'px';
        btnEl.style.top = topPx.toFixed(1) + 'px';
        btnEl.style.opacity = op.toFixed(3);
        btnEl.style.pointerEvents = op > 0.25 ? 'auto' : 'none';
      }

      rafId = requestAnimationFrame(drawFrame);
    }

    function onPointerDown(e) {
      if (e.button && e.button !== 0) return;
      dragging = true;
      dragPointerId = e.pointerId;
      dragStartY = e.clientY;
      dragLastY = e.clientY;
      dragLastT = performance.now();
      dragMoved = 0;
      velocity = 0;
      dialRail.classList.add('is-dragging');
      if (dialRail.setPointerCapture) {
        try { dialRail.setPointerCapture(e.pointerId); } catch (_) {}
      }
    }

    function onPointerMove(e) {
      if (!dragging || e.pointerId !== dragPointerId) return;
      var now = performance.now();
      var dy = e.clientY - dragLastY;
      var dt = Math.max(0.004, (now - dragLastT) / 1000);
      dragMoved += Math.abs(dy);
      dragLastY = e.clientY;
      dragLastT = now;
      var deltaSlot = -dy / 46;
      currentPos += deltaSlot;
      targetPos = currentPos;
      velocity = velocity * 0.45 + (deltaSlot / dt) * 0.55;
      e.preventDefault();
    }

    function onPointerUp(e) {
      if (!dragging || e.pointerId !== dragPointerId) return;
      dragging = false;
      dialRail.classList.remove('is-dragging');
      if (dialRail.releasePointerCapture) {
        try { dialRail.releasePointerCapture(e.pointerId); } catch (_) {}
      }
      if (dragMoved < 6) {
        // 轻点宫位：沿最短弧线平滑转到该宫
        var hitEl = document.elementFromPoint(e.clientX, e.clientY);
        var btn = hitEl && hitEl.closest ? hitEl.closest('[data-zw-branch]') : null;
        if (btn) {
          var bIdx = parseInt(btn.getAttribute('data-zw-branch'), 10);
          if (!isNaN(bIdx)) {
            velocity = 0;
            targetPos = currentPos + shortestDelta(currentPos, bIdx);
          }
        }
      } else {
        // 限制最大惯性并吸附到整宫
        velocity = Math.max(-14, Math.min(14, velocity));
        targetPos = Math.round(currentPos + velocity * 0.14);
      }
      dragPointerId = null;
    }

    function onWheel(e) {
      e.preventDefault();
      var dir = e.deltaY > 0 ? 1 : -1;
      velocity = 0;
      targetPos = Math.round(targetPos) + dir;
    }

    function onResize() {
      measure();
    }

    dialRail.addEventListener('pointerdown', onPointerDown);
    dialRail.addEventListener('pointermove', onPointerMove);
    dialRail.addEventListener('pointerup', onPointerUp);
    dialRail.addEventListener('pointercancel', onPointerUp);
    dialRail.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);

    rafId = requestAnimationFrame(drawFrame);

    function cleanup() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      dialRail.removeEventListener('pointerdown', onPointerDown);
      dialRail.removeEventListener('pointermove', onPointerMove);
      dialRail.removeEventListener('pointerup', onPointerUp);
      dialRail.removeEventListener('pointercancel', onPointerUp);
      dialRail.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
    }
    ziweiDialCleanup = cleanup;
  }

  function renderZiweiWorkspace() {
    var f = ziweiUi.form;
    var chart = ziweiUi.chartData;
    var palaces = (chart && Array.isArray(chart.palaces)) ? chart.palaces : [];
    var patterns = (ziweiUi.analysis && Array.isArray(ziweiUi.analysis.patterns)) ? ziweiUi.analysis.patterns : [];
    var selPalace = null;
    for (var pi = 0; pi < palaces.length; pi++) {
      if (palaces[pi].branch === ziweiUi.selectedBranch) { selPalace = palaces[pi]; break; }
    }
    if (!selPalace && palaces.length) {
      selPalace = palaces.filter(function (p) { return p.isMingGong; })[0] || palaces[0];
    }
    var selBranch = selPalace ? selPalace.branch : 0;
    var sanfangSet = {};
    if (palaces.length) {
      sanfangSet[(selBranch + 6) % 12] = '对宫';
      sanfangSet[(selBranch + 4) % 12] = '三方';
      sanfangSet[(selBranch + 8) % 12] = '三方';
    }

    var byBranch = {};
    for (var pbi = 0; pbi < palaces.length; pbi++) byBranch[palaces[pbi].branch] = palaces[pbi];

    var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var ZW_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    var ZW_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    var ZW_MONTH_ZH = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '冬', '腊'];
    var TUNER_ORDER = ['gender', 'hour', 'day', 'month', 'city'];
    var TUNER_META = {
      gender: { idx: '壹', title: '太极乾坤 · 题签' },
      hour: { idx: '贰', title: '十二时辰 · 刻分' },
      day: { idx: '叁', title: '晦朔日轮 · 生辰日' },
      month: { idx: '肆', title: '十二月令 · 生辰月' },
      city: { idx: '伍', title: '岁次年柱 · 经度' }
    };

    function formatMechReadout(vals) {
      var y = Math.max(1900, Math.min(2100, parseInt(vals.year, 10) || 2002));
      var m = Math.max(1, Math.min(12, parseInt(vals.month, 10) || 6));
      var d = Math.max(1, Math.min(31, parseInt(vals.day, 10) || 15));
      var h = Math.max(0, Math.min(23, isNaN(parseInt(vals.clockHour, 10)) ? 10 : parseInt(vals.clockHour, 10)));
      var min = Math.max(0, Math.min(59, isNaN(parseInt(vals.clockMinute, 10)) ? 30 : parseInt(vals.clockMinute, 10)));
      var gz = ZW_STEMS[((y - 4) % 10 + 10) % 10] + ZW_BRANCHES[((y - 4) % 12 + 12) % 12] + '年';
      var shichen = ZW_BRANCHES[Math.floor(((h + 1) % 24) / 2)] + '时';
      var zao = vals.gender === 'female' ? '坤造' : '乾造';
      return {
        full: gz + ' · ' + ZW_MONTH_ZH[m - 1] + '月 · ' + pad2(d) + '日 · ' + shichen + pad2(min) + '分 · ' + zao + ' · ' + (vals.city || '北京'),
        birthSummary: y + '年' + pad2(m) + '月' + pad2(d) + '日 · ' + pad2(h) + ':' + pad2(min) + ' · ' + (vals.gender === 'female' ? '女' : '男') + ' · ' + (vals.city || '北京'),
        gender: zao,
        hour: shichen + pad2(min) + '分',
        day: pad2(d) + '日',
        month: ZW_MONTH_ZH[m - 1] + '月',
        yearCity: y + ' ' + gz.slice(0, 2) + ' · ' + (vals.city || '北京')
      };
    }

    var initReadout = formatMechReadout(f);
    var heroTitle = (chart && chart.wuxingJuName) ? chart.wuxingJuName : '一盘天地';
    var heroSubtitle = (f.name || '演示盘') + ' · 十六环浑天 · ' + (selPalace ? (selPalace.name + '当值') : '一念定盘');
    var preset = ziweiUi.astrolabePreset || 'armillary';

    var historyPopupHtml = '';
    if (ziweiUi.drawerMode === 'history') {
      historyPopupHtml =
        '<div class="zw-hist-popover" id="zwHistPopover">' +
        '  <div class="zw-hist-popover-head"><span>命盘档案</span><button class="zw-tuner-close" id="btnCloseZwHist" aria-label="关闭">✕</button></div>' +
        (ziweiUi.history.length
          ? '<div class="zw-hist-chips">' +
            ziweiUi.history.map(function (item) {
              var act = item.id === ziweiUi.chartId;
              return '<div class="zw-hist-pill ' + (act ? 'is-active' : '') + '">' +
                '<button class="zw-hist-open" data-zw-hist="' + escHtml(item.id) + '">' +
                escHtml((item.name || '未命名') + ' · ' + item.birth.year + '-' + item.birth.month + '-' + item.birth.day + (item.wuxingJuName ? ' · ' + item.wuxingJuName : '')) +
                '</button>' +
                '<button class="ws-del-btn" data-zw-del="' + escHtml(item.id) + '" title="删除">✕</button>' +
                '</div>';
            }).join('') +
            '</div>'
          : '<div class="zw-hist-empty">暂无历史命盘，点击「定盘重排」起盘后自动入库。</div>') +
        '</div>';
    }

    var astrolabeHtml = '';
    if (palaces.length && ziweiUi.viewMode === 'wheel') {
      var folioInfo = computeZiweiFolioData(chart, palaces, byBranch, patterns, selBranch);
      astrolabeHtml =
        '<div class="zw-arc-hero">' +
        '  <div class="zw-left-folio" id="zwLeftFolio">' + renderZiweiFolioInner(folioInfo) + '</div>' +
        '  <div class="zw-dial-rail" id="zwDialRail" title="上下拖动或滚轮转动十二宫">' +
        '    <canvas class="zw-dial-canvas" id="zwDialCanvas"></canvas>' +
        '    <div class="zw-dial-palace-hits" id="zwDialHits"></div>' +
        '    <div class="zw-dial-tip">↕ 拨转十二宫</div>' +
        '  </div>' +
        '</div>';
    } else if (palaces.length) {
      // 可选：古制四边十二宫（补全宫干支、主辅煞星、身宫与大限岁数）
      var cellsHtml = palaces.map(function (p) {
        var pos = ZIWEI_GRID_POS[p.branch] || [1, 1];
        var isSel = selPalace && p.branch === selPalace.branch;
        var isSanfang = !!sanfangSet[p.branch];
        var stemStr = typeof p.stem === 'number' ? (STEM_NAMES[p.stem] || '') : (p.stem || '');
        var pMajors = (p.stars || []).filter(function (s) { return s.type === 'major'; });
        var pOthers = (p.stars || []).filter(function (s) { return s.type !== 'major'; }).slice(0, 3);
        var ageStr = (Array.isArray(p.daXianAge) && p.daXianAge.length === 2) ? (p.daXianAge[0] + '~' + p.daXianAge[1]) : '';
        return (
          '<button class="zw-palace ' + (isSanfang ? 'is-sanfang ' : '') + (isSel ? 'is-selected ' : '') + (p.isCurrentDaXian ? 'is-cur-dx' : '') + '" ' +
          'data-zw-branch="' + p.branch + '" style="grid-column:' + pos[0] + ';grid-row:' + pos[1] + ';">' +
          '  <div class="zw-palace-top"><span class="zw-palace-name">' + escHtml(p.name) + (p.isShenGong ? '<em class="zw-shen-tag">身</em>' : '') + '</span><span>' + escHtml(stemStr + (BRANCH_NAMES[p.branch] || '')) + '</span></div>' +
          '  <div class="zw-palace-stars">' +
          (pMajors.length
            ? pMajors.map(function (s) {
                return '<span class="zw-star--major">' + escHtml(s.name + (s.brightnessRaw || '')) + (s.siHua ? '<em class="zw-sihua">' + escHtml(s.siHua) + '</em>' : '') + '</span>';
              }).join('')
            : '<span style="opacity:0.55;">借对宫</span>') +
          pOthers.map(function (s) {
            return '<span class="' + (s.type === 'sha' ? 'zw-star--sha' : 'zw-star--minor') + '">' + escHtml(s.name) + (s.siHua ? '<em class="zw-sihua">' + escHtml(s.siHua) + '</em>' : '') + '</span>';
          }).join('') +
          '  </div>' +
          (ageStr ? '<div class="zw-palace-age">' + escHtml(ageStr) + '岁</div>' : '') +
          '</button>'
        );
      }).join('');

      var fp = (chart && chart.lunarInfo && Array.isArray(chart.lunarInfo.fourPillars)) ? chart.lunarInfo.fourPillars.join(' · ') : '';
      var centerAltarHtml =
        '<div class="zw-center-altar">' +
        '  <div style="font-family:var(--ws-font-brush);font-size:21px;color:var(--ws-cinnabar);">' + escHtml((chart && chart.wuxingJuName) || '紫微古盘') + '</div>' +
        (fp ? '<div style="font-size:11px;color:var(--ws-ink-mid);letter-spacing:0.06em;">' + escHtml(fp) + '</div>' : '') +
        (chart && (chart.mingZhu || chart.shenZhu) ? '<div style="font-size:10.5px;color:var(--ws-ink-muted);">命主 ' + escHtml(chart.mingZhu || '-') + ' · 身主 ' + escHtml(chart.shenZhu || '-') + '</div>' : '') +
        (patterns.length ? '<div style="font-size:11px;color:var(--ws-qimen);margin-top:2px;">' + patterns.slice(0, 2).map(function (pt) { return escHtml(pt.name); }).join(' · ') + '</div>' : '') +
        '</div>';

      astrolabeHtml = '<div class="zw-classic-grid">' + cellsHtml + centerAltarHtml + '</div>';
    } else {
      astrolabeHtml =
        '<div class="zw-empty-chart">' +
        (ziweiUi.loadingChart ? '<span class="ws-ink-loading"><span class="ws-ink-dot"></span>正在合榫排演紫微十二宫…</span>' : '轻触 3D 罗盘各层调校生辰后，点「定盘重排」落榫起盘。') +
        '</div>';
    }


    var interpretHtml =
      '<div class="zw-interpret-folio zw-interpret-folio--sheet">' +
      '  <div class="zw-section-kicker">' +
      '    <span class="zw-section-title">★ 专题论命 · 朱笔批注</span>' +
      '    <span class="ws-badge">' + escHtml(ziweiUi.interpretMeta || '13 专题 · 流年') + '</span>' +
      '  </div>' +
      '  <div class="zw-topic-pills">' +
      ZIWEI_TOPICS.slice(0, 7).map(function (t) {
        return '<button class="ws-pill-btn ' + (ziweiUi.topic === t.id ? 'is-active' : '') + '" data-zw-topic-pill="' + t.id + '">' + t.label + '</button>';
      }).join('') +
      '  </div>' +
      '  <div class="zw-ask-row">' +
      '    <select class="ws-input" id="zwTopic" style="width:auto;min-width:92px;padding:6px 8px;font-size:12px;">' + ZIWEI_TOPICS.map(function (t) { return '<option value="' + t.id + '"' + (ziweiUi.topic === t.id ? ' selected' : '') + '>' + t.label + '</option>'; }).join('') + '</select>' +
      '    <input class="ws-input" id="zwTargetYear" type="number" min="1900" max="2100" value="' + ziweiUi.targetYear + '" title="流年年份" style="width:74px;padding:6px 8px;font-size:12px;" />' +
      '    <input class="ws-input" id="zwQuestion" style="flex:1;padding:6px 9px;font-size:12px;" placeholder="追问流年或抉择…" value="' + escHtml(ziweiUi.question) + '" />' +
      '  </div>' +
      '  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '    <button class="ws-primary-btn ws-primary-btn--qimen" id="btnRunZwInterpret" style="flex:1;" ' + (ziweiUi.loadingInterpret || !chart ? 'disabled' : '') + '>' + (ziweiUi.loadingInterpret ? '研墨论命中…' : '展开深度论命') + '</button>' +
      (chart ? '<button class="ws-primary-btn ws-primary-btn--mao" id="btnBridgeToGuide">送入右掌定策 →</button>' : '') +
      '  </div>' +
      '  <div class="zw-readout-shell">' +
      '    <div class="zw-readout-bar">' +
      '      <span class="zw-readout-label">论命批注卷（可滚动 · 双击放大全屏）</span>' +
      '      <span class="zw-readout-tools">' +
      (ziweiUi.interpretText ? '<span class="zw-readout-count">' + ziweiUi.interpretText.length + ' 字</span>' : '') +
      (ziweiUi.interpretText ? '<button type="button" class="zw-fs-btn" id="btnZwFullscreen" title="全屏放大阅读">⛶ 全屏</button>' : '') +
      '      </span>' +
      '    </div>' +
      '    <div class="zw-scroll-readout zw-scroll-readout--full" id="zwInterpretBox" title="双击放大至全屏阅读">' +
      (ziweiUi.loadingInterpret
        ? '<span class="ws-ink-loading"><span class="ws-ink-dot"></span>正在结合十二宫四化与流年研墨论命…</span>'
        : ziweiUi.interpretText
          ? formatRichProse(ziweiUi.interpretText)
          : '<p class="zw-prose-p" style="color:var(--ws-ink-muted);">在 3D 罗盘最外环或上方拨弧切换十二宫，选定专题后点「展开深度论命」，即可落纸完整朱批。</p>') +
      '    </div>' +
      '  </div>' +
      (ziweiUi.promptPreview ? '<div class="ws-prompt-preview">【解读依据 · /api/chart/prompt】\n' + escHtml(ziweiUi.promptPreview) + '</div>' : '') +
      (chart ? '<div style="margin-top:8px;"><button class="ws-ghost-btn" id="btnPreviewPrompt">' + (ziweiUi.loadingPrompt ? '加载依据…' : (ziweiUi.promptPreview ? '收起命盘依据' : '查看命盘依据')) + '</button></div>' : '') +
      '</div>';

    var readingSheetHtml =
      '<aside class="zw-reading-sheet' + (ziweiUi.readingOpen ? ' is-open' : '') + (ziweiUi.readingWide ? ' is-wide' : '') + '" id="zwReadingSheet" aria-label="紫微命盘与专题论命长卷">' +
      '  <div class="zw-sheet-handle" id="zwSheetHandle" aria-hidden="true"><span></span></div>' +
      '  <div class="zw-sheet-header">' +
      '    <div class="zw-sheet-title-wrap">' +
      '      <span class="zw-sheet-eyebrow">一卷慢读 · 紫微经折</span>' +
      '      <strong class="zw-sheet-title" id="zwSheetMetaTitle">' + escHtml((f.name || '演示盘') + ' · ' + heroTitle) + '</strong>' +
      '      <span class="zw-sheet-sub" id="zwSheetMetaSub">' + escHtml(initReadout.birthSummary) + '</span>' +
      '    </div>' +
      '    <div class="zw-sheet-tools">' +
      '      <button class="ws-ghost-btn" id="btnToggleZwMode">' + (ziweiUi.viewMode === 'wheel' ? '切古盘' : '切拨弧') + '</button>' +
      '      <button class="ws-ghost-btn" id="btnToggleZwWide" title="切换全卷宽屏精读">' + (ziweiUi.readingWide ? '还原' : '全卷精读') + '</button>' +
      '      <button class="zw-sheet-close-btn" id="btnCloseZwReading" aria-label="收起命盘长卷">收卷 ✕</button>' +
      '    </div>' +
      '  </div>' +
      (ziweiUi.error ? '<div class="ws-error-bar" style="margin:0 18px 8px;"><div><strong>后端提示：</strong>' + escHtml(ziweiUi.error) + '</div></div>' : '') +
      '  <div class="zw-sheet-body" id="zwSheetBody">' +
      '    <div class="zw-sheet-grid">' +
      '      <div class="zw-sheet-col-chart">' + astrolabeHtml + '</div>' +
      '      <div class="zw-sheet-col-interpret">' + interpretHtml + '</div>' +
      '    </div>' +
      '  </div>' +
      '</aside>';

    destroyZiweiAstrolabe();

    qimenMount.innerHTML =
      '<div class="zw-cinema-stage' + (ziweiUi.readingOpen ? ' is-reading-open' : '') + (ziweiUi.readingWide ? ' is-reading-wide' : '') + '" id="zwCinemaStage">' +
      '  <canvas class="zw-cinema-canvas" id="zwAstrolabe3dCanvas" aria-label="全屏 3D 十六环浑天紫微机关罗盘"></canvas>' +
      '  <svg class="zw-leader-svg" id="zwLeaderSvg" aria-hidden="true"></svg>' +
      '  <div class="zw-hero-editorial">' +
      '    <div class="zw-hero-eyebrow">羅經紫微 · 十六環渾天</div>' +
      '    <h2 class="zw-hero-title">' + escHtml(heroTitle) + '</h2>' +
      '    <div class="zw-hero-sub" id="zwHeroSub">' + escHtml(heroSubtitle) + '</div>' +
      '    <button class="zw-hero-readout" id="zwMechReadout" title="轻触原位调校生辰盘层">' + escHtml(initReadout.full) + '</button>' +
      '    <div class="zw-hero-meta-row">' +
      '      <span class="zw-hero-hint">点盘层原位调校 · 拆层可直拨旋榫</span>' +
      '      <button class="zw-hero-mini-btn" id="btnToggleZwHist">档案(' + ziweiUi.history.length + ')</button>' +
      '    </div>' +
      historyPopupHtml +
      '  </div>' +
      '  <div class="zw-hero-hud-tr">' +
      '    <div class="zw-preset-bar" role="tablist" aria-label="3D 罗盘视角">' +
      '      <button class="zw-preset-btn' + (preset === 'armillary' ? ' is-active' : '') + '" data-zw-preset="armillary">浑天</button>' +
      '      <button class="zw-preset-btn' + (preset === 'exploded' ? ' is-active' : '') + '" data-zw-preset="exploded">拆层</button>' +
      '      <button class="zw-preset-btn' + (preset === 'topdown' ? ' is-active' : '') + '" data-zw-preset="topdown">俯瞰</button>' +
      '    </div>' +
      '    <label class="zw-explode-slider" title="调节五层立体拆解间距">' +
      '      <span>拆层</span>' +
      '      <input type="range" id="zwExplodeRange" min="0" max="100" value="' + (preset === 'exploded' ? 100 : (preset === 'topdown' ? 0 : 14)) + '" />' +
      '    </label>' +
      '  </div>' +
      '  <div class="zw-hero-callouts" id="zwHeroCallouts">' +
      '    <button class="zw-callout" data-zw-callout="gender"><span class="zw-callout-idx">壹 · 太极乾坤</span><strong data-zw-val="gender">' + escHtml(initReadout.gender) + '</strong></button>' +
      '    <button class="zw-callout" data-zw-callout="hour"><span class="zw-callout-idx">贰 · 十二时辰</span><strong data-zw-val="hour">' + escHtml(initReadout.hour) + '</strong></button>' +
      '    <button class="zw-callout" data-zw-callout="day"><span class="zw-callout-idx">叁 · 晦朔日轮</span><strong data-zw-val="day">' + escHtml(initReadout.day) + '</strong></button>' +
      '    <button class="zw-callout" data-zw-callout="month"><span class="zw-callout-idx">肆 · 十二月令</span><strong data-zw-val="month">' + escHtml(initReadout.month) + '</strong></button>' +
      '    <button class="zw-callout" data-zw-callout="city"><span class="zw-callout-idx">伍 · 岁次经度</span><strong data-zw-val="city">' + escHtml(initReadout.yearCity) + '</strong></button>' +
      '  </div>' +
      '  <div class="zw-inline-tuner" id="zwInlineTuner" hidden></div>' +
      '  <div class="zw-stage-bottom-hud" id="zwStageBottomHud">' +
      '    <div class="zw-mobile-ring-pills" id="zwMobileRingPills" aria-label="点选 3D 盘层原位调校">' +
      '      <button class="zw-ring-pill" data-zw-pill="gender"><span>乾坤</span><strong data-zw-val="gender">' + escHtml(initReadout.gender) + '</strong></button>' +
      '      <button class="zw-ring-pill" data-zw-pill="hour"><span>时</span><strong data-zw-val="hour">' + escHtml(initReadout.hour.slice(0, 2)) + '</strong></button>' +
      '      <button class="zw-ring-pill" data-zw-pill="day"><span>日</span><strong data-zw-val="day">' + escHtml(initReadout.day) + '</strong></button>' +
      '      <button class="zw-ring-pill" data-zw-pill="month"><span>月</span><strong data-zw-val="month">' + escHtml(initReadout.month) + '</strong></button>' +
      '      <button class="zw-ring-pill" data-zw-pill="city"><span>岁经</span><strong data-zw-val="city">' + escHtml(f.city || '北京') + '</strong></button>' +
      '    </div>' +
      '    <div class="zw-float-seals">' +
      '      <button class="zw-seal-action zw-seal-action--run" id="btnRunZiwei" ' + (ziweiUi.loadingChart ? 'disabled' : '') + '>' + (ziweiUi.loadingChart ? '合盘中…' : '定盘重排') + '</button>' +
      '      <button class="zw-seal-action zw-seal-action--read" id="btnOpenZwReading" title="展开十二宫命盘与专题论命长卷">' +
      '        <span class="zw-seal-glyph">卷</span><span>展卷观命</span>' +
      '      </button>' +
      '    </div>' +
      '  </div>' +
      readingSheetHtml +
      '</div>';

    // ==================== 绑定全屏 3D 罗盘与融合交互 ====================
    var stageEl = document.getElementById('zwCinemaStage');
    var astrolabeCanvas = document.getElementById('zwAstrolabe3dCanvas');
    var leaderSvg = document.getElementById('zwLeaderSvg');
    var calloutsWrap = document.getElementById('zwHeroCallouts');
    var mobilePillsWrap = document.getElementById('zwMobileRingPills');
    var tunerEl = document.getElementById('zwInlineTuner');
    var explodeRange = document.getElementById('zwExplodeRange');
    var readingSheetEl = document.getElementById('zwReadingSheet');
    var mechLastSound = 0;

    function isCompactViewport() {
      return window.innerWidth < 900 || document.body.getAttribute('data-viewport') === 'mobile';
    }

    function applyCameraShiftForReading() {
      if (!ziweiAstrolabeCtrl) return;
      if (ziweiUi.readingOpen) {
        if (isCompactViewport()) {
          ziweiAstrolabeCtrl.setFocusShift(0, 0.34, 0.68);
        } else {
          ziweiAstrolabeCtrl.setFocusShift(ziweiUi.readingWide ? -0.36 : -0.26, 0, ziweiUi.readingWide ? 0.78 : 0.88);
        }
      } else {
        ziweiAstrolabeCtrl.setFocusShift(0, 0, 1.0);
      }
    }

    function refreshAllReadouts(ringKey, withAudio) {
      var rd = formatMechReadout(ziweiUi.form);
      var readoutEl = document.getElementById('zwMechReadout');
      if (readoutEl) readoutEl.textContent = rd.full;
      var sheetTitle = document.getElementById('zwSheetMetaTitle');
      if (sheetTitle) sheetTitle.textContent = (ziweiUi.form.name || '演示盘') + ' · ' + heroTitle;
      var sheetSub = document.getElementById('zwSheetMetaSub');
      if (sheetSub) sheetSub.textContent = rd.birthSummary;

      var mapVal = { gender: rd.gender, hour: rd.hour, day: rd.day, month: rd.month, city: rd.yearCity };
      var mobileVal = { gender: rd.gender, hour: rd.hour.slice(0, 2), day: rd.day, month: rd.month, city: ziweiUi.form.city || '北京' };
      if (calloutsWrap) {
        for (var k in mapVal) {
          var ve = calloutsWrap.querySelector('[data-zw-val="' + k + '"]');
          if (ve) ve.textContent = mapVal[k];
        }
      }
      if (mobilePillsWrap) {
        for (var mk in mobileVal) {
          var mve = mobilePillsWrap.querySelector('[data-zw-val="' + mk + '"]');
          if (mve) mve.textContent = mobileVal[mk];
        }
      }
      if (ziweiAstrolabeCtrl) {
        ziweiAstrolabeCtrl.updateValues(ziweiUi.form, ringKey);
      }
      if (withAudio && Sound) {
        var nowMs = performance.now();
        if (nowMs - mechLastSound > 75) {
          mechLastSound = nowMs;
          Sound.woodenRatchet(ringKey === 'gender' ? 1.45 : 1.08);
        }
      }
    }

    function highlightRingButtons(layerKey) {
      if (calloutsWrap) {
        var cs = calloutsWrap.querySelectorAll('[data-zw-callout]');
        for (var ci = 0; ci < cs.length; ci++) {
          cs[ci].classList.toggle('is-active', cs[ci].getAttribute('data-zw-callout') === layerKey);
        }
      }
      if (mobilePillsWrap) {
        var ps = mobilePillsWrap.querySelectorAll('[data-zw-pill]');
        for (var pi2 = 0; pi2 < ps.length; pi2++) {
          ps[pi2].classList.toggle('is-active', ps[pi2].getAttribute('data-zw-pill') === layerKey);
        }
      }
    }

    function stepLayerValue(layerKey, delta) {
      var fm = ziweiUi.form;
      if (layerKey === 'gender') {
        fm.gender = fm.gender === 'female' ? 'male' : 'female';
      } else if (layerKey === 'hour') {
        fm.clockHour = ((parseInt(fm.clockHour, 10) || 0) + delta * 2 + 24) % 24;
      } else if (layerKey === 'day') {
        var d = (parseInt(fm.day, 10) || 15) + delta;
        if (d < 1) d = 31;
        if (d > 31) d = 1;
        fm.day = d;
      } else if (layerKey === 'month') {
        var m = (parseInt(fm.month, 10) || 6) + delta;
        if (m < 1) m = 12;
        if (m > 12) m = 1;
        fm.month = m;
      } else if (layerKey === 'city') {
        fm.year = Math.max(1900, Math.min(2100, (parseInt(fm.year, 10) || 2002) + delta));
      }
      refreshAllReadouts(layerKey, true);
      if (ziweiUi.activeTuner === layerKey) {
        openInlineTuner(layerKey, true);
      }
    }

    function openInlineTuner(layerKey, silent) {
      if (!tunerEl) return;
      if (!layerKey || !TUNER_META[layerKey]) {
        ziweiUi.activeTuner = null;
        tunerEl.hidden = true;
        tunerEl.innerHTML = '';
        highlightRingButtons(null);
        if (ziweiAstrolabeCtrl) ziweiAstrolabeCtrl.focusRing(null);
        return;
      }
      ziweiUi.activeTuner = layerKey;
      highlightRingButtons(layerKey);
      if (!silent && Sound) Sound.softTap();
      if (ziweiAstrolabeCtrl) ziweiAstrolabeCtrl.focusRing(layerKey);

      var fm = ziweiUi.form;
      var meta = TUNER_META[layerKey];
      var idxPos = TUNER_ORDER.indexOf(layerKey);
      var prevKey = TUNER_ORDER[(idxPos + TUNER_ORDER.length - 1) % TUNER_ORDER.length];
      var nextKey = TUNER_ORDER[(idxPos + 1) % TUNER_ORDER.length];
      var bodyHtml = '';

      if (layerKey === 'gender') {
        bodyHtml =
          '<div class="zw-tuner-seg">' +
          '  <button class="zw-tuner-opt' + (fm.gender === 'male' ? ' is-active' : '') + '" data-tuner-gender="male">乾造 · 男</button>' +
          '  <button class="zw-tuner-opt' + (fm.gender === 'female' ? ' is-active' : '') + '" data-tuner-gender="female">坤造 · 女</button>' +
          '</div>' +
          '<label class="zw-tuner-row"><span>命主题签</span><input id="zwTunerName" type="text" maxlength="16" placeholder="姓名或别号" value="' + escHtml(fm.name) + '" /></label>';
      } else if (layerKey === 'hour') {
        var curBranch = Math.floor(((fm.clockHour + 1) % 24) / 2) % 12;
        bodyHtml =
          '<div class="zw-tuner-grid zw-tuner-grid--6">' +
          ZW_BRANCHES.map(function (br, bi) {
            var repH = bi === 0 ? 0 : bi * 2 - 1;
            return '<button class="zw-tuner-chip' + (bi === curBranch ? ' is-active' : '') + '" data-tuner-hour="' + repH + '">' + br + '时</button>';
          }).join('') +
          '</div>' +
          '<div class="zw-tuner-inline-nums">' +
          '  <label><span>时</span><input id="zwTunerHour" type="number" min="0" max="23" value="' + fm.clockHour + '" /></label>' +
          '  <label><span>分</span><input id="zwTunerMin" type="number" min="0" max="59" value="' + fm.clockMinute + '" /></label>' +
          '</div>';
      } else if (layerKey === 'day') {
        bodyHtml =
          '<div class="zw-tuner-stepper">' +
          '  <button class="zw-step-btn" data-tuner-step="-1">−</button>' +
          '  <input id="zwTunerDay" class="zw-step-input" type="number" min="1" max="31" value="' + fm.day + '" />' +
          '  <button class="zw-step-btn" data-tuner-step="1">+</button>' +
          '</div>' +
          '<div class="zw-tuner-grid zw-tuner-grid--7">' +
          [1, 5, 10, 15, 20, 25, 30].map(function (dv) {
            return '<button class="zw-tuner-chip' + (fm.day === dv ? ' is-active' : '') + '" data-tuner-day="' + dv + '">' + dv + '日</button>';
          }).join('') +
          '</div>';
      } else if (layerKey === 'month') {
        bodyHtml =
          '<div class="zw-tuner-grid zw-tuner-grid--6">' +
          ZW_MONTH_ZH.map(function (mz, mi) {
            return '<button class="zw-tuner-chip' + (fm.month === (mi + 1) ? ' is-active' : '') + '" data-tuner-month="' + (mi + 1) + '">' + mz + '月</button>';
          }).join('') +
          '</div>';
      } else if (layerKey === 'city') {
        bodyHtml =
          '<div class="zw-tuner-stepper">' +
          '  <button class="zw-step-btn" data-tuner-step="-1">−</button>' +
          '  <input id="zwTunerYear" class="zw-step-input" type="number" min="1900" max="2100" value="' + fm.year + '" />' +
          '  <button class="zw-step-btn" data-tuner-step="1">+</button>' +
          '</div>' +
          '<div class="zw-tuner-grid zw-tuner-grid--4">' +
          ZIWEI_CITIES.map(function (c) {
            return '<button class="zw-tuner-chip' + (fm.city === c.name ? ' is-active' : '') + '" data-tuner-city="' + escHtml(c.name) + '">' + escHtml(c.name) + '</button>';
          }).join('') +
          '</div>';
      }

      tunerEl.innerHTML =
        '<div class="zw-tuner-head">' +
        '  <span class="zw-tuner-badge">' + meta.idx + '</span>' +
        '  <strong class="zw-tuner-title">' + meta.title + '</strong>' +
        '  <div class="zw-tuner-nav">' +
        '    <button class="zw-tuner-nav-btn" data-tuner-jump="' + prevKey + '" title="上一层">‹</button>' +
        '    <button class="zw-tuner-nav-btn" data-tuner-jump="' + nextKey + '" title="下一层">›</button>' +
        '    <button class="zw-tuner-close" id="btnCloseZwTuner" aria-label="收起调校">✕</button>' +
        '  </div>' +
        '</div>' +
        '<div class="zw-tuner-body">' + bodyHtml + '</div>' +
        '<div class="zw-tuner-foot">' +
        '  <span class="zw-tuner-tip">亦可直接左右拖转此层 3D 盘面</span>' +
        '  <button class="zw-tuner-apply" id="btnTunerApply">落榫定盘</button>' +
        '</div>';
      tunerEl.hidden = false;

      // 绑定浮标内部控件事件
      var closeBtn = document.getElementById('btnCloseZwTuner');
      if (closeBtn) closeBtn.addEventListener('click', function () { openInlineTuner(null); });

      var applyBtn = document.getElementById('btnTunerApply');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          openInlineTuner(null);
          triggerZiweiRun();
        });
      }

      var jumps = tunerEl.querySelectorAll('[data-tuner-jump]');
      for (var j = 0; j < jumps.length; j++) {
        jumps[j].addEventListener('click', function () {
          openInlineTuner(this.getAttribute('data-tuner-jump'));
        });
      }

      var gBtns = tunerEl.querySelectorAll('[data-tuner-gender]');
      for (var gi = 0; gi < gBtns.length; gi++) {
        gBtns[gi].addEventListener('click', function () {
          ziweiUi.form.gender = this.getAttribute('data-tuner-gender');
          refreshAllReadouts('gender', true);
          openInlineTuner('gender', true);
        });
      }
      var nameIn = document.getElementById('zwTunerName');
      if (nameIn) {
        nameIn.addEventListener('input', function () {
          ziweiUi.form.name = this.value;
          refreshAllReadouts('gender', false);
        });
      }

      var hBtns = tunerEl.querySelectorAll('[data-tuner-hour]');
      for (var hi2 = 0; hi2 < hBtns.length; hi2++) {
        hBtns[hi2].addEventListener('click', function () {
          ziweiUi.form.clockHour = parseInt(this.getAttribute('data-tuner-hour'), 10);
          refreshAllReadouts('hour', true);
          openInlineTuner('hour', true);
        });
      }
      var hIn = document.getElementById('zwTunerHour');
      if (hIn) {
        hIn.addEventListener('input', function () {
          ziweiUi.form.clockHour = Math.max(0, Math.min(23, parseInt(this.value, 10) || 0));
          refreshAllReadouts('hour', true);
        });
      }
      var minIn = document.getElementById('zwTunerMin');
      if (minIn) {
        minIn.addEventListener('input', function () {
          ziweiUi.form.clockMinute = Math.max(0, Math.min(59, parseInt(this.value, 10) || 0));
          refreshAllReadouts('hour', true);
        });
      }

      var stepBtns = tunerEl.querySelectorAll('[data-tuner-step]');
      for (var si = 0; si < stepBtns.length; si++) {
        stepBtns[si].addEventListener('click', function () {
          stepLayerValue(layerKey, parseInt(this.getAttribute('data-tuner-step'), 10));
        });
      }

      var dIn = document.getElementById('zwTunerDay');
      if (dIn) {
        dIn.addEventListener('input', function () {
          ziweiUi.form.day = Math.max(1, Math.min(31, parseInt(this.value, 10) || 1));
          refreshAllReadouts('day', true);
        });
      }
      var dBtns = tunerEl.querySelectorAll('[data-tuner-day]');
      for (var di2 = 0; di2 < dBtns.length; di2++) {
        dBtns[di2].addEventListener('click', function () {
          ziweiUi.form.day = parseInt(this.getAttribute('data-tuner-day'), 10);
          refreshAllReadouts('day', true);
          openInlineTuner('day', true);
        });
      }

      var mBtns = tunerEl.querySelectorAll('[data-tuner-month]');
      for (var mi2 = 0; mi2 < mBtns.length; mi2++) {
        mBtns[mi2].addEventListener('click', function () {
          ziweiUi.form.month = parseInt(this.getAttribute('data-tuner-month'), 10);
          refreshAllReadouts('month', true);
          openInlineTuner('month', true);
        });
      }

      var yIn = document.getElementById('zwTunerYear');
      if (yIn) {
        yIn.addEventListener('input', function () {
          var v = parseInt(this.value, 10);
          if (v >= 1900 && v <= 2100) {
            ziweiUi.form.year = v;
            refreshAllReadouts('city', true);
          }
        });
      }
      var cBtns = tunerEl.querySelectorAll('[data-tuner-city]');
      for (var ci2 = 0; ci2 < cBtns.length; ci2++) {
        cBtns[ci2].addEventListener('click', function () {
          var cName = this.getAttribute('data-tuner-city');
          var match = ZIWEI_CITIES.filter(function (c) { return c.name === cName; })[0];
          ziweiUi.form.city = cName;
          if (match) ziweiUi.form.longitude = match.lng;
          refreshAllReadouts('city', true);
          openInlineTuner('city', true);
        });
      }
    }

    function setReadingOpen(open) {
      ziweiUi.readingOpen = !!open;
      if (viewQimen) viewQimen.classList.toggle('is-ziwei-reading', qimenUi.tab === 'ziwei' && ziweiUi.readingOpen);
      if (stageEl) stageEl.classList.toggle('is-reading-open', ziweiUi.readingOpen);
      if (readingSheetEl) readingSheetEl.classList.toggle('is-open', ziweiUi.readingOpen);
      if (ziweiUi.readingOpen) {
        openInlineTuner(null);
      }
      applyCameraShiftForReading();
    }

    function triggerZiweiRun() {
      var cityObj = ZIWEI_CITIES.filter(function (c) { return c.name === ziweiUi.form.city; })[0] || ZIWEI_CITIES[0];
      ziweiUi.form.name = (ziweiUi.form.name || '').trim() || '演示盘';
      ziweiUi.form.longitude = cityObj.lng;
      if (Sound && Sound.chartSettle) Sound.chartSettle();
      if (ziweiAstrolabeCtrl) {
        ziweiAstrolabeCtrl.triggerLockAll(function () {
          runZiweiChart(true);
        });
      } else {
        runZiweiChart(true);
      }
    }

    function updateLeaderLines(anchors, explodeVal) {
      if (!leaderSvg || !calloutsWrap || !stageEl) return;
      if (stageEl.clientWidth < 900 || ziweiUi.readingOpen) {
        leaderSvg.innerHTML = '';
        return;
      }
      var heroRect = stageEl.getBoundingClientRect();
      var svgW = heroRect.width || 1;
      var svgH = heroRect.height || 1;
      leaderSvg.setAttribute('viewBox', '0 0 ' + svgW + ' ' + svgH);

      var btns = calloutsWrap.querySelectorAll('[data-zw-callout]');
      var lines = '';
      var op = (0.30 + explodeVal * 0.62).toFixed(2);
      for (var i = 0; i < btns.length; i++) {
        var key = btns[i].getAttribute('data-zw-callout');
        var pt = anchors[key];
        if (!pt) continue;
        var bRect = btns[i].getBoundingClientRect();
        var tx = bRect.left - heroRect.left - 8;
        var ty = bRect.top - heroRect.top + bRect.height / 2;
        var midX = pt.x + (tx - pt.x) * 0.48;
        var isAct = btns[i].classList.contains('is-active');
        lines +=
          '<polyline class="zw-leader-line' + (isAct ? ' is-active' : '') + '" style="opacity:' + (isAct ? '0.98' : op) + '" points="' +
          pt.x.toFixed(1) + ',' + pt.y.toFixed(1) + ' ' +
          midX.toFixed(1) + ',' + ty.toFixed(1) + ' ' +
          tx.toFixed(1) + ',' + ty.toFixed(1) + '" />' +
          '<circle class="zw-leader-dot' + (isAct ? ' is-active' : '') + '" cx="' + pt.x.toFixed(1) + '" cy="' + pt.y.toFixed(1) + '" r="' + (isAct ? '3.5' : '2.2') + '" />';
      }
      leaderSvg.innerHTML = lines;
    }

    if (astrolabeCanvas && ZQK.ZiweiAstrolabe3D && typeof ZQK.ZiweiAstrolabe3D.mount === 'function') {
      ziweiAstrolabeCtrl = ZQK.ZiweiAstrolabe3D.mount(astrolabeCanvas, {
        theme: State.data.colorMode === 'day' ? 'day' : 'night',
        cities: ZIWEI_CITIES,
        values: f,
        palaces: palaces,
        selectedBranch: selBranch,
        preset: preset,
        onProjectAnchors: updateLeaderLines,
        onExplodeChange: function (val) {
          if (explodeRange) explodeRange.value = String(Math.round(val * 100));
        },
        onLayerSelect: function (layerKey) {
          if (ziweiUi.readingOpen) return;
          openInlineTuner(layerKey);
        },
        onLayerScrub: function (layerKey, deltaSteps) {
          stepLayerValue(layerKey, deltaSteps);
        },
        onPalaceSelect: function (branchIdx) {
          if (!palaces.length) return;
          if (Sound) Sound.woodenRatchet(1.25);
          ziweiUi.selectedBranch = branchIdx;
          if (ziweiAstrolabeCtrl) ziweiAstrolabeCtrl.setPalaces(palaces, branchIdx);
          var pObj = byBranch[branchIdx];
          var subEl = document.getElementById('zwHeroSub');
          if (subEl && pObj) {
            subEl.textContent = (ziweiUi.form.name || '演示盘') + ' · 十六环浑天 · ' + pObj.name + '当值';
          }
          var leftFolio = document.getElementById('zwLeftFolio');
          if (leftFolio) {
            leftFolio.innerHTML = renderZiweiFolioInner(computeZiweiFolioData(chart, palaces, byBranch, patterns, branchIdx));
          }
        }
      });
      applyCameraShiftForReading();
      if (ziweiUi.activeTuner && !ziweiUi.readingOpen) {
        openInlineTuner(ziweiUi.activeTuner, true);
      }
    }

    // 三态视角切换
    var presetBtns = qimenMount.querySelectorAll('[data-zw-preset]');
    for (var pr = 0; pr < presetBtns.length; pr++) {
      presetBtns[pr].addEventListener('click', function () {
        var pName = this.getAttribute('data-zw-preset');
        ziweiUi.astrolabePreset = pName;
        if (Sound) Sound.paperFlip();
        for (var k = 0; k < presetBtns.length; k++) {
          presetBtns[k].classList.toggle('is-active', presetBtns[k] === this);
        }
        if (ziweiAstrolabeCtrl) ziweiAstrolabeCtrl.setPreset(pName);
        if (explodeRange) {
          explodeRange.value = pName === 'exploded' ? '100' : (pName === 'topdown' ? '0' : '14');
        }
      });
    }

    if (explodeRange) {
      explodeRange.addEventListener('input', function () {
        var v = parseInt(this.value, 10) / 100;
        if (ziweiAstrolabeCtrl) ziweiAstrolabeCtrl.setExplode(v);
      });
    }

    // 点击干支总览条、右侧五层标牌、手机五层微胶囊 → 原位打开调校浮标
    var readoutBtn = document.getElementById('zwMechReadout');
    if (readoutBtn) {
      readoutBtn.addEventListener('click', function () {
        openInlineTuner(ziweiUi.activeTuner || 'city');
      });
    }
    if (calloutsWrap) {
      var cBtns = calloutsWrap.querySelectorAll('[data-zw-callout]');
      for (var cb = 0; cb < cBtns.length; cb++) {
        cBtns[cb].addEventListener('click', function () {
          var ck = this.getAttribute('data-zw-callout');
          openInlineTuner(ziweiUi.activeTuner === ck ? null : ck);
        });
      }
    }
    if (mobilePillsWrap) {
      var mBtns = mobilePillsWrap.querySelectorAll('[data-zw-pill]');
      for (var mb = 0; mb < mBtns.length; mb++) {
        mBtns[mb].addEventListener('click', function () {
          var mk = this.getAttribute('data-zw-pill');
          openInlineTuner(ziweiUi.activeTuner === mk ? null : mk);
        });
      }
    }

    // 定盘重排 & 展卷观命抽屉控制
    var btnRunZw = document.getElementById('btnRunZiwei');
    if (btnRunZw) {
      btnRunZw.addEventListener('click', triggerZiweiRun);
    }

    var btnOpenReading = document.getElementById('btnOpenZwReading');
    if (btnOpenReading) {
      btnOpenReading.addEventListener('click', function () {
        if (Sound) Sound.paperFlip();
        setReadingOpen(!ziweiUi.readingOpen);
      });
    }
    var btnCloseReading = document.getElementById('btnCloseZwReading');
    if (btnCloseReading) {
      btnCloseReading.addEventListener('click', function () {
        if (Sound) Sound.softTap();
        setReadingOpen(false);
      });
    }
    var btnToggleWide = document.getElementById('btnToggleZwWide');
    if (btnToggleWide) {
      btnToggleWide.addEventListener('click', function () {
        if (Sound) Sound.softTap();
        ziweiUi.readingWide = !ziweiUi.readingWide;
        this.textContent = ziweiUi.readingWide ? '还原' : '全卷精读';
        if (stageEl) stageEl.classList.toggle('is-reading-wide', ziweiUi.readingWide);
        if (readingSheetEl) readingSheetEl.classList.toggle('is-wide', ziweiUi.readingWide);
        applyCameraShiftForReading();
      });
    }

    // 挂载抽屉内右缘拨弧十二宫
    var dialCanvas = document.getElementById('zwDialCanvas');
    var dialRail = document.getElementById('zwDialRail');
    var dialHits = document.getElementById('zwDialHits');
    if (dialCanvas && dialRail && dialHits && palaces.length) {
      mountZiweiThumbArc(dialRail, dialCanvas, dialHits, chart, palaces, byBranch, patterns, selBranch);
    } else if (ziweiDialCleanup) {
      ziweiDialCleanup();
      ziweiDialCleanup = null;
    }

    var btnToggleMode = document.getElementById('btnToggleZwMode');
    if (btnToggleMode) {
      btnToggleMode.addEventListener('click', function () {
        if (Sound) Sound.paperFlip();
        ziweiUi.viewMode = ziweiUi.viewMode === 'wheel' ? 'classic' : 'wheel';
        renderQimenWorkspace();
      });
    }

    var btnZwFs = document.getElementById('btnZwFullscreen');
    var zwBoxEl = document.getElementById('zwInterpretBox');
    var openZwFs = function () {
      if (!ziweiUi.interpretText) return;
      openFullscreenReader({
        title: '紫微深度论命 · 朱笔批注',
        badge: ziweiUi.interpretMeta || '专题论命',
        html: formatRichProse(ziweiUi.interpretText),
        theme: 'paper'
      });
    };
    if (btnZwFs) btnZwFs.addEventListener('click', openZwFs);
    if (zwBoxEl) zwBoxEl.addEventListener('dblclick', openZwFs);
    var btnToggleHist = document.getElementById('btnToggleZwHist');
    if (btnToggleHist) {
      btnToggleHist.addEventListener('click', function () {
        if (Sound) Sound.softTap();
        ziweiUi.drawerMode = ziweiUi.drawerMode === 'history' ? null : 'history';
        if (ziweiUi.drawerMode === 'history') loadZiweiHistory();
        renderQimenWorkspace();
      });
    }
    var btnCloseHist = document.getElementById('btnCloseZwHist');
    if (btnCloseHist) {
      btnCloseHist.addEventListener('click', function () {
        ziweiUi.drawerMode = null;
        renderQimenWorkspace();
      });
    }

    var zwCells = qimenMount.querySelectorAll('.zw-classic-grid [data-zw-branch]');
    for (var bi = 0; bi < zwCells.length; bi++) {
      zwCells[bi].addEventListener('click', function () {
        if (Sound) Sound.woodenRatchet(1.2);
        ziweiUi.selectedBranch = parseInt(this.getAttribute('data-zw-branch'), 10);
        if (ziweiAstrolabeCtrl) ziweiAstrolabeCtrl.setPalaces(palaces, ziweiUi.selectedBranch);
        renderQimenWorkspace();
      });
    }

    var topicPills = qimenMount.querySelectorAll('[data-zw-topic-pill]');
    for (var ti = 0; ti < topicPills.length; ti++) {
      topicPills[ti].addEventListener('click', function () {
        if (Sound) Sound.softTap();
        ziweiUi.topic = this.getAttribute('data-zw-topic-pill');
        renderQimenWorkspace();
      });
    }

    var histBtns = qimenMount.querySelectorAll('[data-zw-hist]');
    for (var hi = 0; hi < histBtns.length; hi++) {
      histBtns[hi].addEventListener('click', function () {
        ziweiUi.drawerMode = null;
        loadZiweiChartById(this.getAttribute('data-zw-hist'));
      });
    }

    var delBtns = qimenMount.querySelectorAll('[data-zw-del]');
    for (var di = 0; di < delBtns.length; di++) {
      delBtns[di].addEventListener('click', function () {
        removeZiweiChartById(this.getAttribute('data-zw-del'));
      });
    }

    var btnInterp = document.getElementById('btnRunZwInterpret');
    if (btnInterp) {
      btnInterp.addEventListener('click', function () {
        if (Sound) Sound.softTap();
        ziweiUi.topic = document.getElementById('zwTopic').value;
        ziweiUi.targetYear = parseInt(document.getElementById('zwTargetYear').value, 10) || new Date().getFullYear();
        ziweiUi.question = document.getElementById('zwQuestion').value;
        runZiweiInterpret();
      });
    }

    var btnPrompt = document.getElementById('btnPreviewPrompt');
    if (btnPrompt) {
      btnPrompt.addEventListener('click', function () {
        if (Sound) Sound.paperFlip();
        ziweiUi.topic = document.getElementById('zwTopic').value;
        ziweiUi.targetYear = parseInt(document.getElementById('zwTargetYear').value, 10) || new Date().getFullYear();
        ziweiUi.question = document.getElementById('zwQuestion').value;
        runZiweiPromptPreview();
      });
    }

    var btnBridge = document.getElementById('btnBridgeToGuide');
    if (btnBridge) {
      btnBridge.addEventListener('click', function () {
        if (Sound) Sound.cinnabarSeal();
        var mingP = palaces.filter(function (p) { return p.isMingGong; })[0];
        var mainStars = mingP && Array.isArray(mingP.stars)
          ? mingP.stars.filter(function (s) { return s.type === 'major'; }).map(function (s) { return s.name; }).slice(0, 6)
          : [];
        var patNames = patterns.map(function (pt) { return pt.name; }).slice(0, 8);
        var stmt = (ziweiUi.interpretText || '').trim() ||
          ('紫微命盘（' + (chart.wuxingJuName || '') + '，命宫' + (BRANCH_NAMES[chart.mingGongBranch] || '') + '，主星：' + (mainStars.join('、') || '空宫') + '，格局：' + (patNames.slice(0, 3).join('、') || '常规') + '）');
        var q = (ziweiUi.question || '').trim() || ('结合我的紫微命盘（' + (chart.wuxingJuName || '') + '），请给出本周最关键的行动方案');

        strategyUi.bridge = {
          label: '紫微命盘 · ' + (chart.wuxingJuName || '命盘假设'),
          branch: 'chart',
          topic: ziweiUi.topic || 'overview',
          statement: stmt.slice(0, 1180),
          chartId: ziweiUi.chartId || undefined,
          source: {
            endpoint: '/api/chart/interpret',
            chartHash: ziweiUi.lastChartHash || undefined,
            promptVersion: ziweiUi.lastPromptVersion || undefined,
            model: ziweiUi.lastModel || undefined
          },
          structuredHint: {
            mingGongBranch: typeof chart.mingGongBranch === 'number' ? chart.mingGongBranch : undefined,
            wuxingJuName: chart.wuxingJuName || undefined,
            mainStars: mainStars.length ? mainStars : undefined,
            patterns: patNames.length ? patNames : undefined
          }
        };
        strategyUi.tab = 'ask';
        strategyUi.customQuery = q;
        strategyUi.source = 'pending';
        switchView('strategy', 'right');
      });
    }
  }

  // ----- 六爻玄龟摇钱工作台 -----
  function updateLiuyaoPanelsInPlace() {
    var res = liuyaoUi.result;
    var btnBridgeLy = ZQK.LiuYaoFolio.update(liuyaoUi);
    if (btnBridgeLy && res) {
      btnBridgeLy.addEventListener('click', function () {
        if (Sound) Sound.cinnabarSeal();
        var q = (liuyaoUi.question || '').trim() || ('围绕所卜【' + res.title + '】，请帮我梳理当下主要矛盾与第一步行动');
        var seed = liuyaoUi.guideSeed;
        var liveStmt = (seed && seed.statement) || res.summary;
        var liveHex = (seed && seed.structuredHint && seed.structuredHint.hexagram) || res.title;
        openReadingGuide(q, {
          label: '六爻卦象 · ' + liveHex,
          branch: 'divine',
          statement: String(liveStmt || res.summary).slice(0, 1180),
          source: seed && seed.source,
          structuredHint: (seed && seed.structuredHint) || { hexagram: liveHex }
        });
      });
    }
  }

  function finishLiuyaoIfComplete() {
    if (liuyaoUi.yaos.length < 6) return;
    liuyaoUi.result = LiuYao.buildResult(liuyaoUi.yaos, liuyaoUi.question);
    liuyaoUi.autoRolling = false;
    if (Sound) {
      var hasMoving = liuyaoUi.yaos.some(function (y) { return y && (y.sum === 6 || y.sum === 9); });
      Sound.hexagramComplete(hasMoving);
    }
    var reqSeq = ++liuyaoUi.requestSeq;
    liuyaoUi.serverChart = null;
    liuyaoUi.aiText = '';
    liuyaoUi.aiError = '';
    liuyaoUi.guideSeed = null;
    liuyaoUi.fallbackReason = null;

    if (ApiClient && ApiClient.divineLiuyao && ApiClient.getConfig().mode === 'live') {
      liuyaoUi.loadingBackend = true;
      liuyaoUi.sourceLabel = 'server-divine 推演中…';
      updateLiuyaoPanelsInPlace();
      ApiClient.divineLiuyao({
        method: 'coin',
        question: liuyaoUi.question || '',
        yaos: liuyaoUi.yaos.map(function (y) { return y.sum; })
      }).then(function (r) {
        if (reqSeq !== liuyaoUi.requestSeq) return;
        liuyaoUi.loadingBackend = false;
        if (r && !r.fallback && r.title) {
          liuyaoUi.sourceLabel = r.model
            ? ('server-divine · ' + r.model)
            : (r.aiError ? 'server-divine · 装卦成功' : 'server-divine 实时后端');
          liuyaoUi.serverChart = r.chart || null;
          liuyaoUi.aiText = r.aiText || '';
          liuyaoUi.aiError = r.aiError || '';
          liuyaoUi.guideSeed = r.guideSeed || null;
          liuyaoUi.fallbackReason = r.fallbackReason || null;
        } else {
          liuyaoUi.sourceLabel = '本地六十四卦（后端未连通）';
        }
        updateLiuyaoPanelsInPlace();
      });
    } else {
      liuyaoUi.loadingBackend = false;
      liuyaoUi.sourceLabel = '本地六十四卦';
      updateLiuyaoPanelsInPlace();
    }
  }

  function tossLiuyaoOnce(continueAuto) {
    if (!liuyaoUi.stage || liuyaoUi.yaos.length >= 6) {
      liuyaoUi.autoRolling = false;
      updateLiuyaoPanelsInPlace();
      return;
    }
    if (liuyaoUi.stage.isBusy()) return;
    var qInput = document.getElementById('liuyaoQuestion');
    if (qInput) liuyaoUi.question = qInput.value;

    var yao = LiuYao.castOneYao();
    liuyaoUi.stage.triggerToss(yao, function (doneYao) {
      liuyaoUi.yaos.push(doneYao);
      if (liuyaoUi.yaos.length >= 6) {
        finishLiuyaoIfComplete();
      } else {
        if (Sound) {
          var isMovingYao = !!(doneYao && (doneYao.sum === 6 || doneYao.sum === 9));
          Sound.yaoSettled(isMovingYao);
        }
        updateLiuyaoPanelsInPlace();
        if (continueAuto && liuyaoUi.autoRolling) {
          liuyaoUi.autoTimer = setTimeout(function () {
            tossLiuyaoOnce(true);
          }, 260);
        }
      }
    });
    updateLiuyaoPanelsInPlace();
  }

  function resetLiuyaoRound() {
    if (liuyaoUi.autoTimer) { clearTimeout(liuyaoUi.autoTimer); liuyaoUi.autoTimer = null; }
    liuyaoUi.requestSeq += 1;
    if (ApiClient && ApiClient.abortChannel) {
      ApiClient.abortChannel('liuyao_divine');
      ApiClient.abortChannel('liuyao_interpret');
    }
    liuyaoUi.autoRolling = false;
    liuyaoUi.yaos = [];
    liuyaoUi.result = null;
    liuyaoUi.serverChart = null;
    liuyaoUi.aiText = '';
    liuyaoUi.aiError = '';
    liuyaoUi.guideSeed = null;
    liuyaoUi.fallbackReason = null;
    liuyaoUi.loadingBackend = false;
    liuyaoUi.sourceLabel = '本地六十四卦';
    if (liuyaoUi.stage) liuyaoUi.stage.setSettled(null);
    updateLiuyaoPanelsInPlace();
  }

  function renderLiuyaoWorkspace() {
    destroyLiuyaoStage();

    var lyCanvas = ZQK.LiuYaoFolio.mount(qimenMount, liuyaoUi);
    if (lyCanvas) {
      var lastY = liuyaoUi.yaos.length ? liuyaoUi.yaos[liuyaoUi.yaos.length - 1] : null;
      var stage3d = null;
      if (ZQK.LiuYao3D && ZQK.LiuYao3D.createStage) {
        try {
          stage3d = ZQK.LiuYao3D.createStage(lyCanvas, { initialYao: lastY });
        } catch (err3d) {
          if (console && console.warn) console.warn('[ZQK.LiuYao3D] fallback to 2D:', err3d);
        }
      }
      if (stage3d) {
        liuyaoUi.stage = stage3d;
      } else if (LiuYao && LiuYao.createStage) {
        liuyaoUi.stage = LiuYao.createStage(lyCanvas, { initialYao: lastY });
      }
    }

    updateLiuyaoPanelsInPlace();

    var btnOnce = document.getElementById('btnLiuyaoOnce');
    if (btnOnce) {
      btnOnce.addEventListener('click', function () {
        liuyaoUi.autoRolling = false;
        tossLiuyaoOnce(false);
      });
    }
    var btnAuto = document.getElementById('btnLiuyaoAuto');
    if (btnAuto) {
      btnAuto.addEventListener('click', function () {
        if (liuyaoUi.yaos.length >= 6) return;
        liuyaoUi.autoRolling = true;
        tossLiuyaoOnce(true);
      });
    }
    var btnReset = document.getElementById('btnLiuyaoReset');
    if (btnReset) {
      btnReset.addEventListener('click', function () {
        if (Sound) Sound.paperFlip();
        resetLiuyaoRound();
      });
    }
  }

  var chartVisible = false;
  function renderQimenWorkspace() {
    syncLeftHeaderNav();
    var showChart = qimenUi.tab === 'ziwei';
    var enteringChart = !chartVisible && showChart && State.data.view === 'qimen';
    chartVisible = showChart && State.data.view === 'qimen';
    if (zwFrame) {
      zwFrame.hidden = !showChart;
      zwFrame.inert = !showChart;
      zwFrame.style.display = showChart ? 'block' : 'none';
    }
    qimenMount.hidden = showChart;
    qimenMount.style.display = showChart ? 'none' : '';
    if (viewQimen) {
      viewQimen.classList.toggle('is-ziwei-fullscreen', qimenUi.tab === 'ziwei');
      viewQimen.classList.toggle('is-ziwei-v2-full', qimenUi.tab === 'ziwei');
      viewQimen.classList.toggle('is-ziwei-reading', qimenUi.tab === 'ziwei' && !!ziweiUi.readingOpen);
    }

    if (qimenUi.tab === 'meihua') {
      destroyLiuyaoStage();
      if (ZQK.FacePanel && typeof ZQK.FacePanel.unmount === 'function') {
        ZQK.FacePanel.unmount();
      }
      if (ZQK.MeihuaPanel && typeof ZQK.MeihuaPanel.mount === 'function') {
        ZQK.MeihuaPanel.mount(qimenMount, {
          onOpenFullscreen: function (payload) {
            openFullscreenReader(payload);
          },
          onBridgeToGuide: openReadingGuide
        });
      }
      return;
    }

    if (ZQK.MeihuaPanel && typeof ZQK.MeihuaPanel.unmount === 'function') {
      ZQK.MeihuaPanel.unmount();
    }

    if (qimenUi.tab === 'face') {
      destroyLiuyaoStage();
      if (ZQK.FacePanel && typeof ZQK.FacePanel.mount === 'function') {
        ZQK.FacePanel.mount(qimenMount, {
          onBridgeToGuide: function (summaryText) {
            strategyUi.bridge = null;
            strategyUi.tab = 'ask';
            strategyUi.customQuery = summaryText;
            strategyUi.source = 'pending';
            switchView('strategy', 'right');
          }
        });
      }
      return;
    }

    if (ZQK.FacePanel && typeof ZQK.FacePanel.unmount === 'function') {
      ZQK.FacePanel.unmount();
    }

    if (qimenUi.tab === 'ziwei') {
      destroyLiuyaoStage();
      var colorMode = document.body.getAttribute('data-color-mode') === 'night' ? 'night' : 'day';
      var route = qimenUi.route;
      qimenUi.route = null;
      if (!zwFrame) {
        zwFrame = document.createElement('iframe');
        zwFrame.id = 'zw2EmbedFrame';
        zwFrame.title = '紫微经折 · 定盘与论命';
        var params = new URLSearchParams({embed: '1', theme: colorMode, focus: route?.focus || 'setup', topic: route?.topic || 'overview'});
        zwFrame.src = 'ziwei-v2.html?' + params;
        qimenMount.before(zwFrame);
      } else if (zwFrame.contentWindow) {
        if (enteringChart) zwFrame.contentWindow.postMessage({type:'zqk-enter'}, location.origin);
        zwFrame.contentWindow.postMessage({type:'zqk-theme',mode:colorMode}, location.origin);
        if (route) zwFrame.contentWindow.postMessage({type:'zqk-route',focus:route.focus,topic:route.topic}, location.origin);
      }
      return;
    }

    destroyZiweiAstrolabe();

    if (qimenUi.tab === 'liuyao') {
      renderLiuyaoWorkspace();
      return;
    }

    destroyLiuyaoStage();

    qimenUi.tab = 'ziwei';
    renderQimenWorkspace();
  }

  // =========================================================================
  // 右掌工作台：实事问策 / 今日待办 / 历史档案（全量对接 server-chart/src/guide）
  // =========================================================================
  // 跨卷只带入原问题和单独的参考材料。用支持结构化来源的问策入口，
  // 避免将长篇解读塞进对话首句或接到上一轮问答中。
  function openReadingGuide(question, bridge) {
    resetGuide();
    strategyUi.tab = 'ask';
    strategyUi.classicGuide = true;
    strategyUi.customQuery = question;
    strategyUi.selectedPresetId = '';
    strategyUi.bridge = bridge;
    strategyUi.guideReference = strategyUi.report = strategyUi.reviewFollowup = null;
    strategyUi.source = 'draft';
    strategyUi.aiText = strategyUi.reviewNote = strategyUi.reviewFeedback = strategyUi.error = '';
    strategyUi.methodologyOpen = false;
    strategyMount.parentElement.scrollTop = 0;
    switchView('strategy', 'right');
  }

  function runStrategyQuery(followup, actionConfirmation) {
    if (!ApiClient || strategyUi.loading || strategyUi.streaming) return;
    resetGuide();
    strategyUi.report = null;
    strategyUi.reviewNote = '';
    var request = guideRequest;
    strategyUi.loading = true;
    strategyUi.streaming = true;
    strategyUi.guideReference = null;
    strategyUi.error = '';
    strategyUi.aiText = '';
    strategyUi.reviewFeedback = '';
    strategyUi.methodologyNotes = [];
    renderStrategyWorkspace();

    var divHyp = null;
    var bridgeChartId = undefined;
    if (strategyUi.bridge && strategyUi.bridge.statement) {
      divHyp = {
        branch: strategyUi.bridge.branch || 'divine',
        statement: strategyUi.bridge.statement
      };
      if (strategyUi.bridge.topic) divHyp.topic = strategyUi.bridge.topic;
      if (strategyUi.bridge.source) {
        var cleanSrc = {};
        Object.keys(strategyUi.bridge.source).forEach(function (k) {
          if (strategyUi.bridge.source[k]) cleanSrc[k] = strategyUi.bridge.source[k];
        });
        if (Object.keys(cleanSrc).length) divHyp.source = cleanSrc;
      }
      if (strategyUi.bridge.structuredHint) {
        var cleanHint = {};
        Object.keys(strategyUi.bridge.structuredHint).forEach(function (k) {
          if (strategyUi.bridge.structuredHint[k] !== undefined) cleanHint[k] = strategyUi.bridge.structuredHint[k];
        });
        if (Object.keys(cleanHint).length) divHyp.structuredHint = cleanHint;
      }
      bridgeChartId = strategyUi.bridge.chartId;
    }

    ApiClient.analyzeStrategy(
      {
        query: strategyUi.customQuery,
        actionConfirmation: actionConfirmation,
        presetId: strategyUi.selectedPresetId,
        mood: strategyUi.mood,
        horizon: strategyUi.horizon,
        divinationHypothesis: divHyp,
        chartId: bridgeChartId,
        historySummary: followup ? [followup] : undefined
      },
      {
        onChunk: function (_delta, fullText) {
          if (request !== guideRequest) return;
          strategyUi.aiText = fullText;
          strategyUi.loading = false;
          updateStreamNode('strategyStreamText', fullText, true);
        }
      }
    ).then(function (res) {
      if (request !== guideRequest) return;
      strategyUi.mainAction = res.rawGuide?.actionPlan?.mainAction?.what || '';
      strategyUi.report = res.report;
      strategyUi.reviewFollowup = null;
      strategyUi.aiText = res.aiText || strategyUi.aiText;
      strategyUi.source = res.source || 'mock';
      strategyUi.guideMode = guideDisplayMode(res.meta);
      strategyUi.guideReference = res.rawGuide && res.rawGuide.divinationReference || null;
      strategyUi.guideId = res.guideId || null;
      strategyUi.methodologyNotes = Array.isArray(res.methodologyNotes) ? res.methodologyNotes : [];
      strategyUi.loading = false;
      strategyUi.streaming = false;
      if (Sound && res && res.source === 'live') Sound.cinnabarSeal();
      if (strategyUi.tab === 'ask') {
        renderStrategyWorkspace();
        strategyMount.parentElement.scrollTop = 0;
      }
    }).catch(function (err) {
      if (request !== guideRequest || (err && err.isAbort)) return;
      strategyUi.loading = false;
      strategyUi.streaming = false;
      strategyUi.error = err instanceof TypeError ? '网络没连上，问题已保留。' : '这次没能生成建议，请稍后重试。';
      renderStrategyWorkspace();
    });
  }

  function loadTodayGuides() { loadGuideList('today'); }
  function loadGuideHistory() { loadGuideList('history'); }

  function loadGuideList(tab) {
    var today = tab === 'today';
    var request = ++listRequest;
    var items = today ? 'todayItems' : 'historyItems';
    var loading = today ? 'loadingToday' : 'loadingHistory';
    strategyUi.listFailure = '';
    strategyUi[loading] = false;
    if (!ApiClient || ApiClient.getConfig().mode !== 'live') {
      strategyUi[items] = [];
      renderStrategyWorkspace();
      return;
    }
    strategyUi[loading] = true;
    renderStrategyWorkspace();
    var result = today ? ApiClient.getTodayGuides() : ApiClient.listGuides(20);
    result.then(function (res) {
      if (request !== listRequest) return;
      if (!Array.isArray(res?.items)) throw new Error('列表格式错误');
      if (today) strategyUi.todayDate = res.date || '';
      strategyUi[items] = res.items;
    }).catch(function () {
      if (request !== listRequest) return;
      strategyUi.listFailure = tab;
    }).finally(function () {
      if (request !== listRequest) return;
      strategyUi[loading] = false;
      if (strategyUi.tab === tab) renderStrategyWorkspace();
    });
  }

  function openGuideDetailById(id, resume) {
    if (!ApiClient || !id) return;
    // 记住从哪一卷进来的，安卓返回键据此退回原列表，而不是直接离开问策。
    var originTab = strategyUi.tab === 'ask' ? strategyUi.detailOriginTab : strategyUi.tab;
    resetGuide();
    strategyUi.detailOriginTab = originTab;
    var request = guideRequest;
    function reveal() {
      renderStrategyWorkspace();
      if (resume) requestAnimationFrame(function () {
        if (request === guideRequest) strategyMount.querySelector('.next-step')?.scrollIntoView({block:'center'});
      });
    }
    function unavailable() {
      if (request !== guideRequest) return;
      strategyUi.loading = false;
      var saved;
      try { saved = nextSteps.read(id); } catch (_) {}
      if (saved) {
        strategyUi.localDetail = true;
        strategyUi.guideId = id;
        strategyUi.mainAction = saved.original;
      } else {
        strategyUi.failedDetail = { id: id, resume: resume };
      }
      reveal();
    }
    strategyUi.loading = true;
    strategyUi.error = '';
    strategyUi.tab = 'ask';
    strategyUi.reviewFeedback = strategyUi.reviewNote = '';
    strategyUi.bridge = null;
    strategyUi.guideReference = null;
    strategyUi.customQuery = '';
    strategyUi.selectedPresetId = '';
    strategyUi.report = null;
    strategyUi.aiText = '';
    renderStrategyWorkspace();
    if (navigator.onLine === false && resume) return unavailable();
    ApiClient.getGuide(id).then(function (data) {
      if (request !== guideRequest) return;
      if (data.guideId && data.guideId !== id) return unavailable();
      strategyUi.mainAction = data.actionPlan?.mainAction?.what || '';
      strategyUi.customQuery = typeof data.originalQuestion === 'string' ? data.originalQuestion : '';
      strategyUi.selectedPresetId = '';
      var mapped = ApiClient.mapGuideToReport(data);
      strategyUi.report = mapped.report;
      strategyUi.aiText = mapped.aiText;
      strategyUi.guideId = data.guideId || id;
      strategyUi.dialogueMessages = Array.isArray(data.dialogueMessages) ? data.dialogueMessages : null;
      strategyUi.source = 'live';
      strategyUi.guideMode = guideDisplayMode(mapped.meta);
      strategyUi.guideReference = data.divinationReference || null;
      var reference = strategyUi.guideReference;
      strategyUi.bridge = reference?.statement ? {
        ...reference,
        label: readingLabel(reference),
        chartId: reference.branch === 'chart' ? reference.source?.chartId : undefined
      } : null;
      strategyUi.reviewFollowup = null;
      strategyUi.reviewNote = '';
      strategyUi.methodologyNotes = Array.isArray(mapped.methodologyNotes) ? mapped.methodologyNotes : [];
      strategyUi.reviewFeedback = '';
      strategyUi.loading = false;
      reveal();
    }).catch(unavailable);
  }

  function submitGuideReview(guideId, result, note) {
    if (!ApiClient || !guideId || strategyUi.reviewBusy) return;
    var request = guideRequest;
    strategyUi.reviewBusy = true;
    strategyUi.error = '';
    renderStrategyWorkspace();
    ApiClient.reviewGuide({
      guideId: guideId,
      result: result,
      note: (note || '').trim() || undefined
    }).then(function (res) {
      if (request !== guideRequest) return;
      strategyUi.reviewBusy = false;
      var labelMap = { done: '已完成', partial: '部分完成', 'not-done': '未完成' };
      strategyUi.reviewFeedback = '复盘已记录（' + (labelMap[result] || result) + '）' +
        (res && res.nextSuggestion ? (' · 下步建议：' + res.nextSuggestion) : '');
      strategyUi.reviewNote = '';
      strategyUi.reviewFollowup = res && res.followup || null;
      if (Sound) Sound.cinnabarSeal();
      if (strategyUi.tab === 'today') loadTodayGuides();
      else if (strategyUi.tab === 'history') loadGuideHistory();
      else renderStrategyWorkspace();
    }).catch(function (err) {
      if (request !== guideRequest) return;
      strategyUi.reviewBusy = false;
      strategyUi.error = (err && err.message) || '复盘打卡失败';
      renderStrategyWorkspace();
    });
  }

  function removeGuideById(id) {
    if (!ApiClient || !id) return;
    ApiClient.deleteGuide(id).then(function () {
      strategyUi.historyItems = strategyUi.historyItems.filter(function (x) { return x.id !== id; });
      strategyUi.todayItems = strategyUi.todayItems.filter(function (x) { return x.id !== id; });
      if (strategyUi.guideId === id) {
        resetGuide();
        strategyUi.report = strategyUi.bridge = strategyUi.guideReference = null;
        strategyUi.customQuery = strategyUi.aiText = '';
      }
      try { nextSteps.remove(id); } catch (_) { strategyUi.error = '本机下一步未能删除'; }
      refreshContinue();
      renderStrategyWorkspace();
    }).catch(function (err) {
      strategyUi.error = (err && err.message) || '删除记录失败';
      renderStrategyWorkspace();
    });
  }

  function syncRightHeaderNav() {
    if (rightWsHeading) {
      rightWsHeading.textContent = strategyUi.tab === 'today'
        ? '今日实践'
        : strategyUi.tab === 'history'
          ? '问策档案'
          : '实事问策';
    }
    if (rightWsSub) {
      rightWsSub.textContent = strategyUi.tab === 'today'
        ? '到期行动打卡'
        : strategyUi.tab === 'history'
          ? '回看行动与复盘'
          : '写下处境，得出一个可执行的下一步';
    }
    if (rightWsNav) {
      var btns = rightWsNav.querySelectorAll('[data-right-tab]');
      for (var i = 0; i < btns.length; i++) {
        var active = btns[i].getAttribute('data-right-tab') === strategyUi.tab;
        btns[i].classList.toggle('is-active', active);
        btns[i].setAttribute('aria-pressed', String(active));
      }
    }
  }


  /**
   * 方法论说明折叠区（结果页）。
   * 这是整个产品里唯一展示经典原文的地方，三条纪律：
   *  1. 必须与 explain 成对出现——裸贴语录等于把经典当建议背书；
   *  2. 默认折叠，用户主动展开才看；
   *  3. 每条给出篇名、年份与原文链接，方便查证。
   */
  function buildMethodologyNotesHtml() {
    var notes = Array.isArray(strategyUi.methodologyNotes) ? strategyUi.methodologyNotes : [];
    if (!notes.length) return '';

    var head =
      '<button class="methodology-toggle" id="btnToggleMethodology" aria-expanded="' + (strategyUi.methodologyOpen ? 'true' : 'false') + '">' +
      '  <span>方法论说明</span>' +
      '  <small>' + (strategyUi.methodologyOpen ? '收起' : '为什么这样给建议') + '</small>' +
      '  <span class="methodology-caret">' + (strategyUi.methodologyOpen ? '▲' : '▼') + '</span>' +
      '</button>';

    if (!strategyUi.methodologyOpen) {
      return '<div class="methodology-box">' + head + '</div>';
    }

    var items = notes.map(function (n) {
      if (!n || !n.text) return '';
      return (
        '<li>' +
        '  <blockquote class="methodology-quote">' + escHtml(n.text) +
        '    <cite>《' + escHtml(n.work || '') + '》（' + escHtml(n.year || '') + '）</cite>' +
        '  </blockquote>' +
        '  <p class="methodology-explain"><strong>与本功能的关系：</strong>' + escHtml(n.explain || '') + '</p>' +
        '  <details class="methodology-context">' +
        '    <summary>展开上下文（避免断章取义）</summary>' +
        '    <p>' + escHtml(n.context || '') + '</p>' +
        '    <a href="' + escHtml(n.url || '#') + '" target="_blank" rel="noreferrer noopener">查看原文 ↗</a>' +
        '  </details>' +
        '</li>'
      );
    }).join('');

    return '<div class="methodology-box">' + head + '<ul class="methodology-list">' + items + '</ul></div>';
  }

  // 在线结果用后端的证据台账，避免把同一份事实在多个区块里复述。
  function buildLedgerHtml(view) {
    var parts = [];
    if (view.facts.length) parts.push('<div><em>你提供的信息</em>' + view.facts.map(function (t) { return '<div>• ' + escHtml(t) + '</div>'; }).join('') + '</div>');
    if (view.otherFacts?.length) parts.push('<div><em>其他来源的信息</em>' + view.otherFacts.map(function (t) { return '<div>• ' + escHtml(t) + '</div>'; }).join('') + '</div>');
    if (view.inferences.length) parts.push('<div><em>可能的解释</em>' + view.inferences.map(function (t) { return '<div>• ' + escHtml(t) + '</div>'; }).join('') + '</div>');
    if (view.tradeoffs.length) parts.push('<div><em>怎么取舍</em>' + view.tradeoffs.map(function (t) { return '<div>• ' + escHtml(t) + '</div>'; }).join('') + '</div>');
    return parts.length ? parts.join('') : '<div>本次没有额外依据可列</div>';
  }

  function guideDisplayMode(meta) {
    if (meta && (meta.actionCheck === 'pause' || meta.actionCheck === 'verify')) return 'check';
    return meta && meta.mode || null;
  }

  // 只在这次提交读取勾选。编辑、切题或重绘后不沿用之前的许可。
  function bindActionConfirmation(input, panel) {
    var kind, question;
    function update() {
      question = input.value.trim();
      kind = '';
      if (ApiClient.getConfig().mode !== 'live') { panel.hidden = true; return; }
      var text = question;
      var publicCut = /终剪|成片|最终剪辑版/.test(text)
        && /(?:放(?:到|上)|发(?:到|上)|传(?:到|上)|上传(?:到|至)?)(?:公开|视频|音频|播客|外部)?平台|公开(?:发布|上线|上架)/.test(text)
        && !/内部平台|私有平台|私密平台|团队平台|草稿|仅自己可见/.test(text);
      var eventUpdate = /沙龙|读书会|讲座|分享会|排练|活动/.test(text)
        && /发(?:个|一条|一下|出)?(?:场地|地点|时间|日程)?变更(?:消息|通知)|(?:发|群发)(?:换场|改期)(?:消息|通知)/.test(text)
        && !/(?:问|询问|反馈给|发给)(?:场地)?管理员|草稿|内部讨论/.test(text);
      if (/照片|合照|相片|相册/.test(question) && /发布|公开|上线|朋友圈|公众号|发到网上/.test(question)) kind = 'photo';
      else if (publicCut || (/播客/.test(question) && /发布|公开|上架|上线/.test(question))) kind = 'podcast';
      else if (eventUpdate || (/通知|告知|让大家改|让团员改|告诉大家/.test(question) && /换|改|挪|调整时间|延期|提前到|推迟/.test(question))) kind = 'change';
      panel.hidden = !kind;
      panel.innerHTML = '';
      if (!kind) return;
      var label = {
        photo: '我有发布权限，相关人员已明确同意在该渠道公开这些照片',
        podcast: '我有目标平台的发布权限，参与者已明确同意公开这一版内容',
        change: '我已获得本次变更及通知许可'
      }[kind];
      panel.innerHTML = '<label><input type="checkbox" data-permission> ' + label + '</label>' +
        (kind === 'change' ? '<br><label><input type="checkbox" data-slot> 已确认场地在目标时段可用</label>' : '');
    }
    input.addEventListener('input', update);
    update();
    return function () {
      if (!kind || question !== input.value.trim()) return;
      var evidence = { kind: kind, permission: panel.querySelector('[data-permission]').checked ? 'confirmed' : 'unknown' };
      if (kind === 'change') evidence.slot = panel.querySelector('[data-slot]').checked ? 'confirmed' : 'unknown';
      return evidence;
    };
  }

  // 左栏输入区单独抽出来，空状态下也能起策。
  function renderAskInput(presetPrompt, inFolio) {
    // 只有用户真正输入过的内容才写进输入框；预设示例句只作为占位提示，聚焦即隐、不会残留成正文。
    var typedQuery = strategyUi.customQuery ?? '';
    var hintText = presetPrompt || '把想问的事写在这里…';
    var tipText = inFolio ? '改好问题可以再问一次' : '先写发生了什么，再说你在犹豫什么';
    return '' +
      '  <div class="mao-input-strip">' +
      '    <div class="mao-input-row">' +
      '      <textarea class="ws-textarea" id="maoQueryInput" aria-label="问策的具体处境" rows="4" placeholder="' + escHtml(hintText) + '">' +
      '\n' + escHtml(typedQuery) +
      '</textarea>' +
      '    </div>' +
      '    <div id="maoConfirmation" hidden></div>' +
      '    <div class="mao-input-actions">' +
      '      <span class="mao-input-tip">' + tipText + '</span>' +
      '      <button class="mao-submit-seal" id="btnAnalyzeMao" ' + (strategyUi.loading || strategyUi.streaming ? 'disabled' : '') + '>' +
      (strategyUi.loading || strategyUi.streaming ? '正在整理…' : inFolio ? '重新起策' : '起策') + '</button>' +
      '    </div>' +
      '  </div>' +
      (strategyUi.error
        ? '<div class="ws-error-bar" style="margin:10px 0 0;"><div><strong>接口提示：</strong>' + escHtml(strategyUi.error) + '</div><div><button class="ws-ghost-btn" id="btnRetryMao">重试</button> <button class="ws-ghost-btn" id="btnFallbackMao">切本地</button></div></div>'
        : '');
  }

  // 输入区事件绑定抽出来，供有结果与空状态两条路径复用。
  function bindAskInput() {
    var analyzeBtn = document.getElementById('btnAnalyzeMao');
    if (analyzeBtn) {
      var queryInput = document.getElementById('maoQueryInput');
      queryInput.readOnly = strategyUi.loading || strategyUi.streaming;
      queryInput.addEventListener('input', function () {
        queryInput.setCustomValidity('');
        strategyUi.customQuery = queryInput.value;
      });
      var confirmation = bindActionConfirmation(queryInput, document.getElementById('maoConfirmation'));
      analyzeBtn.addEventListener('click', function () {
        var val = queryInput.value.trim();
        if (!val || (ApiClient.getConfig().mode === 'live' && (val.length < 2 || val.length > 200))) {
          queryInput.setCustomValidity(!val ? '请先写下想问的事。' : '请用 2 到 200 个字说清这件事，内容不会自动截断。');
          queryInput.focus();
          queryInput.reportValidity();
          return;
        }
        queryInput.setCustomValidity('');
        if (Sound) Sound.cinnabarSeal();
        strategyUi.selectedPresetId = '';
        strategyUi.customQuery = val;
        runStrategyQuery(null, confirmation());
      });
    }

    var retryMao = document.getElementById('btnRetryMao');
    if (retryMao) retryMao.addEventListener('click', function () { analyzeBtn.click(); });
    var fbMao = document.getElementById('btnFallbackMao');
    if (fbMao) {
      fbMao.addEventListener('click', function () {
        if (ApiClient) ApiClient.setConfig({ mode: 'mock' });
        syncApiConfigUi();
        document.getElementById('btnAnalyzeMao')?.click();
      });
    }
  }

  async function adoptDialogue(data, review) {
    var config = ApiClient.getConfig();
    if (config.mode !== 'live' || !config.userId) {
      throw new Error('请使用当前试版的在线后端保存档案。');
    }
    var request = guideRequest;
    var saved = await ApiClient.archiveDialogue(data);
    if (!saved.action || saved.id !== data.id) throw new Error(saved.error || '档案没有保存成功。');
    if (request !== guideRequest || ApiClient.getConfig().userId !== config.userId) {
      throw new Error('已保存对话，请在原身份的问策档案里查看。');
    }
    var existing = nextSteps.read(saved.id);
    if (!existing) nextSteps.save(saved.id, saved.action, 'step', saved.action);
    refreshContinue();
    if (strategyUi.tab === 'ask' && State.data.view === 'strategy') {
      openGuideDetailById(saved.id, review);
    }
  }

  function readingLabel(reference) {
    if (reference.branch === 'chart') return '紫微命盘';
    if (reference.source?.endpoint === '/api/divine/meihua') return '梅花易数';
    return '六爻卦象' + (reference.structuredHint?.hexagram ? ' · ' + reference.structuredHint.hexagram : '');
  }

  function readingRibbon() {
    var ref = strategyUi.guideReference || strategyUi.bridge;
    if (!ref) return '';
    var mode = ref.source?.mode;
    var note = mode === 'llm' ? ' · 模型解读' : mode === 'rule-only' ? ' · 规则解读' : '';
    return '<div class="ws-bridge-ribbon"><details><summary>' +
      escHtml(readingLabel(ref)) + note + ' · 仅作参考</summary>' +
      '<div>' + escHtml(ref.statement) + '</div></details>' +
      '<button type="button" class="ws-ghost-btn" id="btnClearBridge">移除参考</button></div>';
  }

  function bindClearBridge() {
    document.getElementById('btnClearBridge')?.addEventListener('click', function () {
      strategyUi.bridge = strategyUi.guideReference = null;
      renderStrategyWorkspace();
    });
  }

  function renderStrategyWorkspace() {
    var composer = document.getElementById('guideComposer');
    composer.replaceChildren();
    composer.hidden = true;
    syncRightHeaderNav();

    var listAlert = '';
    if (strategyUi.listFailure === strategyUi.tab) {
      var today = strategyUi.tab === 'today';
      var hasPrevious = (today ? strategyUi.todayItems : strategyUi.historyItems).length > 0;
      listAlert = '<div class="ws-error-bar" role="alert"><span>' +
        (today ? '今日待办' : '问策档案') + '没能加载。' + (hasPrevious ? '下方是上次加载的内容。' : '请检查网络后再试。') +
        '</span><button class="ws-ghost-btn" data-reload-list>重新加载</button></div>';
      if (!hasPrevious) {
        strategyMount.innerHTML = listAlert;
        bindGuideListActions();
        return;
      }
    }
    if (strategyUi.tab === 'today') {
      var todayHtml =
        '<div class="mao-paper-stage mao-record-folio">' +
        '  <div class="mao-rule-left" aria-hidden="true"></div>' +
        '  <div class="mao-sec-head">' +
        '    <span class="mao-sec-kicker"><span>★</span> 今日待办</span>' +
        '    <span class="ws-badge ws-badge--mao">' + escHtml(strategyUi.todayDate || '今日') + '</span>' +
        '  </div>' +
        (strategyUi.reviewFeedback ? '<div class="ws-bridge-ribbon"><div>' + escHtml(strategyUi.reviewFeedback) + '</div></div>' : '') +
        (strategyUi.error ? '<div class="ws-error-bar" style="margin:8px 0;"><div>' + escHtml(strategyUi.error) + '</div></div>' : '') +
        (strategyUi.loadingToday
          ? '<div style="padding:36px;text-align:center;"><span class="ws-ink-loading"><span class="ws-ink-dot"></span>正在拉取今日待执行行动…</span></div>'
          : strategyUi.todayItems.length
            ? '<div class="mao-timeline">' +
              strategyUi.todayItems.map(function (it) {
                return '<div class="mao-timeline-node">' +
                  '  <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
                  '    <strong style="font-family:var(--ws-font-serif);font-size:14px;line-height:1.5;">' + escHtml(it.mainAction || '待执行行动') + '</strong>' +
                  '    <span class="ws-badge ws-badge--mao">截止 ' + escHtml(it.actionDueAt ? new Date(it.actionDueAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '今日') + '</span>' +
                  '  </div>' +
                  '  <div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:4px;">' +
                  '    <button class="ws-ghost-btn" data-open-guide="' + escHtml(it.id) + '">查看策论</button>' +
                  '    <button class="ws-ghost-btn" data-quick-review="' + escHtml(it.id) + '" data-rv-val="done">✓ 已完成</button>' +
                  '    <button class="ws-ghost-btn" data-quick-review="' + escHtml(it.id) + '" data-rv-val="partial">◐ 部分</button>' +
                  '    <button class="ws-ghost-btn" data-quick-review="' + escHtml(it.id) + '" data-rv-val="not-done">✕ 未成</button>' +
                  '  </div>' +
                  '</div>';
              }).join('') +
              '</div>'
            : '<div class="folio-empty mao-empty-folio"><span class="ws-seal-stamp" aria-hidden="true">行</span><h3>今日暂无待复盘行动</h3><p>有新计划时可先起一策，也可回看过去的实践。</p><div class="folio-empty-actions"><button type="button" class="ws-primary-btn ws-primary-btn--mao" data-guide-folio-link="ask">去破局定策</button><button type="button" class="ws-ghost-btn" data-guide-folio-link="history">查看问策档案</button></div></div>') +
        '</div>';

      strategyMount.innerHTML = listAlert + todayHtml;
      bindGuideListActions();
      return;
    }

    if (strategyUi.tab === 'history') {
      var histHtml =
        '<div class="mao-paper-stage mao-record-folio">' +
        '  <div class="mao-rule-left" aria-hidden="true"></div>' +
        '  <div class="mao-sec-head">' +
        '    <span class="mao-sec-kicker"><span>★</span> 历史问策</span>' +
        '    <span class="ws-badge ws-badge--mao">' + strategyUi.historyItems.length + ' 条记录</span>' +
        '  </div>' +
        (strategyUi.reviewFeedback ? '<div class="ws-bridge-ribbon"><div>' + escHtml(strategyUi.reviewFeedback) + '</div></div>' : '') +
        (strategyUi.error ? '<div class="ws-error-bar" style="margin:8px 0;"><div>' + escHtml(strategyUi.error) + '</div></div>' : '') +
        (strategyUi.loadingHistory
          ? '<div style="padding:36px;text-align:center;"><span class="ws-ink-loading"><span class="ws-ink-dot"></span>正在展开历史问策档案…</span></div>'
          : strategyUi.historyItems.length
            ? '<div class="mao-timeline">' +
              strategyUi.historyItems.map(function (it) {
                var isDone = it.reviewResult === 'done';
                var rvTag = isDone ? '✓ 已完成' : it.reviewResult === 'partial' ? '◐ 部分完成' : it.reviewResult === 'not-done' ? '✕ 未完成' : '待复盘';
                var titleText = it.situation || it.mainAction || '（历史问策）';
                var subAction = (it.situation && it.mainAction && it.mainAction !== it.situation)
                  ? '<div style="font-size:12px;color:var(--ws-ink-muted);line-height:1.5;">首步行动：' + escHtml(it.mainAction) + '</div>'
                  : '';
                return '<div class="mao-timeline-node ' + (isDone ? 'is-done' : '') + '">' +
                  '  <div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start;">' +
                  '    <strong style="font-family:var(--ws-font-serif);font-size:13.8px;line-height:1.5;">' + escHtml(titleText) + '</strong>' +
                  '    <span class="ws-badge ' + (isDone ? 'ws-badge--mao' : '') + '">' + rvTag + '</span>' +
                  '  </div>' +
                  subAction +
                  '  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:11.5px;color:var(--ws-ink-muted);margin-top:2px;">' +
                  '    <span>' + escHtml((it.createdAt || '').replace('T', ' ').slice(0, 16)) + (it.topic ? (' · ' + it.topic) : '') + '</span>' +
                  '    <div style="display:flex;gap:6px;">' +
                  '      <button class="ws-ghost-btn" data-open-guide="' + escHtml(it.id) + '">回看</button>' +
                  '      <button class="ws-del-btn" data-del-guide="' + escHtml(it.id) + '">删除</button>' +
                  '    </div>' +
                  '  </div>' +
                  '</div>';
              }).join('') +
              '</div>'
            : '<div class="folio-empty mao-empty-folio"><span class="ws-seal-stamp" aria-hidden="true">卷</span><h3>还没有问策记录</h3><p>完成一次推演后，可在这里回看行动和复盘。</p><div class="folio-empty-actions"><button type="button" class="ws-primary-btn ws-primary-btn--mao" data-guide-folio-link="ask">开始第一次问策</button></div></div>') +
        '</div>';

      strategyMount.innerHTML = listAlert + histHtml;
      bindGuideListActions();
      return;
    }

    if (strategyUi.loading && !strategyUi.streaming) {
      strategyMount.innerHTML = '<div class="mao-paper-stage" role="status">正在读取原问策…</div>';
      return;
    }
    if (strategyUi.failedDetail) {
      var failed = strategyUi.failedDetail;
      strategyMount.innerHTML = '<div class="ws-error-bar" role="alert">这条问策暂时打不开。<button class="ws-ghost-btn" id="retryGuideDetail">重新读取</button></div>';
      document.getElementById('retryGuideDetail').onclick = function () { openGuideDetailById(failed.id, failed.resume); };
      return;
    }
    if (strategyUi.localDetail) {
      strategyMount.innerHTML = '<div class="mao-paper-stage"><p>暂时无法读取完整问策，已显示本机保存的内容。</p>' +
        '<strong>原行动建议</strong><p>' + escHtml(strategyUi.mainAction) + '</p>' +
        '<section class="next-step" hidden></section><button class="ws-ghost-btn" id="retryGuideDetail">重新读取原问策</button></div>';
      mountNextStep();
      document.getElementById('retryGuideDetail').onclick = function () { openGuideDetailById(strategyUi.guideId, true); };
      return;
    }
    if (strategyUi.guideId && strategyUi.dialogueMessages) {
      strategyMount.innerHTML = '<section class="guide-dialogue mao-paper-stage"><h3>当时的对话</h3>' +
        '<div class="dialogue-log"></div><section class="dialogue-action"><strong>定下的行动</strong><p>' +
        escHtml(strategyUi.mainAction) + '</p></section><section class="next-step" hidden></section>' +
        '<button class="ws-ghost-btn" type="button" data-new-dialogue>开始新问策</button></section>';
      var conversation = strategyMount.querySelector('.dialogue-log');
      for (var message of strategyUi.dialogueMessages) {
        var line = document.createElement('p');
        line.className = message[0] === 'user' ? 'dialogue-user' : 'dialogue-assistant';
        line.textContent = message[1];
        conversation.append(line);
      }
      mountNextStep();
      strategyMount.querySelector('[data-new-dialogue]').onclick = function () {
        resetGuide();
        strategyUi.report = null;
        strategyUi.customQuery = '';
        renderStrategyWorkspace();
      };
      return;
    }

    if (!strategyUi.report && !strategyUi.streaming && !strategyUi.error && !strategyUi.classicGuide && ZQK.GuideDialogue && ApiClient.getConfig().mode === 'live') {
      ZQK.GuideDialogue.render(strategyMount, strategyUi.customQuery, adoptDialogue, function (question) {
        strategyUi.classicGuide = true;
        strategyUi.customQuery = question;
        renderStrategyWorkspace();
        document.getElementById('maoQueryInput')?.focus();
      });
      return;
    }

    // 没有推演结果时显示空状态，不再拿本地预设语料填满右栏。
    if (!strategyUi.report) {
      strategyMount.innerHTML =
        '<div class="mao-paper-stage is-ask-only">' +
        '  <div class="mao-ask-hero">' +
        '    <div class="mao-ask-lead"><span>你想先解决哪件事？</span></div>' +
        readingRibbon() +
        renderAskInput('', false) +
        '    <p class="mao-ask-motto">' + (ApiClient.getConfig().mode === 'live' ? '一次问一件事 · 最多 200 字' : '本地演示 · 不会保存到在线档案') + '</p>' +
        '  </div>' +
        '</div>';
      bindAskInput();
      bindClearBridge();
      return;
    }

    var rep = strategyUi.report;

    var ribbon = readingRibbon();
    var leftCol =
      '<div class="mao-context">' + ribbon + renderAskInput(rep.prompt, true) +
      (strategyUi.aiText || strategyUi.loading
        ? '<div style="margin-top:14px;">' +
          '  <div class="mao-sec-head"><span class="mao-aux-kicker">为什么这样建议</span></div>' +
          '  <div class="zw-scroll-readout" id="strategyStreamText">' +
          (strategyUi.loading
            ? '<span class="ws-ink-loading"><span class="ws-ink-dot"></span>正在整理依据、起草下一步…</span>'
            : escHtml(strategyUi.aiText).replace(/\n/g, '<br/>') + (strategyUi.streaming ? '<span class="ws-stream-cursor"></span>' : '')) +
          '  </div>' +
          '</div>'
        : '') +
      '</div>';

    var rightCol =
      '<div class="mao-folio-section">' +
      '  <div class="mao-steps-block mao-focus-block">' +
      '    <div class="mao-sec-head">' +
      '      <span class="mao-focus-kicker">先做这一件</span>' +
      '      <span class="ws-badge ws-badge--mao">' + (strategyUi.source !== 'live' ? '本地演示' : ({ check: '行动确认提示', llm: 'DeepSeek', 'rule-only': '在线规则模式', 'llm-degraded': '已切换到规则' }[strategyUi.guideMode] || '在线结果')) + '</span>' +
      '    </div>' +
      '    <ul class="mao-checklist">' +
      rep.phases.map(function (ph, idx) {
        var key = rep.id + '_' + idx;
        var checked = !!strategyUi.checkedPhases[key];
        var step = idx === 0 && rep.firstStep;
        var contents = step
          ? '<strong>' + escHtml(step.what) + '</strong>' +
            (step.when ? '<small>' + escHtml(step.when) + '</small>' : '') +
            (step.done ? '<small>做到这里就好 · ' + escHtml(step.done) + '</small>' : '')
          : escHtml(ph);
        return (
          '<li class="' + (idx === 0 ? 'is-primary' : 'is-secondary') + '"><label class="mao-check-item">' +
          '<input type="checkbox" data-phase-key="' + key + '" ' + (checked ? 'checked' : '') + ' />' +
          '<span style="' + (checked ? 'text-decoration:line-through;opacity:0.54;' : '') + '">' + contents + '</span>' +
          '</label></li>'
        );
      }).join('') +
      '    </ul>' +
      (strategyUi.guideId
        ? '<section class="next-step" hidden></section>' +
          '<details class="guide-online-review"' + (strategyUi.reviewFeedback || strategyUi.reviewBusy ? ' open' : '') + '><summary>在线复盘 · 反馈会提交到服务器</summary>' +
          '<div class="mao-inline-review">' +
          '  <input class="ws-input" id="guideReviewNote" placeholder="写一句执行后的真实反馈…" value="' + escHtml(strategyUi.reviewNote) + '" />' +
          '  <button class="ws-ghost-btn" data-cur-review="done" ' + (strategyUi.reviewBusy ? 'disabled' : '') + '>✓ 已完成</button>' +
          '  <button class="ws-ghost-btn" data-cur-review="partial" ' + (strategyUi.reviewBusy ? 'disabled' : '') + '>◐ 部分</button>' +
          '  <button class="ws-ghost-btn" data-cur-review="not-done" ' + (strategyUi.reviewBusy ? 'disabled' : '') + '>✕ 未成</button>' +
          '</div>' +
          (strategyUi.reviewFeedback ? '<div style="margin-top:8px;font-size:12px;color:var(--ws-cinnabar);">' + escHtml(strategyUi.reviewFeedback) + '</div>' : '') +
          (strategyUi.reviewFollowup ? '<button class="ws-ghost-btn" id="btnGuideFollowup">带入复盘继续分析</button>' : '') + '</details>'
        : '') +
      '  </div>' +
      '  <div class="mao-aux-block">' +
      '    <div class="mao-aux-title">眼下要弄清什么</div>' +
      (rep.quote && rep.source
        ? '    <div class="mao-zhubi-headline">' + escHtml(String(rep.quote).replace(/^[“"]+|[”"]+$/g, '')) + '</div>' +
          '    <div class="mao-quote-sub">—— ' + escHtml(rep.source) + '</div>'
        : '') +
      '    <p class="mao-body-prose">' + escHtml(rep.mainContradiction) + '</p>' +
      (rep.subNoise && !/^本次没有/.test(rep.subNoise) ? '    <div class="mao-sub-noise">' + escHtml(rep.subNoise) + '</div>' : '') +
      '  </div>' +
      '  <div class="mao-intel-pair mao-aux-pair">' +
      '    <div class="mao-intel-box">' +
      '      <div class="mao-intel-title">还需核实</div>' +
      '      <ol style="padding-left:16px;">' +
      rep.research.map(function (q) { return '<li>' + escHtml(q) + '</li>'; }).join('') +
      '      </ol>' +
      '    </div>' +
      '    <div class="mao-intel-box">' +
      '      <div class="mao-intel-title">判断依据</div>' +
      (rep.ledgerView
        ? buildLedgerHtml(rep.ledgerView)
        : '<div>• ' + escHtml(rep.unitedFront.allies) + '</div>' +
          '<div>• ' + escHtml(rep.unitedFront.neutral) + '</div>' +
          '<div>• ' + escHtml(rep.unitedFront.resistance) + '</div>') +
      '    </div>' +
      '  </div>' +
      buildMethodologyNotesHtml() +
      '</div>';

    strategyMount.innerHTML =
      '<div class="mao-paper-stage">' +
      '  <div class="mao-rule-left" aria-hidden="true"></div>' +
      '  <div class="mao-wide-grid">' + leftCol + rightCol + '</div>' +
      '</div>';

    mountNextStep();
    bindGuideListActions();
    var btnToggleMethodology = document.getElementById('btnToggleMethodology');
    if (btnToggleMethodology) {
      btnToggleMethodology.addEventListener('click', function () {
        if (Sound) Sound.paperFlip();
        strategyUi.methodologyOpen = !strategyUi.methodologyOpen;
        renderStrategyWorkspace();
      });
    }

    bindClearBridge();
    bindAskInput();

    var rvBtns = strategyMount.querySelectorAll('[data-cur-review]');
    for (var ri = 0; ri < rvBtns.length; ri++) {
      rvBtns[ri].addEventListener('click', function () {
        var noteEl = document.getElementById('guideReviewNote');
        strategyUi.reviewNote = noteEl ? noteEl.value : '';
        submitGuideReview(strategyUi.guideId, this.getAttribute('data-cur-review'), strategyUi.reviewNote);
      });
    }

    var cbs = strategyMount.querySelectorAll('[data-phase-key]');
    for (var k = 0; k < cbs.length; k++) {
      cbs[k].addEventListener('change', function () {
        if (Sound) Sound.softTap();
        var kName = this.getAttribute('data-phase-key');
        strategyUi.checkedPhases[kName] = this.checked;
        renderStrategyWorkspace();
      });
    }
  }

  function bindGuideListActions() {
    strategyMount.querySelector('[data-reload-list]')?.addEventListener('click', function () {
      loadGuideList(strategyUi.tab);
    });
    strategyMount.querySelectorAll('[data-guide-folio-link]').forEach(function (button) {
      button.addEventListener('click', function () {
        var target = rightWsNav && rightWsNav.querySelector('[data-right-tab="' + button.getAttribute('data-guide-folio-link') + '"]');
        if (target) {
          target.click();
          target.focus({ preventScroll: true });
        }
      });
    });
    var followupButton = strategyMount.querySelector('#btnGuideFollowup');
    if (followupButton) followupButton.addEventListener('click', function () {
      strategyUi.customQuery = '结合上次的行动和复盘，下一步应该怎么调整？';
      runStrategyQuery(strategyUi.reviewFollowup);
    });

    var openBtns = strategyMount.querySelectorAll('[data-open-guide]');
    for (var i = 0; i < openBtns.length; i++) {
      openBtns[i].addEventListener('click', function () {
        if (Sound) Sound.paperFlip();
        openGuideDetailById(this.getAttribute('data-open-guide'));
      });
    }
    var qRvBtns = strategyMount.querySelectorAll('[data-quick-review]');
    for (var j = 0; j < qRvBtns.length; j++) {
      qRvBtns[j].addEventListener('click', function () {
        submitGuideReview(this.getAttribute('data-quick-review'), this.getAttribute('data-rv-val'), '');
      });
    }
    var delBtns = strategyMount.querySelectorAll('[data-del-guide]');
    for (var k = 0; k < delBtns.length; k++) {
      delBtns[k].addEventListener('click', function () {
        removeGuideById(this.getAttribute('data-del-guide'));
      });
    }
  }

  // =========================================================================
  // 顶栏控制：夜观/昼览双色主题切换 + 视口切换 + 后端接入配置抽屉
  // =========================================================================
  var colorBtns = document.querySelectorAll('[data-set-color-mode]');
  function applyColorMode(mode) {
    var m = mode === 'day' ? 'day' : 'night';
    State.set({ colorMode: m });
    document.body.setAttribute('data-color-mode', m);
    for (var ci = 0; ci < colorBtns.length; ci++) {
      colorBtns[ci].classList.toggle('is-active', colorBtns[ci].getAttribute('data-set-color-mode') === m);
    }
    if (State.data.view === 'qimen' && qimenUi.tab !== 'liuyao') renderQimenWorkspace();
  }
  for (var cmi = 0; cmi < colorBtns.length; cmi++) {
    colorBtns[cmi].addEventListener('click', function () {
      var nextM = this.getAttribute('data-set-color-mode');
      if (Sound && nextM !== State.data.colorMode) Sound.themeSwitch(nextM);
      applyColorMode(nextM);
      try { localStorage.setItem('zqk.portal.color-mode', nextM); } catch (_) {}
    });
  }
  var launchTheme = new URLSearchParams(window.location.search).get('theme');
  var rememberedTheme = null;
  try { rememberedTheme = localStorage.getItem('zqk.portal.color-mode'); } catch (_) {}
  applyColorMode(launchTheme === 'day' || launchTheme === 'night' ? launchTheme :
    rememberedTheme === 'night' ? 'night' : 'day');

  var vpBtns = document.querySelectorAll('[data-set-viewport]');
  var btnMobileLandscape = document.getElementById('btnMobileLandscape');
  var btnExitLandscape = document.getElementById('btnExitLandscape');
  var btnCompassLeft = document.getElementById('btnCompassLeft');
  var btnCompassRight = document.getElementById('btnCompassRight');

  // 横屏沉浸双掌模式：暂时下线（用户 2026-12-13 要求先收起）。恢复时把 false 改回 true 即可，
  // 下面的按钮、事件、CSS 判定都还在，不是删代码。
  var MOBILE_LANDSCAPE_ENABLED = false;

  function syncLandscapeRotationClass() {
    var active = !!State.data.mobileLandscape && MOBILE_LANDSCAPE_ENABLED;
    if (!active) {
      document.body.classList.remove('is-landscape-rotated');
      return;
    }
    // 真机手机或真实窄屏窗口且仍处于竖屏方向时，采用 CSS 90° 全屏横置；桌面仿真框直接横展 844×390，无需歪头
    var isRealNarrowOrDevice = document.body.getAttribute('data-device') === 'mobile' || window.innerWidth <= 680;
    var needRotate = isRealNarrowOrDevice && window.innerHeight > window.innerWidth;
    document.body.classList.toggle('is-landscape-rotated', needRotate);
  }

  function setMobileLandscape(enabled) {
    var next = MOBILE_LANDSCAPE_ENABLED && !!enabled;
    applyImmersive(next);
    State.set({ mobileLandscape: next, mobileCompassHover: null });
    document.body.classList.toggle('is-mobile-landscape', next);
    syncLandscapeRotationClass();
    lastHotspotRect.left = '';
    lastHotspotRect.right = '';
    lastCompassHubRect = '';

    // 尝试原生全屏与横屏锁定（Android Chrome 等支持的真机无缝生效，iOS/桌面静默降级至 CSS 沉浸横屏）
    if (next) {
      var isRealMobile = document.body.getAttribute('data-device') === 'mobile' || window.innerWidth <= 680;
      if (isRealMobile) {
        try {
          var docEl = document.documentElement;
          if (docEl && docEl.requestFullscreen && !document.fullscreenElement) {
            Promise.resolve(docEl.requestFullscreen()).catch(function () {});
          }
        } catch (_) {}
        try {
          if (screen.orientation && screen.orientation.lock) {
            Promise.resolve(screen.orientation.lock('landscape')).catch(function () {});
          }
        } catch (_) {}
      }
    } else {
      try {
        if (screen.orientation && screen.orientation.unlock) {
          screen.orientation.unlock();
        }
      } catch (_) {}
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          Promise.resolve(document.exitFullscreen()).catch(function () {});
        }
      } catch (_) {}
    }
  }

  window.addEventListener('resize', syncLandscapeRotationClass, { passive: true });
  window.addEventListener('orientationchange', function () {
    setTimeout(syncLandscapeRotationClass, 120);
  }, { passive: true });

  // 手机竖屏底部浮条（术数入局 ↗ / ⤢ 横屏双掌）：用户 2026-12-13 要求整条先撤掉，
  // 入局改回双击题签 / 点掌印。恢复时把 false 改回 true。
  var MOBILE_BOTTOM_DOCK_ENABLED = false;
  var mobileImmersiveDock = document.getElementById('mobileImmersiveDock');
  if (mobileImmersiveDock) {
    if (!MOBILE_BOTTOM_DOCK_ENABLED) {
      mobileImmersiveDock.hidden = true;
      mobileImmersiveDock.setAttribute('aria-hidden', 'true');
      mobileImmersiveDock.style.display = 'none';
    }
  }

  if (btnMobileLandscape) {
    if (!MOBILE_LANDSCAPE_ENABLED) {
      // 入口整个藏起来
      btnMobileLandscape.hidden = true;
      btnMobileLandscape.setAttribute('aria-hidden', 'true');
      btnMobileLandscape.style.display = 'none';
    }
    btnMobileLandscape.addEventListener('click', function () {
      if (!MOBILE_LANDSCAPE_ENABLED) return;
      if (Sound) Sound.softTap();
      setMobileLandscape(true);
    });
  }
  if (btnExitLandscape) {
    btnExitLandscape.addEventListener('click', function () {
      if (Sound) Sound.softTap();
      setMobileLandscape(false);
    });
  }

  // 题签只选预览；显式入局或双击题签才进入工作台。
  // 触屏双击判定窗口（见下方 pointerup），与鼠标原生双击语义并存。
  var DOMAIN_DOUBLE_TAP_MS = 600;
  var lastDomainTap = { side: '', at: 0 };
  var domainIdleAt = performance.now();
  var domainPressed = false;
  var domainHover = false;
  var reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  var entryButton = document.getElementById('btnEnterPreview');
  var domainButtons = [btnCompassLeft, btnCompassRight, document.getElementById('previewLeft'), document.getElementById('previewRight')];
  function touchDomain() { domainIdleAt = performance.now(); }
  function setDomain(side) {
    touchDomain();
    State.data.previewDomain = side === 'right' ? 'wence' : 'shushu';
    viewPortal.dataset.domain = State.data.previewDomain;
    domainButtons.forEach(function(el, i) { el.setAttribute('aria-pressed', String((i % 2 === 1) === (side === 'right'))); });
    entryButton.textContent = (side === 'right' ? '问策' : '术数') + '入局 ↗';
  }
  function enterDomain(side) {
    if (State.data.view !== 'portal') return;
    setDomain(side);
    if (side === 'left') { qimenUi.tab = 'ziwei'; qimenUi.route = {focus:'setup',topic:'overview'}; }
    if (State.data.viewport === 'mobile' && !State.data.mobileLandscape) {
      if (Sound) Sound.palmOpen(side);
      switchView(side === 'left' ? 'qimen' : 'strategy', side);
    } else Clench.triggerPalmEntry(side, null);
  }
  domainButtons.forEach(function(btn, i) {
    var side = i % 2 === 1 ? 'right' : 'left';
    btn.addEventListener('pointerenter', function(e) {
      if (e.pointerType !== 'touch') { domainHover = true; State.data.mobileCompassHover = side; }
    });
    btn.addEventListener('pointerleave', function() { domainHover = false; State.data.mobileCompassHover = null; touchDomain(); });
    // 触屏双击：触摸设备的 click.detail 恒为 1 且 iOS click 有约 300ms 延迟，
    // 改在 pointerup 上以 600ms 窗口判定；鼠标仍走原生 detail>=2，单击只做预览。
    btn.addEventListener('pointerup', function(e) {
      if (e.pointerType !== 'touch' || (e.button && e.button !== 0)) return;
      if (State.data.view !== 'portal') return;
      var now = performance.now();
      if (lastDomainTap.side === side && now - lastDomainTap.at <= DOMAIN_DOUBLE_TAP_MS) {
        lastDomainTap.side = '';
        lastDomainTap.at = 0;
        enterDomain(side);
        return;
      }
      lastDomainTap.side = side;
      lastDomainTap.at = now;
    });
    btn.addEventListener('click', function(e) {
      setDomain(side);
      if (e.detail >= 2 || (e.detail === 0 && btn.matches(':focus-visible'))) enterDomain(side);
    });
  });
  entryButton.addEventListener('click', function(){ enterDomain(State.data.previewDomain === 'wence' ? 'right' : 'left'); });
  document.querySelectorAll('[data-enter]').forEach(function(btn) { btn.addEventListener('click',function(){enterDomain(btn.dataset.enter);}); });
  setDomain('left');
  document.addEventListener('pointerdown',function(){ domainPressed = true; touchDomain(); },true);
  ['pointerup','pointercancel','blur'].forEach(function(name){window.addEventListener(name,function(){domainPressed=false;touchDomain();},true);});
  ['pointermove','keydown','focusin','focusout','visibilitychange'].forEach(function(name){document.addEventListener(name,touchDomain,{passive:true});});
  var domainVelocity = 0;
  function advanceDomain(now, dt) {
    var st = State.data;
    if (now - domainIdleAt >= 5500) {
      if (document.hidden || st.view !== 'portal' || reducedMotion.matches || domainPressed || domainHover || st.hoverHand || st.hoverZone ||
          document.querySelector('button:hover, input:hover, select:hover, textarea:hover') ||
          document.activeElement?.matches('input,textarea,select,button,[contenteditable=true]') || Clench.isLocked()) touchDomain();
      else setDomain(st.previewDomain === 'wence' ? 'left' : 'right');
    }
    var goal = st.previewDomain === 'wence' ? 1 : 0;
    var old = st.domainMorph;
    if (!reducedMotion.matches && st.viewport === 'mobile' && !st.mobileLandscape) {
      // Exact critically damped step. Retarget in place, including velocity.
      var offset = old - goal;
      var slope = domainVelocity + 10 * offset;
      var decay = Math.exp(-10 * dt);
      domainVelocity = (domainVelocity - 10 * slope * dt) * decay;
      st.domainMorph = goal + (offset + slope * dt) * decay;
      if (Math.abs(st.domainMorph - goal) < 0.002 && Math.abs(domainVelocity) < 0.02) {
        st.domainMorph = goal;
        domainVelocity = 0;
      }
    } else {
      domainVelocity = 0;
      st.domainMorph = reducedMotion.matches ? goal : old + Math.sign(goal-old) * Math.min(Math.abs(goal-old), dt / 0.86);
    }
    if (old !== goal && st.domainMorph === goal) {
      viewPortal.dataset.settled = st.previewDomain;
    } else if (old !== goal) delete viewPortal.dataset.settled;
  }

  // 屏幕变高时浏览器会把超出新上限的 scrollTop 截断成 0。
  // 保留原锚点；只有仍在同一卷且未主动滚动，退出时才恢复原值。
  var readingAnchors = new WeakMap();
  var readingTurn = 0;
  function saveReadingPosition(entering) {
    var turn = ++readingTurn;
    var targets = [].slice.call(document.querySelectorAll('.workspace-layer.is-active .workspace-scroll'));
    var inner = State.data.view === 'qimen' && qimenUi.tab === 'ziwei' &&
      zwFrame?.contentDocument?.querySelector('.zw2-page-scroll');
    if (inner) targets.push(inner);
    var page = [State.data.view, qimenUi.tab, strategyUi.tab,
      inner && inner.querySelector('section:not([hidden])')?.id].join(':');
    var offsets = targets.map(function(el) {
      var anchor = readingAnchors.get(el), current = el.scrollTop;
      if (!entering && anchor && anchor.page === page && Math.abs(anchor.actual-current) < 1) {
        current = anchor.before;
      }
      readingAnchors.delete(el);
      return current;
    });
    requestAnimationFrame(function(){requestAnimationFrame(function(){
      if (turn !== readingTurn) return;
      targets.forEach(function(el,i){
        if (!el.isConnected) return;
        el.scrollTop = offsets[i];
        if (entering) readingAnchors.set(el, {page:page, before:offsets[i], actual:el.scrollTop});
      });
    });});
  }
  var immersionButton = document.getElementById('btnImmersiveToggle');
  var leaveButton = document.getElementById('btnLeaveImmersive');
  function applyImmersive(on) {
    saveReadingPosition(on);
    document.body.classList.toggle('is-immersive', on);
    document.querySelector('.global-topbar').inert = on;
    immersionButton?.setAttribute('aria-pressed', String(on));
    if (on) leaveButton.focus({preventScroll:true});
  }
  function leaveImmersive() {
    if (State.data.mobileLandscape) setMobileLandscape(false);
    else applyImmersive(false);
    if (State.data.view === 'portal') (State.data.viewport === 'mobile' ? btnMobileLandscape : immersionButton)?.focus({preventScroll:true});
  }
  immersionButton?.addEventListener('click', function(){
    if (State.data.viewport === 'mobile') setMobileLandscape(true);
    else applyImmersive(true);
  });
  leaveButton.addEventListener('click',leaveImmersive);
  function handleEscape() {
    if (ZQK.PosterExporter?.closePreview?.()) return;
    if (activeReaderOverlay) closeFullscreenReader();
    else if (document.body.classList.contains('is-immersive')) leaveImmersive();
    else if (State.data.view !== 'portal') releaseToHome();
    else if (Clench.isLocked()) { Clench.resetSequence(); transitionVeil.classList.remove('is-entering'); }
  }
  window.addEventListener('message',function(e){
    if (e.origin !== location.origin || !zwFrame || e.source !== zwFrame.contentWindow || State.data.view !== 'qimen' || qimenUi.tab !== 'ziwei') return;
    var data = e.data || {};
    if (data.type === 'zqk-escape') handleEscape();
    if (data.type === 'zqk-guide' && typeof data.text === 'string' && data.text.trim()) {
      openReadingGuide(typeof data.question === 'string' ? data.question : '', {
        label: '紫微命盘', branch: 'chart', statement: data.text.slice(0, 1200),
        source: { endpoint: '/api/chart/interpret' }
      });
    }
  });
  var chartDeepLink = false;
  function routeLegacyEntry() {
    var url = new URL(location.href);
    var tab = url.searchParams.get('tab');
    if (tab === 'liuyao' || tab === 'face') {
      chartDeepLink = false;
      if (State.data.view !== 'qimen' || qimenUi.tab !== tab) {
        qimenUi.tab = tab;
        qimenUi.route = null;
        switchView('qimen', 'left');
      }
      return;
    }
    if (url.searchParams.get('tab') === 'ziwei' || /^#\/?ziwei(?:[/?]|$)/i.test(url.hash) || history.state?.tab === 'ziwei') {
      chartDeepLink = true;
      if (!chartVisible && (State.data.view !== 'qimen' || qimenUi.tab !== 'ziwei')) { qimenUi.tab = 'ziwei'; switchView('qimen','left'); }
      return;
    }
    if (chartDeepLink) {
      chartDeepLink = false;
      if (State.data.view === 'qimen' && qimenUi.tab === 'ziwei') releaseToHome();
    }
    var oldUrl = url.searchParams.get('tab') === 'xiaoliuren';
    var oldHash = /^#\/?xiaoliuren(?:[/?]|$)/i.test(url.hash);
    var oldState = history.state?.tab === 'xiaoliuren';
    if (!oldUrl && !oldHash && !oldState) return;
    if (oldUrl) url.searchParams.delete('tab');
    if (oldHash) url.hash = '';
    history.replaceState(Object.assign({},history.state,{view:'qimen',tab:'ziwei'}),'',url);
    qimenUi.tab='ziwei'; qimenUi.route={focus:'setup',topic:'overview'};
    switchView('qimen','left');
  }
  window.addEventListener('popstate',routeLegacyEntry);
  window.addEventListener('hashchange',routeLegacyEntry);

  var desktopViewportOverride = null;
  var inDesktopShell = false;
  try {
    inDesktopShell = window.parent !== window && /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  } catch (_) {}

  function applyViewport(vp) {
    var mode = vp === 'mobile' ? 'mobile' : 'wide';
    if (mode === 'wide' && State.data.mobileLandscape) {
      setMobileLandscape(false);
    }
    State.set({ viewport: mode });
    document.body.setAttribute('data-viewport', mode);
    for (var j = 0; j < vpBtns.length; j++) {
      vpBtns[j].classList.toggle('is-active', vpBtns[j].getAttribute('data-set-viewport') === mode);
    }
  }
  // 手机真机（Capacitor 原生壳 / 移动 UA / 触控小屏，含横屏）自动锁定移动态；桌面浏览器自动宽屏，仅桌面预览壳可切换
  var isNativeMobileApp = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  var isMobileHardware = isNativeMobileApp ||
    /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent || '') ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width || 9999, window.screen.height || 9999) <= 920);
  function syncAutoViewport() {
    if (desktopViewportOverride) {
      applyViewport(desktopViewportOverride);
      return;
    }
    if (isMobileHardware) {
      document.body.setAttribute('data-device', 'mobile');
      applyViewport('mobile');
    } else {
      document.body.removeAttribute('data-device');
      applyViewport(window.innerWidth <= 680 ? 'mobile' : 'wide');
    }
  }
  if (inDesktopShell) {
    var initVp = new URL(location.href).searchParams.get('vp');
    if (initVp === 'mobile' || initVp === 'wide') desktopViewportOverride = initVp;
    window.addEventListener('message', function (ev) {
      if (!ev || !ev.data || ev.data.type !== 'zqk-desktop-viewport') return;
      if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(ev.origin || '')) return;
      var nextVp = ev.data.viewport === 'mobile' ? 'mobile' : 'wide';
      if (Sound && nextVp !== State.data.viewport) Sound.softTap();
      desktopViewportOverride = nextVp;
      applyViewport(nextVp);
    });
  }
  syncAutoViewport();
  window.addEventListener('resize', syncAutoViewport);

  // 传感器开关（水平仪召手 + 摇一摇摇龟 + 轻度 3D 视差）
  var btnSensor = document.getElementById('btnSensorToggle');
  var sensorIcon = document.getElementById('sensorIcon');
  function syncSensorBtn(enabled) {
    State.set({ sensorEnabled: !!enabled });
    if (sensorIcon) sensorIcon.textContent = enabled ? '◎' : '◌';
    if (btnSensor) btnSensor.style.opacity = enabled ? '1' : '0.52';
  }
  if (btnSensor) {
    btnSensor.addEventListener('click', function () {
      var next = !State.data.sensorEnabled;
      if (!next) {
        syncSensorBtn(false);
        return;
      }
      if (Motion && typeof Motion.requestPermission === 'function') {
        Promise.resolve(Motion.requestPermission()).then(function (granted) {
          syncSensorBtn(granted !== false);
        });
      } else {
        syncSensorBtn(true);
      }
    });
  }

  // 手机底部水平仪物理离合玄印台交互绑定
  if (btnSummonClutch && Motion) {
    btnSummonClutch.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      e.preventDefault();
      if (btnSummonClutch.setPointerCapture) {
        try { btnSummonClutch.setPointerCapture(e.pointerId); } catch (err) {}
      }
      Motion.engageClutch(e);
    });
    btnSummonClutch.addEventListener('pointermove', function (e) {
      Motion.updateClutchPointer(e);
    });
    btnSummonClutch.addEventListener('pointerup', function () {
      Motion.releaseClutch();
    });
    btnSummonClutch.addEventListener('pointercancel', function () {
      Motion.releaseClutch();
    });
  }
  if (btnQuickRight && Motion) {
    btnQuickRight.addEventListener('click', function () {
      Motion.setLockedHand(State.data.mobileSummon.lockedHand === 'right' ? null : 'right');
    });
  }
  if (btnQuickLeft && Motion) {
    btnQuickLeft.addEventListener('click', function () {
      Motion.setLockedHand(State.data.mobileSummon.lockedHand === 'left' ? null : 'left');
    });
  }

  // 六爻真摇手机起卦：监听加速度计 shake 事件
  State.on('sensor:shake', function () {
    if (State.data.view !== 'qimen' || qimenUi.tab !== 'liuyao') return;
    if (liuyaoUi.yaos.length >= 6) return;
    if (liuyaoUi.autoRolling || !liuyaoUi.stage || liuyaoUi.stage.isBusy()) return;
    tossLiuyaoOnce(false);
  });

  // 桌面指针轻度 3D 视差（背景星仪与器物层次，正文不晃动）
  if (Motion) {
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      var nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      var ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      Motion.setPointerParallax(nx, ny);
    }, { passive: true });
  }

  // 音效开关（持久化 + 清音开启回响）
  var btnAudio = document.getElementById('btnAudioToggle');
  var audioIcon = document.getElementById('audioIcon');
  function syncAudioBtnUi(enabled) {
    if (audioIcon) audioIcon.textContent = enabled ? '♪' : '✕';
    if (btnAudio) {
      btnAudio.classList.toggle('is-muted', !enabled);
      btnAudio.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      btnAudio.title = enabled ? '关闭清音音效' : '开启清音音效';
    }
  }
  syncAudioBtnUi(Sound ? Sound.isEnabled() : State.data.audioEnabled !== false);
  if (btnAudio) {
    btnAudio.addEventListener('click', function () {
      var next = !(Sound ? Sound.isEnabled() : State.data.audioEnabled);
      if (Sound) Sound.setEnabled(next, next);
      else State.set({ audioEnabled: next });
      syncAudioBtnUi(next);
    });
  }

  // 后端接入配置抽屉
  var apiDrawer = document.getElementById('apiDrawer');
  var apiBackdrop = document.getElementById('apiBackdrop');
  var apiModeLabel = document.getElementById('apiModeLabel');
  var btnModeMock = document.getElementById('btnModeMock');
  var btnModeLive = document.getElementById('btnModeLive');
  var apiBaseUrlInput = document.getElementById('apiBaseUrlInput');
  var apiTokenInput = document.getElementById('apiTokenInput');
  var apiHealthStatus = document.getElementById('apiHealthStatus');
  var pendingApiMode = ApiClient ? ApiClient.getConfig().mode : 'mock';

  function syncApiConfigUi() {
    if (!ApiClient) return;
    var cfg = ApiClient.getConfig();
    pendingApiMode = cfg.mode;
    if (apiModeLabel) apiModeLabel.textContent = cfg.mode === 'live' ? 'Live' : 'Mock';
    if (btnModeMock) btnModeMock.classList.toggle('is-active', cfg.mode === 'mock');
    if (btnModeLive) btnModeLive.classList.toggle('is-active', cfg.mode === 'live');
    if (apiBaseUrlInput) apiBaseUrlInput.value = cfg.baseUrl || '';
    if (apiTokenInput) apiTokenInput.value = cfg.token || '';
    if (apiHealthStatus) {
      apiHealthStatus.className = 'api-status-pill';
      apiHealthStatus.textContent = cfg.mode === 'live'
        ? '当前模式：真实后端（' + (cfg.baseUrl || '同源 /api') + '）'
        : '当前模式：离线 Mock（无需启动后端即可演示）';
    }
  }

  function toggleApiDrawer(open) {
    if (open) syncApiConfigUi();
    if (apiDrawer) apiDrawer.classList.toggle('is-open', open);
    if (apiBackdrop) apiBackdrop.classList.toggle('is-open', open);
  }

  var btnOpenApi = document.getElementById('btnOpenApiConfig');
  var btnCloseApi = document.getElementById('btnCloseApiConfig');
  if (btnOpenApi) btnOpenApi.addEventListener('click', function () { if (Sound) Sound.paperFlip(); toggleApiDrawer(true); });
  if (btnCloseApi) btnCloseApi.addEventListener('click', function () { if (Sound) Sound.softTap(); toggleApiDrawer(false); });
  if (apiBackdrop) apiBackdrop.addEventListener('click', function () { if (Sound) Sound.softTap(); toggleApiDrawer(false); });

  [btnModeMock, btnModeLive].forEach(function (btn) {
    if (!btn) return;
    btn.addEventListener('click', function () {
      pendingApiMode = this.getAttribute('data-api-mode');
      if (btnModeMock) btnModeMock.classList.toggle('is-active', pendingApiMode === 'mock');
      if (btnModeLive) btnModeLive.classList.toggle('is-active', pendingApiMode === 'live');
    });
  });

  var btnSaveApi = document.getElementById('btnSaveApiConfig');
  if (btnSaveApi) {
    btnSaveApi.addEventListener('click', function () {
      if (!ApiClient) return;
      ApiClient.setConfig({
        mode: pendingApiMode,
        baseUrl: apiBaseUrlInput ? apiBaseUrlInput.value : '',
        token: apiTokenInput ? apiTokenInput.value : ''
      });
      syncApiConfigUi();
      if (apiHealthStatus) {
        apiHealthStatus.className = 'api-status-pill is-ok';
        apiHealthStatus.textContent = '配置已保存（' + (pendingApiMode === 'live' ? '实时后端' : '离线 Mock') + '）';
      }
      // 紫微内页自行订阅 api:config。切换配置不得隐式提交出生信息。
    });
  }

  var btnTestHealth = document.getElementById('btnTestApiHealth');
  if (btnTestHealth) {
    btnTestHealth.addEventListener('click', function () {
      if (!ApiClient) return;
      ApiClient.setConfig({
        baseUrl: apiBaseUrlInput ? apiBaseUrlInput.value : '',
        token: apiTokenInput ? apiTokenInput.value : ''
      });
      if (apiHealthStatus) {
        apiHealthStatus.className = 'api-status-pill';
        apiHealthStatus.textContent = '正在探测 /healthz …';
      }
      ApiClient.checkHealth().then(function (r) {
        if (!apiHealthStatus) return;
        apiHealthStatus.className = 'api-status-pill ' + (r.ok ? 'is-ok' : 'is-err');
        apiHealthStatus.textContent = r.ok
          ? '后端连通正常（' + r.latencyMs + 'ms · ' + r.detail + '）'
          : '无法连通后端：' + r.detail;
      });
    });
  }
  syncApiConfigUi();

  // 前端一键热更新（OTA）按钮绑定
  var otaVerEl = document.getElementById('otaCurrentVer');
  var otaStatusEl = document.getElementById('otaStatusText');
  var otaProgressWrap = document.getElementById('otaProgressWrap');
  var otaProgressFill = document.getElementById('otaProgressFill');
  var btnOtaCheck = document.getElementById('btnOtaCheckUpdate');
  var btnOtaRollback = document.getElementById('btnOtaRollback');
  var latestOtaInfo = null;

  if (ZQK.OTA && otaVerEl) {
    otaVerEl.textContent = 'v' + ZQK.OTA.getConfig().currentVersion;
  }
  if (btnOtaCheck && ZQK.OTA) {
    btnOtaCheck.addEventListener('click', function () {
      if (btnOtaCheck.disabled) return;
      btnOtaCheck.disabled = true;
      if (latestOtaInfo && latestOtaInfo.hasUpdate) {
        if (otaProgressWrap) otaProgressWrap.style.display = 'block';
        ZQK.OTA.applyHotUpdate(latestOtaInfo, function (pct, msg) {
          if (otaProgressFill) otaProgressFill.style.width = Math.max(0, Math.min(100, pct)) + '%';
          if (otaStatusEl && msg) otaStatusEl.textContent = msg;
        }).then(function (r) {
          btnOtaCheck.disabled = false;
          if (r.ok) {
            if (otaStatusEl) otaStatusEl.textContent = '已热更新至 v' + r.version + '，即将自动生效！';
            if (otaVerEl) otaVerEl.textContent = 'v' + r.version;
          } else {
            if (otaStatusEl) otaStatusEl.textContent = r.message || ('热更新失败：' + (r.error || '未知错误'));
          }
        });
        return;
      }

      if (otaStatusEl) otaStatusEl.textContent = '正在连接 GitHub 检查前端最新版本…';
      ZQK.OTA.checkUpdate().then(function (res) {
        btnOtaCheck.disabled = false;
        if (!res.ok) {
          var is404 = String(res.error || '').indexOf('404') !== -1;
          if (otaStatusEl) {
            otaStatusEl.textContent = is404
              ? '检查失败：HTTP 404（GitHub 仓库当前为私有，改为 Public 公开后即可一键热更新）'
              : ('检查失败：' + res.error);
          }
          return;
        }
        latestOtaInfo = res;
        if (otaVerEl) otaVerEl.textContent = 'v' + res.currentVersion;
        if (res.hasUpdate) {
          if (otaStatusEl) otaStatusEl.textContent = '发现新版 v' + res.latestVersion + '：' + res.notes;
          btnOtaCheck.textContent = '立即热更新至 v' + res.latestVersion;
        } else {
          if (otaStatusEl) otaStatusEl.textContent = '当前已是最新前端版本（v' + res.currentVersion + '）。';
          btnOtaCheck.textContent = '重新检查热更新';
        }
      });
    });
  }
  if (btnOtaRollback && ZQK.OTA) {
    btnOtaRollback.addEventListener('click', function () {
      ZQK.OTA.rollbackToBuiltin().then(function (r) {
        if (otaStatusEl) {
          otaStatusEl.textContent = r.ok ? '已回滚到安装包内置初始版本。' : (r.message || r.error || '当前环境无需回滚');
        }
      });
    });
  }

  // 启动时自动探活 server-chart 后端并刷新顶栏状态
  if (ApiClient && ApiClient.getConfig().mode === 'live') {
    ApiClient.checkHealth().then(function (r) {
      if (apiModeLabel) {
        apiModeLabel.textContent = r.ok ? '在线后端' : 'Live（离线）';
      }
      if (apiHealthStatus && r.ok) {
        apiHealthStatus.className = 'api-status-pill is-ok';
        apiHealthStatus.textContent = '后端已连通（' + r.latencyMs + 'ms · ' + r.detail + '）';
      }
    });
  }

  // 绑定顶栏合并式流金导航切换
  if (leftWsNav) {
    var lNavBtns = leftWsNav.querySelectorAll('[data-left-tab]');
    for (var li = 0; li < lNavBtns.length; li++) {
      lNavBtns[li].addEventListener('click', function () {
        var next = this.getAttribute('data-left-tab');
        if (next === qimenUi.tab) return;
        if (Sound) Sound.paperFlip();
        destroyLiuyaoStage();
        qimenUi.tab = next;
        renderQimenWorkspace();
        turnWorkspaceFolio(document.getElementById('qimenWorkspaceMount'));
      });
    }
  }
  document.getElementById('guideNewDialogue').addEventListener('click', function () {
    if (!ZQK.GuideDialogue.reset()) return;
    resetGuide();
    strategyUi.classicGuide = false;
    strategyUi.source = 'draft';
    strategyUi.error = strategyUi.aiText = strategyUi.reviewFeedback = '';
    strategyUi.tab = 'ask';
    strategyUi.report = null;
    strategyUi.customQuery = '';
    strategyUi.bridge = strategyUi.guideReference = null;
    renderStrategyWorkspace();
    ZQK.GuideDrawer.close();
    document.querySelector('#viewStrategy .dialogue-form textarea, #maoQueryInput')?.focus();
  });
  if (rightWsNav) {
    var rNavBtns = rightWsNav.querySelectorAll('[data-right-tab]');
    for (var ri = 0; ri < rNavBtns.length; ri++) {
      rNavBtns[ri].addEventListener('click', function () {
        var next = this.getAttribute('data-right-tab');
        ZQK.GuideDrawer.close();
        if (next === strategyUi.tab) return;
        if (Sound) Sound.paperFlip();
        strategyUi.tab = next;
        strategyUi.error = '';
        renderStrategyWorkspace();
        turnWorkspaceFolio(document.getElementById('strategyWorkspaceMount'));
        if (next === 'today') loadTodayGuides();
        else if (next === 'history') loadGuideHistory();
      });
    }
  }

  // 绑定收页归掌按钮与空白遮罩，及 Esc 快捷键
  var backBtns = document.querySelectorAll('[data-action="release-home"]');
  for (var b = 0; b < backBtns.length; b++) {
    backBtns[b].addEventListener('click', releaseToHome);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !e.defaultPrevented) handleEscape();
  });

  // 绑定两只手热区 + 掌上字区悬停命中检测
  Clench.bindHotspot(hotspotLeft, 'left');
  Clench.bindHotspot(hotspotRight, 'right');

  var handCanvasWrap = document.getElementById('handCanvasWrap');
  var wrapTapDown = null;
  if (handCanvasWrap) {
    handCanvasWrap.addEventListener('pointermove', function (e) {
      if (State.data.view !== 'portal') return;
      var hit = ZQK.HandArtV1.hitTest(canvasV1, e.clientX, e.clientY);
      State.data.hoverZone = hit;
      handCanvasWrap.style.cursor = hit ? 'pointer' : '';
    });
    handCanvasWrap.addEventListener('pointerleave', function () {
      State.data.hoverZone = null;
      handCanvasWrap.style.cursor = '';
      wrapTapDown = null;
    });
    handCanvasWrap.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      if (State.data.view !== 'portal') return;
      if (e.target.closest('.hand-hotspot')) return;
      wrapTapDown = { x: e.clientX, y: e.clientY };
    });
    handCanvasWrap.addEventListener('pointerup', function (e) {
      if (e.button && e.button !== 0) return;
      var start = wrapTapDown;
      wrapTapDown = null;
      if (!start || State.data.view !== 'portal') return;
      if (e.target.closest('.hand-hotspot')) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 22) return;
      var hit = ZQK.HandArtV1.hitTest(canvasV1, e.clientX, e.clientY);
      if (hit) {
        if (hit.summonOnly && Motion && Motion.setLockedHand) {
          Motion.setLockedHand(hit.hand);
          return;
        }
        Clench.triggerPalmEntry(hit.hand, hit);
      } else {
        // 点击空白处：触发东方星纹微发光涟漪 + 罗盘共振交互动画
        if (ZQK.HandArtV1.triggerAmbientTap) {
          ZQK.HandArtV1.triggerAmbientTap(canvasV1, e.clientX, e.clientY);
        }
        if (Sound && Sound.softTap) Sound.softTap();
      }
    });
    handCanvasWrap.addEventListener('pointercancel', function () {
      wrapTapDown = null;
    });
  }

  // 初始化显示状态
  canvasV1.style.display = 'block';
  updateGanzhiClock();
  setInterval(updateGanzhiClock, 30000);

  // 主渲染循环（进入子页面时停止首页重绘，彻底消除后台空转卡顿）
  var lastFrame = performance.now();
  // 绕双掌公转的昼日 / 夜月星仪（贴合素宣金石星轨，点击进入独立塔罗星盘）
  var celestialOrbit = { angle: -0.62, hovering: false };
  var orbDrag = null, orbReturn = null, orbLane = null, suppressOrbClick = false;

  function orbPointerPosition(event, box) {
    var rotated = document.body.classList.contains('is-landscape-rotated');
    var u = (event.clientX - box.left) / box.width;
    var v = (event.clientY - box.top) / box.height;
    return rotated ? { u: v, v: 1 - u } : { u: u, v: v };
  }
  function limitOrbOffset(value) {
    return Math.max(-1, Math.min(1, value));
  }

  if (btnPortalCelestial) {
    btnPortalCelestial.addEventListener('pointerdown', function (e) {
      if (!orbLane || !e.isPrimary || e.button !== 0) return;
      suppressOrbClick = false;
      var box = portalCelestialOrbit.getBoundingClientRect();
      var start = orbPointerPosition(e, box);
      orbDrag = { id:e.pointerId, x:e.clientX, y:e.clientY, box:box, start:start, u:orbLane.u, v:orbLane.v };
      btnPortalCelestial.setPointerCapture(e.pointerId);
    });
    btnPortalCelestial.addEventListener('pointermove', function (e) {
      if (!orbDrag || orbDrag.id !== e.pointerId) return;
      if (!suppressOrbClick && Math.hypot(e.clientX-orbDrag.x,e.clientY-orbDrag.y)<6) return;
      suppressOrbClick = true;
      var pointer = orbPointerPosition(e, orbDrag.box);
      orbReturn = {
        u: limitOrbOffset(orbDrag.u + (pointer.u - orbDrag.start.u) * orbLane.w / orbLane.halfWidth),
        v: limitOrbOffset(orbDrag.v + (pointer.v - orbDrag.start.v) * orbLane.h / orbLane.halfHeight),
        elapsed: 0
      };
    });
    btnPortalCelestial.addEventListener('lostpointercapture', function (e) {
      if (orbDrag && orbDrag.id === e.pointerId) orbDrag = null;
      // Capture can deliver pointerenter even after the mouse left the button.
      celestialOrbit.hovering = e.pointerType !== 'touch' && btnPortalCelestial.matches(':hover');
    });
    btnPortalCelestial.addEventListener('pointerenter', function (e) {
      celestialOrbit.hovering = e.pointerType !== 'touch';
    });
    btnPortalCelestial.addEventListener('pointerleave', function () {
      celestialOrbit.hovering = false;
    });
    btnPortalCelestial.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (ev.detail && suppressOrbClick) { ev.preventDefault(); return; }
      var isDay = State.data.colorMode === 'day';
      var glowCol = isDay ? 'rgba(182, 136, 59, 0.16)' : 'rgba(148, 122, 224, 0.18)';
      if (transitionVeil) {
        transitionVeil.style.background = 'radial-gradient(circle at center, ' + glowCol + ' 0%, transparent 72%)';
        transitionVeil.classList.add('is-entering');
        setTimeout(function () {
          transitionVeil.classList.remove('is-entering');
        }, 280);
      }
      switchView('tarot', 'celestial');
    });
  }

  var lastOrbitW = 0;
  var lastOrbitH = 0;
  // 宽屏内嵌的手机预览与浏览器视口不同。只在容器变化时更新，避免每帧量取布局。
  var orbitW = 0;
  var orbitH = 0;
  if (portalCelestialOrbit && window.ResizeObserver) {
    var orbitObserver = new ResizeObserver(function (entries) {
      var box = entries[0].contentRect;
      orbitW = box.width;
      orbitH = box.height;
    });
    orbitObserver.observe(portalCelestialOrbit);
  }
  function stepCelestialOrbit(dt) {
    if (!portalCelestialOrbit || !btnPortalCelestial) return;
    var w = orbitW || portalCelestialOrbit.clientWidth;
    var h = orbitH || portalCelestialOrbit.clientHeight;
    if (w < 10 || h < 10) return;

    // 日月只在题签下方或双掌中缝小幅运行，不再横穿盘文或指节热区。
    var portrait = State.data.viewport === 'mobile' && !State.data.mobileLandscape;
    var crestGap = h * 0.49 - Math.min(w * 0.445, h * 0.295) * 1.22;
    var room = portrait && crestGap >= 198;
    var cx = portrait && !room ? w - 45 : w * 0.5;
    var cy = portrait ? (room ? (crestGap + 98) * 0.5 : 139) : h * 0.49;
    // Stay in the clearing above the portrait dial or between the desktop palms.
    // The drag and the return use the same rectangle, so the return stays clear.
    var halfWidth = portrait ? (room ? Math.min(94, w * 0.24) : 7) : Math.min(63, w * 0.052);
    var halfHeight = portrait ? (room ? 10 : 6) : Math.min(86, h * 0.12);
    var rx = halfWidth * 0.68;
    var ry = halfHeight * 0.72;

    // 仅在容器尺寸变化时更新轨道环布局尺寸
    if (portalOrbitRing && (w !== lastOrbitW || h !== lastOrbitH)) {
      lastOrbitW = w;
      lastOrbitH = h;
      portalOrbitRing.style.left = cx.toFixed(1) + 'px';
      portalOrbitRing.style.top = cy.toFixed(1) + 'px';
      portalOrbitRing.style.width = (rx * 2).toFixed(1) + 'px';
      portalOrbitRing.style.height = (ry * 2).toFixed(1) + 'px';
    }

    var paused = orbDrag || celestialOrbit.hovering ||
      btnPortalCelestial.matches(':focus-visible') || reducedMotion.matches;
    if (!paused) celestialOrbit.angle = (celestialOrbit.angle + dt * 0.38) % (2 * Math.PI);

    var u = Math.cos(celestialOrbit.angle) * rx / halfWidth;
    var v = Math.sin(celestialOrbit.angle) * ry / halfHeight;
    if (orbReturn) {
      if (!paused) orbReturn.elapsed = Math.min(2.2, orbReturn.elapsed + dt);
      var t = orbReturn.elapsed / 2.2;
      var eased = t * t * (3 - 2 * t);
      u = orbReturn.u + (u - orbReturn.u) * eased;
      v = orbReturn.v + (v - orbReturn.v) * eased;
      if (t === 1) orbReturn = null;
    }
    orbLane = { w:w, h:h, halfWidth:halfWidth, halfHeight:halfHeight, u:u, v:v };
    var x = cx + u * halfWidth;
    var y = cy + v * halfHeight;
    btnPortalCelestial.style.transform =
      'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
  }

  var lastHoverAttr = '';
  function tick(now) {
    var dt = Math.min(0.05, (now - lastFrame) * 0.001);
    lastFrame = now;

    if (Motion) Motion.step(dt);

    if (State.data.view === 'portal' || now < portalAnimUntil) {
      Clench.step(now, dt);
      if (State.data.view === 'portal') {
        advanceDomain(now, dt);
        syncMobileSummonUi();
        stepCelestialOrbit(dt);

        var hoverSide = State.data.hoverHand || (State.data.hoverZone ? State.data.hoverZone.hand : '') || '';
        if (viewPortal && hoverSide !== lastHoverAttr) {
          lastHoverAttr = hoverSide;
          if (hoverSide) viewPortal.setAttribute('data-hover-hand', hoverSide);
          else viewPortal.removeAttribute('data-hover-hand');
        }
      }

      if (State.data.view === 'portal') syncHotspots(ZQK.HandArtV1.render(canvasV1, State.data, now));
    }
    if (State.data.view === 'qimen' && qimenUi.tab === 'liuyao' && liuyaoUi.stage && liuyaoUi.stage.setTilt) {
      // 同步手机实时重力倾角到 3D 纸上六爻引擎（倾屏滚钱）
      var ms = State.data.mobileSummon;
      liuyaoUi.stage.setTilt(ms.gammaDeg || 0, ms.betaDeg || 0);
    }

    requestAnimationFrame(tick);
  }

  // =========================================================================
  // 安卓返回键 · 按页面栈逐层回退
  // 原生壳 MainActivity 把系统返回键转发到 ZQK.Back.press()：
  //   返回 true  → 本次返回已在应用内消化（回上一页或收起浮层）；
  //   返回 false → 已在双掌首页，交给系统退到桌面。
  // 层级顺序与界面一致：全屏精读 → 全局设置抽屉 → 沉浸 → 卷内浮层 → 卷内子页 → 首页。
  // =========================================================================
  function closeZiweiLayers() {
    var doc = null;
    try { doc = zwFrame && zwFrame.contentDocument; } catch (_) { doc = null; }
    if (!doc) return false;
    var reader = doc.getElementById('zw2ReaderOverlay');
    var closeReader = doc.getElementById('zw2BtnCloseReader');
    if (reader && !reader.hidden && closeReader) { closeReader.click(); return true; }
    var sheet = doc.getElementById('zw2Sheet');
    var closeSheet = doc.getElementById('zw2BtnCloseSheet');
    if (sheet && sheet.classList.contains('is-open') && closeSheet) { closeSheet.click(); return true; }
    return false;
  }

  function backInStrategy() {
    if (ZQK.GuideDrawer && ZQK.GuideDrawer.isOpen()) { ZQK.GuideDrawer.close(); return true; }
    if (strategyUi.tab !== 'ask') {
      if (Sound) Sound.paperFlip();
      strategyUi.tab = 'ask';
      strategyUi.error = '';
      renderStrategyWorkspace();
      turnWorkspaceFolio(strategyMount);
      return true;
    }
    // 定策详情 / 历史对话：先回原来的列表卷；没有来处就回到起策页。
    if (strategyUi.guideId || strategyUi.localDetail || strategyUi.failedDetail) {
      var origin = strategyUi.detailOriginTab;
      if (origin === 'today' || origin === 'history') {
        resetGuide();
        strategyUi.tab = origin;
        strategyUi.error = '';
        strategyUi.classicGuide = false;
        strategyUi.report = null;
        strategyUi.aiText = '';
        strategyUi.customQuery = '';
        strategyUi.bridge = strategyUi.guideReference = null;
        renderStrategyWorkspace();
        turnWorkspaceFolio(strategyMount);
        if (origin === 'today') loadTodayGuides(); else loadGuideHistory();
        return true;
      }
      if (ZQK.GuideDialogue && !ZQK.GuideDialogue.reset()) return true; // 正在请求，稍后再退
      resetGuide();
      strategyUi.classicGuide = false;
      strategyUi.report = null;
      strategyUi.customQuery = '';
      strategyUi.bridge = strategyUi.guideReference = null;
      renderStrategyWorkspace();
      turnWorkspaceFolio(strategyMount);
      return true;
    }
    // 原版推演结果：退回起策输入，而不是直接离开整卷。
    if (strategyUi.report) {
      if (ZQK.GuideDialogue && !ZQK.GuideDialogue.reset()) return true;
      resetGuide();
      strategyUi.report = null;
      strategyUi.aiText = '';
      renderStrategyWorkspace();
      turnWorkspaceFolio(strategyMount);
      return true;
    }
    // 对话已定下行动：退回新一轮起策，而不是直接离开整卷。
    if (ZQK.GuideDialogue && ZQK.GuideDialogue.isSettled && ZQK.GuideDialogue.isSettled()) {
      if (!ZQK.GuideDialogue.reset()) return true;
      renderStrategyWorkspace();
      turnWorkspaceFolio(strategyMount);
      return true;
    }
    return false;
  }

  function backInQimen() {
    if (qimenUi.tab === 'liuyao') {
      // 六爻：已摇过钱（起卦中或已成卦）先回起卦输入，再按才回紫微经折。
      if (liuyaoUi.stage && liuyaoUi.stage.isBusy && liuyaoUi.stage.isBusy()) return true;
      if (liuyaoUi.yaos.length || liuyaoUi.result) {
        if (Sound) Sound.paperFlip();
        resetLiuyaoRound();
        return true;
      }
    }
    if (qimenUi.tab === 'face' && ZQK.FacePanel && ZQK.FacePanel.back && ZQK.FacePanel.back()) return true;
    if (qimenUi.tab !== 'ziwei') {
      if (Sound) Sound.paperFlip();
      destroyLiuyaoStage();
      qimenUi.tab = 'ziwei';
      qimenUi.route = null;
      renderQimenWorkspace();
      turnWorkspaceFolio(qimenMount);
      return true;
    }
    // 紫微经折是内嵌卷：先让它收起自己的全屏精读 / 展卷，再退回双掌。
    if (closeZiweiLayers()) return true;
    return false;
  }

  // 首页「再按一次返回桌面」提示：第一次按返回只给素宣小笺提示，2 秒内再按才交系统退出。
  var BACK_EXIT_WINDOW_MS = 2000;
  var backExitArmedAt = 0;
  var backExitHintTimer = 0;
  function hideBackExitHint() {
    if (backExitHintTimer) { clearTimeout(backExitHintTimer); backExitHintTimer = 0; }
    backExitArmedAt = 0;
    var hint = document.getElementById('backExitHint');
    if (hint) hint.classList.remove('is-show');
  }
  function showBackExitHint() {
    var hint = document.getElementById('backExitHint');
    if (!hint) return;
    hint.classList.add('is-show');
    if (backExitHintTimer) clearTimeout(backExitHintTimer);
    backExitHintTimer = setTimeout(function () {
      backExitHintTimer = 0;
      backExitArmedAt = 0;
      hint.classList.remove('is-show');
    }, BACK_EXIT_WINDOW_MS);
  }

  function pressBack() {
    try {
      if (ZQK.PosterExporter?.closePreview?.()) return true;
      if (activeReaderOverlay) { closeFullscreenReader(); return true; }
      if (apiDrawer && apiDrawer.classList.contains('is-open')) { toggleApiDrawer(false); return true; }
      if (document.body.classList.contains('is-immersive')) { leaveImmersive(); return true; }
      var view = State.data.view;
      if (view !== 'portal') hideBackExitHint();
      // 卷内已无可退的子页/浮层时，回双掌首页（仍算应用内消化），首页才交系统退出。
      if (view === 'strategy' && backInStrategy()) return true;
      if (view === 'qimen' && backInQimen()) return true;
      if (view === 'tarot' && ZQK.TarotPanel && ZQK.TarotPanel.back && ZQK.TarotPanel.back()) return true;
      if (view !== 'portal') { releaseToHome(); return true; }
      // 首页：开场卷还在播就先收卷，再按才进入退出确认。
      var root = document.documentElement;
      var introSkip = root.dataset.inkEntry ? document.getElementById('inkEntrySkip')
        : root.dataset.csIntro ? document.getElementById('csSkip') : null;
      if (introSkip) { introSkip.click(); return true; }
      // 首页：第一次按返回给「再按一次返回桌面」提示，窗口期内再按才返回 false 让原生退出。
      var now = Date.now();
      if (backExitArmedAt && now - backExitArmedAt <= BACK_EXIT_WINDOW_MS) {
        hideBackExitHint();
        return false;
      }
      backExitArmedAt = now;
      showBackExitHint();
      return true;
    } catch (err) {
      if (window.console && console.error) console.error('[ZQK.Back]', err);
      if (State.data.view !== 'portal') {
        try { releaseToHome(); } catch (_) {}
        return true;
      }
      return false;
    }
  }

  ZQK.Back = { press: pressBack };

  routeLegacyEntry();
  requestAnimationFrame(tick);
})();
