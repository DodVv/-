/* 紫微经折 · 偏隅六轨。盘面是生辰表的只读投影，排盘数据仍由宿主处理。 */
(function (global) {
  'use strict';

  var ZQK = global.ZQK = global.ZQK || {};

  var SERIF_FONT = '"STSong", "Songti SC", "Noto Serif SC", "SimSun", serif';
  var MONO_FONT = '"JetBrains Mono", "Consolas", monospace';

  var STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var MONTH_JIAN = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
  var MONTH_CN = ['正月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '冬月', '臘月'];
  var SHICHEN = [
    { name: '子時', range: '23-01', h: 0 },
    { name: '丑時', range: '01-03', h: 2 },
    { name: '寅時', range: '03-05', h: 4 },
    { name: '卯時', range: '05-07', h: 6 },
    { name: '辰時', range: '07-09', h: 8 },
    { name: '巳時', range: '09-11', h: 10 },
    { name: '午時', range: '11-13', h: 12 },
    { name: '未時', range: '13-15', h: 14 },
    { name: '申時', range: '15-17', h: 16 },
    { name: '酉時', range: '17-19', h: 18 },
    { name: '戌時', range: '19-21', h: 20 },
    { name: '亥時', range: '21-23', h: 22 }
  ];
  var PALACES_12 = ['命宮', '兄弟', '夫妻', '子女', '財帛', '疾厄', '遷移', '交友', '官祿', '田宅', '福德', '父母'];
  var DAY_CN = [
    '初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十',
    '十一', '十二', '十三', '十四', '十五', '十六', '十七', '十八', '十九', '二十',
    '廿一', '廿二', '廿三', '廿四', '廿五', '廿六', '廿七', '廿八', '廿九', '三十', '卅一'
  ];

  var DEFAULT_CITIES = [
    { name: '北京', lng: 116.40, lat: 39.90 },
    { name: '上海', lng: 121.47, lat: 31.23 },
    { name: '廣州', lng: 113.26, lat: 23.13 },
    { name: '深圳', lng: 114.06, lat: 22.54 },
    { name: '杭州', lng: 120.15, lat: 30.28 },
    { name: '南京', lng: 118.80, lat: 32.06 },
    { name: '成都', lng: 104.07, lat: 30.67 },
    { name: '重慶', lng: 106.55, lat: 29.56 },
    { name: '武漢', lng: 114.30, lat: 30.59 },
    { name: '西安', lng: 108.94, lat: 34.34 },
    { name: '瀋陽', lng: 123.43, lat: 41.80 },
    { name: '烏魯木齊', lng: 87.62, lat: 43.83 }
  ];

  function getYearGanzhi(y) {
    var idx = ((y - 4) % 60 + 60) % 60;
    return STEMS[idx % 10] + BRANCHES[idx % 12];
  }

  function getShichenIndex(hour) {
    var h = ((parseInt(hour, 10) || 0) % 24 + 24) % 24;
    return Math.floor(((h + 1) % 24) / 2);
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function shortestAngleDelta(current, target) {
    var diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }


  // 保留右上取弧的 Canvas 2D 原始版作无 WebGL 回退；六个数据环和外圈各自旋转。
  const TAU = Math.PI * 2;
  const TRACKS = [
    { key: 'gender', rIn: 4.40, rOut:  5.45, anchor: 2.16, ticks: 72 },
    { key: 'year',   rIn: 5.68, rOut:  6.78, anchor: 2.24, ticks: 96 },
    { key: 'month',  rIn: 7.02, rOut:  8.12, anchor: 2.34, ticks: 96 },
    { key: 'day',    rIn: 8.36, rOut:  9.48, anchor: 2.44, ticks: 124 },
    { key: 'time',   rIn: 9.72, rOut: 10.88, anchor: 2.58, ticks: 120 },
    { key: 'city',   rIn: 11.12, rOut: 12.30, anchor: 2.72, ticks: 144 }
  ];
  const OUTER = { key: 'palaces', rIn: 12.8, rOut: 13.85, ticks: 180 };
  const PALETTES = {
    day: {
      ink: '#34251a', gold: '#926931', red: '#a82e26', tick: '#684b2b',
      wash: 'rgba(255,251,238,.48)', seal: 'rgba(182,56,43,.09)'
    },
    night: {
      ink: '#f6f0dd', gold: '#e4c88b', red: '#ff8470', tick: '#e2c595',
      wash: 'rgba(59,61,70,.19)', seal: 'rgba(226,86,72,.15)'
    }
  };

  function createZiweiV2Astrolabe(canvas, options) {
    const ctx = canvas && canvas.getContext('2d');
    if (!ctx) return null;
    const opts = options || {};
    const cities = opts.cities && opts.cities.length ? opts.cities : DEFAULT_CITIES;
    const state = {
      theme: opts.theme === 'night' ? 'night' : 'day',
      activeKey: 'year',
      form: Object.assign({ gender: 'male', year: 2002, month: 6, day: 15, hour: 10, city: '北京' }, opts.form)
    };
    const onTrackSelect=opts.onTrackSelect || function () {};
    const onTrackValue=opts.onTrackValue || function () {};
    const reduced = global.matchMedia('(prefers-reduced-motion: reduce)');
    const tracks = TRACKS.map(def => ({ def, segments: getTrackSegments(def), angle: 0, target: 0 }));
    const palaces = PALACES_12.map((name, i) => ({ main: BRANCHES[i] + ' · ' + name }));
    let width = 0, height = 0, cx = 0, cy = 0, rx = 1, ry = 1;
    let motionId = 0, lastDraw = 0, dragging = null, offset = 0, disposed = false;
    let lockTimer = 0;


    function getTrackSegments(def) {
      if (def.key === 'gender') {
        var segs = [];
        for (var g = 0; g < 8; g++) {
          var isMale = g % 2 === 0;
          segs.push({
            value: isMale ? 'male' : 'female',
            main: isMale ? '乾造 · 男' : '坤造 · 女',
            sub: isMale ? '☰ 陽儀' : '☷ 陰儀'
          });
        }
        return segs;
      }
      if (def.key === 'year') {
        var baseYear = Math.round((state.form.year || 2002) / 12) * 12;
        var ySegs = [];
        for (var i = 0; i < 24; i++) {
          var yr = baseYear - 12 + i;
          ySegs.push({ value: yr, main: String(yr), sub: getYearGanzhi(yr) + '年' });
        }
        return ySegs;
      }
      if (def.key === 'month') {
        return MONTH_CN.map(function (m, idx) {
          return { value: idx + 1, main: m, sub: pad2(idx + 1) + '月 · 建' + MONTH_JIAN[idx] };
        });
      }
      if (def.key === 'day') {
        // 公历日位 × 真实农历日名：每个位置是公历第 N 日，标的是那一日真正的农历日
        // （旧版直接把公历号当农历号读，1 号永远是初一，跟真实朔望对不上）
        var lc = ZQK.LunarCal;
        var yNow = state.form.year;
        var mNow = state.form.month;
        var maxDay = lc ? lc.solarMonthDays(yNow, mNow) : 31;
        var daySegs = [];
        for (var dnum = 1; dnum <= 31; dnum++) {
          if (dnum > maxDay) {
            daySegs.push({ value: dnum, main: '—', sub: pad2(dnum) + '日' });
            continue;
          }
          var lu = lc ? lc.solarToLunar(yNow, mNow, dnum) : null;
          daySegs.push({
            value: dnum,
            main: lu ? lc.dayName(lu.day) : DAY_CN[dnum - 1],
            sub: pad2(dnum) + '日'
          });
        }
        return daySegs;
      }
      if (def.key === 'time') {
        return SHICHEN.map(function (s, idx) {
          return { value: idx, main: s.name, sub: s.range + '時' };
        });
      }
      return cities.map(function (c) {
        return { value: c.name, main: c.name, sub: c.lng.toFixed(1) + '°E' };
      });
    }

    function getCurrentValueForTrack(key) {
      if (key === 'gender') return state.form.gender;
      if (key === 'year') return state.form.year;
      if (key === 'month') return state.form.month;
      if (key === 'day') return state.form.day;
      if (key === 'time') return getShichenIndex(state.form.hour);
      return state.form.city;
    }

    function aim(initial) {
      for (const t of tracks) {
        const value = getCurrentValueForTrack(t.def.key);
        const i = Math.max(0, t.segments.findIndex(s => s.value === value));
        t.target = t.def.anchor - (i + 0.5) * TAU / t.segments.length;
        if (initial) t.angle = t.target;
      }
    }

    // 一指只转当前命中的环。数据在抬起并越过半格后更新，取消不改选。
    function requestDraw() {
      if (!motionId && !document.hidden && !disposed) motionId = global.requestAnimationFrame(draw);
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(global.devicePixelRatio || 1, 2, Math.sqrt(5000000 / (w * h)));
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      if (w === width && h === height && pw === canvas.width && ph === canvas.height) return;
      width = w; height = h;
      canvas.width = pw; canvas.height = ph;
      ctx.setTransform(pw / w, 0, 0, ph / h, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const portrait = h > w;
      cx = w * (portrait ? 1.12 : 1.008);
      cy = -h * (portrait ? 0.04 : 0.06);
      rx = (portrait ? 1.38 : 0.745) * w / OUTER.rOut;
      ry = (portrait ? Math.min(h * 0.60, w * 1.52) : h * 0.96) / OUTER.rOut;
      requestDraw();
    }

    function arc(r, a, b, reverse) {
      ctx.ellipse(cx, cy, rx * r, ry * r, 0, a, b, !!reverse);
    }

    function sector(inner, outer, a, b, fill) {
      ctx.beginPath();
      arc(outer, a, b);
      arc(inner, b, a, true);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function spoke(a, r1, r2) {
      const dx = rx * Math.cos(a), dy = ry * Math.sin(a);
      ctx.moveTo(cx + dx * r1, cy + dy * r1);
      ctx.lineTo(cx + dx * r2, cy + dy * r2);
    }

    function label(text, a, r, size, color, font) {
      const cos = Math.cos(a), sin = Math.sin(a);
      const x = cx + cos * rx * r, y = cy + sin * ry * r;
      if (x < -90 || x > width + 90 || y < -90 || y > height + 90) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(-ry * cos, rx * sin));
      ctx.font = '600 ' + size + 'px ' + font;
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }

    function drawBand(def, segments, angle) {
      const { rIn, rOut, ticks, key } = def;
      const outer = def === OUTER, active = key === state.activeKey;
      const pal = PALETTES[state.theme], ink = active ? pal.red : pal.tick;
      const alpha = active ? 1 : outer ? 0.53 : 0.48;
      const band = rOut - rIn, step = TAU / segments.length;
      const px = band * Math.min(rx, ry);
      const mainSize = Math.max(10, Math.min(28, Math.round(px * (outer ? 0.29 : 0.38))));
      const smallSize = Math.max(9, Math.min(15, Math.round(px * 0.205)));
      const showSub = !outer && px >= 31;
      const value = getCurrentValueForTrack(key);
      // 盘心在画幅右上方，只需绘制一个象限，文字在边界处多留半格。
      const begin = Math.PI / 2, end = Math.PI;
      ctx.globalAlpha = alpha;
      sector(rIn, rOut, begin, end, pal.wash);
      ctx.strokeStyle = ink;
      ctx.lineWidth = active ? 1.15 : 0.8;
      ctx.beginPath();
      arc(rIn, begin, end);
      ctx.moveTo(cx, cy + ry * rOut);
      arc(rOut, begin, end);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.64;
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      arc(rOut - band * 0.115, begin, end);
      const tickStep = TAU / ticks;
      const phase = (angle - begin) % tickStep;
      const a0 = begin + (phase + tickStep) % tickStep;
      let index = Math.round((a0 - angle) / tickStep);
      for (let a = a0; a <= end; a += tickStep, index++) {
        const major = index % (outer ? 5 : 4) === 0;
        spoke(a, rOut, rOut - band * (major ? 0.16 : 0.068));
        if (major) spoke(a, rIn, rIn + band * 0.074);
      }
      ctx.stroke();

      for (let j = Math.floor((begin - angle) / step); j <= Math.floor((end - angle) / step); j++) {
        const seg = segments[(j % segments.length + segments.length) % segments.length];
        const a = angle + j * step, mid = a + step / 2;
        const current = !outer && seg.value === value;
        ctx.globalAlpha = alpha;
        if (current) {
          sector(rIn, rOut, a, a + step, pal.seal);
          ctx.strokeStyle = pal.red;
          ctx.lineWidth = 0.95;
          ctx.stroke();
        }
        ctx.globalAlpha = alpha * 0.56;
        ctx.beginPath();
        spoke(a, rIn, rOut);
        ctx.strokeStyle = ink;
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.globalAlpha = alpha;
        label(seg.main, mid, rIn + band * (showSub ? 0.37 : 0.45), mainSize,
          current ? pal.red : outer ? pal.gold : pal.ink, SERIF_FONT);
        if (showSub) {
          label(seg.sub, mid, rIn + band * 0.723, smallSize,
            current ? pal.red : pal.gold, key === 'city' ? MONO_FONT : SERIF_FONT);
        }
      }
      if (active) {
        const a = def.anchor;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * rx * rOut, cy + Math.sin(a) * ry * rOut);
        arc(rOut + 0.15, a - 0.012, a + 0.012);
        ctx.fillStyle = pal.red;
        ctx.fill();
      }
    }

    function draw(now) {
      motionId = 0;
      if (!width || disposed || document.hidden) return;
      const dt = lastDraw ? Math.min(40, now - lastDraw) : 16;
      lastDraw = now;
      const blend = reduced.matches || dragging ? 1 : 1 - Math.exp(-dt / 76);
      ctx.clearRect(0, 0, width, height);
      let more = false;
      for (const t of tracks) {
        t.angle += shortestAngleDelta(t.angle, t.target) * blend;
        if (Math.abs(shortestAngleDelta(t.angle, t.target)) < 0.0005) t.angle = t.target;
        else more = true;
        drawBand(t.def, t.segments, t.angle + (dragging?.track===t ? dragging.temp : 0));
      }
      drawBand(OUTER, palaces, offset);
      ctx.globalAlpha = 1;
      if (more) requestDraw();
    }


    function setRotation(radians) {
      offset = (radians % TAU + TAU) % TAU;
      const degrees = Math.round(offset * 360 / TAU) % 360;
      canvas.setAttribute('aria-valuenow', degrees);
      canvas.setAttribute('aria-valuetext', degrees + '°');
      requestDraw();
    }

    function point(event) {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX-rect.left)*width/rect.width - cx) / rx,
        y = ((event.clientY-rect.top)*height/rect.height - cy) / ry;
      return {angle:Math.atan2(y,x),radius:Math.hypot(x,y)};
    }

    function choose(q) {
      if(q.angle < Math.PI / 2 || q.angle > Math.PI)return null;
      for(const track of tracks){
        if(q.radius>=track.def.rIn && q.radius<=track.def.rOut)return {track,key:track.def.key};
      }
      return q.radius>=OUTER.rIn&&q.radius<=OUTER.rOut?{track:null,key:'outer'}:null;
    }

    function start(event) {
      if (dragging || !event.isPrimary || event.button !== 0) return;
      const q=point(event), hit=choose(q);
      if (!hit) return;
      if (hit.track) { hit.track.angle=hit.track.target; onTrackSelect(hit.key); }
      canvas.setPointerCapture(event.pointerId);
      dragging={id:event.pointerId,angle:q.angle,track:hit.track,temp:0};
      canvas.classList.add('is-turning');
      requestDraw();
      event.preventDefault();
    }

    function move(event) {
      if (!dragging) {
        if (event.pointerType === 'mouse') canvas.classList.toggle('can-turn', !!choose(point(event)));
        return;
      }
      if (event.pointerId !== dragging.id) return;
      const current=point(event).angle;
      const delta=shortestAngleDelta(dragging.angle,current);
      dragging.angle=current;
      if(dragging.track)dragging.temp+=delta;else setRotation(offset+delta);
      requestDraw();
    }

    function finish(event) {
      if (!dragging || (event.pointerId != null && event.pointerId !== dragging.id)) return;
      if (event.type === 'pointerup') move(event);
      const {id,track,temp}=dragging;
      dragging=null;
      canvas.classList.remove('is-turning');
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
      if(track){
        const step=TAU/track.segments.length;
        track.angle+=temp;
        if(event.type==='pointerup'&&Math.abs(temp)>=step/2){
          const n=Math.round((track.def.anchor-track.angle)/step-.5);
          onTrackValue(track.def.key,track.segments[(n%track.segments.length+track.segments.length)%track.segments.length].value);
        }
        aim(false);
      }
      requestDraw();
    }

    function keydown(event) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const step = event.shiftKey ? 15 : 5;
      const degrees = Math.round(offset * 360 / TAU) % 360;
      let next;
      switch (event.key) {
        case 'ArrowLeft': case 'ArrowDown': next = degrees - step; break;
        case 'ArrowRight': case 'ArrowUp': next = degrees + step; break;
        case 'Home': next = 0; break;
        case 'End': next = 359; break;
        default: return;
      }
      event.preventDefault();
      setRotation(next * TAU / 360);
    }

    const events = new AbortController();
    const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: events.signal });
    listen(canvas, 'pointerdown', start);
    listen(canvas, 'pointermove', move);
    listen(canvas, 'pointerup', finish);
    listen(canvas, 'pointercancel', finish);
    listen(canvas, 'lostpointercapture', finish);
    listen(canvas, 'keydown', keydown);
    listen(global, 'blur', finish);
    listen(global, 'resize', resize);
    listen(document, 'visibilitychange', () => {
      if (document.hidden) finish({});
      else requestDraw();
    });
    const observer = global.ResizeObserver ? new ResizeObserver(resize) : null;
    if (observer) observer.observe(canvas);
    aim(true);
    resize();

    const api = {
      replayIntro: function () {
        // 再次切卷沿用现有画面，不清空画布或重新执行入场延时。
        finish({});
        requestDraw();
      },
      setForm: function (nextForm) {
        const prev = state.form;
        state.form = Object.assign({}, prev, nextForm);
        const newYear = state.form.year !== prev.year;
        if (newYear || state.form.month !== prev.month) {
          for (const t of tracks) {
            if (t.def.key === 'day' || (newYear && t.def.key === 'year')) t.segments = getTrackSegments(t.def);
          }
        }
        aim(false);
        requestDraw();
      },
      setActiveTrack: function (key) {
        if (state.activeKey === key) return;
        state.activeKey = key;
        requestDraw();
      },
      setTheme: function (mode) {
        if (state.theme === mode) return;
        state.theme = mode === 'night' ? 'night' : 'day';
        requestDraw();
      },
      triggerLockSequence: function (onDone) {
        if (!reduced.matches) {
          tracks.forEach((t, i) => { t.angle += i % 2 ? 0.095 : -0.095; });
          requestDraw();
        }
        if (typeof onDone === 'function') lockTimer = global.setTimeout(onDone, 520);
      },
      destroy: function () {
        disposed = true;
        finish({});
        events.abort();
        if (observer) observer.disconnect();
        global.cancelAnimationFrame(motionId);
        global.clearTimeout(lockTimer);
      }
    };
    if (new URLSearchParams(global.location.search).get('debug') === '1') {
      api._dbgManualAngles = () => Object.fromEntries([['outer',offset],...tracks.map(t=>[t.def.key,dragging?.track===t?dragging.temp:0])]);
      api._dbgRingSelection = () => Object.fromEntries(tracks.map(t=>{const count=t.segments.length,step=TAU/count,potential=(t.def.anchor-t.angle)/step-.5,i=(Math.round(potential)%count+count)%count;return [t.def.key,{shown:t.segments[i].value,value:getCurrentValueForTrack(t.def.key),angle:t.angle,step}]}));
      api._dbgRingAt=(x,y)=>choose(point({clientX:x,clientY:y}))?.key || null;
      api._dbgRingPath=(x,y,delta)=>{const {angle,radius}=point({clientX:x,clientY:y}),box=canvas.getBoundingClientRect();return Array.from({length:5},(_,i)=>{const a=angle+delta*(i+1);return [box.left+(cx+rx*radius*Math.cos(a))*box.width/width,box.top+(cy+ry*radius*Math.sin(a))*box.height/height]});};
      api._dbgSegments = key => tracks.find(t => t.def.key === key)?.segments.map(s => s.main + '/' + s.sub) || null;
    }
    return api;
  }


  ZQK.ZiweiV2Astrolabe = {
    create: createZiweiV2Astrolabe,
    CITIES: DEFAULT_CITIES,
    getYearGanzhi: getYearGanzhi,
    getShichenIndex: getShichenIndex,
    SHICHEN: SHICHEN,
    MONTH_CN: MONTH_CN,
    MONTH_JIAN: MONTH_JIAN,
    DAY_CN: DAY_CN,
    PALACES_12: PALACES_12
  };
})(window);
