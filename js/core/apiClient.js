(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});
  var STORAGE_KEY = 'zqk_api_config_v2';

  var DEFAULT_CONFIG = {
    mode: 'live', // 'mock' | 'live'
    baseUrl: 'http://127.0.0.1:8788',  // 队友 server-chart 本地联调默认地址（同源托管可留空）
    token: '',
    userId: 'zqk_web_user', // 对应后端 x-user-id 请求头（字母/数字/_/-，≤64 字符）
    timeoutMs: 30000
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
          if (typeof parsed.baseUrl === 'string') cfg.baseUrl = parsed.baseUrl.trim().replace(/\/+$/, '');
          if (typeof parsed.token === 'string') cfg.token = parsed.token.trim();
          if (typeof parsed.userId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(parsed.userId.trim())) {
            cfg.userId = parsed.userId.trim();
          }
          if (typeof parsed.timeoutMs === 'number' && parsed.timeoutMs >= 3000) cfg.timeoutMs = parsed.timeoutMs;
        }
      }
    } catch (_) {}
    return cfg;
  }

  var config = loadConfig();
  var activeControllers = {};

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
    return config.baseUrl ? config.baseUrl + cleanPath : cleanPath;
  }

  function buildHeaders() {
    var headers = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
      'x-user-id': config.userId || DEFAULT_CONFIG.userId
    };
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
    if (typeof AbortController === 'undefined') return { controller: null, signal: undefined, clear: function () {} };
    var controller = new AbortController();
    activeControllers[channel] = controller;
    var timer = setTimeout(function () {
      try { controller.abort(); } catch (_) {}
    }, config.timeoutMs);
    return {
      controller: controller,
      signal: controller.signal,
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
      headers: buildHeaders(),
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
          var abortErr = new Error('请求已取消或超时');
          abortErr.isAbort = true;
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
  function mapGuideToReport(data, fallbackRep) {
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

    var research = [];
    for (var fi = 0; fi < facts.length && research.length < 3; fi++) {
      if (facts[fi] && facts[fi].text) research.push('已核实事实：' + facts[fi].text);
    }
    for (var ui = 0; ui < unknowns.length && research.length < 4; ui++) {
      if (unknowns[ui] && unknowns[ui].text) {
        research.push('待补查未知：' + unknowns[ui].text + (unknowns[ui].whyItMatters ? '（' + unknowns[ui].whyItMatters + '）' : ''));
      }
    }
    if (!research.length) research = fallbackRep.research;

    var mainContradiction = principal.statement
      ? principal.statement + (principal.why ? ' —— ' + principal.why : '')
      : fallbackRep.mainContradiction;

    var subParts = [];
    for (var di = 0; di < deferred.length; di++) {
      if (deferred[di] && deferred[di].item) {
        subParts.push(deferred[di].item + (deferred[di].reason ? '（' + deferred[di].reason + '）' : ''));
      }
    }
    var subNoise = subParts.length ? '暂缓与次要干扰：' + subParts.join('；') : fallbackRep.subNoise;

    var alliesText = facts.length
      ? '可倚重事实基础：' + facts.map(function (x) { return x.text; }).filter(Boolean).slice(0, 2).join('；')
      : fallbackRep.unitedFront.allies;
    var neutralText = infs.length
      ? '审慎推演变量：' + infs.map(function (x) { return x.text; }).filter(Boolean).slice(0, 2).join('；')
      : fallbackRep.unitedFront.neutral;
    var resistText = plan.stopCondition
      ? '边界与止损条件：' + plan.stopCondition
      : fallbackRep.unitedFront.resistance;

    var phases = [];
    if (mainAct.what) {
      phases.push(
        '【主行动' + (mainAct.when ? ' · ' + mainAct.when : '') + '】' + mainAct.what +
        (mainAct.successCriteria ? '（验收标准：' + mainAct.successCriteria + '）' : '')
      );
    }
    if (subParts.length) {
      phases.push('【集中兵力 · 暂缓清噪】先放下：' + subParts.slice(0, 2).join('；'));
    }
    if (plan.stopCondition) {
      var dueDate = plan.nextReviewAt ? String(plan.nextReviewAt).slice(0, 10) : '';
      phases.push('【止损与复盘】' + plan.stopCondition + (dueDate ? '（建议复盘：' + dueDate + '）' : ''));
    }
    if (!phases.length) phases = fallbackRep.phases;

    var meta = data && data.meta;
    var aiParts = [];
    if (analysis.restatement) aiParts.push('【问题校准】' + analysis.restatement);
    if (mainAct.why) aiParts.push('【为何先做此事】' + mainAct.why);
    if (data && data.safety && data.safety.disclaimer) aiParts.push(data.safety.disclaimer);

    return {
      report: Object.assign({}, fallbackRep, {
        research: research,
        mainContradiction: mainContradiction,
        subNoise: subNoise,
        unitedFront: {
          allies: alliesText,
          neutral: neutralText,
          resistance: resistText
        },
        phases: phases,
        source: fallbackRep.source || '《实践论》《矛盾论》'
      }),
      aiText: aiParts.join(' '),
      guideId: data && data.guideId ? data.guideId : null,
      meta: meta || null
    };
  }

  function probeHealthPath(path, signal, started) {
    var headers = {};
    if (config.token) headers.Authorization = buildHeaders().Authorization;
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
        var detail = txt.slice(0, 90) || 'OK';
        try {
          var obj = JSON.parse(txt);
          if (obj && typeof obj === 'object') {
            var bits = [path];
            if (obj.repo) bits.push(obj.repo);
            if (obj.llm) bits.push(obj.llm);
            if (obj.model) bits.push(obj.model);
            detail = bits.join(' · ');
          }
        } catch (_) {}
        return { ok: true, latencyMs: latencyMs, detail: detail };
      });
    });
  }

  function checkHealth() {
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

    if (config.mode === 'live') {
      return postWithStreamFallback('qimen', '/api/qimen/divinate', {
        mode: mode,
        nums: nums || null,
        question: question,
        timestamp: new Date().toISOString()
      }, hooks).then(function (data) {
        // 兼容后端仅返回部分字段：缺省部分用本地引擎补齐，保证 UI 永不崩盘
        var fallbackXlr = ZQK.QiMen.divinateXiaoLiuRen(mode, nums, question);
        var fallbackPan = ZQK.QiMen.buildQiMenPan(new Date(), fallbackXlr.inputs[2]);
        return {
          source: 'live',
          xlrResult: (data && data.xlrResult) || fallbackXlr,
          panResult: (data && data.panResult) || fallbackPan,
          aiText: (data && (data.aiText || data.interpretation || data.reply)) || ''
        };
      }).catch(function (err) {
        if (err && err.status === 404) {
          throw new Error('后端暂未部署左掌问卦接口（/api/qimen/divinate，路线图 M5+ 待办），可切换离线 Mock 演示');
        }
        throw err;
      });
    }

    var xlr = ZQK.QiMen.divinateXiaoLiuRen(mode, nums, question);
    var pan = ZQK.QiMen.buildQiMenPan(new Date(), xlr.inputs[2]);
    var qHint = question ? '针对所问「' + question.slice(0, 28) + '」：' : '';
    var mockAi =
      qHint +
      xlr.finalGod.name + '落于' + xlr.finalGod.finger + '，配合时盘' + pan.dunLabel +
      '（值使' + pan.zhiShiDoor + '）。' + xlr.finalGod.advice +
      '（当前为本地 Mock 推演，接入后端后此处将实时流式输出大模型解盘）';

    return simulateStream('qimen', mockAi, hooks, function (fullText) {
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
      if (chartId) guideBody.context.chartId = chartId;
      if (divinationHypothesis && divinationHypothesis.statement && divinationHypothesis.statement.length >= 4) {
        guideBody.divinationHypothesis = divinationHypothesis;
      }

      // 对接新版 server-chart/src/guide 的 POST /api/guide；404 回退 /api/strategy/analyze
      return postWithStreamFallback('strategy', '/api/guide', guideBody, hooks)
        .then(function (data) {
          if (data && data.actionPlan && data.analysis) {
            var mapped = mapGuideToReport(data, fallbackRep);
            if (mapped.aiText && hooks && hooks.onChunk) {
              hooks.onChunk(mapped.aiText, mapped.aiText);
            }
            return {
              source: 'live',
              report: mapped.report,
              aiText: mapped.aiText,
              guideId: mapped.guideId,
              meta: mapped.meta,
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
    var init = {
      method: method,
      headers: buildHeaders(),
      signal: guard.signal
    };
    if (body !== undefined) init.body = JSON.stringify(body);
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
      .finally(function () {
        guard.clear();
      });
  }

  function getJson(channel, path) {
    return requestJson(channel, 'GET', path);
  }

  // server-chart 紫微排盘与解读全量接口
  function createChart(body) {
    return postWithStreamFallback('ziwei_chart', '/api/chart', body || {}, null);
  }

  function listCharts(limit) {
    return getJson('ziwei_list', '/api/charts?limit=' + (limit || 10));
  }

  function getChart(id) {
    return getJson('ziwei_detail', '/api/charts/' + encodeURIComponent(id));
  }

  function deleteChart(id) {
    return requestJson('ziwei_delete', 'DELETE', '/api/charts/' + encodeURIComponent(id));
  }

  function interpretChart(body) {
    return postWithStreamFallback('ziwei_interpret', '/api/chart/interpret', body || {}, null);
  }

  function previewChartPrompt(body) {
    return requestJson('ziwei_prompt', 'POST', '/api/chart/prompt', body || {});
  }

  // server-chart/src/guide 行动引导历史、详情、删除、复盘、今日待办
  function listGuides(limit) {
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
    return getJson('guide_today', '/api/guide/today');
  }

  // server-divine 六爻占卜契约预留（未上线 404 时平滑交由本地六十四卦引擎处理）
  function divineLiuyao(body) {
    if (config.mode !== 'live') {
      return Promise.resolve({ fallback: true });
    }
    return requestJson('liuyao_divine', 'POST', '/api/divine', body || {}).catch(function (err) {
      if (err && (err.status === 404 || err.status === 502 || err.status === 503)) {
        return { fallback: true };
      }
      return { fallback: true, notice: err && err.message };
    });
  }

  ZQK.ApiClient = {
    getConfig: getConfig,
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
    getGuide: getGuide,
    deleteGuide: deleteGuide,
    reviewGuide: reviewGuide,
    getTodayGuides: getTodayGuides,
    divineLiuyao: divineLiuyao
  };
})(typeof window !== 'undefined' ? window : globalThis);
