/* ==========================================================================
   掌中乾坤 · 东方器物物理合成清音引擎 (ZQK.Sound)
   - 零外部音频体积：纯 Web Audio API 泛音列与滤波噪声腔体物理建模
   - 防削波与防轰炸：全局 DynamicsCompressor 压限总线 + 分类冷却节流 + 最大并发声部保护
   - 移动端完备兼容：iOS WKWebView 首次手势静音帧硬件解锁、切后台即时静音挂起、localStorage 持久化
   ========================================================================== */
(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var STORAGE_KEY = 'zqk_audio_enabled_v1';
  var MAX_VOICES = 14;

  var ctx = null;
  var masterGain = null;
  var limiter = null;
  var noiseBuf = null;
  var unlocked = false;
  var bgSuspended = false;
  var activeVoices = 0;
  var lastCueAt = Object.create(null);

  // 五行配五音（宫商角徵羽 · C 五声正律）：小六壬六指节严格对应传统五音五行
  var FINGER_PENTATONIC = {
    'middle-base': 523.25, // 空亡 · 土 · 宫 (C5)
    'ring-tip':    587.33, // 赤口 · 金 · 商 (D5)
    'index-base':  659.25, // 大安 · 木 · 角 (E5)
    'middle-tip':  783.99, // 速喜 · 火 · 徵 (G5)
    'index-tip':   440.00, // 留连 · 水 · 低羽 (A4)
    'ring-base':   880.00  // 小吉 · 水 · 清羽 (A5)
  };

  // 洛书九宫微音高偏移（后天八卦方位泛音微调）
  var PALACE_PITCH = {
    1: 440.00, 8: 493.88, 3: 523.25, 4: 587.33,
    9: 659.25, 2: 523.25, 7: 783.99, 6: 880.00, 5: 554.37
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function loadPersistedEnabled() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
    } catch (_) {}
    return true;
  }

  function savePersistedEnabled(enabled) {
    try {
      if (root.localStorage) {
        root.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
      }
    } catch (_) {}
  }

  function isEnabled() {
    if (ZQK.State && ZQK.State.data) {
      return !!ZQK.State.data.audioEnabled;
    }
    return loadPersistedEnabled();
  }

  function ensureContext() {
    if (typeof root === 'undefined') return null;
    var Ctx = root.AudioContext || root.webkitAudioContext;
    if (!Ctx) return null;
    if (!ctx) {
      try {
        ctx = new Ctx();
        limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.knee.value = 12;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.12;

        masterGain = ctx.createGain();
        masterGain.gain.value = isEnabled() ? 0.92 : 0.0001;

        masterGain.connect(limiter);
        limiter.connect(ctx.destination);
        noiseBuf = buildOrganicNoiseBuffer(ctx);
      } catch (_) {
        ctx = null;
        return null;
      }
    }
    return ctx;
  }

  // 预生成 0.36s 温润有机粉红/木质噪声缓冲（供宣纸摩擦、紫檀棘轮、龟甲空腔与朱砂落印复用）
  function buildOrganicNoiseBuffer(audioCtx) {
    var sr = audioCtx.sampleRate || 44100;
    var len = Math.floor(sr * 0.36);
    var buf = audioCtx.createBuffer(1, len, sr);
    var data = buf.getChannelData(0);
    var b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < len; i++) {
      var white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = clamp((b0 + b1 + b2 + white * 0.18) * 1.45, -0.98, 0.98);
    }
    return buf;
  }

  // iOS WKWebView / Mobile Safari 首次用户手势硬件声道解锁
  function unlock() {
    if (!isEnabled()) return false;
    var c = ensureContext();
    if (!c) return false;
    try {
      if (c.state === 'suspended' || c.state === 'interrupted') {
        c.resume().catch(function () {});
      }
      if (!unlocked) {
        var silent = c.createBuffer(1, 1, c.sampleRate || 22050);
        var src = c.createBufferSource();
        src.buffer = silent;
        src.connect(c.destination);
        src.start(0);
        if (c.state === 'running') unlocked = true;
      }
      if (masterGain && !bgSuspended) {
        var now = c.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(isEnabled() ? 0.92 : 0.0001, now, 0.015);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function canTrigger(key, cooldownMs, lowPriority) {
    if (!isEnabled() || bgSuspended) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (lowPriority && activeVoices >= MAX_VOICES - 3) return false;
    if (activeVoices >= MAX_VOICES) return false;

    var nowMs = (root.performance && root.performance.now) ? root.performance.now() : Date.now();
    var prev = lastCueAt[key] || -Infinity;
    if (cooldownMs > 0 && nowMs - prev < cooldownMs) return false;
    lastCueAt[key] = nowMs;

    var c = ensureContext();
    if (!c) return false;
    if (c.state === 'suspended' || c.state === 'interrupted') {
      c.resume().catch(function () {});
    }
    return true;
  }

  function trackVoice(node) {
    activeVoices += 1;
    var released = false;
    node.onended = function () {
      if (released) return;
      released = true;
      activeVoices = Math.max(0, activeVoices - 1);
      try { node.disconnect(); } catch (_) {}
    };
  }

  // 基础泛音振荡器（带平滑防爆音包络）
  function spawnPartial(c, type, freqStart, freqEnd, peakGain, startAt, attackSec, durSec, dest) {
    var osc = c.createOscillator();
    var g = c.createGain();
    var t0 = Math.max(c.currentTime, startAt);
    var tAtk = t0 + Math.max(0.002, attackSec);
    var tEnd = t0 + Math.max(attackSec + 0.012, durSec);

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(24, freqStart), t0);
    if (freqEnd && Math.abs(freqEnd - freqStart) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), tEnd);
    }

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), tAtk);
    g.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    osc.connect(g);
    g.connect(dest || masterGain);
    trackVoice(osc);
    osc.start(t0);
    osc.stop(tEnd + 0.008);
  }

  // 滤波噪声瞬态（模拟紫檀木齿、宣纸摩擦、龟甲腔体、印泥落纸）
  function spawnFilteredNoise(c, filterType, freq, qVal, peakGain, startAt, attackSec, durSec, playbackRate) {
    if (!noiseBuf) return;
    var src = c.createBufferSource();
    var flt = c.createBiquadFilter();
    var g = c.createGain();
    var t0 = Math.max(c.currentTime, startAt);
    var tAtk = t0 + Math.max(0.0015, attackSec);
    var tEnd = t0 + Math.max(attackSec + 0.008, durSec);

    src.buffer = noiseBuf;
    src.playbackRate.value = playbackRate || 1;

    flt.type = filterType || 'bandpass';
    flt.frequency.setValueAtTime(freq, t0);
    flt.Q.setValueAtTime(qVal || 1.2, t0);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, peakGain), tAtk);
    g.gain.exponentialRampToValueAtTime(0.0001, tEnd);

    src.connect(flt);
    flt.connect(g);
    g.connect(masterGain);
    trackVoice(src);
    src.start(t0, Math.random() * 0.06, Math.min(0.30, durSec + 0.02));
    src.stop(tEnd + 0.006);
  }

  // =========================================================================
  // 1. 首页门户：玄印召掌 / 攥拳蓄力与入局 / 展掌与归掌
  // =========================================================================
  function playClutchEngage() {
    if (!canTrigger('clutchEngage', 70, true)) return;
    var c = ctx;
    var now = c.currentTime;
    // 温润墨玉按印微沉声
    spawnPartial(c, 'triangle', 196, 152, 0.042, now, 0.005, 0.075);
    spawnFilteredNoise(c, 'bandpass', 720, 2.4, 0.018, now, 0.002, 0.032, 0.9);
  }

  function playSummonDetent(hand) {
    if (!canTrigger('summonDetent', 65, false)) return;
    var c = ctx;
    var now = c.currentTime;
    if (hand === 'left') {
      // 左掌天机：清越古玉双泛音
      spawnPartial(c, 'sine', 587.33, 659.25, 0.048, now, 0.006, 0.19);
      spawnPartial(c, 'sine', 587.33 * 2.02, 659.25 * 2.02, 0.016, now, 0.004, 0.12);
    } else if (hand === 'right') {
      // 右掌问策：紫檀沉木印鉴过档
      spawnPartial(c, 'triangle', 329.63, 293.66, 0.055, now, 0.005, 0.16);
      spawnFilteredNoise(c, 'bandpass', 640, 2.8, 0.022, now, 0.002, 0.038, 0.85);
    } else {
      // 归中立大罗盘：素雅归位音
      spawnPartial(c, 'sine', 440, 392, 0.034, now, 0.006, 0.14);
    }
  }

  function playClenchCharge(hand) {
    if (!canTrigger('clenchCharge', 80, true)) return;
    var c = ctx;
    var now = c.currentTime;
    if (hand === 'left') {
      spawnPartial(c, 'sine', 440, 523.25, 0.046, now, 0.018, 0.28);
      spawnPartial(c, 'sine', 884, 1048, 0.014, now, 0.015, 0.18);
    } else {
      spawnPartial(c, 'triangle', 174.6, 130.8, 0.068, now, 0.014, 0.24);
      spawnFilteredNoise(c, 'lowpass', 420, 1.1, 0.024, now, 0.006, 0.09, 0.78);
    }
  }

  function playClenchBurst(hand) {
    if (!canTrigger('clenchBurst', 140, false)) return;
    var c = ctx;
    var now = c.currentTime;
    if (hand === 'left') {
      // 左掌入局：天机玉磬清鸣破阵（C-G-E 五声泛音叠映）
      spawnPartial(c, 'sine', 659.25, 659.25, 0.068, now, 0.006, 0.48);
      spawnPartial(c, 'sine', 987.77, 989.5, 0.032, now + 0.012, 0.006, 0.36);
      spawnPartial(c, 'sine', 1567.98, 1572, 0.015, now, 0.003, 0.22);
    } else {
      // 右掌入局：金石朱印沉落定局
      spawnPartial(c, 'triangle', 156, 68, 0.095, now, 0.005, 0.30);
      spawnPartial(c, 'sine', 312, 196, 0.042, now, 0.004, 0.20);
      spawnFilteredNoise(c, 'bandpass', 520, 1.9, 0.045, now, 0.002, 0.055, 0.82);
    }
  }

  function playPalmOpen(hand) {
    if (!canTrigger('palmOpen', 110, true)) return;
    var c = ctx;
    var now = c.currentTime;
    // 宣纸展卷 + 舒掌微鸣
    spawnFilteredNoise(c, 'bandpass', 1450, 1.4, 0.022, now, 0.016, 0.14, 1.05);
    if (hand === 'left') {
      spawnPartial(c, 'sine', 523.25, 659.25, 0.042, now + 0.01, 0.024, 0.38);
    } else {
      spawnPartial(c, 'sine', 392.00, 523.25, 0.040, now + 0.01, 0.024, 0.34);
    }
  }

  function playReturnHome(hand) {
    if (!canTrigger('returnHome', 110, false)) return;
    var c = ctx;
    var now = c.currentTime;
    // 收卷归掌：素宣合拢 + 沉静收势余音
    spawnFilteredNoise(c, 'bandpass', 1180, 1.5, 0.024, now, 0.008, 0.11, 0.92);
    var f0 = hand === 'right' ? 392.00 : 523.25;
    var f1 = hand === 'right' ? 261.63 : 392.00;
    spawnPartial(c, 'sine', f0, f1, 0.045, now, 0.010, 0.28);
  }

  // =========================================================================
  // 2. 3D 物理六爻：老龟甲摇晃空腔共鸣 + 铜钱按碰撞速度/材质发声 + 成卦古磬
  // =========================================================================
  function playShellShake(stepIdx, intensity) {
    if (!canTrigger('shellShake', 62, false)) return;
    var c = ctx;
    var now = c.currentTime;
    var k = clamp(intensity || 0.85, 0.35, 1.35);

    // 1) 老龟甲骨木空腔共鸣（中低频木骨腔体带通滤波 + 短促甲壁敲击）
    var cavityFreq = 340 + (stepIdx % 3) * 38 + (Math.random() * 26 - 13);
    spawnFilteredNoise(c, 'bandpass', cavityFreq, 4.2, 0.052 * k, now, 0.003, 0.068, 0.88);
    spawnPartial(c, 'triangle', 195 + (stepIdx % 2) * 22, 138, 0.036 * k, now, 0.003, 0.058);

    // 2) 甲腔内三枚乾隆通宝闷击声（低通柔化后的青铜非谐泛音）
    var coinF = 560 + ((stepIdx * 67) % 150) + (Math.random() * 34 - 17);
    var muffled = c.createBiquadFilter();
    muffled.type = 'bandpass';
    muffled.frequency.setValueAtTime(1680, now);
    muffled.Q.setValueAtTime(0.85, now);
    muffled.connect(masterGain);

    spawnPartial(c, 'sine', coinF, coinF * 0.99, 0.038 * k, now + 0.008, 0.003, 0.085, muffled);
    spawnPartial(c, 'triangle', coinF * 2.13, coinF * 2.11, 0.019 * k, now + 0.011, 0.002, 0.056, muffled);
    setTimeout(function () { try { muffled.disconnect(); } catch (_) {} }, 180);
  }

  function playCoinPour(index) {
    if (!canTrigger('coinPour_' + (index || 0), 28, true)) return;
    var c = ctx;
    var now = c.currentTime;
    // 铜钱滑出龟甲口边缘轻擦微鸣
    spawnFilteredNoise(c, 'bandpass', 1850 + (index || 0) * 220, 2.6, 0.018, now, 0.002, 0.038, 1.15);
    spawnPartial(c, 'sine', 760 + (index || 0) * 65, 720, 0.016, now, 0.002, 0.055);
  }

  function playCoinImpact(velocity, isCoinToCoin) {
    var v = clamp((velocity || 1.5), 1.0, 14.0);
    // 碰撞速度自适应冷却：强碰撞立刻响应，微弱余震适当节流防糊音
    var cd = v > 4.5 ? 24 : (v > 2.4 ? 36 : 52);
    if (!canTrigger(isCoinToCoin ? 'coinClink' : 'coinTray', cd, v < 2.0)) return;

    var c = ctx;
    var now = c.currentTime;
    // 按法向碰撞速度非线性映射响度与音色亮度
    var norm = clamp((v - 1.05) / 8.5, 0.06, 1.0);
    var amp = 0.016 + Math.pow(norm, 0.78) * 0.082;

    var flt = c.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime((isCoinToCoin ? 2450 : 1780) + norm * 1450, now);
    flt.Q.setValueAtTime(isCoinToCoin ? 0.62 : 0.75, now);
    flt.connect(masterGain);

    var basePitch = (isCoinToCoin ? 780 : 665) + (Math.random() * 110 - 55) + norm * 68;
    // 古青铜圆钱非谐泛音比（方孔圆钱特有的金石清音）
    var ratios = isCoinToCoin ? [1, 2.14, 3.41, 4.86] : [1, 2.12, 3.36];
    var dur = (isCoinToCoin ? 0.21 : 0.17) * (0.68 + norm * 0.45);

    for (var i = 0; i < ratios.length; i++) {
      spawnPartial(
        c,
        i === 1 ? 'triangle' : 'sine',
        basePitch * ratios[i],
        basePitch * ratios[i] * 0.996,
        amp / (1 + i * 1.65),
        now,
        0.0025,
        dur / (1 + i * 0.48),
        flt
      );
    }

    // 铜钱落宣纸木案：叠加短促木案宣纸接触瞬态
    if (!isCoinToCoin) {
      spawnFilteredNoise(c, 'bandpass', 580 + norm * 360, 1.9, amp * 0.46, now, 0.0018, 0.028, 0.95);
    }

    setTimeout(function () { try { flt.disconnect(); } catch (_) {} }, Math.ceil(dur * 1000) + 90);
  }

  function playYaoSettled(isMovingYao) {
    if (!canTrigger('yaoSettled', 120, true)) return;
    var c = ctx;
    var now = c.currentTime;
    // 单爻落定：轻柔玉筹记爻音（动爻微带高八度泛金）
    var f = isMovingYao ? 659.25 : 523.25;
    spawnPartial(c, 'sine', f, f, 0.032, now, 0.006, 0.20);
    if (isMovingYao) {
      spawnPartial(c, 'sine', f * 2, f * 2.005, 0.015, now + 0.015, 0.005, 0.22);
    }
  }

  function playHexagramComplete(hasMovingYao) {
    if (!canTrigger('hexComplete', 260, false)) return;
    var c = ctx;
    var now = c.currentTime;
    // 六爻成卦古磬：庄重悠远的庙堂青铜编磬双音（C4 沉底 + G4/E5 非整倍古磬瑞鸣）
    var rootF = 261.63;
    var ratios = [1, 1.5, 2.52, 3.84];
    var gains = [0.075, 0.048, 0.026, 0.012];
    var durs = [1.18, 0.96, 0.68, 0.42];
    for (var i = 0; i < ratios.length; i++) {
      spawnPartial(c, i === 0 ? 'sine' : 'sine', rootF * ratios[i], rootF * ratios[i] * 0.998, gains[i], now + i * 0.014, 0.010, durs[i]);
    }
    if (hasMovingYao) {
      // 有动爻时尾韵轻叠一缕高音清磬（之卦变机）
      spawnPartial(c, 'sine', 1046.5, 1048, 0.020, now + 0.09, 0.018, 0.62);
    }
    spawnFilteredNoise(c, 'bandpass', 920, 3.0, 0.018, now, 0.003, 0.042, 0.9);
  }

  // =========================================================================
  // 3. 紫微经折：右缘拨弧十二宫紫檀木质棘轮刻度音 + 排盘落定
  // =========================================================================
  function playWoodenRatchet(speedFactor) {
    if (!canTrigger('woodenRatchet', 28, false)) return;
    var c = ctx;
    var now = c.currentTime;
    var spd = clamp(Math.abs(speedFactor || 1), 0.25, 10);
    var norm = clamp(spd / 8, 0, 1);

    // 紫檀浑天仪木齿卡簧分档：极短木腔瞬态 + 阻尼木琴基音，绝不拖泥带水
    var woodPitch = 365 + norm * 105 + (Math.random() * 14 - 7);
    var amp = 0.026 + norm * 0.018;
    spawnFilteredNoise(c, 'bandpass', 1080 + norm * 380, 4.6, amp * 0.95, now, 0.0012, 0.022, 1.05);
    spawnPartial(c, 'triangle', woodPitch, woodPitch * 0.68, amp, now, 0.0015, 0.034);
  }

  // =========================================================================
  // 4. 奇门九宫：小六壬指节五声玉磬 + 洛书罗盘拨针与排盘落定
  // =========================================================================
  function playJadePentatonic(fingerId) {
    if (!canTrigger('jadePentatonic', 42, false)) return;
    var c = ctx;
    var now = c.currentTime;
    var f = FINGER_PENTATONIC[fingerId] || 659.25;

    // 和田古玉编磬音色：纯净基音 + 2.76 倍玉石晶格泛音 + 极轻指腹触玉瞬态
    spawnPartial(c, 'sine', f, f, 0.056, now, 0.004, 0.42);
    spawnPartial(c, 'sine', f * 2.0, f * 2.002, 0.018, now, 0.003, 0.24);
    spawnPartial(c, 'sine', f * 2.76, f * 2.75, 0.009, now, 0.002, 0.13);
    spawnFilteredNoise(c, 'bandpass', 2100, 3.8, 0.010, now, 0.0015, 0.018, 1.2);
  }

  function playCompassTick(palaceNum) {
    if (!canTrigger('compassTick', 40, true)) return;
    var c = ctx;
    var now = c.currentTime;
    var f = PALACE_PITCH[palaceNum] || 523.25;
    // 罗盘磁针轻旋落宫微音
    spawnPartial(c, 'sine', f, f * 1.02, 0.030, now, 0.003, 0.13);
    spawnFilteredNoise(c, 'bandpass', 1520, 3.6, 0.014, now, 0.0015, 0.022, 1.08);
  }

  function playChartSettle() {
    if (!canTrigger('chartSettle', 160, false)) return;
    var c = ctx;
    var now = c.currentTime;
    // 排盘落定（奇门起局 / 紫微换盘）：五声角-徵双玉清落
    spawnPartial(c, 'sine', 523.25, 523.25, 0.044, now, 0.005, 0.26);
    spawnPartial(c, 'sine', 783.99, 783.99, 0.040, now + 0.055, 0.005, 0.34);
    spawnFilteredNoise(c, 'bandpass', 1320, 1.8, 0.018, now, 0.005, 0.075, 1.0);
  }

  // =========================================================================
  // 5. 右掌实事问策与全局通用：金石朱批钤印 / 昼夜切换 / 经折切卷 / 朱笔轻触
  // =========================================================================
  function playCinnabarSeal() {
    if (!canTrigger('cinnabarSeal', 150, false)) return;
    var c = ctx;
    var now = c.currentTime;
    // 寿山石印鉴落宣纸：沉厚木石低频落案 + 印泥微粘离合瞬态
    spawnPartial(c, 'triangle', 142, 58, 0.088, now, 0.004, 0.21);
    spawnPartial(c, 'sine', 284, 136, 0.034, now, 0.003, 0.12);
    spawnFilteredNoise(c, 'lowpass', 480, 1.2, 0.050, now, 0.002, 0.048, 0.76);
    spawnFilteredNoise(c, 'bandpass', 1680, 2.2, 0.016, now + 0.045, 0.004, 0.040, 1.12);
  }

  function playPaperFlip() {
    if (!canTrigger('paperFlip', 50, true)) return;
    var c = ctx;
    var now = c.currentTime;
    // 素宣经折翻卷：轻柔纸页纤维摩擦 + 竹签微触
    spawnFilteredNoise(c, 'bandpass', 1360, 1.35, 0.024, now, 0.008, 0.088, 1.04);
    spawnPartial(c, 'triangle', 420, 340, 0.018, now, 0.003, 0.045);
  }

  function playThemeSwitch(mode) {
    if (!canTrigger('themeSwitch', 70, true)) return;
    var c = ctx;
    var now = c.currentTime;
    if (mode === 'day') {
      // 昼览：晨光清磬上扬
      spawnPartial(c, 'sine', 523.25, 659.25, 0.036, now, 0.006, 0.22);
      spawnPartial(c, 'sine', 1046.5, 1318.5, 0.012, now + 0.015, 0.005, 0.16);
    } else {
      // 夜观：深砚玄墨下沉
      spawnPartial(c, 'sine', 440.00, 329.63, 0.038, now, 0.008, 0.24);
      spawnPartial(c, 'triangle', 220.00, 164.81, 0.020, now, 0.008, 0.20);
    }
  }

  function playSoftTap() {
    if (!canTrigger('softTap', 38, true)) return;
    var c = ctx;
    var now = c.currentTime;
    spawnPartial(c, 'triangle', 480, 360, 0.020, now, 0.002, 0.038);
    spawnFilteredNoise(c, 'bandpass', 1420, 3.2, 0.011, now, 0.0015, 0.020, 1.1);
  }

  // =========================================================================
  // 开关持久化与切后台静默生命周期管理
  // =========================================================================
  function setEnabled(next, playPreview) {
    var val = !!next;
    savePersistedEnabled(val);
    if (ZQK.State && typeof ZQK.State.set === 'function') {
      ZQK.State.set({ audioEnabled: val });
    } else if (ZQK.State && ZQK.State.data) {
      ZQK.State.data.audioEnabled = val;
    }

    if (!val) {
      if (ctx && masterGain) {
        var now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setTargetAtTime(0.0001, now, 0.012);
      }
      return val;
    }

    bgSuspended = false;
    unlock();
    if (playPreview) {
      // 开启「清音 ♪」时轻奏两声五声宫徵清磬给予即时听觉确认
      var c = ensureContext();
      if (c) {
        var t = c.currentTime + 0.01;
        spawnPartial(c, 'sine', 523.25, 523.25, 0.040, t, 0.004, 0.20);
        spawnPartial(c, 'sine', 783.99, 783.99, 0.036, t + 0.065, 0.004, 0.28);
      }
    }
    return val;
  }

  function handleBackground(isHidden) {
    if (!ctx) return;
    var now = ctx.currentTime;
    if (isHidden) {
      bgSuspended = true;
      if (masterGain) {
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(0.0001, now);
      }
      if (ctx.state === 'running') {
        ctx.suspend().catch(function () {});
      }
    } else {
      bgSuspended = false;
      if (isEnabled()) {
        if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
          ctx.resume().catch(function () {});
        }
        if (masterGain) {
          masterGain.gain.cancelScheduledValues(ctx.currentTime);
          masterGain.gain.setTargetAtTime(0.92, ctx.currentTime, 0.02);
        }
      }
    }
  }

  function initLifecycle() {
    // 同步持久化初始状态到全局 State
    var initial = loadPersistedEnabled();
    if (ZQK.State && ZQK.State.data) {
      ZQK.State.data.audioEnabled = initial;
    }

    if (typeof root === 'undefined' || !root.addEventListener) return;

    var gestureEvents = ['pointerdown', 'touchstart', 'touchend', 'keydown'];
    function onFirstGesture() {
      if (isEnabled()) unlock();
      if (unlocked && ctx && ctx.state === 'running') {
        for (var i = 0; i < gestureEvents.length; i++) {
          root.removeEventListener(gestureEvents[i], onFirstGesture, true);
        }
      }
    }
    for (var i = 0; i < gestureEvents.length; i++) {
      root.addEventListener(gestureEvents[i], onFirstGesture, true);
    }

    // 恢复前台后下一次触摸兜底唤醒 iOS WebKit Interrupted 状态
    root.addEventListener('pointerdown', function () {
      if (!bgSuspended && isEnabled() && ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
        ctx.resume().catch(function () {});
      }
    }, { capture: true, passive: true });

    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        handleBackground(!!document.hidden);
      });
    }
    root.addEventListener('pagehide', function () { handleBackground(true); });
    root.addEventListener('pageshow', function () {
      handleBackground(typeof document !== 'undefined' ? !!document.hidden : false);
    });
  }

  initLifecycle();

  ZQK.Sound = {
    unlock: unlock,
    isEnabled: isEnabled,
    setEnabled: setEnabled,
    clutchEngage: playClutchEngage,
    summonDetent: playSummonDetent,
    clenchCharge: playClenchCharge,
    clenchBurst: playClenchBurst,
    palmOpen: playPalmOpen,
    returnHome: playReturnHome,
    shellShake: playShellShake,
    coinPour: playCoinPour,
    coinImpact: playCoinImpact,
    yaoSettled: playYaoSettled,
    hexagramComplete: playHexagramComplete,
    woodenRatchet: playWoodenRatchet,
    jadePentatonic: playJadePentatonic,
    compassTick: playCompassTick,
    chartSettle: playChartSettle,
    cinnabarSeal: playCinnabarSeal,
    paperFlip: playPaperFlip,
    themeSwitch: playThemeSwitch,
    softTap: playSoftTap
  };
})(typeof window !== 'undefined' ? window : globalThis);
