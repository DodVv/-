/* ==========================================================================
 * 掌中乾坤 · 紫微经折乙版（左下精密机关刻度条 ↔ 右上 3D 六轨实时联动控制器）
 * ========================================================================== */
(function (global) {
  'use strict';

  var ZQK = global.ZQK || {};
  var Astro = ZQK.ZiweiV2Astrolabe;
  var LunarCal = ZQK.LunarCal || null;
  var Sound = ZQK.SoundEngine || null;
  if (!Astro) return;

  var CITIES = Astro.CITIES;
  var SHICHEN = Astro.SHICHEN;
  var MONTH_CN = Astro.MONTH_CN;
  var MONTH_JIAN = Astro.MONTH_JIAN;
  var DAY_CN = Astro.DAY_CN;
  var PALACES_12 = Astro.PALACES_12;
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var TOPICS = [
    { id: 'overview', label: '命格总览' },
    { id: 'personality', label: '性格特质' },
    { id: 'career', label: '事业职业' },
    { id: 'wealth', label: '财富运势' },
    { id: 'love', label: '感情婚姻' },
    { id: 'health', label: '健康状况' },
    { id: 'move', label: '迁移外出' },
    { id: 'friends', label: '人际贵人' },
    { id: 'home', label: '田宅资产' },
    { id: 'spirit', label: '福德心性' },
    { id: 'parents', label: '父母长辈' },
    { id: 'family', label: '兄弟合伙' },
    { id: 'children', label: '子女缘分' }
  ];

  var form = {
    name: '演示盘',
    gender: 'male',
    year: 2002,
    month: 6,
    day: 15,
    hour: 10,
    minute: 30,
    unknownTime: false,
    city: '北京',
    longitude: 116.40
  };

  var activeTrack = null;
  var lastAnchors = {};
  var lastChart = null;
  var activeSheetTab = 'overview';
  var selectedBranch = 0;
  var interpretState = { topic: 'overview', loading: false, text: '', meta: '', question: '', promptText: '', loadingPrompt: false };
  var audioOn = true;
  var lastTickAt = 0;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatRichProse(raw) {
    if (!raw) return '';
    var lines = String(raw).replace(/\r\n/g, '\n').split('\n');
    var html = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) continue;
      var hMatch = /^#{1,4}\s+(.+)$/.exec(line);
      if (hMatch) {
        html.push('<div class="zw2-prose-h">' + escHtml(hMatch[1].replace(/\*\*/g, '')) + '</div>');
        continue;
      }
      var bulletMatch = /^(?:[-*•]|\d+[.、)])\s+(.+)$/.exec(line);
      var body = bulletMatch ? bulletMatch[1] : line;
      var formatted = escHtml(body).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      if (bulletMatch) {
        html.push('<div class="zw2-prose-li"><span class="zw2-prose-dot">◆</span><span>' + formatted + '</span></div>');
      } else {
        html.push('<p class="zw2-prose-p">' + formatted + '</p>');
      }
    }
    return html.join('');
  }

  function playRatchet(intensity) {
    if (!audioOn || !Sound) return;
    var now = performance.now();
    if (now - lastTickAt < 42) return;
    lastTickAt = now;
    if (typeof Sound.unlock === 'function') Sound.unlock();
    if (typeof Sound.ratchetTick === 'function') {
      Sound.ratchetTick(intensity || 0.7);
    } else if (typeof Sound.tap === 'function') {
      Sound.tap();
    }
  }

  var CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  function toCnDigits(num) {
    return String(Math.round(num)).replace(/\d/g, function (d) { return CN_DIGITS[Number(d)] || d; });
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // ==================== 历法小工具（农历换算一律走 ZQK.LunarCal，前端不再猜） ====================
  function daysInFormMonth() {
    if (!LunarCal) return 31;
    return LunarCal.solarMonthDays(form.year, form.month);
  }

  /** 当前表单公历日对应的真实农历；表里没有就返回 null，绝不回退成「公历号当农历号」 */
  function lunarOfForm() {
    if (!LunarCal) return null;
    return LunarCal.solarToLunar(form.year, form.month, form.day);
  }

  function lunarDayLabel(lunar) {
    if (!lunar) return '';
    return LunarCal.dayName(lunar.day);
  }

  function lunarFullLabel(lunar) {
    if (!lunar) return '';
    return LunarCal.monthName(lunar.month, lunar.isLeapMonth) + LunarCal.dayName(lunar.day);
  }

  /** 把 form.day 收进当月天数（改月份/年份后 2 月 30 号这种必须清掉） */
  function clampFormDay() {
    var max = daysInFormMonth();
    if (form.day > max) form.day = max;
    if (form.day < 1) form.day = 1;
    return max;
  }

  function getCityObj(name) {
    for (var i = 0; i < CITIES.length; i++) {
      if (CITIES[i].name === name) return CITIES[i];
    }
    return CITIES[0];
  }

  function getCityIndex(name) {
    for (var i = 0; i < CITIES.length; i++) {
      if (CITIES[i].name === name) return i;
    }
    return 0;
  }

  // DOM 引用
  var canvas = document.getElementById('zw2Canvas');
  var liveReadout = document.getElementById('zw2LiveReadout');
  var trackStatus = document.getElementById('zw2TrackStatus');
  var province = document.getElementById('zw2Province');
  var leapMonth = document.getElementById('zw2Leap');
  var save = document.getElementById('zw2Save');
  var audioBtn = document.getElementById('zw2AudioBtn');
  var inputName = document.getElementById('zw2InputName');

  var rangeYear = document.getElementById('zw2RangeYear');
  var inputYear = document.getElementById('zw2InputYear');
  var subYear = document.getElementById('zw2SubYear');

  var rangeMonth = document.getElementById('zw2RangeMonth');
  var inputMonth = document.getElementById('zw2InputMonth');
  var subMonth = document.getElementById('zw2SubMonth');

  var rangeDay = document.getElementById('zw2RangeDay');
  var inputDay = document.getElementById('zw2InputDay');
  var subDay = document.getElementById('zw2SubDay');

  var rangeTime = document.getElementById('zw2RangeTime');
  var inputTime = document.getElementById('zw2InputTime');
  var subTime = document.getElementById('zw2SubTime');
  var btnUnknownTime = document.getElementById('zw2BtnUnknownTime');
  var timeNote = document.getElementById('zw2TimeNote');
  var timeDialRow = rangeTime ? rangeTime.closest('.zw2-dial-row') : null;

  var rangeCity = document.getElementById('zw2RangeCity');
  var selectCity = document.getElementById('zw2SelectCity');
  var subCity = document.getElementById('zw2SubCity');
  var inputLon = document.getElementById('zw2InputLon');
  var provinceByIndex = ['北京','上海','广东','广东','浙江','江苏','四川','重庆','湖北','陕西','辽宁','新疆'];
  var quickCoordBtn = document.getElementById('zw2QuickCoord');
  var quickUnknownBtn = document.getElementById('zw2QuickUnknown');

  var subGender = document.getElementById('zw2SubGender');
  var valGender = document.getElementById('zw2ValGender');
  var heroYear = document.getElementById('zw2HeroYear');
  var heroMonth = document.getElementById('zw2HeroMonth');
  var heroDay = document.getElementById('zw2HeroDay');
  var heroTime = document.getElementById('zw2HeroTime');
  var heroCity = document.getElementById('zw2HeroCity');

  var tabValGender = document.getElementById('zw2TabValGender');
  var tabValYear = document.getElementById('zw2TabValYear');
  var tabValMonth = document.getElementById('zw2TabValMonth');
  var tabValDay = document.getElementById('zw2TabValDay');
  var tabValTime = document.getElementById('zw2TabValTime');
  var tabValCity = document.getElementById('zw2TabValCity');

  var colophonDate = document.getElementById('zw2ColophonDate');
  var colophonPlace = document.getElementById('zw2ColophonPlace');
  var colophonPoem = document.getElementById('zw2ColophonPoem');

  var binBtns = document.querySelectorAll('.zw2-bin-btn');
  var tabBtns = document.querySelectorAll('.zw2-tab');
  var stepBtns = document.querySelectorAll('.zw2-step-btn');
  var gaugeEls = document.querySelectorAll('.zw2-gauge');
  var consoleEl = document.getElementById('zw2Console');

  var tetherPath = document.getElementById('zw2TetherPath');
  var tetherDotStart = document.getElementById('zw2TetherDotStart');
  var tetherDotEnd = document.getElementById('zw2TetherDotEnd');

  var btnRun = document.getElementById('zw2BtnRun');
  var btnOpenSheet = document.getElementById('zw2BtnOpenSheet');
  var btnCloseSheet = document.getElementById('zw2BtnCloseSheet');
  var apiBadge = document.getElementById('zw2ApiBadge');
  var sheetEl = document.getElementById('zw2Sheet');
  var sheetTitle = document.getElementById('zw2SheetTitle');
  var sheetBody = document.getElementById('zw2SheetBody');
  var sheetTabBtns = document.querySelectorAll('.zw2-sheet-tab');
  var readerOverlay = document.getElementById('zw2ReaderOverlay');
  var readerTitle = document.getElementById('zw2ReaderTitle');
  var readerBody = document.getElementById('zw2ReaderBody');
  var btnCloseReader = document.getElementById('zw2BtnCloseReader');

  // 填充城市下拉（附自定义坐标）
  CITIES.forEach(function (c) {
    var opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = c.name;
    selectCity.appendChild(opt);
  });
  var customOpt = document.createElement('option');
  customOpt.value = '自定义坐标';
  customOpt.textContent = '自定义坐标';
  selectCity.appendChild(customOpt);

  // 初始化 3D 引擎（默认昼览素宣）
  var ctrl=null;
  try { ctrl = Astro.create(canvas, {
    theme: 'day',
    explode: 0.78,
    form: form,
    cities: CITIES,
    onAnchorUpdate: function (anchors) {
      lastAnchors = anchors;
      updateTetherLine();
    }
  }); } catch (error) {console.warn('罗盘渲染不可用，保留起局与阅卷功能。',error);}

  var TRACK_TIPS = {
    gender: '01 乾坤轨已锁定 · 切换男女阴阳仪',
    year: '02 生年轨已锁定 · 拨动年份与六十甲子',
    month: '03 生月轨已锁定 · 拨动十二月建',
    day: '04 生日轨已锁定 · 拨动初一至卅一',
    time: '05 生时轨已锁定 · 拨动十二时辰',
    city: '06 舆地轨已锁定 · 拨动真太阳时经度'
  };

  function setActiveTrack(key) {
    activeTrack = key || 'year';
    for (var i = 0; i < gaugeEls.length; i++) {
      var el = gaugeEls[i];
      el.classList.toggle('is-active', el.getAttribute('data-track') === activeTrack);
    }
    for (var j = 0; j < tabBtns.length; j++) {
      var tb = tabBtns[j];
      var isCur = tb.getAttribute('data-track') === activeTrack;
      tb.classList.toggle('is-active', isCur);
      tb.setAttribute('aria-selected', isCur ? 'true' : 'false');
    }
    if (trackStatus) {
      trackStatus.textContent = TRACK_TIPS[activeTrack] || '点选铭签或巨弧 · 驱动对应轨道';
    }
    if (ctrl) ctrl.setActiveTrack(activeTrack);
    updateTetherLine();
  }

  function updateTetherLine() {
    if (!tetherPath || !tetherDotStart || !tetherDotEnd) return;
    if (!activeTrack || (global.innerWidth || 1280) < 900) {
      tetherPath.classList.remove('is-visible');
      tetherDotStart.classList.remove('is-visible');
      tetherDotEnd.classList.remove('is-visible');
      return;
    }
    var anchor = lastAnchors[activeTrack];
    var tabEl = document.querySelector('.zw2-tab[data-track="' + activeTrack + '"]') || consoleEl;
    if (!anchor || !tabEl) return;

    var rect = tabEl.getBoundingClientRect();
    var sx = rect.left + rect.width * 0.5;
    var sy = rect.top - 4;
    var ex = anchor.x;
    var ey = anchor.y;
    var ctrlY = Math.min(sy, ey) - 36;

    var d = 'M ' + sx.toFixed(1) + ' ' + sy.toFixed(1) +
            ' Q ' + ((sx + ex) * 0.5).toFixed(1) + ' ' + ctrlY.toFixed(1) +
            ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);

    tetherPath.setAttribute('d', d);
    tetherDotStart.setAttribute('cx', sx.toFixed(1));
    tetherDotStart.setAttribute('cy', sy.toFixed(1));
    tetherDotEnd.setAttribute('cx', ex.toFixed(1));
    tetherDotEnd.setAttribute('cy', ey.toFixed(1));

    tetherPath.classList.add('is-visible');
    tetherDotStart.classList.add('is-visible');
    tetherDotEnd.classList.add('is-visible');
  }

  function syncUI(changedKey) {
    clampFormDay();
    var gzYear = Astro.getYearGanzhi(form.year);
    var mIdx = clamp(form.month - 1, 0, 11);
    var dIdx = clamp(form.day - 1, 0, 30);
    var sIdx = Astro.getShichenIndex(form.hour);
    var cityObj = getCityObj(form.city);
    var lonVal = Number.isFinite(Number(form.longitude)) ? Number(form.longitude) : cityObj.lng;
    var cityDisplay = form.city === '自定义坐标' ? '自定义坐标' : cityObj.name;
    var timeLabel = form.unknownTime || form.hour==null ? '时辰未详' : (SHICHEN[sIdx].name + '(' + pad2(form.hour) + ':' + pad2(form.minute) + ')');

    // 顶部实时摘要（农历一律取真实换算结果，公历号只用来定位）
    var lunarNow = lunarOfForm();
    liveReadout.textContent =
      (form.gender === 'female' ? '坤造' : '乾造') + ' · ' +
      form.year + '(' + gzYear + ')年 · ' +
      form.month + '月' + form.day + '日' +
      (lunarNow ? ' · 农历' + lunarFullLabel(lunarNow) : '') + ' · ' +
      timeLabel + ' · ' +
      cityDisplay + ' ' + lonVal.toFixed(2) + '°E';

    // 01 性别
    subGender.textContent = form.gender === 'female' ? '阴仪 ☷' : '阳仪 ☰';
    valGender.textContent = form.gender === 'female' ? '坤造 · 女' : '乾造 · 男';
    if (tabValGender) tabValGender.textContent = form.gender === 'female' ? '坤造' : '乾造';
    for (var i = 0; i < binBtns.length; i++) {
      binBtns[i].classList.toggle('is-active', binBtns[i].getAttribute('data-gender') === form.gender);
    }

    // 02 生年
    rangeYear.value = String(form.year);
    inputYear.value = String(form.year);
    subYear.textContent = gzYear + '年';
    if (heroYear) heroYear.textContent = String(form.year);
    if (tabValYear) tabValYear.textContent = String(form.year);

    // 03 生月
    rangeMonth.value = String(form.month);
    inputMonth.value = String(form.month);
    subMonth.textContent = pad2(form.month) + '月 · 建' + MONTH_JIAN[mIdx];
    if (heroMonth) heroMonth.textContent = MONTH_CN[mIdx];
    if (tabValMonth) tabValMonth.textContent = MONTH_CN[mIdx];

    // 04 生日（大号字 = 这一天真正的农历日，小号 = 公历日 + 农历月）
    var dayMax = clampFormDay();
    rangeDay.max = String(dayMax);
    inputDay.max = String(dayMax);
    rangeDay.value = String(form.day);
    inputDay.value = String(form.day);
    subDay.textContent = pad2(form.day) + '日' + (lunarNow ? ' · 农历' + lunarFullLabel(lunarNow) : '');
    if (heroDay) heroDay.textContent = lunarNow ? lunarDayLabel(lunarNow) : DAY_CN[dIdx];
    if (tabValDay) tabValDay.textContent = lunarNow ? (lunarDayLabel(lunarNow) + '日') : DAY_CN[dIdx];

    // 05 生时（支持「出生时间不确定」）
    rangeTime.value = String(form.hour * 60 + form.minute);
    inputTime.value = form.hour==null?'':pad2(form.hour) + ':' + pad2(form.minute);
    if (timeDialRow) timeDialRow.classList.toggle('is-disabled', !!form.unknownTime);
    if (btnUnknownTime) {
      btnUnknownTime.classList.toggle('is-active', !!form.unknownTime);
      btnUnknownTime.setAttribute('aria-pressed', form.unknownTime ? 'true' : 'false');
      btnUnknownTime.textContent = form.unknownTime ? '✓ 出生时间不确定' : '○ 出生时间不确定';
    }
    if (timeNote) {
      timeNote.textContent = form.unknownTime ? '按无确切时辰口径兼容排盘' : '按真太阳时推算十二时辰';
    }
    subTime.textContent = form.unknownTime
      ? '无确切时辰口径'
      : (pad2(form.hour) + ':' + pad2(form.minute) + ' · ' + SHICHEN[sIdx].range + '时');
    if (heroTime) heroTime.textContent = form.unknownTime ? '时辰未详' : SHICHEN[sIdx].name;
    if (tabValTime) tabValTime.textContent = form.unknownTime ? '未详' : SHICHEN[sIdx].name;

    // 06 出生地（支持精确东经/北纬）
    rangeCity.value = String(getCityIndex(form.city));
    selectCity.value = form.city;
    if (inputLon && document.activeElement !== inputLon) inputLon.value = lonVal.toFixed(2);
    subCity.textContent = lonVal.toFixed(2) + '°E';
    if (heroCity) heroCity.textContent = cityDisplay;
    if (tabValCity) tabValCity.textContent = form.city === '自定义坐标' ? '自定' : cityObj.name;
    if (quickCoordBtn) {
      quickCoordBtn.textContent = cityDisplay + ' · ' + lonVal.toFixed(2) + '°E';
    }
    if (quickUnknownBtn) {
      quickUnknownBtn.classList.toggle('is-active', !!form.unknownTime);
      quickUnknownBtn.setAttribute('aria-pressed', form.unknownTime ? 'true' : 'false');
      quickUnknownBtn.textContent = form.unknownTime ? '✓ 时辰未详' : '时辰确切';
    }

    // 左下角宋画竖排题跋实时联动
    if (colophonDate) {
      colophonDate.textContent = gzYear + '岁 · 农历' + (lunarFullLabel(lunarNow) || DAY_CN[dIdx]) + ' · ' + (form.unknownTime ? '时辰未详' : SHICHEN[sIdx].name);
    }
    if (colophonPlace) {
      colophonPlace.textContent = cityDisplay + ' · 东经' + toCnDigits(lonVal) + '度 · ' + (form.gender === 'female' ? '坤造' : '乾造');
    }
    if (colophonPoem) {
      colophonPoem.textContent = (form.name || '演示盘') + ' · 一盘天地';
    }

    if (ctrl) ctrl.setForm(form, changedKey);
  }

  function scrubField(key, steps) {
    if (!steps) return;
    if (key === 'gender') {
      form.gender = form.gender === 'male' ? 'female' : 'male';
    } else if (key === 'year') {
      form.year = clamp(form.year + steps, 1900, 2100);
    } else if (key === 'month') {
      form.month = ((form.month - 1 + steps) % 12 + 12) % 12 + 1;
    } else if (key === 'day') {
      var dMax = daysInFormMonth();
      form.day = ((form.day - 1 + steps) % dMax + dMax) % dMax + 1;
    } else if (key === 'time') {
      var mins = (form.hour * 60 + form.minute + steps * 30 + 1440) % 1440;
      form.hour = Math.floor(mins / 60);
      form.minute = mins % 60;
    } else if (key === 'city') {
      var ci = ((getCityIndex(form.city) + steps) % CITIES.length + CITIES.length) % CITIES.length;
      form.city = CITIES[ci].name;form.longitude = CITIES[ci].lng;province.value=provinceByIndex[ci]||'';
    }
    playRatchet(0.75);
    syncUI(key);
  }

  // ==================== 绑定 6 枚细铭签与步进微调交互 ====================
  for (var tbIdx = 0; tbIdx < tabBtns.length; tbIdx++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-track');
        setActiveTrack(key);
        playRatchet(0.85);
      });
    })(tabBtns[tbIdx]);
  }

  for (var stIdx = 0; stIdx < stepBtns.length; stIdx++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-step-track');
        var delta = parseInt(btn.getAttribute('data-step'), 10) || 0;
        setActiveTrack(key);
        scrubField(key, delta);
      });
    })(stepBtns[stIdx]);
  }

  inputName.addEventListener('input', function () {
    form.name = (inputName.value || '').trim() || '演示盘';
    syncUI('name');
  });

  for (var b = 0; b < binBtns.length; b++) {
    binBtns[b].addEventListener('click', function () {
      form.gender = this.getAttribute('data-gender') === 'female' ? 'female' : 'male';
      setActiveTrack('gender');
      playRatchet(0.95);
      syncUI('gender');
    });
  }

  rangeYear.addEventListener('input', function () {
    form.year = clamp(parseInt(this.value, 10) || 2002, 1900, 2100);
    setActiveTrack('year');
    playRatchet(0.65);
    syncUI('year');
  });
  inputYear.addEventListener('change', function () {
    form.year = Number(this.value);
    setActiveTrack('year');
    playRatchet(0.85);
    syncUI('year');
  });

  rangeMonth.addEventListener('input', function () {
    form.month = clamp(parseInt(this.value, 10) || 6, 1, 12);
    setActiveTrack('month');
    playRatchet(0.7);
    syncUI('month');
  });
  inputMonth.addEventListener('change', function () {
    form.month = Number(this.value);
    setActiveTrack('month');
    playRatchet(0.85);
    syncUI('month');
  });

  rangeDay.addEventListener('input', function () {
    form.day = clamp(parseInt(this.value, 10) || 15, 1, daysInFormMonth());
    setActiveTrack('day');
    playRatchet(0.6);
    syncUI('day');
  });
  inputDay.addEventListener('change', function () {
    form.day = clamp(Number(this.value) || 1, 1, daysInFormMonth());
    setActiveTrack('day');
    playRatchet(0.85);
    syncUI('day');
  });

  rangeTime.addEventListener('input', function () {
    var total = clamp(parseInt(this.value, 10) || 0, 0, 1435);
    form.hour = Math.floor(total / 60);
    form.minute = total % 60;
    setActiveTrack('time');
    playRatchet(0.6);
    syncUI('time');
  });
  inputTime.addEventListener('change', function () {
    if(!this.value){form.hour=null;return;}
    var parts = this.value.split(':');
    form.hour = clamp(parseInt(parts[0], 10) || 0, 0, 23);
    form.minute = clamp(parseInt(parts[1], 10) || 0, 0, 59);
    setActiveTrack('time');
    playRatchet(0.85);
    syncUI('time');
  });

  rangeCity.addEventListener('input', function () {
    var idx = clamp(parseInt(this.value, 10) || 0, 0, CITIES.length - 1);
    var c = CITIES[idx];
    form.city = c.name;
    form.longitude = c.lng;
    province.value = provinceByIndex[getCityIndex(c.name)] || '';
    setActiveTrack('city');
    playRatchet(0.75);
    syncUI('city');
  });
  selectCity.addEventListener('change', function () {
    var val = this.value || CITIES[0].name;
    form.city = val;
    if (val !== '自定义坐标') {
      var c = getCityObj(val);
      form.longitude = c.lng;
      province.value = provinceByIndex[getCityIndex(c.name)] || '';
    }
    setActiveTrack('city');
    playRatchet(0.9);
    syncUI('city');
  });

  if (btnUnknownTime) {
    btnUnknownTime.addEventListener('click', function () {
      form.unknownTime = !form.unknownTime;
      setActiveTrack('time');
      playRatchet(0.85);
      syncUI('time');
    });
  }

  function onCoordInput() {
    var lo = parseFloat(inputLon ? inputLon.value : '');
    if (Number.isFinite(lo)) form.longitude = lo;
    if(form.city!=='自定义坐标')province.value='';
    form.city = '自定义坐标';
    setActiveTrack('city');
    syncUI('city');
  }
  if (inputLon) inputLon.addEventListener('input', onCoordInput);

  if (quickCoordBtn) {
    quickCoordBtn.addEventListener('click', function () {
      setActiveTrack('city');
      playRatchet(0.8);
      if (inputLon) inputLon.focus();
    });
  }
  if (quickUnknownBtn) {
    quickUnknownBtn.addEventListener('click', function () {
      form.unknownTime = !form.unknownTime;
      setActiveTrack('time');
      playRatchet(0.85);
      syncUI('time');
    });
  }

  // 昼览/夜观主题切换（支持主站 iframe 嵌入同步与 ?embed=1 隐藏返回链接）
  var themeBtns = document.querySelectorAll('[data-set-theme]');
  function applyColorMode(mode) {
    var m = mode === 'night' ? 'night' : 'day';
    document.body.setAttribute('data-color-mode', m);
    for (var k = 0; k < themeBtns.length; k++) {
      themeBtns[k].classList.toggle('is-active', themeBtns[k].getAttribute('data-set-theme') === m);
    }
    if (ctrl) ctrl.setTheme(m);
  }
  for (var t = 0; t < themeBtns.length; t++) {
    themeBtns[t].addEventListener('click', function () {
      applyColorMode(this.getAttribute('data-set-theme'));
      playRatchet(0.8);
    });
  }
  try {
    var sp = new URLSearchParams(global.location.search || '');
    if (sp.get('embed') === '1') {
      document.body.classList.add('zw2-embed');
      var topbar = document.querySelector('.zw2-topbar');
      if (topbar) topbar.style.display = 'none';
    }
    if (sp.get('theme') === 'night') applyColorMode('night');
  if (location.search.indexOf('debug=1') > -1 && ctrl) { window.__zw2Ctrl = ctrl; }
  } catch (_) {}
  function replayEntry() {
    if (ctrl) ctrl.replayIntro();
    document.querySelectorAll('.zw2-topbar,.zw2-console.zw2-hub,.zw2-colophon').forEach(function (el) {
      el.style.animationName = 'none';
    });
    void document.body.offsetWidth;
    document.querySelectorAll('.zw2-topbar,.zw2-console.zw2-hub,.zw2-colophon').forEach(function (el) {
      el.style.removeProperty('animation-name');
    });
  }
  global.addEventListener('pageshow', function (ev) { if (ev.persisted) replayEntry(); });
  global.addEventListener('message', function (ev) {
    if (!ev.data || ev.origin!==location.origin || ev.source!==parent) return;
    if (ev.data.type === 'zqk-enter') replayEntry();
    if (ev.data.type === 'zqk-route') route(ev.data);
    if (ev.data.type === 'zqk-theme') {
      applyColorMode(ev.data.mode);
    }
  });

  // 清音开关
  if (audioBtn) {
    audioBtn.addEventListener('click', function () {
      audioOn = !audioOn;
      audioBtn.setAttribute('aria-pressed', audioOn ? 'true' : 'false');
      if (audioOn) playRatchet(0.8);
    });
  }


  // 沿用真实接口与全局连接配置，不把校验失败替换为模拟盘。
  const api=ZQK.ApiClient,embedded=sp.get('embed')==='1';
  const $=id=>document.getElementById(id);
  var chartVersion=0, askVersion=0, historyVersion=0, pendingTab='', pendingTopic='';
  function invalidate() {
    ++chartVersion; ++askVersion; lastChart=null;
    btnRun.disabled=false;btnOpenSheet.disabled=false;
    apiBadge.textContent='待定盘';apiBadge.classList.remove('is-error');
  }
  function fail(err){
    lastChart=null;setSheetOpen(false);
    apiBadge.classList.add('is-error');apiBadge.textContent=err.message;
    apiBadge.scrollIntoView({block:'nearest'});
  }
  function route(r){
    pendingTab=r.focus==='interpret'?'interpret':r.focus==='chart'?'palaces':'';
    pendingTopic=TOPICS.some(t=>t.id===r.topic)?r.topic:'overview';
    if(r.focus==='history')return historySheet();
    if(!pendingTab){setSheetOpen(false);return;}
    if(lastChart){
      activeSheetTab=pendingTab;pendingTab='';
      if(interpretState.topic!==pendingTopic)resetReading();
      renderSheet(lastChart);setSheetOpen(true);
    }
  }
  function resetReading(){
    ++askVersion;
    interpretState={topic:pendingTopic||'overview',loading:false,text:'',meta:'',question:'',promptText:'',loadingPrompt:false};
  }
  consoleEl.addEventListener('input',invalidate);
  consoleEl.addEventListener('change',invalidate);
  consoleEl.addEventListener('click',e=>{if(e.target.closest('.zw2-bin-btn,.zw2-step-btn,#zw2BtnUnknownTime,#zw2QuickUnknown'))invalidate();});
  province.addEventListener('change',function(){
    var idx=provinceByIndex.indexOf(this.value.trim());
    if(idx<0||provinceByIndex[getCityIndex(form.city)]===this.value.trim())return;
    form.city=CITIES[idx].name;form.longitude=CITIES[idx].lng;syncUI('city');
  });
  function config(){
    try {if(embedded&&parent.ZQK?.ApiClient)return parent.ZQK.ApiClient.getConfig();}catch(_){/* isolated frame */}
    return api.getConfig();
  }
  async function request(path,body,method=body?'POST':'GET'){
    const cfg=config();
    if(cfg.mode!=='live')throw Error('当前为离线模式。请在主站切换到真实后端，再调阅或起局。');
    const headers={'x-user-id':cfg.userId,Accept:'application/json'};
    if(cfg.token)headers.Authorization=/^Bearer\s/i.test(cfg.token)?cfg.token:'Bearer '+cfg.token;
    if(body)headers['Content-Type']='application/json';
    const ctl=new AbortController(), timeout=setTimeout(()=>ctl.abort(),cfg.timeoutMs||60000);
    try{
      const r=await fetch((cfg.baseUrl||'')+path,{method,headers,body:body?JSON.stringify(body):undefined,signal:ctl.signal});
      const data=await r.json().catch(()=>null);
      if(!r.ok)throw Error(`HTTP ${r.status} · ${data?.error?.code||'请求失败'} · ${data?.error?.message||r.statusText}`);
      if(!data)throw Error('后端未返回有效数据，请核对接口地址。');
      return data;
    }catch(e){
      if(e.name==='AbortError')throw Error('请求超时，请稍后再试。');
      throw e;
    }finally{clearTimeout(timeout);}
  }

  async function historySheet(offset=0){
    const token=++historyVersion;
    if(!offset){
      sheetTitle.textContent='旧卷 · 命盘录';$('zw2SheetTabs').hidden=true;
      sheetBody.innerHTML='<div id="zw2History"></div>';setSheetOpen(true);
    }
    const box=$('zw2History');
    try{
      const out=await request('/api/charts?limit=6&offset='+offset);
      if(token!==historyVersion||!box.isConnected)return;
      if(!offset&&!out.items.length)box.textContent='尚无存卷。勾选「存卷」后起局，可在此调阅。';
      for(const rec of out.items){
        const row=document.createElement('p');
        row.innerHTML='<button type="button" class="zw2-topic-btn">'+escHtml(rec.name||'无名卷')+' · '+escHtml(rec.wuxingJuName)+' · '+escHtml([rec.birth.year,rec.birth.month,rec.birth.day].join('/'))+'</button> <button type="button" class="zw2-topic-btn">删除</button>';
        const path='/api/charts/'+encodeURIComponent(rec.id);
        row.firstElementChild.onclick=async()=>{
          const seq=++chartVersion;
          try{
            const data=await request(path);
            if(seq!==chartVersion||!box.isConnected)return;
            const birth=data.birthInput;
            let meta=null,note='';
            try{meta=(await request('/api/chart',{...birth,save:false})).meta;}catch(e){note=e.message;}
            if(seq!==chartVersion||!box.isConnected)return;
            Object.assign(form,birth,{name:birth.name||'无名卷',hour:birth.clockHour??null,minute:birth.clockMinute??0,unknownTime:!!birth.unknownTime,city:birth.city||'自定义坐标',longitude:birth.longitude??meta?.longitude});
            inputName.value=form.name;province.value=birth.province||'';leapMonth.value=birth.leapMonth||'split';save.checked=false;
            syncUI();resetReading();activeSheetTab='overview';selectedBranch=data.chart.mingGongBranch;
            renderSheet({...data,source:'存卷',chartId:data.id,meta,note,birthInfo:data.chart.birthInfo});
          }catch(e){if(seq===chartVersion)fail(e);}
        };
        row.lastElementChild.onclick=async()=>{
          if(!confirm('删除这份命盘？删除后无法恢复。'))return;
          try{await request(path,null,'DELETE');if(lastChart?.chartId===rec.id)invalidate();if(box.isConnected)historySheet();}
          catch(e){if(box.isConnected)fail(e);}
        };
        box.append(row);
      }
      if(out.nextOffset!=null){
        const more=document.createElement('button');more.className='zw2-topic-btn';more.textContent='续读旧卷';
        more.onclick=()=>{more.remove();historySheet(out.nextOffset);};box.append(more);
      }
    }catch(e){if(token===historyVersion&&box.isConnected)box.textContent=e.message;}
  }
  $('zw2Old').onclick=()=>historySheet();

  function setSheetOpen(open) {
    if (!sheetEl) return;
    sheetEl.inert=!open;consoleEl.inert=!!open;
    if(!open){historyVersion++;chartVersion++;btnRun.disabled=btnOpenSheet.disabled=false;}
    if(open)sheetBody.scrollTop=0;
    sheetEl.classList.toggle('is-open', !!open);
    document.body.classList.toggle('zw2-has-output', !!open);
    if (!open && ctrl) updateTetherLine();
  }

  function openReaderModal(title, html) {
    if (!readerOverlay || !readerTitle || !readerBody) return;
    readerTitle.textContent = title || '紫微深度论命';
    readerBody.innerHTML = html || '';
    readerOverlay.hidden = false;
  }

  function closeReaderModal() {
    if (readerOverlay) readerOverlay.hidden = true;
  }

  function normalizePalaces(chartObj) {
    var raw = (chartObj && Array.isArray(chartObj.palaces)) ? chartObj.palaces : [];
    return raw.slice(0, 12).map(function (p, i) {
      var brIdx = typeof p.branch === 'number' ? p.branch : BRANCHES.indexOf(p.earthlyBranch || p.branch);
      if (brIdx < 0) brIdx = i % 12;
      var stemStr = typeof p.stem === 'number' ? (STEMS[p.stem] || '') : (p.stem || '');
      var stars = Array.isArray(p.stars) ? p.stars : [];
      var majors = stars.filter(function (s) { return s && s.type === 'major'; });
      var minors = stars.filter(function (s) { return s && (s.type === 'minor' || (!s.type && s.type !== 'major' && s.type !== 'sha')); });
      var shas = stars.filter(function (s) { return s && s.type === 'sha'; });
      return {
        name: p.name || PALACES_12[i] || ('第' + (i + 1) + '宫'),
        branch: brIdx,
        branchCh: BRANCHES[brIdx] || '',
        ganZhi: stemStr + (BRANCHES[brIdx] || ''),
        isMingGong: Boolean(p.isMingGong || brIdx===chartObj.mingGongBranch),
        isShenGong: Boolean(p.isShenGong),
        isCurrentDaXian: Boolean(p.isCurrentDaXian),
        daXianAge: Array.isArray(p.daXianAge) && p.daXianAge.length === 2 ? p.daXianAge : null,
        majors: majors,
        minors: minors,
        lucky: stars.filter(s=>s.type==='lucky'),
        shas: shas
      };
    });
  }


  async function readTopic(topic,kind){
    if(!lastChart)return;
    const state=interpretState, version=++askVersion;
    const prompt=kind==='prompt';
    if(prompt&&state.promptText){state.promptText='';return renderSheet(lastChart);}
    const req=lastChart.chartId?{chartId:lastChart.chartId}:{chart:lastChart.chart};
    state.topic=topic;req.topic=topic;
    if(state.year)req.targetYear=Number(state.year);
    if(state.question.trim())req.question=state.question.trim();
    if(!prompt){req.refresh=kind==='refresh';state.text='';state.meta='';}
    state.error=state.promptText='';state.loading=!prompt;state.loadingPrompt=prompt;
    renderSheet(lastChart);
    try{
      const data=await request('/api/chart/'+(prompt?'prompt':'interpret'),req);
      if(version!==askVersion)return;
      state.basis=data.basis;
      if(prompt)state.promptText=data.user;
      else{
        state.text=data.text;
        state.meta=[data.label,data.model,data.cached?'缓存命中':'本次生成',data.createdAt].filter(Boolean).join(' · ');
      }
    }catch(err){if(version===askVersion)state.error=err.message;}
    finally{if(version===askVersion){state.loading=state.loadingPrompt=false;renderSheet(lastChart);}}
  }
  function starLabel(s){return escHtml(s.name+(s.brightnessRaw?'('+s.brightnessRaw+')':'')+(s.siHua?'·化'+s.siHua:''));}
  function chartDetails(d){
    const c=d.chart,m=d.meta,a=d.analysis,b=d.birthInfo;
    const lines=[d.note,b&&('排盘生辰：'+[b.year,b.month,b.day].join('/')+' '+BRANCHES[b.hour]+'时'),
      '紫微落宫：'+BRANCHES[c.ziweiPos]+' · '+c.palaces.find(p=>p.branch===c.ziweiPos)?.name,
      '命宫：'+[a.mingSummary?.stars,a.mingSummary?.nature,a.mingSummary?.keywords].filter(Boolean).join(' · '),
      a.currentDaXian&&('当前大限：'+a.currentDaXian.startAge+'–'+a.currentDaXian.endAge+'岁 '+a.currentDaXian.palaceName),
      m&&('真太阳时：'+(m.trueSolarUsed?'已校正':'未校正')+' · '+m.longitude+'°E · '+BRANCHES[m.branch]+'时'),
      m&&('经度修正 '+m.longitudeCorrectionMinutes+' 分 · 均时差 '+m.equationOfTimeMinutes+' 分 · 合计 '+m.totalCorrectionMinutes+' 分'),
      m&&('换日 '+m.dayOffset+' 天 · 闰月 '+({split:'分算','next-month':'按下月','prev-month':'按前月','origin-month':'按原月'})[m.leapMonth]),
      '十二大限：'+(c.daXians||[]).map(x=>x.startAge+'–'+x.endAge+'岁 '+x.palaceName).join('，')];
    for(const p of a.patterns||[])lines.push([p.name,({good:'吉',neutral:'平',bad:'凶'})[p.level]||p.level,(p.palaces||[]).join('、'),'必要：'+(p.conditions?.required||[]).join('、'),'加分：'+(p.conditions?.bonus||[]).join('、'),'破格：'+(p.conditions?.breaking||[]).join('、'),p.source].join(' · '));
    return '<details class="zw2-summary-card"><summary>校时、十二大限与格局出处</summary>'+escHtml(lines.filter(Boolean).join('\n'))+'</details>';
  }
  function renderSheet(data) {
    if (!data) return;
    $('zw2SheetTabs').hidden=false;
    lastChart = data;
    var chart = data.chart || {};
    var analysis = data.analysis || {};
    var palaces = normalizePalaces(chart);
    var li = chart.lunarInfo || {};
    var fpStr = Array.isArray(li.fourPillars) && li.fourPillars.length ? li.fourPillars.join(' · ') : '—';
    var lunarStr = li.lunarYear
      ? ('农历 ' + li.lunarYear + '年' + (li.isLeapMonth ? '闰' : '') + li.lunarMonth + '月' + li.lunarDay + '日')
      : '—';
    var siHuaList = Array.isArray(analysis.siHua) ? analysis.siHua : [];
    var patterns = Array.isArray(analysis.patterns) ? analysis.patterns : [];
    var shenPalace = palaces.filter(function (p) { return p.isShenGong; })[0];
    var mingPalace = palaces.filter(function (p) { return p.isMingGong; })[0] || palaces[0];
    if (mingPalace && !palaces.some(function (p) { return p.branch === selectedBranch; })) {
      selectedBranch = mingPalace.branch;
    }

    sheetTitle.textContent = form.name + ' · 紫微全盘（' + data.source + '）';
    for (var ti = 0; ti < sheetTabBtns.length; ti++) {
      var isAct = sheetTabBtns[ti].getAttribute('data-sheet-tab') === activeSheetTab;
      sheetTabBtns[ti].classList.toggle('is-active', isAct);
      sheetTabBtns[ti].setAttribute('aria-selected', isAct ? 'true' : 'false');
    }

    var html = '';

    if (activeSheetTab === 'overview') {
      html += '<div class="zw2-meta-grid">' +
        '<div class="zw2-meta-kv"><span class="zw2-meta-k">四柱八字</span><span class="zw2-meta-v">' + escHtml(fpStr) + '</span></div>' +
        '<div class="zw2-meta-kv"><span class="zw2-meta-k">五行局</span><span class="zw2-meta-v zw2-meta-v--accent">' + escHtml(chart.wuxingJuName || chart.fiveElementsClass || '—') + '</span></div>' +
        '<div class="zw2-meta-kv"><span class="zw2-meta-k">农历生辰</span><span class="zw2-meta-v">' + escHtml(lunarStr) + '</span></div>' +
        '<div class="zw2-meta-kv"><span class="zw2-meta-k">阴阳 / 虚岁</span><span class="zw2-meta-v">' + escHtml((chart.yinYangGender || (form.gender === 'female' ? '坤造' : '乾造')) + (typeof chart.currentAge === 'number' ? (' · ' + chart.currentAge + '岁') : '')) + '</span></div>' +
        '<div class="zw2-meta-kv"><span class="zw2-meta-k">命主 / 身主</span><span class="zw2-meta-v">' + escHtml((chart.mingZhu || '—') + ' / ' + (chart.shenZhu || '—')) + '</span></div>' +
        '<div class="zw2-meta-kv"><span class="zw2-meta-k">身宫 / 坐标</span><span class="zw2-meta-v">' + escHtml((shenPalace ? shenPalace.name : '—') + ' · ' + Number(form.longitude).toFixed(2) + '°E') + '</span></div>' +
        '</div>';

      if (siHuaList.length) {
        html += '<div class="zw2-chip-row">' +
          siHuaList.map(function (sh) {
            return '<span class="zw2-sihua-chip zw2-sihua-chip--' + escHtml(sh.siHua) + '">化' + escHtml(sh.siHua) + ' · ' + escHtml(sh.starName) + '(' + escHtml(sh.palaceName) + ')</span>';
          }).join('') +
          '</div>';
      }

      html+=(data.meta?.warnings||[]).map(w=>'<div class="zw2-summary-card zw2-error">'+escHtml(w)+'</div>').join('');
      if (patterns.length) {
        html += patterns.map(function (pt) {
          return '<div class="zw2-pattern-card">' +
            '<div class="zw2-pattern-title">✦ ' + escHtml(pt.name) + '</div>' +
            '<div class="zw2-pattern-desc">' + escHtml(pt.description || '命中入格，宜参看三方四正星曜庙旺。') + '</div>' +
            '</div>';
        }).join('');
      } else {
        html += '<div class="zw2-summary-card">' +
          escHtml(form.name) + '已完成真太阳时排盘（' + escHtml(form.city) + ' ' + Number(form.longitude).toFixed(2) + '°E），可切至「十二宫详盘」查三方四正，或切至「朱笔论命」生成专题解读。' +
          '</div>';
      }
      html+=chartDetails(data);
    } else if (activeSheetTab === 'palaces') {
      var byBranch = {};
      palaces.forEach(function (p) { byBranch[p.branch] = p; });
      var sel = byBranch[selectedBranch] || palaces[0];
      var opp = byBranch[(sel.branch + 6) % 12];
      var triA = byBranch[(sel.branch + 4) % 12];
      var triB = byBranch[(sel.branch + 8) % 12];
      var sanfangSet = {};
      sanfangSet[sel.branch] = true;
      if (opp) sanfangSet[opp.branch] = true;
      if (triA) sanfangSet[triA.branch] = true;
      if (triB) sanfangSet[triB.branch] = true;

      var palaceBrief = function (p) {
        if (!p) return '—';
        var ms = p.majors.map(function (s) { return s.name; });
        return p.name + '(' + (ms.length ? ms.join('·') : '空宫') + ')';
      };
      var majorTags = sel.majors.length
        ? sel.majors.map(function (s) { return '<span class="zw2-star-tag zw2-star-tag--major">' + escHtml(s.name + (s.brightnessRaw ? '(' + s.brightnessRaw + ')' : '') + (s.siHua ? '·化' + s.siHua : '')) + '</span>'; }).join('')
        : '<span class="zw2-star-tag">空宫（借对宫主星）</span>';
      var minorTags = sel.minors.length
        ? sel.minors.map(function (s) { return '<span class="zw2-star-tag">' + starLabel(s) + '</span>'; }).join('')
        : '';
      var luckyTags=sel.lucky.map(s=>'<span class="zw2-star-tag" title="吉辅">'+starLabel(s)+'</span>').join('');
      var shaTags = sel.shas.length
        ? sel.shas.map(function (s) { return '<span class="zw2-star-tag zw2-star-tag--sha">' + starLabel(s) + '</span>'; }).join('')
        : '';

      html += '<div class="zw2-palace-detail">' +
        '<div><strong>' + escHtml(sel.name) + '（' + escHtml(sel.ganZhi) + '宫）</strong>' +
        (sel.daXianAge ? ' · 大限 ' + sel.daXianAge[0] + '~' + sel.daXianAge[1] + '岁' : '') +
        (sel.isMingGong ? ' · 命宫' : '') + (sel.isShenGong ? ' · 身宫' : '') + (sel.isCurrentDaXian ? ' · 当前大限' : '') + '</div>' +
        '<div style="margin-top:5px;">' + majorTags + luckyTags + minorTags + shaTags + '</div>' +
        '<div style="margin-top:4px;color:var(--zw2-ink-mid);">三方四正：对宫 ' + escHtml(palaceBrief(opp)) + ' ｜ 三合 ' + escHtml(palaceBrief(triA)) + ' · ' + escHtml(palaceBrief(triB)) + '</div>' +
        '</div>';

      html += '<div class="zw2-palace-grid">';
      palaces.forEach(function (p) {
        var isSel = p.branch === sel.branch;
        var isSf = !!sanfangSet[p.branch] && !isSel;
        var mStr = p.majors.length
          ? p.majors.map(function (s) { return s.name + (s.brightnessRaw || '') + (s.siHua ? '[' + s.siHua + ']' : ''); }).join(' · ')
          : '空宫借对宫';
        var oStr = p.lucky.concat(p.minors,p.shas).slice(0, 4).map(function (s) { return s.name; }).join(' ');
        html += '<button type="button" class="zw2-palace-cell' + (isSel ? ' is-selected' : '') + (isSf ? ' is-sanfang' : '') + '" data-palace-branch="' + p.branch + '">' +
          '<div class="zw2-palace-name"><span>' + escHtml(p.name) + (p.isShenGong ? '·身' : '') + '</span><span>' + escHtml(p.ganZhi) + '</span></div>' +
          '<div class="zw2-palace-stars">' + escHtml(mStr) + '</div>' +
          (oStr ? '<div class="zw2-palace-sub">' + escHtml(oStr) + '</div>' : '') +
          (p.daXianAge ? '<div class="zw2-palace-age">大限 ' + p.daXianAge[0] + '~' + p.daXianAge[1] + '岁</div>' : '') +
          '</button>';
      });
      html += '</div>';
    } else {
      html += '<div class="zw2-topic-bar">' +
        TOPICS.map(function (tp) {
          return '<button type="button" class="zw2-topic-btn' + (interpretState.topic === tp.id ? ' is-active' : '') + '" data-topic="' + tp.id + '">' + escHtml(tp.label) + '</button>';
        }).join('') +
        '</div>';

      html += '<div class="zw2-question-row">' +
        '<input type="number" class="zw2-year" id="zw2TargetYear" min="1900" max="2100" placeholder="流年" aria-label="流年年份" value="'+escHtml(interpretState.year||'')+'">'+
        '<input type="text" maxlength="200" class="zw2-question-input"  id="zw2QuestionInput" value="' + escHtml(interpretState.question || '') + '" placeholder="可选：输入想重点问询之事（如今年跳槽、感情走势…）" />' +
        '<button type="button" class="zw2-topic-btn is-active" id="zw2BtnAskInterpret">起批</button>' +
        '<button type="button" class="zw2-topic-btn" id="zw2BtnPrompt">' + (interpretState.loadingPrompt ? '加载中…' : (interpretState.promptText ? '收起依据' : '命盘依据')) + '</button>' +
        (interpretState.text ? '<button type="button" class="zw2-topic-btn" id="zw2BtnFullscreen">⛶ 全屏</button>' : '') +
        '</div>';

      if(interpretState.error)html+='<p class="zw2-error" role="alert">'+escHtml(interpretState.error)+'</p>';
      if (interpretState.promptText) {
        html += '<div class="zw2-prompt-box">' + escHtml(interpretState.promptText) + '</div>';
      }

      if(interpretState.basis)html+='<details><summary>批注依据</summary>'+escHtml(JSON.stringify(interpretState.basis,null,2))+'</details>';
      if (interpretState.loading) {
        html += '<div class="zw2-summary-card">朱笔推演中，请稍候…</div>';
      } else if (interpretState.text) {
        html += '<div class="zw2-interpret-box" id="zw2InterpretBox" title="双击全屏慢读">' +
          (interpretState.meta ? '<div style="font-size:11px;color:var(--zw2-gold);margin-bottom:6px;">' + escHtml(interpretState.meta) + '</div>' : '') +
          '<button type="button" id="zw2Refresh" class="zw2-topic-btn">重新推演</button>'+
          (embedded?'<button type="button" id="zw2Bridge" class="zw2-topic-btn">带入右掌问策</button>':'')+
          formatRichProse(interpretState.text) +
          '</div>';
      } else {
        html += '<div class="zw2-summary-card">点击上方 13 专题任一项（或输入所问之事点「起批」），即调用后端 `/api/chart/interpret` 生成完整朱笔批注；支持查看「命盘依据」及双击「全屏慢读」。</div>';
      }
    }

    sheetBody.innerHTML = html;

    // 绑定十二宫点击与专题论命点击
    var pCells = sheetBody.querySelectorAll('[data-palace-branch]');
    for (var pi = 0; pi < pCells.length; pi++) {
      pCells[pi].addEventListener('click', function () {
        selectedBranch = parseInt(this.getAttribute('data-palace-branch'), 10) || 0;
        playRatchet(0.7);
        renderSheet(lastChart);
      });
    }
    var tpBtns = sheetBody.querySelectorAll('[data-topic]');
    for (var tpi = 0; tpi < tpBtns.length; tpi++) {
      tpBtns[tpi].addEventListener('click', function () {
        playRatchet(0.8);
        readTopic(this.getAttribute('data-topic'));
      });
    }
    var btnFs = document.getElementById('zw2BtnFullscreen');
    var boxEl = document.getElementById('zw2InterpretBox');
    var qInput = document.getElementById('zw2QuestionInput');
    var btnAsk = document.getElementById('zw2BtnAskInterpret');
    var btnPrompt = document.getElementById('zw2BtnPrompt');
    if($('zw2Refresh'))$('zw2Refresh').onclick=()=>readTopic(interpretState.topic,'refresh');
    if($('zw2Bridge'))$('zw2Bridge').onclick=()=>parent.postMessage({type:'zqk-guide',text:interpretState.question+'\n'+interpretState.text},location.origin);
    if($('zw2TargetYear'))$('zw2TargetYear').oninput=e=>{interpretState.year=e.target.value;};
    if (qInput) {
      qInput.addEventListener('input', function () {
        interpretState.question = qInput.value;
      });
    }
    if (btnAsk) {
      btnAsk.addEventListener('click', function () {
        playRatchet(0.85);
        readTopic(interpretState.topic || 'overview');
      });
    }
    if (btnPrompt) {
      btnPrompt.addEventListener('click', function () {
        playRatchet(0.75);
        readTopic(interpretState.topic,'prompt');
      });
    }
    var openFs = function () {
      if (!interpretState.text) return;
      openReaderModal(form.name + ' · 紫微深度论命（' + (interpretState.meta || '专题') + '）', formatRichProse(interpretState.text));
    };
    if (btnFs) btnFs.addEventListener('click', openFs);
    if (boxEl) boxEl.addEventListener('dblclick', openFs);
  }

  function runChart(openAfter) {
    apiBadge.textContent = '定盘合闸中…';
    if (Sound && typeof Sound.chartSettle === 'function' && audioOn) {
      Sound.chartSettle();
    } else {
      playRatchet(1);
    }

    const seq=++chartVersion;
    btnRun.disabled=btnOpenSheet.disabled=true;
    apiBadge.classList.remove('is-error');
    const payload={gender:form.gender,unknownTime:form.unknownTime,save:save.checked,leapMonth:leapMonth.value};
    if(inputName.value.trim())payload.name=inputName.value.trim();
    if(province.value.trim())payload.province=province.value.trim();
    if(form.city!=='自定义坐标')payload.city=form.city;
    for(const [key,input] of Object.entries({year:inputYear,month:inputMonth,day:inputDay,longitude:inputLon})){
      if(input.value!=='')payload[key]=Number(input.value);
    }
    if (!form.unknownTime&&inputTime.value)[payload.clockHour,payload.clockMinute]=inputTime.value.split(':').map(Number);
    if(ctrl)ctrl.triggerLockSequence();
    request('/api/chart',payload).then(data=>{
      if(seq!==chartVersion)return;
      if(data.chart?.palaces?.length!==12||!data.birthInfo||!data.analysis)throw Error('未收到完整十二宫命盘。');
      apiBadge.textContent=data.saved?'已存卷':'后端实盘';
      selectedBranch=data.chart.mingGongBranch;activeSheetTab=pendingTab||'overview';pendingTab='';resetReading();
      renderSheet({...data,source:'后端实盘'});
      if(openAfter)setSheetOpen(true);
    }).catch(e=>{if(seq===chartVersion)fail(e);})
      .finally(()=>{if(seq===chartVersion)btnRun.disabled=btnOpenSheet.disabled=false;});
  }

  for (var sti = 0; sti < sheetTabBtns.length; sti++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        activeSheetTab = btn.getAttribute('data-sheet-tab') || 'overview';
        playRatchet(0.75);
        renderSheet(lastChart);sheetBody.scrollTop=0;
      });
    })(sheetTabBtns[sti]);
  }

  btnRun.addEventListener('click', function () { runChart(true); });
  btnOpenSheet.addEventListener('click', function () {
    if (!lastChart)return runChart(true);
    renderSheet(lastChart);
    setSheetOpen(!sheetEl.classList.contains('is-open'));
  });
  btnCloseSheet.addEventListener('click', function () {
    setSheetOpen(false);
  });
  if (btnCloseReader) btnCloseReader.addEventListener('click', closeReaderModal);
  if (readerOverlay) {
    readerOverlay.addEventListener('click', function (ev) {
      if (ev.target === readerOverlay) closeReaderModal();
    });
  }
  if (readerBody) readerBody.addEventListener('dblclick', closeReaderModal);
  global.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if(!readerOverlay.hidden)closeReaderModal();
    else if(sheetEl.classList.contains('is-open'))setSheetOpen(false);
    else if(embedded)parent.postMessage({type:'zqk-escape'},location.origin);
  });

  // 初始同步与默认高亮 02 生年轨方便首眼识别牵引联动
  syncUI();
  route({focus:sp.get('focus'),topic:sp.get('topic')});
  if(embedded&&parent.ZQK?.State?.on) {
    const off=parent.ZQK.State.on('api:config',()=>{closeReaderModal();setSheetOpen(false);invalidate();});
    global.addEventListener('pagehide',ev=>{if(!ev.persisted){off();ctrl?.destroy();}});
  }
  setTimeout(function () { setActiveTrack('year'); }, 260);
})(window);
