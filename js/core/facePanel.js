(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var MAX_EDGE = 896;

  var state = {
    captureMethod: 'upload', // 'upload' | 'camera'
    imageDataUrl: '',
    mimeType: 'image/jpeg',
    bytes: 0,
    question: '',
    genderHint: 'unspecified',
    loading: false,
    error: '',
    cameraActive: false,
    cameraError: '',
    statusInfo: null,
    resultData: null,
    stream: null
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

  function stopCamera() {
    if (state.stream) {
      try {
        var tracks = state.stream.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
      } catch (_) {}
      state.stream = null;
    }
    state.cameraActive = false;
  }

  function compressToJpegDataUrl(source, srcWidth, srcHeight) {
    var scale = Math.min(1, MAX_EDGE / Math.max(srcWidth || 1, srcHeight || 1));
    var w = Math.max(1, Math.round((srcWidth || MAX_EDGE) * scale));
    var h = Math.max(1, Math.round((srcHeight || MAX_EDGE) * scale));
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('浏览器暂不支持 Canvas 图像压缩');
    ctx.drawImage(source, 0, 0, w, h);
    var dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    var b64 = dataUrl.split(',')[1] || '';
    var approxBytes = Math.round(b64.length * 0.75);
    return { dataUrl: dataUrl, mimeType: 'image/jpeg', bytes: approxBytes };
  }

  function loadFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(new Error('未选择图片文件'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('读取图片失败')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('无法解码所选图片，请更换 JPG / PNG / WEBP')); };
        img.onload = function () {
          try {
            resolve(compressToJpegDataUrl(img, img.naturalWidth || img.width, img.naturalHeight || img.height));
          } catch (err) {
            reject(err);
          }
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function startCamera() {
    state.cameraError = '';
    state.error = '';
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.cameraError = '当前环境不支持摄像头实时取景（需 localhost 或 HTTPS），请使用左侧「上传正面照片」入口。';
      render();
      return;
    }

    stopCamera();
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
      audio: false
    }).then(function (stream) {
      // 用户在异步授权期间可能已切走页面或切回上传模式
      if (!activeMountEl || state.captureMethod !== 'camera') {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
        return;
      }
      state.stream = stream;
      state.cameraActive = true;
      render();
      var videoEl = document.getElementById('faceLiveVideo');
      if (videoEl) {
        videoEl.srcObject = stream;
        if (typeof videoEl.play === 'function') {
          videoEl.play().catch(function () {});
        }
      }
    }).catch(function (err) {
      state.cameraActive = false;
      state.cameraError = '无法开启摄像头：' + ((err && err.message) || '权限被拒绝或未检测到设备') + '，可改用「上传正面照片」。';
      render();
    });
  }

  function captureSnapshotFromVideo() {
    var videoEl = document.getElementById('faceLiveVideo');
    if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
      state.error = '摄像头尚未准备就绪，请稍候再试';
      render();
      return;
    }
    try {
      var compressed = compressToJpegDataUrl(videoEl, videoEl.videoWidth, videoEl.videoHeight);
      state.imageDataUrl = compressed.dataUrl;
      state.mimeType = compressed.mimeType;
      state.bytes = compressed.bytes;
      state.error = '';
      stopCamera();
      render();
    } catch (err) {
      state.error = (err && err.message) || '抓拍失败';
      render();
    }
  }

  function fetchStatusIfNeeded() {
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.getFaceStatus !== 'function') return;
    ZQK.ApiClient.getFaceStatus().then(function (st) {
      state.statusInfo = st;
      if (activeMountEl) render();
    }).catch(function () {});
  }

  function runAnalyze() {
    if (!state.imageDataUrl) {
      state.error = state.captureMethod === 'camera'
        ? '请先在取景框点击「抓拍定帧」截取一张正面照'
        : '请先上传一张正面人像照片';
      render();
      return;
    }
    if (!ZQK.ApiClient || typeof ZQK.ApiClient.analyzeFace !== 'function') {
      state.error = '接口客户端未就绪';
      render();
      return;
    }

    state.loading = true;
    state.error = '';
    render();

    ZQK.ApiClient.analyzeFace({
      imageBase64: state.imageDataUrl,
      mimeType: state.mimeType,
      captureMethod: state.captureMethod,
      question: state.question.trim() || undefined,
      genderHint: state.genderHint
    }).then(function (res) {
      state.loading = false;
      state.resultData = res;
      if (activeMountEl) render();
    }).catch(function (err) {
      state.loading = false;
      state.error = (err && err.message) || '面相分析失败';
      if (activeMountEl) render();
    });
  }

  function buildStatusBadgeText() {
    if (!state.statusInfo) return '正在检查视觉引擎…';
    if (state.statusInfo.mode === 'openai') {
      return '视觉模型已接入 · ' + state.statusInfo.model;
    }
    return '框架占位（Mock）· 待接入视觉大模型 API';
  }

  function renderResultHtml() {
    var data = state.resultData;
    if (!data || !data.result) {
      return (
        '<div style="padding:18px 14px;border:1px dashed var(--ws-border-strong);border-radius:8px;color:var(--ws-ink-muted);font-size:13px;line-height:1.65;">' +
        '  <div><strong>采集与分析说明：</strong></div>' +
        '  <div style="margin-top:6px;">1. 请在左侧选择「上传正面照片」或「实时取景抓拍」获取正面清晰人像。</div>' +
        '  <div>2. 点击「开始面相分析」，后端将输出三停五官与整体神气的结构化结果。</div>' +
        '  <div>3. 原始图片仅用于本次即时推理，不在服务端落盘保存。</div>' +
        '</div>'
      );
    }

    var r = data.result;
    var stops = r.threeStops || {};
    var stopKeys = ['upper', 'middle', 'lower'];
    var officers = Array.isArray(r.fiveOfficers) ? r.fiveOfficers : [];
    var highlights = Array.isArray(r.highlights) ? r.highlights : [];
    var suggestions = Array.isArray(r.suggestions) ? r.suggestions : [];

    return (
      '<div id="faceResultBox" title="双击放大至全屏阅读" style="display:flex;flex-direction:column;gap:10px;cursor:zoom-in;">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '    <strong style="font-size:14px;">' + (r.isValidFace ? '面相观察结果' : '图像清晰度/正面度不足') + ' <small style="font-size:11px;font-weight:400;color:var(--ws-ink-muted);">（双击放大）</small></strong>' +
      '    <span style="display:inline-flex;align-items:center;gap:6px;">' +
      '      <span class="ws-badge">' + escHtml(data.model) + (data.fallback ? ' · 占位兜底' : '') + '</span>' +
      '      <button type="button" class="zw-fs-btn" id="btnFaceFullscreen">⛶ 全屏</button>' +
      '    </span>' +
      '  </div>' +
      (!r.isValidFace
        ? '<div class="ws-error-bar"><div><strong>重拍建议：</strong>' + escHtml(r.qualityNote) + '</div></div>'
        : '<div style="font-size:12px;color:var(--ws-ink-muted);">画质评估：' + escHtml(r.qualityNote) + '</div>') +
      '  <div style="padding:10px 12px;border:1px solid var(--ws-border);border-radius:8px;background:rgba(255,255,255,0.65);font-size:13px;line-height:1.6;">' +
      '    <div><strong>整体神气：</strong>' + escHtml(r.overallImpression) + '</div>' +
      '  </div>' +
      '  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;">' +
      stopKeys.map(function (k) {
        var s = stops[k] || {};
        return (
          '<div style="padding:8px 10px;border:1px solid var(--ws-border);border-radius:8px;background:rgba(255,255,255,0.5);font-size:12px;line-height:1.5;">' +
          '  <div style="font-weight:600;color:var(--ws-cinnabar);">' + escHtml(s.label || k) + '</div>' +
          '  <div style="color:var(--ws-ink-muted);margin:2px 0;">特征：' + escHtml(s.scoreLabel || '-') + '</div>' +
          '  <div>' + escHtml(s.observation || '') + '</div>' +
          '</div>'
        );
      }).join('') +
      '  </div>' +
      '  <div style="padding:10px 12px;border:1px solid var(--ws-border);border-radius:8px;background:rgba(255,255,255,0.5);font-size:12px;line-height:1.55;">' +
      '    <div style="font-weight:600;margin-bottom:6px;">五官分察</div>' +
      officers.map(function (o) {
        return (
          '<div style="margin-bottom:4px;">' +
          '  <strong>' + escHtml(o.name) + '：</strong>' + escHtml(o.trait) +
          ' <span style="color:var(--ws-ink-muted);">（' + escHtml(o.interpretation) + '）</span>' +
          '</div>'
        );
      }).join('') +
      '  </div>' +
      (highlights.length
        ? '<div style="font-size:12.5px;line-height:1.6;"><strong>核心要点：</strong>' +
          highlights.map(function (h) { return '<div style="margin-top:2px;">• ' + escHtml(h) + '</div>'; }).join('') +
          '</div>'
        : '') +
      (suggestions.length
        ? '<div style="font-size:12.5px;line-height:1.6;"><strong>调适参考：</strong>' +
          suggestions.map(function (s) { return '<div style="margin-top:2px;">• ' + escHtml(s) + '</div>'; }).join('') +
          '</div>'
        : '') +
      '  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:4px;">' +
      '    <button class="ws-primary-btn ws-primary-btn--mao" id="btnFaceToGuide">结合面相带入右掌问策 →</button>' +
      '  </div>' +
      (data.safety && data.safety.disclaimer
        ? '<div style="font-size:11.5px;color:var(--ws-ink-muted);line-height:1.5;border-top:1px dashed var(--ws-border);padding-top:8px;">' +
          escHtml(data.safety.disclaimer) + '</div>'
        : '') +
      '</div>'
    );
  }

  function render() {
    if (!activeMountEl) return;

    var isCamera = state.captureMethod === 'camera';
    var hasImage = Boolean(state.imageDataUrl);
    var sizeKb = state.bytes ? Math.max(1, Math.round(state.bytes / 1024)) : 0;

    var captureBoxHtml = '';
    if (!isCamera) {
      captureBoxHtml =
        '<div style="padding:12px;border:1px dashed var(--ws-border-strong);border-radius:8px;background:rgba(255,255,255,0.45);">' +
        '  <label style="display:block;font-size:12.5px;font-weight:600;margin-bottom:8px;" for="faceFileInput">选择正面人像（JPG / PNG / WEBP）</label>' +
        '  <input class="ws-input" id="faceFileInput" type="file" accept="image/jpeg,image/png,image/webp" style="padding:6px;" />' +
        '  <div style="font-size:11.5px;color:var(--ws-ink-muted);margin-top:6px;">前端将自动等比缩放至长边 ≤896px 并转为轻量 JPEG，避免大图传输卡顿。</div>' +
        '</div>';
    } else {
      captureBoxHtml =
        '<div style="padding:10px;border:1px solid var(--ws-border);border-radius:8px;background:rgba(255,255,255,0.45);">' +
        '  <div style="position:relative;width:100%;aspect-ratio:4/3;max-height:260px;background:#1c1a17;border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center;">' +
        (state.cameraActive
          ? '<video id="faceLiveVideo" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1);"></video>' +
            '<div style="position:absolute;inset:12% 24%;border:1.5px dashed rgba(255,244,224,0.68);border-radius:50%;pointer-events:none;"></div>'
          : '<div style="color:#d7d0c3;font-size:12.5px;padding:12px;text-align:center;">' +
            (hasImage ? '已抓拍定帧（点击下方「重新开启取景」可重拍）' : '点击下方按钮开启前置摄像头进行正面抓拍') +
            '</div>') +
        '  </div>' +
        '  <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">' +
        (state.cameraActive
          ? '<button class="ws-primary-btn ws-primary-btn--qimen" id="btnFaceSnap" style="margin-top:0;flex:1;">抓拍定帧</button>' +
            '<button class="ws-ghost-btn" id="btnFaceStopCam">关闭镜头</button>'
          : '<button class="ws-primary-btn ws-primary-btn--qimen" id="btnFaceStartCam" style="margin-top:0;flex:1;">' + (hasImage ? '重新开启取景' : '开启实时取景') + '</button>') +
        '  </div>' +
        (state.cameraError ? '<div class="ws-error-bar" style="margin-top:8px;"><div>' + escHtml(state.cameraError) + '</div></div>' : '') +
        '</div>';
    }

    var previewHtml = hasImage
      ? '<div style="display:flex;gap:10px;align-items:center;padding:8px;border:1px solid var(--ws-border);border-radius:8px;background:rgba(255,255,255,0.6);">' +
        '  <img src="' + state.imageDataUrl + '" alt="待分析正面人像" style="width:68px;height:68px;object-fit:cover;border-radius:6px;border:1px solid var(--ws-border);" />' +
        '  <div style="flex:1;min-width:0;font-size:12px;line-height:1.5;">' +
        '    <div style="font-weight:600;">已就绪（' + (state.captureMethod === 'camera' ? '实时取景抓拍' : '本地上传照片') + '）</div>' +
        '    <div style="color:var(--ws-ink-muted);">' + escHtml(state.mimeType) + ' · 约 ' + sizeKb + ' KB</div>' +
        '  </div>' +
        '  <button class="ws-ghost-btn" id="btnFaceClearImg">清除</button>' +
        '</div>'
      : '';

    activeMountEl.innerHTML =
      '<div class="zw-folio-stage">' +
      '  <div class="zw-wide-grid">' +
      '    <div style="display:flex;flex-direction:column;gap:10px;">' +
      '      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
      '        <span style="font-weight:600;font-size:14px;">人像采集（双入口）</span>' +
      '        <span class="ws-badge">' + escHtml(buildStatusBadgeText()) + '</span>' +
      '      </div>' +
      '      <div style="display:flex;gap:8px;flex-wrap:wrap;">' +
      '        <button class="ws-pill-btn ' + (!isCamera ? 'is-active' : '') + '" id="btnFaceModeUpload">上传正面照片</button>' +
      '        <button class="ws-pill-btn ' + (isCamera ? 'is-active' : '') + '" id="btnFaceModeCamera">实时取景抓拍</button>' +
      '      </div>' +
      captureBoxHtml +
      previewHtml +
      '      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
      '        <select class="ws-input" id="faceGenderHint" style="width:auto;padding:6px 8px;font-size:12px;">' +
      '          <option value="unspecified"' + (state.genderHint === 'unspecified' ? ' selected' : '') + '>称谓不限</option>' +
      '          <option value="male"' + (state.genderHint === 'male' ? ' selected' : '') + '>男</option>' +
      '          <option value="female"' + (state.genderHint === 'female' ? ' selected' : '') + '>女</option>' +
      '        </select>' +
      '        <input class="ws-input" id="faceQuestionInput" style="flex:1;min-width:160px;padding:6px 10px;font-size:12.5px;" placeholder="可选：想重点了解近期工作沟通、精力状态等…" value="' + escHtml(state.question) + '" />' +
      '      </div>' +
      '      <button class="ws-primary-btn ws-primary-btn--qimen" id="btnFaceAnalyze" style="margin-top:0;" ' + (state.loading ? 'disabled' : '') + '>' +
      (state.loading ? '正在分析面相特征…' : '开始面相分析') +
      '</button>' +
      (state.error ? '<div class="ws-error-bar"><div>' + escHtml(state.error) + '</div></div>' : '') +
      '    </div>' +
      '    <div class="zw-interpret-folio">' +
      renderResultHtml() +
      '    </div>' +
      '  </div>' +
      '</div>';

    bindEvents();
  }

  function bindEvents() {
    var btnUpload = document.getElementById('btnFaceModeUpload');
    if (btnUpload) {
      btnUpload.addEventListener('click', function () {
        if (state.captureMethod === 'upload') return;
        stopCamera();
        state.captureMethod = 'upload';
        state.error = '';
        state.cameraError = '';
        render();
      });
    }

    var btnCam = document.getElementById('btnFaceModeCamera');
    if (btnCam) {
      btnCam.addEventListener('click', function () {
        if (state.captureMethod === 'camera') return;
        state.captureMethod = 'camera';
        state.error = '';
        state.cameraError = '';
        render();
      });
    }

    var fileInput = document.getElementById('faceFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', function (e) {
        var file = e.target && e.target.files && e.target.files[0];
        if (!file) return;
        state.error = '';
        loadFileAsDataUrl(file).then(function (compressed) {
          state.imageDataUrl = compressed.dataUrl;
          state.mimeType = compressed.mimeType;
          state.bytes = compressed.bytes;
          state.resultData = null;
          render();
        }).catch(function (err) {
          state.error = (err && err.message) || '图片处理失败';
          render();
        });
      });
    }

    var btnStartCam = document.getElementById('btnFaceStartCam');
    if (btnStartCam) btnStartCam.addEventListener('click', startCamera);

    var btnStopCam = document.getElementById('btnFaceStopCam');
    if (btnStopCam) {
      btnStopCam.addEventListener('click', function () {
        stopCamera();
        render();
      });
    }

    var btnSnap = document.getElementById('btnFaceSnap');
    if (btnSnap) btnSnap.addEventListener('click', captureSnapshotFromVideo);

    var btnClear = document.getElementById('btnFaceClearImg');
    if (btnClear) {
      btnClear.addEventListener('click', function () {
        state.imageDataUrl = '';
        state.bytes = 0;
        state.resultData = null;
        state.error = '';
        render();
      });
    }

    var genderSel = document.getElementById('faceGenderHint');
    if (genderSel) {
      genderSel.addEventListener('change', function (e) {
        state.genderHint = e.target.value || 'unspecified';
      });
    }

    var qInput = document.getElementById('faceQuestionInput');
    if (qInput) {
      qInput.addEventListener('input', function (e) {
        state.question = e.target.value || '';
      });
    }

    var btnAnalyze = document.getElementById('btnFaceAnalyze');
    if (btnAnalyze) btnAnalyze.addEventListener('click', runAnalyze);

    var faceBoxEl = document.getElementById('faceResultBox');
    var btnFaceFs = document.getElementById('btnFaceFullscreen');
    var openFaceFs = function () {
      if (!faceBoxEl || !state.resultData || !ZQK.openFullscreenReader) return;
      ZQK.openFullscreenReader({
        title: '观面相法 · 面相观察报告',
        badge: state.resultData.model || '面相分析',
        html: faceBoxEl.innerHTML,
        theme: 'paper'
      });
    };
    if (btnFaceFs) {
      btnFaceFs.addEventListener('click', function (ev) {
        ev.stopPropagation();
        openFaceFs();
      });
    }
    if (faceBoxEl) faceBoxEl.addEventListener('dblclick', openFaceFs);

    var btnGuide = document.getElementById('btnFaceToGuide');
    if (btnGuide && typeof activeOnBridge === 'function' && state.resultData && state.resultData.result) {
      btnGuide.addEventListener('click', function () {
        var r = state.resultData.result;
        var summary = [
          '【面相观察背景】' + (r.overallImpression || ''),
          state.question.trim() ? '【当前问题】' + state.question.trim() : '请结合上述面相气质与状态，为我梳理近期沟通与行动重心'
        ].join('\n');
        activeOnBridge(summary);
      });
    }

    if (state.cameraActive && state.stream) {
      var videoEl = document.getElementById('faceLiveVideo');
      if (videoEl && videoEl.srcObject !== state.stream) {
        videoEl.srcObject = state.stream;
        if (typeof videoEl.play === 'function') {
          videoEl.play().catch(function () {});
        }
      }
    }
  }

  function mount(containerEl, opts) {
    activeMountEl = containerEl;
    activeOnBridge = (opts && typeof opts.onBridgeToGuide === 'function') ? opts.onBridgeToGuide : null;
    if (!state.statusInfo) fetchStatusIfNeeded();
    render();
  }

  function unmount() {
    stopCamera();
    activeMountEl = null;
    activeOnBridge = null;
  }

  ZQK.FacePanel = {
    mount: mount,
    unmount: unmount
  };
})(typeof window !== 'undefined' ? window : globalThis);
