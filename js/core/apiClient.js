(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});
  var STORAGE_KEY = 'zqk_api_config_v2';
  var LOCAL_CHARTS_KEY = 'zqk_local_ziwei_charts_v1';

  function isLocalDesktopHost() {
    try {
      var isNative = !!(root.Capacitor && typeof root.Capacitor.isNativePlatform === 'function' && root.Capacitor.isNativePlatform());
      if (isNative) return false;
      var proto = (root.location && root.location.protocol) || '';
      var host = (root.location && root.location.hostname) || '';
      var port = (root.location && root.location.port) || '';
      if (proto === 'capacitor:' || proto === 'ionic:' || proto === 'file:') return false;
      if (host === '127.0.0.1' || host === 'localhost') return true;
      // 局域网同源代理（如 serve_web.mjs 运行在 http://192.168.x.x:8080 或 10.x.x.x:8080）默认直连 live
      if (proto === 'http:' && port && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
        return true;
      }
      return false;
    } catch (_) {
      return false;
    }
  }

  var _localDesktop = isLocalDesktopHost();
  var _hasWebProxyPort = !!(root.location && root.location.port && root.location.port !== '8787');
  var DEFAULT_CONFIG = {
    mode: _localDesktop ? 'live' : 'mock', // 桌面本地默认联调 live；手机真机与公网网页默认本地全功能引擎，配置后端后可随时切 live
    baseUrl: _localDesktop ? (_hasWebProxyPort ? '' : 'http://127.0.0.1:8787') : '',
    token: '',
    userId: 'zqk_web_user', // 对应后端 x-user-id 请求头（字母/数字/_/-，≤64 字符）
    timeoutMs: 60000
  };

  function loadConfig() {
    var cfg = {
      mode: DEFAULT_CONFIG.mode,
      baseUrl: DEFAULT_CONFIG.baseUrl,
      token: DEFAULT_CONFIG.token,
      userId: DEFAULT_CONFIG.userId,
      timeoutMs: DEFAULT_CONFIG.timeoutMs
    };
    try {
      var raw = root.localStorage && root.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.mode === 'live' || parsed.mode === 'mock') cfg.mode = parsed.mode;
          if (typeof parsed.baseUrl === 'string') {
            var trimmed = parsed.baseUrl.trim().replace(/\/+$/, '');
            // 自动纠正早期默认填错的 8788 端口缓存
            cfg.baseUrl = trimmed === 'http://127.0.0.1:8788' ? DEFAULT_CONFIG.baseUrl : trimmed;
          }
          if (typeof parsed.token === 'string') cfg.token = parsed.token.trim();
          if (typeof parsed.userId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(parsed.userId.trim())) {
            cfg.userId = parsed.userId.trim();
          }
          if (typeof parsed.timeoutMs === 'number' && parsed.timeoutMs >= 3000) cfg.timeoutMs = parsed.timeoutMs;
        }
      }
    } catch (_) {}
    // 手机真机或公网部署若沿用旧缓存的 127.0.0.1:8788，自动切回离线可用态避免 Load failed
    if (!_localDesktop && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(cfg.baseUrl)) {
      cfg.baseUrl = '';
      cfg.mode = 'mock';
    }
    return cfg;
  }

  var config = loadConfig();
  var activeControllers = {};
  var dialogueReady;

  function getConfig() {
    return {
      mode: config.mode,
      baseUrl: config.baseUrl,
      token: config.token,
      userId: config.userId,
      timeoutMs: config.timeoutMs
    };
  }

  function setConfig(patch) {
    if (!patch || typeof patch !== 'object') return getConfig();
    dialogueReady = undefined;
    if (patch.mode === 'live' || patch.mode === 'mock') config.mode = patch.mode;
    if (typeof patch.baseUrl === 'string') config.baseUrl = patch.baseUrl.trim().replace(/\/+$/, '');
    if (typeof patch.token === 'string') config.token = patch.token.trim();
    if (typeof patch.userId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(patch.userId.trim())) {
      config.userId = patch.userId.trim();
    }
    if (typeof patch.timeoutMs === 'number' && patch.timeoutMs >= 3000) config.timeoutMs = patch.timeoutMs;
    try {
      if (root.localStorage) root.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (_) {}
    if (ZQK.State && ZQK.State.emit) {
      ZQK.State.emit('api:config', getConfig());
    }
    return getConfig();
  }

  function buildUrl(path) {
    var cleanPath = path.charAt(0) === '/' ? path : '/' + path;
    if (!config.baseUrl) return cleanPath;
    // 若直连本地 server-chart(8787)，六爻接口自动路由到 server-divine(8788)
    if (cleanPath.indexOf('/api/divine') === 0 && /:8787$/.test(config.baseUrl)) {
      return config.baseUrl.replace(/:8787$/, ':8788') + cleanPath;
    }
    return config.baseUrl + cleanPath;
  }

  function buildHeaders(hasBody) {
    var headers = {
      Accept: 'text/event-stream, application/json',
      'x-user-id': config.userId || DEFAULT_CONFIG.userId
    };
    if (hasBody) {
      headers['Content-Type'] = 'application/json';
    }
    if (config.token) {
      headers.Authorization = /^Bearer\s+/i.test(config.token) ? config.token : 'Bearer ' + config.token;
    }
    return headers;
  }

  function abortChannel(channel) {
    var prev = activeControllers[channel];
    if (prev) {
      try { prev.abort(); } catch (_) {}
      delete activeControllers[channel];
    }
  }

  function createChannelSignal(channel) {
    abortChannel(channel);
    if (typeof AbortController === 'undefined') {
      return { controller: null, signal: undefined, isTimedOut: function () { return false; }, clear: function () {} };
    }
    var controller = new AbortController();
    var timedOut = false;
    activeControllers[channel] = controller;
    var timer = setTimeout(function () {
      timedOut = true;
      try { controller.abort(); } catch (_) {}
    }, config.timeoutMs);
    return {
      controller: controller,
      signal: controller.signal,
      isTimedOut: function () { return timedOut; },
      clear: function () {
        clearTimeout(timer);
        if (activeControllers[channel] === controller) delete activeControllers[channel];
      }
    };
  }

  // 解析标准 SSE 流：支持 event: meta|data|delta|done|error 与 data: JSON/纯文本
  function readSseStream(response, hooks) {
    var reader = response.body && response.body.getReader ? response.body.getReader() : null;
    if (!reader) {
      return response.text().then(function (txt) {
        if (hooks && hooks.onChunk) hooks.onChunk(txt, txt);
        return { aiText: txt };
      });
    }

    var decoder = new TextDecoder('utf-8');
    var buffer = '';
    var fullText = '';
    var mergedPayload = {};

    function handleEventBlock(block) {
      var lines = block.split(/\r?\n/);
      var eventName = 'message';
      var dataLines = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.indexOf('event:') === 0) eventName = line.slice(6).trim();
        else if (line.indexOf('data:') === 0) dataLines.push(line.slice(5).trimStart());
      }
      if (!dataLines.length) return;
      var rawData = dataLines.join('\n');
      if (rawData === '[DONE]') return;

      var parsed = null;
      try { parsed = JSON.parse(rawData); } catch (_) {}

      if (eventName === 'error') {
        var errMsg = (parsed && (parsed.message || parsed.error)) || rawData || '后端流式推演异常';
        throw new Error(errMsg);
      }

      if (parsed && typeof parsed === 'object') {
        if (typeof parsed.delta === 'string') {
          fullText += parsed.delta;
          if (hooks && hooks.onChunk) hooks.onChunk(parsed.delta, fullText);
        } else if (typeof parsed.content === 'string' && eventName === 'delta') {
          fullText += parsed.content;
          if (hooks && hooks.onChunk) hooks.onChunk(parsed.content, fullText);
        } else {
          // 结构化主数据（如 xlrResult / panResult / report）
          Object.keys(parsed).forEach(function (k) { mergedPayload[k] = parsed[k]; });
          if (typeof parsed.aiText === 'string' && !fullText) {
            fullText = parsed.aiText;
            if (hooks && hooks.onChunk) hooks.onChunk(fullText, fullText);
          }
        }
      } else {
        fullText += rawData;
        if (hooks && hooks.onChunk) hooks.onChunk(rawData, fullText);
      }
    }

    function pump() {
      return reader.read().then(function (res) {
        if (res.done) {
          if (buffer.trim()) handleEventBlock(buffer);
          if (fullText) mergedPayload.aiText = fullText;
          return mergedPayload;
        }
        buffer += decoder.decode(res.value, { stream: true });
        var parts = buffer.split(/\r?\n\r?\n/);
        buffer = parts.pop();
        for (var i = 0; i < parts.length; i++) {
          if (parts[i].trim()) handleEventBlock(parts[i]);
        }
        return pump();
      });
    }

    return pump();
  }

  function postWithStreamFallback(channel, path, body, hooks) {
    var guard = createChannelSignal(channel);
    return fetch(buildUrl(path), {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify(body || {}),
      signal: guard.signal
    })
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (txt) {
            var detail = txt ? txt.slice(0, 140) : ('HTTP ' + res.status);
            var httpErr = new Error('接口返回 ' + res.status + '：' + detail);
            httpErr.status = res.status;
            throw httpErr;
          });
        }
        var ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('text/event-stream') !== -1) {
          return readSseStream(res, hooks);
        }
        return res.json().then(function (json) {
          if (json && typeof json.aiText === 'string' && hooks && hooks.onChunk) {
            hooks.onChunk(json.aiText, json.aiText);
          }
          return json;
        });
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') {
          var isTo = guard.isTimedOut();
          var abortErr = new Error(isTo ? '后端请求超时，请稍后重试' : '请求已取消');
          abortErr.isTimeout = isTo;
          abortErr.isAbort = !isTo;
          throw abortErr;
        }
        throw err;
      })
      .finally(function () {
        guard.clear();
      });
  }

  // Mock 模式下用温和墨迹节奏演示流式文本
  function simulateStream(channel, text, hooks, onDone) {
    var guard = createChannelSignal(channel);
    var aborted = false;
    if (guard.signal) {
      guard.signal.addEventListener('abort', function () { aborted = true; });
    }
    return new Promise(function (resolve, reject) {
      var chars = Array.from(String(text || ''));
      var idx = 0;
      var acc = '';
      var step = Math.max(2, Math.ceil(chars.length / 24));

      function tick() {
        if (aborted) {
          guard.clear();
          var err = new Error('请求已取消');
          err.isAbort = true;
          reject(err);
          return;
        }
        var next = chars.slice(idx, idx + step).join('');
        idx += step;
        acc += next;
        if (hooks && hooks.onChunk) hooks.onChunk(next, acc);
        if (idx < chars.length) {
          setTimeout(tick, 24);
        } else {
          guard.clear();
          resolve(onDone(acc));
        }
      }

      setTimeout(tick, 140);
    });
  }

  // 将队友后端 POST /api/guide 返回的 GuideResponse 适配为右掌「实事问策」报告结构
  function mapGuideToReport(data) {
    var analysis = (data && data.analysis) || {};
    var ledger = analysis.evidenceLedger || {};
    var contra = analysis.contradiction || {};
    var principal = contra.principal || {};
    var plan = (data && data.actionPlan) || {};
    var mainAct = plan.mainAction || {};
    var facts = Array.isArray(ledger.verifiedFacts) ? ledger.verifiedFacts : [];
    var infs = Array.isArray(ledger.inferences) ? ledger.inferences : [];
    var unknowns = Array.isArray(ledger.unknowns) ? ledger.unknowns : [];
    var deferred = Array.isArray(plan.deferred) ? plan.deferred : [];
    var tradeoffs = Array.isArray(data && data.tradeoffs) ? data.tradeoffs : [];

    // 「摸清底数」只放待核实项，用户提供的信息放到下方的依据栏，避免同一句话出现两遍。
    var research = [];
    for (var ui = 0; ui < unknowns.length && research.length < 4; ui++) {
      if (unknowns[ui] && unknowns[ui].text) {
        research.push(unknowns[ui].text + (unknowns[ui].whyItMatters ? '（' + unknowns[ui].whyItMatters + '）' : ''));
      }
    }
    if (!research.length) research.push('本次没有需要额外核实的事项');

    var mainContradiction = principal.statement
      ? principal.statement + (principal.why ? ' —— ' + principal.why : '')
      : '还看不出该先解决什么';

    var subParts = [];
    for (var di = 0; di < deferred.length; di++) {
      if (deferred[di] && deferred[di].item) {
        subParts.push(deferred[di].item + (deferred[di].reason ? '（' + deferred[di].reason + '）' : ''));
      }
    }
    var subNoise = subParts.length ? '先放一放：' + subParts.join('；') : '本次没有额外暂缓项';

    var phases = [];
    if (mainAct.what) {
      phases.push(
        '【先做这一步' + (mainAct.when ? ' · ' + mainAct.when : '') + '】' + mainAct.what +
        (mainAct.successCriteria ? '（做到这一步就可以：' + mainAct.successCriteria + '）' : '')
      );
    }
    if (plan.stopCondition) {
      var dueDate = plan.nextReviewAt ? new Date(plan.nextReviewAt).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' }) : '';
      phases.push('【什么时候先停】' + plan.stopCondition + (dueDate ? '（建议复盘：' + dueDate + '）' : ''));
    }
    if (!phases.length) phases.push('本次没有可执行的下一步，先补充一条具体事实再起策');

    var ledgerView = {
      otherFacts: facts.filter(function (x) { return x && x.source !== 'user-stated'; }).map(function (x) { return x.text; }).filter(Boolean).slice(0, 4),
      facts: facts.filter(function (x) { return x && x.source === 'user-stated'; }).map(function (x) { return x && x.text; }).filter(Boolean).slice(0, 4),
      inferences: infs.map(function (x) { return x && x.text; }).filter(Boolean).slice(0, 3),
      tradeoffs: tradeoffs.slice(0, 2).map(function (t) {
        if (!t || !t.a) return '';
        return t.a + ' / ' + (t.b || '') + (t.floor ? '（底线：' + t.floor + '）' : '');
      }).filter(Boolean)
    };

    var meta = data && data.meta;
    var aiParts = [];
    if (analysis.restatement) aiParts.push(analysis.restatement);
    if (mainAct.why) aiParts.push('【为什么先做这一步】' + mainAct.why);
    if (data && data.safety && data.safety.disclaimer) aiParts.push(data.safety.disclaimer);

    // 显式构造，不把本地预设语料当母版合并：在线结果里不应出现预设的引文、出处和战役式步骤。
    return {
      report: {
        id: (data && data.guideId) || 'guide',
        prompt: '',
        quote: '',
        source: '',
        mainContradiction: mainContradiction,
        subNoise: subNoise,
        phases: phases,
        firstStep: mainAct.what ? { what: mainAct.what, when: mainAct.when, done: mainAct.successCriteria } : null,
        research: research,
        ledgerView: ledgerView,
        online: true
      },
      aiText: aiParts.join(' '),
      guideId: data && data.guideId ? data.guideId : null,
      meta: meta || null,
      // 方法论说明：后端唯一允许携带经典原文的字段，原样透传给渲染层。
      // 渲染时必须与 explain 成对展示，禁止裸贴原文。
      methodologyNotes: Array.isArray(data && data.methodologyNotes) ? data.methodologyNotes : []
    };
  }

  function probeHealthPath(path, signal, started) {
    var headers = { Accept: 'application/json' };
    if (config.token) headers.Authorization = buildHeaders(false).Authorization;
    return fetch(buildUrl(path), {
      method: 'GET',
      headers: headers,
      signal: signal
    }).then(function (res) {
      var latencyMs = Math.round(performance.now() - started);
      if (!res.ok) {
        var err = new Error('HTTP ' + res.status);
        err.status = res.status;
        throw err;
      }
      return res.text().then(function (txt) {
        var obj = null;
        try { obj = JSON.parse(txt); } catch (_) {}
        if (!obj || typeof obj !== 'object' || (obj.ok !== true && obj.status !== 'ok')) {
          throw new Error('健康接口未返回有效 JSON（疑似命中静态页面）');
        }
        if (!signal?.aborted) dialogueReady = typeof obj.llmReady === 'boolean' ? obj.llmReady : undefined;
        var bits = [path];
        if (obj.repo) bits.push(obj.repo);
        if (obj.llm) bits.push(obj.llm);
        if (obj.model) bits.push(obj.model);
        return { ok: true, latencyMs: latencyMs, detail: bits.join(' · ') };
      });
    });
  }

  function checkHealth() {
    var isNative = !!(root.Capacitor && typeof root.Capacitor.isNativePlatform === 'function' && root.Capacitor.isNativePlatform());
    if (isNative && !config.baseUrl) {
      return Promise.resolve({ ok: false, latencyMs: 0, detail: '手机端请先填写后端地址（局域网 IP 或公网域名）' });
    }
    var started = performance.now();
    var guard = createChannelSignal('health');
    // 优先探测队友 server-chart 的 /healthz，若 404 再兼容探测 /api/health
    return probeHealthPath('/healthz', guard.signal, started)
      .catch(function (err) {
        if (err && err.status === 404) {
          return probeHealthPath('/api/health', guard.signal, started);
        }
        throw err;
      })
      .catch(function (err) {
        return { ok: false, latencyMs: Math.round(performance.now() - started), detail: err.message || '连接失败' };
      })
      .finally(function () {
        guard.clear();
      });
  }

  function divinateQimen(params, hooks) {
    var mode = (params && params.mode) || 'time';
    var nums = params && params.nums;
    var question = (params && params.question) || '';

    // 奇门九宫与小六壬当前采用纯本地实时算法推演（避免向未注册的 /api/qimen/divinate 发出无效 404 请求）
    var xlr = ZQK.QiMen.divinateXiaoLiuRen(mode, nums, question);
    var pan = ZQK.QiMen.buildQiMenPan(new Date(), xlr.inputs[2]);
    var qHint = question ? '针对所问「' + question.slice(0, 28) + '」：' : '';
    var localAi =
      qHint +
      xlr.finalGod.name + '落于' + xlr.finalGod.finger + '，配合时盘' + pan.dunLabel +
      '（值使' + pan.zhiShiDoor + '）。' + xlr.finalGod.advice;

    return simulateStream('qimen', localAi, hooks, function (fullText) {
      return {
        source: 'mock',
        xlrResult: xlr,
        panResult: pan,
        aiText: fullText
      };
    });
  }

  function analyzeStrategy(params, hooks) {
    var query = (params && params.query) || '';
    var presetId = (params && params.presetId) || '';
    var mood = (params && params.mood) || 'unknown';
    var horizon = (params && params.horizon) || 'week';
    var divinationHypothesis = (params && params.divinationHypothesis) || null;
    var chartId = (params && params.chartId) || undefined;

    if (config.mode === 'live') {
      var fallbackRep = ZQK.MaoEngine.analyze(query, presetId);
      var rawQuestion = (query || fallbackRep.prompt || fallbackRep.label || '请帮我分析当前核心矛盾与第一步行动').trim();
      if (rawQuestion.length < 2) rawQuestion = '请帮我分析当前核心矛盾与行动步骤';
      var guideBody = {
        userQuestion: rawQuestion.slice(0, 200),
        context: {
          userId: config.userId || DEFAULT_CONFIG.userId,
          locale: 'zh-CN',
          mood: mood
        },
        options: {
          mode: 'auto',
          horizon: horizon
        }
      };
      if (params && params.actionConfirmation && rawQuestion.length <= 200) {
        guideBody.actionConfirmation = params.actionConfirmation;
      }
      if (chartId) guideBody.context.chartId = chartId;
      if (params && params.historySummary) guideBody.context.historySummary = params.historySummary;
      if (divinationHypothesis && divinationHypothesis.statement && divinationHypothesis.statement.length >= 4) {
        guideBody.divinationHypothesis = divinationHypothesis;
      }

      // 对接新版 server-chart/src/guide 的 POST /api/guide；404 回退 /api/strategy/analyze
      return postWithStreamFallback('strategy', '/api/guide', guideBody, hooks)
        .then(function (data) {
          if (data && data.actionPlan && data.analysis) {
            var mapped = mapGuideToReport(data);
            if (mapped.aiText && hooks && hooks.onChunk) {
              hooks.onChunk(mapped.aiText, mapped.aiText);
            }
            return {
              source: 'live',
              report: mapped.report,
              aiText: mapped.aiText,
              guideId: mapped.guideId,
              meta: mapped.meta,
              methodologyNotes: mapped.methodologyNotes,
              rawGuide: data
            };
          }
          var mergedRep = (data && data.report) ? Object.assign({}, fallbackRep, data.report) : fallbackRep;
          return {
            source: 'live',
            report: mergedRep,
            aiText: (data && (data.aiText || data.analysis || data.reply)) || ''
          };
        })
        .catch(function (err) {
          if (err && err.status === 404) {
            return postWithStreamFallback('strategy', '/api/strategy/analyze', {
              query: query,
              presetId: presetId || null
            }, hooks).then(function (data) {
              var mergedRep = (data && data.report) ? Object.assign({}, fallbackRep, data.report) : fallbackRep;
              return {
                source: 'live',
                report: mergedRep,
                aiText: (data && (data.aiText || data.analysis || data.reply)) || ''
              };
            });
          }
          throw err;
        });
    }

    var rep = ZQK.MaoEngine.analyze(query, presetId);
    var mockAi =
      '【辩证总批】' + rep.mainContradiction + ' ' +
      '先落地第一阶段动作：' + rep.phases[0] +
      '（当前为本地 Mock 推演，接入后端后此处将实时流式输出深度推演）';

    return simulateStream('strategy', mockAi, hooks, function (fullText) {
      return {
        source: 'mock',
        report: rep,
        aiText: fullText,
        guideId: null
      };
    });
  }

  function requestJson(channel, method, path, body) {
    var guard = createChannelSignal(channel);
    var hasBody = body !== undefined;
    var init = {
      method: method,
      headers: buildHeaders(hasBody),
      signal: guard.signal
    };
    if (hasBody) init.body = JSON.stringify(body);
    return fetch(buildUrl(path), init)
      .then(function (res) {
        if (!res.ok) {
          return res.text().then(function (txt) {
            var err = new Error('接口返回 ' + res.status + '：' + (txt ? txt.slice(0, 120) : res.statusText));
            err.status = res.status;
            throw err;
          });
        }
        return res.json();
      })
      .catch(function (err) {
        if (err && err.name === 'AbortError') {
          var isTo = guard.isTimedOut();
          var abortErr = new Error(isTo ? '后端请求超时，请稍后重试' : '请求已取消');
          abortErr.isTimeout = isTo;
          abortErr.isAbort = !isTo;
          throw abortErr;
        }
        throw err;
      })
      .finally(function () {
        guard.clear();
      });
  }

  function getJson(channel, path) {
    return requestJson(channel, 'GET', path);
  }

  // =========================================================================
  // 纯前端紫微斗数离线引擎（保障手机真机与公网网页无后端时 100% 完整排盘论命）
  // =========================================================================
  var ZW_PALACE_NAMES = ['命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄', '迁移', '交友', '官禄', '田宅', '福德', '父母'];
  var ZW_STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var ZW_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var ZW_SIHUA_TABLE = {
    0: { 禄: '廉贞', 权: '破军', 科: '武曲', 忌: '太阳' },
    1: { 禄: '天机', 权: '天梁', 科: '紫微', 忌: '太阴' },
    2: { 禄: '天同', 权: '天机', 科: '文昌', 忌: '廉贞' },
    3: { 禄: '太阴', 权: '天同', 科: '天机', 忌: '巨门' },
    4: { 禄: '贪狼', 权: '太阴', 科: '右弼', 忌: '天机' },
    5: { 禄: '武曲', 权: '贪狼', 科: '天梁', 忌: '文曲' },
    6: { 禄: '太阳', 权: '武曲', 科: '太阴', 忌: '天同' },
    7: { 禄: '巨门', 权: '太阳', 科: '文曲', 忌: '文昌' },
    8: { 禄: '天梁', 权: '紫微', 科: '左辅', 忌: '武曲' },
    9: { 禄: '破军', 权: '巨门', 科: '太阴', 忌: '贪狼' }
  };
  var ZW_BRIGHT_LABELS = ['庙', '旺', '得', '利', '平', '庙', '旺', '得', '利', '平', '旺', '得'];
  var ZW_BUREAUS = [
    { num: 2, name: '水二局' },
    { num: 3, name: '木三局' },
    { num: 4, name: '金四局' },
    { num: 5, name: '土五局' },
    { num: 6, name: '火六局' }
  ];
  var ZW_TOPIC_MAP = {
    overview: { label: '命格总览', palace: '命宫', tip: '立定主轴、先夯实核心长板，再向三方四正借势。' },
    personality: { label: '性格特质', palace: '命宫', tip: '觉察本命主星性情张力，顺势用长处、收敛急躁锋芒。' },
    love: { label: '感情婚姻', palace: '夫妻', tip: '亲密关系重边界与同频，少以揣测代沟通。' },
    career: { label: '事业职业', palace: '官禄', tip: '把精力压在最能产出复利的一两条主线上，忌四面出击。' },
    wealth: { label: '财富运势', palace: '财帛', tip: '先保现金流与稳健仓位，逢化禄之年扩大优势，逢忌守成。' },
    health: { label: '健康状况', palace: '疾厄', tip: '重作息节律与情绪排压，小恙早调胜于透支后补救。' },
    siblings: { label: '兄弟合伙', palace: '兄弟', tip: '合伙共事权责先写清，利字分明反而长久。' },
    children: { label: '子女传承', palace: '子女', tip: '重身教与耐心留白，让后辈或下属在安全边界内试错成长。' },
    move: { label: '迁移外出', palace: '迁移', tip: '外动求机宜先探路再落子，借助异地或跨界资源破局。' },
    friends: { label: '人际贵人', palace: '交友', tip: '贵人多出自同频深交而非泛泛应酬，择良友并肩。' },
    home: { label: '田宅不动产', palace: '田宅', tip: '家宅与资产配置以稳为本，先看长周期承压再定去留。' },
    spirit: { label: '精神福德', palace: '福德', tip: '每周留一段独处沉淀时间，心定则万事有章法。' },
    parents: { label: '父母长辈', palace: '父母', tip: '与师长前辈保持真诚请益，借经验避开低级弯路。' }
  };

  function loadLocalChartList() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(LOCAL_CHARTS_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalChartList(items) {
    try {
      if (root.localStorage) root.localStorage.setItem(LOCAL_CHARTS_KEY, JSON.stringify((items || []).slice(0, 16)));
    } catch (_) {}
  }

  function buildLocalZiweiChart(body) {
    var b = body || {};
    var year = parseInt(b.year, 10) || 2002;
    var month = Math.max(1, Math.min(12, parseInt(b.month, 10) || 6));
    var day = Math.max(1, Math.min(31, parseInt(b.day, 10) || 15));
    var hour = Math.max(0, Math.min(23, parseInt(b.clockHour, 10) || 10));
    var minute = Math.max(0, Math.min(59, parseInt(b.clockMinute, 10) || 30));
    var gender = b.gender === 'female' ? 'female' : 'male';
    var name = (b.name && String(b.name).trim()) || '演示盘';
    var city = (b.city && String(b.city).trim()) || '北京';

    var yearStem = (((year - 4) % 10) + 10) % 10;
    var yearBranch = (((year - 4) % 12) + 12) % 12;
    var shichen = Math.floor(((hour + 1) % 24) / 2); // 0=子..11=亥
    // 寅宫起正月，顺数生月、逆数生时定命宫
    var mingBranch = ((2 + (month - 1) - shichen) % 12 + 12) % 12;
    var shenBranch = (2 + (month - 1) + shichen) % 12;

    // 五虎遁起寅干，定命宫干支与五行局
    var yinStem = ((yearStem % 5) * 2 + 2) % 10;
    var mingStem = (yinStem + ((mingBranch - 2 + 12) % 12)) % 10;
    var bureau = ZW_BUREAUS[(mingStem + mingBranch) % 5];

    // 紫微星按生日起局定位，天府与紫微对寅申斜对称
    var ziweiBranch = ((2 + Math.floor((day + bureau.num - 1) / bureau.num) + (day % bureau.num === 0 ? 0 : 1)) % 12 + 12) % 12;
    var tianfuBranch = ((4 - ziweiBranch) % 12 + 12) % 12;

    var starMap = {};
    for (var bi = 0; bi < 12; bi++) starMap[bi] = [];
    var siHuaRow = ZW_SIHUA_TABLE[yearStem] || {};
    function findSiHua(starName) {
      if (siHuaRow.禄 === starName) return '禄';
      if (siHuaRow.权 === starName) return '权';
      if (siHuaRow.科 === starName) return '科';
      if (siHuaRow.忌 === starName) return '忌';
      return '';
    }
    function putStar(branch, starName, type) {
      var br = ((branch % 12) + 12) % 12;
      starMap[br].push({
        name: starName,
        type: type,
        siHua: findSiHua(starName),
        brightnessRaw: type === 'major' ? ZW_BRIGHT_LABELS[(br + starName.charCodeAt(0)) % 12] : ''
      });
    }

    // 紫微星系逆布
    putStar(ziweiBranch, '紫微', 'major');
    putStar(ziweiBranch - 1, '天机', 'major');
    putStar(ziweiBranch - 3, '太阳', 'major');
    putStar(ziweiBranch - 4, '武曲', 'major');
    putStar(ziweiBranch - 5, '天同', 'major');
    putStar(ziweiBranch - 8, '廉贞', 'major');

    // 天府星系顺布
    putStar(tianfuBranch, '天府', 'major');
    putStar(tianfuBranch + 1, '太阴', 'major');
    putStar(tianfuBranch + 2, '贪狼', 'major');
    putStar(tianfuBranch + 3, '巨门', 'major');
    putStar(tianfuBranch + 4, '天相', 'major');
    putStar(tianfuBranch + 5, '天梁', 'major');
    putStar(tianfuBranch + 6, '七杀', 'major');
    putStar(tianfuBranch + 10, '破军', 'major');

    // 常用辅星（左辅/右弼/文昌/文曲/禄存/天马/魁钺）
    putStar(4 + month - 1, '左辅', 'aux');
    putStar(10 - (month - 1), '右弼', 'aux');
    putStar(10 - shichen, '文昌', 'aux');
    putStar(4 + shichen, '文曲', 'aux');
    putStar((2 + yearStem) % 12, '禄存', 'aux');
    putStar([2, 11, 8, 5][yearBranch % 4], '天马', 'aux');
    putStar((yearStem + 1) % 12, '天魁', 'aux');
    putStar((yearStem + 7) % 12, '天钺', 'aux');

    var isYangYear = yearStem % 2 === 0;
    var clockwise = (isYangYear && gender === 'male') || (!isYangYear && gender === 'female');

    var palaces = [];
    for (var idx = 0; idx < 12; idx++) {
      // 传统命盘由命宫逆排十二宫
      var brIdx = ((mingBranch - idx) % 12 + 12) % 12;
      var pStem = (yinStem + ((brIdx - 2 + 12) % 12)) % 10;
      var dxStep = clockwise ? ((brIdx - mingBranch + 12) % 12) : ((mingBranch - brIdx + 12) % 12);
      var dxStart = bureau.num + dxStep * 10;
      palaces.push({
        branch: brIdx,
        stem: ZW_STEMS[pStem],
        name: ZW_PALACE_NAMES[idx],
        isMingGong: brIdx === mingBranch,
        isShenGong: brIdx === shenBranch,
        daXianAge: [dxStart, dxStart + 9],
        stars: starMap[brIdx]
      });
    }

    // 识别命宫及三方四正典型格局
    var mingMajors = starMap[mingBranch].filter(function (s) { return s.type === 'major'; }).map(function (s) { return s.name; });
    var sfNames = [].concat(
      starMap[mingBranch],
      starMap[(mingBranch + 4) % 12],
      starMap[(mingBranch + 8) % 12],
      starMap[(mingBranch + 6) % 12]
    ).map(function (s) { return s.name; });

    var patterns = [];
    if (sfNames.indexOf('紫微') !== -1 && sfNames.indexOf('天府') !== -1) {
      patterns.push({ name: '紫府朝垣格', description: '紫微天府同气相照，格局端庄稳重，宜掌核心中枢、厚积成势。' });
    }
    if (sfNames.indexOf('七杀') !== -1 && sfNames.indexOf('破军') !== -1 && sfNames.indexOf('贪狼') !== -1) {
      patterns.push({ name: '杀破狼变局', description: '三方见杀破狼，行动力强、敢于破旧立新，最利在变动与攻坚中开新局。' });
    }
    if (sfNames.indexOf('天机') !== -1 && sfNames.indexOf('太阴') !== -1 && sfNames.indexOf('天同') !== -1 && sfNames.indexOf('天梁') !== -1) {
      patterns.push({ name: '机月同梁格', description: '善谋划、重方法与专业深耕，宜依托平台与系统能力稳步攀升。' });
    }
    if (!patterns.length) {
      var headStar = mingMajors.length ? mingMajors.join('·') : '空宫借对宫';
      patterns.push({
        name: headStar + '守垣',
        description: '命落' + ZW_BRANCHES[mingBranch] + '垣，' + bureau.name + '，主星' + headStar + '坐镇，宜借三方四正贵星合力稳进。'
      });
    }

    var chartId = 'local_' + year + '_' + month + '_' + day + '_' + hour + '_' + gender;
    var chartObj = {
      name: name,
      gender: gender,
      city: city,
      yearGanZhi: ZW_STEMS[yearStem] + ZW_BRANCHES[yearBranch],
      mingGongBranch: mingBranch,
      shenGongBranch: shenBranch,
      wuxingJuName: bureau.name,
      birth: { year: year, month: month, day: day, clockHour: hour, clockMinute: minute },
      palaces: palaces
    };

    if (b.save !== false) {
      var list = loadLocalChartList().filter(function (x) { return x.id !== chartId; });
      list.unshift({
        id: chartId,
        name: name,
        birth: chartObj.birth,
        wuxingJuName: bureau.name,
        chart: chartObj,
        analysis: { patterns: patterns }
      });
      saveLocalChartList(list);
    }

    return {
      source: 'mock',
      chartId: chartId,
      chart: chartObj,
      analysis: { patterns: patterns }
    };
  }

  function buildLocalZiweiInterpret(body) {
    var b = body || {};
    var topicId = b.topic || 'overview';
    var topicMeta = ZW_TOPIC_MAP[topicId] || ZW_TOPIC_MAP.overview;
    var targetYear = parseInt(b.targetYear, 10) || new Date().getFullYear();
    var chart = b.chart;
    if (!chart && b.chartId) {
      var found = loadLocalChartList().filter(function (x) { return x.id === b.chartId; })[0];
      if (found) chart = found.chart;
    }
    if (!chart) chart = buildLocalZiweiChart({}).chart;

    var palaces = chart.palaces || [];
    var byBranch = {};
    var targetPalace = null;
    for (var i = 0; i < palaces.length; i++) {
      byBranch[palaces[i].branch] = palaces[i];
      if (palaces[i].name === topicMeta.palace) targetPalace = palaces[i];
    }
    if (!targetPalace) targetPalace = byBranch[chart.mingGongBranch] || palaces[0];

    var br = targetPalace ? targetPalace.branch : 0;
    var majors = (targetPalace && targetPalace.stars || []).filter(function (s) { return s.type === 'major'; });
    var auxs = (targetPalace && targetPalace.stars || []).filter(function (s) { return s.type !== 'major'; });
    var opp = byBranch[(br + 6) % 12];
    var triA = byBranch[(br + 4) % 12];
    var triB = byBranch[(br + 8) % 12];
    var flowBranch = (((targetYear - 4) % 12) + 12) % 12;
    var flowPalace = byBranch[flowBranch];

    var starDesc = majors.length
      ? majors.map(function (s) { return s.name + (s.brightnessRaw ? '(' + s.brightnessRaw + ')' : '') + (s.siHua ? '·化' + s.siHua : ''); }).join('、')
      : '本宫无正曜，借对宫「' + (opp ? opp.name : '迁移') + '」星力照耀';
    var auxDesc = auxs.length
      ? auxs.slice(0, 4).map(function (s) { return s.name + (s.siHua ? '化' + s.siHua : ''); }).join('、')
      : '星气清简，少杂曜牵扯';
    var qLine = b.question ? ('\n【回应追问】针对「' + String(b.question).trim() + '」，建议以本宫与对宫联动视角切入，先拿可验证的小步反馈，再决定是否加码。') : '';

    var text =
      '【' + topicMeta.label + ' · 盘面定调】\n' +
      '命造属' + (chart.wuxingJuName || '紫微本局') + '，本专题重点观「' + targetPalace.name + '（' + ZW_BRANCHES[br] + '垣）」：正曜见 ' + starDesc + '；辅曜见 ' + auxDesc + '。\n\n' +
      '【三方四正联动】\n' +
      '对宫「' + (opp ? opp.name : '-') + '」与三合「' + (triA ? triA.name : '-') + '」「' + (triB ? triB.name : '-') + '」形成气脉呼应，大限行经 ' + (targetPalace.daXianAge ? targetPalace.daXianAge.join('~') + ' 岁' : '本运阶段') + ' 时尤为显象。\n\n' +
      '【' + targetYear + ' 流年切入】\n' +
      targetYear + ' 年太岁落于' + ZW_BRANCHES[flowBranch] + '宫（原局' + (flowPalace ? flowPalace.name : '流年位') + '），宜借顺势之宫立项推进，避开情绪化冲动决策。' + qLine + '\n\n' +
      '【朱批建言】\n' + topicMeta.tip;

    return {
      text: text,
      model: '本地紫微引擎',
      targetYear: targetYear,
      cached: false,
      promptVersion: 'local-v1',
      chartHash: chart.wuxingJuName + '_' + br
    };
  }

  function buildLocalZiweiPrompt(body) {
    var res = buildLocalZiweiInterpret(body);
    return {
      user: '【本地排盘依据】\n专题：' + ((ZW_TOPIC_MAP[body && body.topic] || ZW_TOPIC_MAP.overview).label) +
        '\n流年：' + res.targetYear +
        '\n星曜基准：已按本命十二宫、五行局、生年四化与三方四正推演生成（接入云端 server-chart 后可升级 DeepSeek 大模型长文解盘）。'
    };
  }

  // server-chart 紫微排盘与解读全量接口（Mock 模式或后端不可达时无缝走本地离线紫微引擎）
  function createChart(body) {
    if (config.mode !== 'live') {
      return Promise.resolve(buildLocalZiweiChart(body));
    }
    return postWithStreamFallback('ziwei_chart', '/api/chart', body || {}, null).catch(function (err) {
      if (err && err.isAbort) throw err;
      var localRes = buildLocalZiweiChart(body);
      localRes.fallbackNotice = '未连通后端，已自动启用本地紫微离线引擎';
      return localRes;
    });
  }

  function listCharts(limit) {
    if (config.mode !== 'live') {
      var items = loadLocalChartList().slice(0, limit || 10);
      return Promise.resolve({ items: items });
    }
    return getJson('ziwei_list', '/api/charts?limit=' + (limit || 10)).catch(function () {
      return { items: loadLocalChartList().slice(0, limit || 10) };
    });
  }

  function getChart(id) {
    if (config.mode !== 'live' || String(id || '').indexOf('local_') === 0) {
      var found = loadLocalChartList().filter(function (x) { return x.id === id; })[0];
      if (found) return Promise.resolve(found);
      return Promise.reject(new Error('未找到对应的本地命盘档案'));
    }
    return getJson('ziwei_detail', '/api/charts/' + encodeURIComponent(id)).catch(function (err) {
      var foundLocal = loadLocalChartList().filter(function (x) { return x.id === id; })[0];
      if (foundLocal) return foundLocal;
      throw err;
    });
  }

  function deleteChart(id) {
    if (config.mode !== 'live' || String(id || '').indexOf('local_') === 0) {
      var nextLocal = loadLocalChartList().filter(function (x) { return x.id !== id; });
      saveLocalChartList(nextLocal);
      return Promise.resolve({ ok: true });
    }
    // Live 模式：先调后端，成功后才删本地；后端失败不删本地，错误向上抛给调用方
    return requestJson('ziwei_delete', 'DELETE', '/api/charts/' + encodeURIComponent(id)).then(function (res) {
      var next = loadLocalChartList().filter(function (x) { return x.id !== id; });
      saveLocalChartList(next);
      return res;
    });
  }

  function summarizeLlmError(err) {
    var msg = (err && err.message) ? String(err.message) : '';
    if (/402|Insufficient Balance|insufficient_balance/i.test(msg)) return 'DeepSeek 账户余额不足 (402)';
    if (/401|invalid_api_key|Unauthorized/i.test(msg)) return 'DeepSeek API Key 无效 (401)';
    if (/429|rate.?limit/i.test(msg)) return '模型请求过于频繁 (429)';
    if (err && err.status === 502) return '大模型上游暂不可用 (502)';
    return msg ? msg.slice(0, 60) : '模型调用异常';
  }

  function interpretChart(body) {
    if (config.mode !== 'live') {
      return Promise.resolve(buildLocalZiweiInterpret(body));
    }
    return postWithStreamFallback('ziwei_interpret', '/api/chart/interpret', body || {}, null).catch(function (err) {
      if (err && err.isAbort) throw err;
      var localRes = buildLocalZiweiInterpret(body);
      localRes.fallbackNotice = summarizeLlmError(err);
      return localRes;
    });
  }

  function previewChartPrompt(body) {
    if (config.mode !== 'live') {
      return Promise.resolve(buildLocalZiweiPrompt(body));
    }
    return requestJson('ziwei_prompt', 'POST', '/api/chart/prompt', body || {}).catch(function () {
      return buildLocalZiweiPrompt(body);
    });
  }

  // server-chart/src/guide 行动引导历史、详情、删除、复盘、今日待办
  function listGuides(limit) {
    if (config.mode !== 'live') return Promise.resolve({ items: [] });
    return getJson('guide_list', '/api/guides?limit=' + (limit || 15));
  }

  function getGuide(id) {
    return getJson('guide_detail', '/api/guide/' + encodeURIComponent(id));
  }

  function deleteGuide(id) {
    return requestJson('guide_delete', 'DELETE', '/api/guide/' + encodeURIComponent(id));
  }

  function reviewGuide(body) {
    return requestJson('guide_review', 'POST', '/api/guide/review', body || {});
  }

  function getTodayGuides() {
    if (config.mode !== 'live') return Promise.resolve({ date: new Date().toISOString().slice(0, 10), items: [] });
    return getJson('guide_today', '/api/guide/today');
  }

  function formatShanghaiIso(date) {
    var d = date || new Date();
    var pad = function (n) { return n < 10 ? '0' + n : String(n); };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()) + '+08:00';
  }

  // 对接 server-divine 六爻占卜与大模型解卦（不可达或异常时平滑回退本地六十四卦引擎）
  function divineLiuyao(body) {
    if (config.mode !== 'live') {
      return Promise.resolve({ fallback: true });
    }
    var src = body || {};
    var throwsList = Array.isArray(src.throws) ? src.throws : (Array.isArray(src.yaos) ? src.yaos : undefined);
    var method = src.method === 'time' ? 'time' : (throwsList && throwsList.length === 6 ? 'coin' : 'time');
    var payload = {
      datetime: src.datetime || formatShanghaiIso(new Date()),
      question: String(src.question || '').trim() || '当前事项综合问卦',
      method: method,
      save: src.save !== false
    };
    if (method === 'coin' && throwsList) payload.throws = throwsList;

    return requestJson('liuyao_divine', 'POST', '/api/divine', payload)
      .then(function (castRes) {
        var chart = castRes && castRes.chart;
        if (!chart || !chart.benGua) return { fallback: true };
        var title = chart.bianGua
          ? (chart.benGua.name + ' 之 ' + chart.bianGua.name)
          : chart.benGua.name;
        var out = {
          fallback: false,
          divineId: castRes.divineId || null,
          title: title,
          chart: chart,
          aiText: '',
          guideSeed: null
        };
        return requestJson('liuyao_interpret', 'POST', '/api/divine/interpret', {
          divineId: castRes.divineId || undefined,
          chart: castRes.divineId ? undefined : chart
        })
          .then(function (interp) {
            if (interp) {
              out.aiText = interp.text || '';
              out.model = interp.model || '';
              out.cached = !!interp.cached;
              out.fallbackReason = interp.fallbackReason || null;
              out.guideSeed = interp.guideSeed || null;
            }
            return out;
          })
          .catch(function (err) {
            out.aiError = summarizeLlmError(err);
            return out;
          });
      })
      .catch(function (err) {
        if (err && (err.status === 404 || err.status === 502 || err.status === 503)) {
          return { fallback: true };
        }
        return { fallback: true, notice: err && err.message };
      });
  }

  function getFaceStatus() {
    if (config.mode !== 'live') {
      return Promise.resolve({
        ready: true,
        mode: 'mock',
        model: 'mock',
        maxImageBytes: 4 * 1024 * 1024,
        supportedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
        offline: true
      });
    }
    return getJson('face_status', '/api/face/status');
  }

  function analyzeFace(body) {
    var payload = body || {};
    if (config.mode !== 'live') {
      return Promise.resolve({
        analysisId: 'local_mock_' + Date.now(),
        captureMethod: payload.captureMethod === 'camera' ? 'camera' : 'upload',
        model: 'mock',
        fallback: true,
        fallbackReason: 'OFFLINE_MOCK_MODE',
        analyzedAt: new Date().toISOString(),
        imageMeta: {
          mimeType: payload.mimeType || 'image/jpeg',
          bytes: Math.round(String(payload.imageBase64 || '').length * 0.75)
        },
        result: {
          isValidFace: true,
          qualityNote: '当前处于离线 Mock 模式，未请求远端视觉大模型。',
          overallImpression: '离线占位解读：已成功完成采图与编码传参链路校验。切换至真实后端并配置视觉模型 Key 后即可获得真实面相解读。',
          threeStops: {
            upper: { label: '上停（天庭/额相）', scoreLabel: '离线占位', observation: '将依据额部轮廓与光线呈现客观观察。' },
            middle: { label: '中停（眉眼鼻颧）', scoreLabel: '离线占位', observation: '将依据眉眼鼻颧比例呈现传统相学文化解析。' },
            lower: { label: '下停（口唇人中下颌）', scoreLabel: '离线占位', observation: '将依据下颌与唇形神态呈现基础印象。' }
          },
          fiveOfficers: [
            { name: '耳（采听官）', trait: '离线占位', interpretation: '待实测' },
            { name: '眉（保寿官）', trait: '离线占位', interpretation: '待实测' },
            { name: '眼（监察官）', trait: '离线占位', interpretation: '待实测' },
            { name: '鼻（审辨官）', trait: '离线占位', interpretation: '待实测' },
            { name: '口（出纳官）', trait: '离线占位', interpretation: '待实测' }
          ],
          highlights: ['离线演示模式下不调用外部视觉大模型 API', '请于右上角「接口配置」启用真实后端并填写视觉模型配置'],
          suggestions: ['连接真实后端后，上传清晰正面照或实时取景抓拍即可分析']
        },
        safety: {
          imageStored: false,
          disclaimer: '面相分析仅作传统文化科普与个人自我觉察参考，不构成医疗、招聘或投资决策依据。',
          warnings: ['当前为前端离线 Mock 模式']
        }
      });
    }
    return requestJson('face_analyze', 'POST', '/api/face/analyze', payload);
  }

  function getTarotSpreads() {
    if (config.mode !== 'live') {
      return Promise.resolve({
        deckSize: 78,
        majorCount: 22,
        minorCount: 56,
        spreads: [
          { id: 'single', name: '单牌指引', cardCount: 1, description: '抽取 1 张牌，快速聚焦当下核心提醒。', positions: [{ index: 0, title: '核心指引', meaning: '当下最需要留意的主题' }] },
          { id: 'three-time', name: '圣三角 · 时间流', cardCount: 3, description: '梳理过去起因、当下处境与近期趋势。', positions: [{ index: 0, title: '过去起因', meaning: '背景伏笔' }, { index: 1, title: '当下处境', meaning: '核心状态' }, { index: 2, title: '近期趋势', meaning: '演变走向' }] },
          { id: 'three-mind', name: '现状拆解三牌', cardCount: 3, description: '拆解现状核心、潜在阻碍与行动建议。', positions: [{ index: 0, title: '现状核心', meaning: '当前切面' }, { index: 1, title: '潜在阻碍', meaning: '主要卡点' }, { index: 2, title: '行动建议', meaning: '应对姿态' }] }
        ]
      });
    }
    return getJson('tarot_spreads', '/api/tarot/spreads');
  }

  function drawTarot(body) {
    var payload = body || { spreadId: 'three-time' };
    if (config.mode !== 'live') {
      return Promise.reject(new Error('请先在右上角「接口配置」切换到「真实后端」以启用完整 78 张塔罗牌阵'));
    }
    return requestJson('tarot_draw', 'POST', '/api/tarot/draw', payload);
  }

  function interpretTarot(body) {
    if (config.mode !== 'live') {
      return Promise.reject(new Error('请先在右上角「接口配置」切换到「真实后端」以启用 AI 解牌'));
    }
    return requestJson('tarot_interpret', 'POST', '/api/tarot/interpret', body || {});
  }

  function castMeihua(body) {
    if (config.mode !== 'live') {
      return Promise.reject(new Error('请先在右上角「接口配置」切换到「真实后端」以启用梅花易数排盘'));
    }
    return requestJson('meihua_cast', 'POST', '/api/divine/meihua', body || {});
  }

  function interpretMeihua(body) {
    if (config.mode !== 'live') {
      return Promise.reject(new Error('请先在右上角「接口配置」切换到「真实后端」以启用梅花易数深度解卦'));
    }
    return requestJson('meihua_interpret', 'POST', '/api/divine/meihua/interpret', body || {});
  }

  ZQK.ApiClient = {
    getConfig: getConfig,
    dialogueReady: function () { return dialogueReady; },
    setConfig: setConfig,
    abortChannel: abortChannel,
    checkHealth: checkHealth,
    divinateQimen: divinateQimen,
    analyzeStrategy: analyzeStrategy,
    mapGuideToReport: mapGuideToReport,
    createChart: createChart,
    listCharts: listCharts,
    getChart: getChart,
    deleteChart: deleteChart,
    interpretChart: interpretChart,
    previewChartPrompt: previewChartPrompt,
    listGuides: listGuides,
    sendDialogue: function (messages) { return requestJson('guide_dialogue', 'POST', '/api/dialogue', {messages:messages}); },
    archiveDialogue: function (data) { return requestJson('guide_dialogue_archive', 'POST', '/api/dialogue/archive', data); },
    getGuide: getGuide,
    deleteGuide: deleteGuide,
    reviewGuide: reviewGuide,
    getTodayGuides: getTodayGuides,
    divineLiuyao: divineLiuyao,
    getFaceStatus: getFaceStatus,
    analyzeFace: analyzeFace,
    getTarotSpreads: getTarotSpreads,
    drawTarot: drawTarot,
    interpretTarot: interpretTarot,
    castMeihua: castMeihua,
    interpretMeihua: interpretMeihua
  };
})(typeof window !== 'undefined' ? window : globalThis);
