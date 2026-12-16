(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var MAX_EDGE = 896;

  var state = {
    imageDataUrl: '',
    captureMethod: 'upload',
    mimeType: 'image/jpeg',
    bytes: 0,
    question: '',
    genderHint: 'unspecified',
    loading: false,
    decoding: false,
    cameraPending: false,
    analyzedQuestion: '',
    error: '',
    cameraActive: false,
    cameraError: '',
    statusInfo: null,
    resultData: null,
    confirmAnalyze: false,
    stream: null
  };

  var activeMountEl = null;
  var activeOnBridge = null;
  var offConfig = null;
  // Independent epochs keep stale file, permission and network replies out of a later visit.
  var mediaEpoch = 0;
  var statusEpoch = 0;
  var analysisEpoch = 0;

  function cancelRequest(channel) {
    if (ZQK.ApiClient && ZQK.ApiClient.abortChannel) ZQK.ApiClient.abortChannel(channel);
  }

  function cancelAnalysis() {
    analysisEpoch++;
    state.confirmAnalyze = false;
    if (state.loading) cancelRequest('face_analyze');
    state.loading = false;
  }

  function clearPhoto() {
    cancelAnalysis();
    state.imageDataUrl = '';
    state.captureMethod = 'upload';
    state.bytes = 0;
    state.resultData = null;
    state.analyzedQuestion = '';
    state.error = '';
    state.cameraError = '';
  }

  function canAnalyze() {
    var status = state.statusInfo;
    return !!(folio && folio.take.open && state.imageDataUrl && !state.loading && !state.decoding &&
      !state.cameraActive && !state.cameraPending && status &&
      status.ready && status.mode === 'openai');
  }

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stopCamera() {
    mediaEpoch++;
    state.cameraPending = false;
    state.decoding = false;
    if (state.stream) {
      try {
        var tracks = state.stream.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
      } catch (_) {}
      state.stream = null;
    }
    var video = folio && folio.video;
    if (video){video.pause();video.srcObject = null;}
    state.cameraActive = false;
    syncMirror();
  }

  function onVisibilityChange(event) {
    var hidden = document.hidden || (event &&
      (event.type === 'pagehide' || event.type === 'zqk-native-camera-background'));
    if (hidden) stopVoice();
    if (hidden && (state.cameraActive || state.cameraPending)) {
      stopCamera();
      state.cameraError = '页面已切到后台，摄像头已关闭。';
      render();
    }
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
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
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

  // OTA can replace the web bundle, not the Info.plist of installed iOS shells.
  // Official legacy iOS releases have no camera usage description. Keep those shells
  // in file-picking mode instead of requesting camera permission at all.
  function isNativeIOS() {
    var bridge = root.Capacitor;
    return root.location.protocol === 'capacitor:' ||
      (bridge?.isNativePlatform?.() === true && bridge?.getPlatform?.() === 'ios');
  }

  function iosNativePhotoOnly() {
    if (!isNativeIOS()) return false;
    var bridge = root.Capacitor;
    // This plugin is registered by the native controller, never by OTA or web settings.
    return bridge?.isPluginAvailable?.('SuanleNativeCamera') !== true ||
      typeof navigator.mediaDevices?.getUserMedia !== 'function';
  }

  function openIosPhotoUpload() {
    if (!folio) return;
    state.cameraError = '此 iPhone 安装包不支持实时镜头。请先把已有照片储存到「文件」，再选取。';
    folio.take.open = true;
    render();
    folio.take.querySelector('summary')?.focus({preventScroll:true});
    folio.take.scrollIntoView({block:'nearest',behavior:'instant'});
  }

  function syncMirror() {
    if (!folio) return;
    var pending = state.cameraPending, on = state.cameraActive, video = folio.video;
    var ready = on && video.readyState >= 2;
    folio.stage.dataset.capture = on ? 'live' : pending ? 'permission' : 'rest';
    folio.camera.setAttribute('aria-pressed', String(on || pending));
    var photoOnly=iosNativePhotoOnly();
    folio.camera.setAttribute('aria-label', photoOnly ? '从文件选择已有照片' : on ? '关闭镜头' : pending ? '取消摄像头取景' : '点镜取像，开启摄像头');
    folio.hint.textContent = on || pending ? '' : photoOnly ? '点镜从文件选照片' : '点镜取像';
    folio.snap.hidden = !(pending || on);
    folio.snap.disabled = !ready;
    folio.close.hidden = !(pending || on);
    folio.close.textContent = pending ? '取消取景' : '关闭镜头';
    folio.mediaError.dataset.kind = state.cameraError ? 'error' : 'progress';
    folio.mediaError.textContent = state.cameraError || (pending ? '等候摄像头授权' : ready ? '' : on ? '镜头开启中…' : '');
    mirrorView?.setCamera(ready ? video : null,on || pending);
  }

  async function startCamera() {
    if (!folio || document.hidden || state.cameraActive || state.cameraPending || state.loading || state.decoding) return;
    if (iosNativePhotoOnly()) { openIosPhotoUpload(); return; }
    state.cameraError = '';
    state.error = '';
    state.confirmAnalyze = false;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.cameraError = '摄像头需要本机或 HTTPS，请改用上传照片。';
      render();
      return;
    }
    if (folio.guide.open) folio.guide.open = false;
    stopVoice();
    var target = folio, video = target.video, request = ++mediaEpoch;
    state.cameraPending = true;
    render();
    folio.stage.scrollIntoView({block:'nearest',behavior:'instant'});
    try {
      var stream = await navigator.mediaDevices.getUserMedia({
        video:{facingMode:'user',width:{ideal:1280},height:{ideal:960},frameRate:{ideal:30}}, audio:false
      });
      if (folio !== target || document.hidden || request !== mediaEpoch) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      var track = stream.getVideoTracks()[0];
      state.stream = stream;
      if (!track || track.readyState !== 'live') throw Error('video unavailable');
      state.cameraPending = false;
      state.cameraActive = true;
      track.addEventListener('ended',function () {
        if (target !== folio || request !== mediaEpoch) return;
        stopCamera();
        state.cameraError = '镜头已断开，请重新取景或上传照片。';
        render();
      },{once:true});
      video.srcObject = stream;
      render();
      await video.play();
      if (folio === target && request === mediaEpoch) syncMirror();
    } catch (error) {
      if (target !== folio || request !== mediaEpoch) return;
      stopCamera();
      if (error?.name === 'NotAllowedError') {
        state.cameraError = isNativeIOS()
          ? '相机未授权，请在 iPhone「设置 → 掌中乾坤」开启相机，或上传照片。'
          : '未授权摄像头，可点镜重试或上传照片。';
      } else {
        state.cameraError = '镜头未能开启，可点镜重试或上传照片。';
      }
      render();
    }
  }

  function captureSnapshotFromVideo() {
    if (!folio || !state.cameraActive || document.hidden) return;
    var videoEl = folio.video;
    if (!videoEl || !videoEl.videoWidth || !videoEl.videoHeight) {
      state.cameraError = '摄像头尚未准备就绪，请稍候再试。';
      render();
      return;
    }
    try {
      // The still uses the same square field of view, mirror orientation and circular boundary.
      var span=Math.min(videoEl.videoWidth,videoEl.videoHeight), shotCanvas=document.createElement('canvas');
      var n=Math.min(span,MAX_EDGE);shotCanvas.width=shotCanvas.height=n;
      var field=shotCanvas.getContext('2d');
      field.translate(n/2,n/2);field.scale(-1,1);
      field.beginPath();field.arc(0,0,n*.498,0,Math.PI*2);field.clip();
      field.drawImage(videoEl,(videoEl.videoWidth-span)/2,(videoEl.videoHeight-span)/2,span,span,-n/2,-n/2,n,n);
      var compressed = compressToJpegDataUrl(shotCanvas,n,n);
      clearPhoto();
      state.captureMethod = 'camera';
      state.imageDataUrl = compressed.dataUrl;
      state.mimeType = compressed.mimeType;
      state.bytes = compressed.bytes;
      state.error = '';
      stopCamera();
      folio.take.open = true;
      render();
      var shot = folio.take.querySelector('#facePreviewShot');
      if (shot) {
        shot.focus({preventScroll:true});
        shot.scrollIntoView({block:'center',behavior:'instant'});
      }
    } catch (err) {
      state.cameraError = '未能抓拍，请再试一次。';
      render();
    }
  }

  function statusText() {
    var st = state.statusInfo;
    if (!st) return '正在检查视觉服务…';
    if (st.offline) return '离线演示中，可查阅图谱。请切换「系统 · 实时后端」后再分析。';
    if (!st.ready) return '暂时连不上视觉服务，请检查接口设置。';
    if (st.mode !== 'openai') return '视觉模型未配置，仅供查阅图谱。';
    return '已连接' + (st.model ? ' · ' + st.model : '');
  }

  function updateStatus() {
    var status = activeMountEl.querySelector('.fa-service');
    if (!status) return;
    status.textContent = statusText();
    activeMountEl.querySelector('#btnFaceAnalyze').disabled = !canAnalyze();
    activeMountEl.querySelector('#btnFaceRetry').hidden = !state.statusInfo || state.statusInfo.ready;
  }

  function refreshStatus() {
    if (!activeMountEl || !folio || !folio.take.open) return;
    var id = ++statusEpoch;
    cancelAnalysis();
    state.statusInfo = null;
    if (!ZQK.ApiClient || !ZQK.ApiClient.getFaceStatus) {
      state.statusInfo = {ready: false};
      render();
      return;
    }
    render();
    function settle(st) {
      if (id !== statusEpoch || !activeMountEl || !folio || !folio.take.open) return;
      state.statusInfo = st || {ready: false};
      updateStatus();
    }
    ZQK.ApiClient.getFaceStatus().then(settle, function () { settle(null); });
  }

  function runAnalyze() {
    if (!folio || !folio.take.open || !state.confirmAnalyze) return;
    state.confirmAnalyze = false;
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

    if (!canAnalyze()) return;
    if (state.bytes > (state.statusInfo.maxImageBytes || 4194304)) { state.error='图片超过服务限制，请换一张较小的照片';render();return; }
    var id = ++analysisEpoch;
    state.loading = true;
    state.error = '';
    state.resultData = null;
    state.analyzedQuestion = state.question.trim();
    render();

    ZQK.ApiClient.analyzeFace({
      imageBase64: state.imageDataUrl,
      mimeType: state.mimeType,
      captureMethod: state.captureMethod,
      question: state.analyzedQuestion || undefined,
      genderHint: state.genderHint
    }).then(function (res) {
      if (!activeMountEl || !folio || !folio.take.open || id !== analysisEpoch) return;
      state.loading = false;
      if (res && res.result && typeof res.result.isValidFace === 'boolean') {
        state.resultData = res;
      } else {
        state.error = '返回内容不完整，请稍后重试。';
      }
      render();
      var report = activeMountEl.querySelector('#faceResultBox');
      if (report) {
        report.focus({ preventScroll: true });
        report.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }).catch(function (err) {
      if (!activeMountEl || !folio || !folio.take.open || id !== analysisEpoch) return;
      state.loading = false;
      state.error = (err && err.message) || '面相分析失败';
      render();
    });
  }


  // The optional historical guide is independent of any personal photo.
  var selected = null, folio = null, voiceEpoch = 0, mirrorView = null, mirrorAbort = null;
  var parts = [
    ['上停', '天庭', '从发际到眉间。在旧相书里，额头中部常称天庭。', 'upper'],
    ['中停', '眉眼鼻颧', '从眉间到鼻底。眉、眼、鼻和颧部，都是这一段的观察位置。', 'middle'],
    ['下停', '人中口颔', '从鼻底到下巴。先看鼻下的人中，再往下看口唇和下颏。', 'lower'],
    ['耳', '采听官', '在面部两侧。沿外缘是耳轮，最下方柔软的一段叫耳垂。'],
    ['眉', '保寿官', '内侧是眉头，最高处叫眉峰，外侧渐细处是眉尾。'],
    ['眼', '监察官', '靠鼻的一角是内眼角，靠鬓角的是外眼角。'],
    ['鼻', '审辨官', '两眼之间的鼻根，旧称山根。往下是鼻梁、鼻尖和两边的鼻翼。'],
    ['口', '出纳官', '两唇相接处是唇线，两端是口角。上唇中央的弧形叫唇峰。']
  ];

  function setVoiceState(status) {
    if (!folio || !folio.speak.isConnected) return;
    var labels = { loading:'取消加载', playing:'暂停讲解', paused:'继续讲解', stopped:'听讲解', ended:'重听讲解', unavailable:'重试讲解' };
    folio.speak.dataset.voice = status;
    folio.speakLabel.textContent = labels[status] || labels.stopped;
    folio.voiceStatus.hidden = status !== 'unavailable';
    folio.voiceStatus.textContent = status === 'unavailable' ? '暂时无法播放，文字仍可阅读。' : '';
  }

  function stopVoice() {
    voiceEpoch++;
    if (ZQK.FaceVoice) ZQK.FaceVoice.stop();
    setVoiceState('stopped');
  }

  function toggleVoice() {
    if (!folio || !folio.guide.open || selected == null || !parts[selected]) return;
    var speaker = ZQK.FaceVoice;
    if (!speaker) { setVoiceState('unavailable'); return; }
    switch (folio.speak.dataset.voice) {
      case 'loading': stopVoice(); return;
      case 'playing': speaker.pause(); return;
      case 'paused': speaker.resume(); return;
    }
    var ticket = ++voiceEpoch, p = parts[selected];
    setVoiceState('loading');
    try {
      var action = speaker.play({
        id:selected, title:p[0], text:p[2],
        onState:function (status) { if (ticket === voiceEpoch && folio) setVoiceState(status); }
      });
      if (action && typeof action.catch === 'function') {
        action.catch(function () { if (ticket === voiceEpoch && folio) setVoiceState('unavailable'); });
      }
    } catch (_) {
      if (ticket === voiceEpoch && folio) setVoiceState('unavailable');
    }
  }

  function guideMarkup() {
    var labels = parts.map(function (item, i) {
      return '<button type="button" class="fa-label" data-lesson="' + i +
        '" aria-pressed="false" aria-controls="faGuideNote">' + item[0] + '</button>';
    });
    return '<div class="fa-register" aria-label="相法图解目录" role="group">' +
      '<div class="fa-markset fa-markset--stops" role="group" aria-label="三停"><span aria-hidden="true">三停</span>' + labels.slice(0,3).join('') + '</div>' +
      '<div class="fa-markset fa-markset--officers" role="group" aria-label="五官"><span aria-hidden="true">五官</span>' + labels.slice(3).join('') + '</div></div>' +
      '<div class="fa-tools">' +
      '<details class="fa-taking fa-mirror-capture" id="faMirrorCapture"><summary><span>上传照片</span></summary><div class="fa-side"></div></details>' +
      '<details class="fa-mirror-guide" id="faMirrorGuide"><summary><span>相法图解</span></summary>' +
      '<div class="fa-mirror-guide__inside">' +
      '<div class="fa-mirror-guide__note" id="faGuideNote" hidden>' +
      '<p class="fa-mirror-guide__text" aria-live="polite" aria-atomic="true"><strong></strong><span></span></p>' +
      '<button id="faSpeak" class="fa-speak" type="button" data-voice="stopped"><span aria-hidden="true" class="fa-speak-icon"></span><span class="fa-speak-label">听讲解</span></button>' +
      '<small id="faVoiceStatus" role="status" hidden></small></div>' +
      '<small class="fa-tradition">图解仅介绍传统术语，不用于判断性格、健康或命运。</small></div></details></div>';
  }

  function selectPart(i) {
    if (!folio || !parts[i]) return;
    if (selected !== i) stopVoice();
    selected = i;
    folio.note.hidden = false;
    folio.note.querySelector('strong').textContent = parts[i][0] + ' · ' + parts[i][1];
    folio.note.querySelector('.fa-mirror-guide__text span').textContent = parts[i][2];
    folio.buttons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(+button.dataset.lesson === i));
    });
  }

  function mountFolio() {
    if (mirrorView && typeof mirrorView.destroy === 'function') mirrorView.destroy();
    if (mirrorAbort) mirrorAbort.abort();
    mirrorView = null;
    mirrorAbort = new AbortController();
    activeMountEl.innerHTML = '<section class="fa-sheet fa-mirror-page" aria-labelledby="faFolioTitle">' +
      '<header class="fa-mirror-heading fa-heading"><div class="fa-title-row"><span class="fa-seal" aria-hidden="true">明鉴</span><h2 id="faFolioTitle">观面相法</h2></div></header>' +
      '<div class="fa-mirror-stage" data-face-mirror-stage data-capture="rest">' +
      '<video id="faceLiveVideo" autoplay playsinline muted aria-hidden="true" tabindex="-1" disablepictureinpicture></video>' +
      '<button class="fa-mirror-touch" id="btnFaceMirrorCamera" type="button" aria-pressed="false" aria-label="点镜取像，开启摄像头"></button>' +
      '<div class="fa-mirror-sill"><span class="fa-mirror-invitation" aria-hidden="true">点镜取像</span>' +
      '<button type="button" id="btnFaceSnap" hidden disabled>抓拍</button><button type="button" id="btnFaceStopCam" hidden>关闭镜头</button>' +
      '</div></div>' +
      '<div class="fa-desk"><p role="status" class="fa-mirror-status fa-mirror-error"></p>' + guideMarkup() + '<p class="fa-promise">照片先在本机预览，确认后才发送。</p></div></section>';
    var plate = activeMountEl.querySelector('.fa-mirror-page');
    var speak = plate.querySelector('#faSpeak');
    folio = {
      plate:plate, take:plate.querySelector('#faMirrorCapture'),
      guide:plate.querySelector('#faMirrorGuide'), note:plate.querySelector('#faGuideNote'),
      speak:speak, speakLabel:speak.querySelector('.fa-speak-label'),
      voiceStatus:plate.querySelector('#faVoiceStatus'),
      buttons:plate.querySelectorAll('[data-lesson]')
    };
    var localFolio = folio;
    var mirrorStage = plate.querySelector('[data-face-mirror-stage]');
    Object.assign(folio,{stage:mirrorStage,camera:plate.querySelector('#btnFaceMirrorCamera'),video:plate.querySelector('#faceLiveVideo'),
      snap:plate.querySelector('#btnFaceSnap'),close:plate.querySelector('#btnFaceStopCam'),
      hint:plate.querySelector('.fa-mirror-invitation'),mediaError:plate.querySelector('.fa-mirror-error')});
    function closeMirror() {
      stopCamera();state.cameraError='';render();
      folio.camera.focus({preventScroll:true});
    }
    folio.camera.addEventListener('click',function(){
      if (state.cameraPending || state.cameraActive) closeMirror();
      else startCamera();
    });
    folio.camera.addEventListener('keydown',function (e) {
      // Holding an activation key must not repeatedly reopen or close the camera.
      if (e.repeat && (e.key==='Enter'||e.key===' '))e.preventDefault();
    });
    folio.close.addEventListener('click',closeMirror);
    folio.snap.addEventListener('click',captureSnapshotFromVideo);
    folio.video.addEventListener('loadeddata',syncMirror);
    if (ZQK.FaceMirror && typeof ZQK.FaceMirror.mount === 'function') {
      try {
        mirrorView = ZQK.FaceMirror.mount(mirrorStage, {signal:mirrorAbort.signal});
      } catch (_) {}
    }
    folio.take.addEventListener('toggle', function () {
      if (folio !== localFolio) return;
      if (folio.take.open) {
        if (folio.guide.open) folio.guide.open = false;
        if (state.cameraActive || state.cameraPending) stopCamera();
        refreshStatus();
        if (state.captureMethod === 'camera' && state.imageDataUrl) return;
        var desk = folio.take.closest('.fa-desk');
        if (desk && matchMedia('(max-width:559px) and (min-height:550px)').matches) {
          desk.scrollIntoView({block:'start', behavior:'instant'});
        } else folio.take.scrollIntoView({block:'nearest', behavior:'instant'});
      } else {
        stopCamera();
        clearPhoto();
        state.question = '';
        state.genderHint = 'unspecified';
        statusEpoch++;
        state.statusInfo = null;
        cancelRequest('face_status');
        folio.take.querySelector('.fa-side').replaceChildren();
      }
    });
    folio.guide.addEventListener('toggle', function () {
      if (folio !== localFolio) return;
      if (!folio.guide.open) {
        stopVoice();
        folio.buttons.forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
      } else {
        if (state.cameraPending || state.cameraActive) { stopCamera(); render(); }
        if (folio.take.open) {
          // Do not discard a draft or a local photo in order to read a lesson.
          if (!state.imageDataUrl && !state.decoding && !state.question && state.genderHint === 'unspecified') folio.take.open = false;
        }
        selectPart(selected == null ? 0 : selected);
        folio.guide.scrollIntoView({block:'nearest', behavior:'instant'});
      }
    });
    folio.buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        folio.guide.open = true;
        selectPart(+button.dataset.lesson);
        folio.guide.scrollIntoView({block:'nearest', behavior:'instant'});
      });
    });
    speak.addEventListener('click', toggleVoice);
  }

  function reading(i) {
    var d=state.resultData, r=d && d.result, p=parts[i];
    if (!r || d.fallback || !r.isValidFace) return p[2];
    var o=i<3 ? (r.threeStops||{})[p[3]] : (r.fiveOfficers||[]).find(function(x){return String(x.name).includes(p[0]) || String(x.name).includes(p[1]);});
    return o && o.observation ? o.observation : '本次未返回该部位的可见特征。';
  }
  function renderResultHtml() {
    var d = state.resultData;
    if (!d) return '';
    var r = d.result || {}, safe = d.safety || {}, meta = d.imageMeta || {};
    var valid = r.isValidFace && !d.fallback;
    function notes(title, list) {
      return list && list.length ? '<h4>' + title + '</h4><ul>' +
        list.map(function (t) { return '<li>' + escHtml(t) + '</li>'; }).join('') + '</ul>' : '';
    }
    var observations = valid ? parts.map(function (p, i) {
      var title = i === 0 ? '<h4>三停分论</h4>' : i === 3 ? '<h4>五官分察</h4>' : '';
      return title + '<button type="button" data-part="' + i + '"><strong>' + p[0] +
        ' · ' + p[1] + '</strong><span>' + escHtml(reading(i)) + '</span></button>';
    }).join('') : '';
    return '<article id="faceResultBox" class="fa-notes" tabindex="-1" aria-labelledby="faceNotesTitle">' +
      '<header><b id="faceNotesTitle">相书眉批</b><small>' +
      (d.fallback ? '未完成识别' : valid ? '本次观察' : '请重拍') + '</small></header>' +
      (d.fallback ? '<p role="alert">本次仅返回占位结果，未作为个人结论。' + escHtml(d.fallbackReason) + '</p>' : '') +
      (!d.fallback ? '<p' + (valid ? '' : ' role="alert"') + '>' + escHtml(r.qualityNote) + '</p>' : '') +
      (valid ? '<p>这里只列照片中可见部位，不从长相判断性格、健康或命运。</p>' + observations : '') +
      notes('注意', safe.warnings) +
      (d.safety ? '<p>' + escHtml(safe.disclaimer) + (safe.imageStored === false ? ' · 服务端不存图' : '') + '</p>' : '') +
      '<small>' + escHtml(d.model) + ' · ' + escHtml(meta.mimeType) + ' · ' + Math.ceil((meta.bytes || 0) / 1024) + ' KB</small>' +
      (valid ? '<footer><button class="ws-ghost-btn" id="btnFaceFullscreen">全屏慢读</button>' +
        '<button class="ws-ghost-btn" id="btnFaceToGuide">带入右掌问策 →</button></footer>' : '') + '</article>';
  }

  async function iosDocumentPhoto(file) {
    if (file.size > 24 * 1024 * 1024) throw new Error('请在「文件」选择一张不超过 24 MB 的图片。');
    // A generic document picker avoids WebKit's native camera-bearing image menu.
    // The picker may return an empty or generic MIME type, so inspect the local header first.
    var bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    function at(offset, signature) { return signature.every(function (code, i) { return bytes[offset+i] === code; }); }
    var kind = at(0,[255,216,255]) ? 'image/jpeg' :
      at(0,[137,80,78,71,13,10,26,10]) ? 'image/png' :
      (at(0,[82,73,70,70]) && at(8,[87,69,66,80])) ? 'image/webp' : '';
    if (!kind) throw new Error('请从「文件」选择 JPG、PNG 或 WEBP 格式照片。');
    return file.slice(0,file.size,kind);
  }

  function captureField(img) {
    var filesOnly = iosNativePhotoOnly();
    return '<label class="fa-file' + (img ? ' fa-replace' : '') + '">' +
      '<input id="faceFileInput" type="file" accept="' + (filesOnly ? 'application/octet-stream,text/plain' : 'image/jpeg,image/png,image/webp') + '" aria-label="' + (filesOnly ? '从文件选正面照' : '上传正面照') + '">' +
      (!img ? '<svg aria-hidden="true" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.4">' +
        '<path d="M3 15V5H14M30 5H41V15M3 29V39H14M30 39H41V29M22 29V13M15 20L22 13L29 20M13 31H31"/></svg>' : '') +
      (state.decoding ? '<span role="status">正在处理照片…</span>' : img ? '更换照片' : (filesOnly ? '从文件选择' : '选择正面照') + '<small>JPG · PNG · WEBP</small>') +
      '</label>';
  }

  function render() {
    if (!activeMountEl) return;
    var img = state.imageDataUrl, st = state.statusInfo;
    // Keep optional capture state separate from the decorative mirror and guide.
    if (!folio || !folio.plate.isConnected) mountFolio();
    syncMirror();
    folio.take.querySelector('summary span').textContent=img ? '取像预览' : '上传照片';
    if (!folio.take.open) return;
    folio.take.querySelector('.fa-side').innerHTML =
      '<fieldset class="fa-collect" ' + (state.loading ? 'disabled' : '') + '>' +
      '<legend>本机照片预览</legend>' +
      (img && !state.cameraActive ? '<div class="fa-preview" id="facePreviewShot" tabindex="-1"><img alt="' + (state.captureMethod === 'camera' ? '镜内抓拍，中心圆形视野' : '待分析照片') + '" src="' + img +
        '"><small>' + Math.ceil(state.bytes / 1024) + ' KB</small><button id="btnFaceClearImg">清除</button></div>' : '') +
      captureField(img) +
      '<div class="fa-pair fa-inputs"><select id="faceGenderHint" aria-label="称谓">' +
      '<option value="unspecified">称谓不限</option><option value="male">男</option><option value="female">女</option></select>' +
      '<input id="faceQuestionInput" maxlength="200" aria-label="关注点" placeholder="关注点（选填）" value="' + escHtml(state.question) + '"></div>' +
      '<small class="fa-privacy" id="facePrivacy">照片先在本机预览。请先取得本人同意；确认后才发送照片和选填内容给当前配置的视觉模型分析。</small>' +
      '<button id="btnFaceAnalyze" aria-describedby="facePrivacy faceService" ' + (!canAnalyze() ? 'disabled' : '') + '>' +
      (state.loading ? '正在分析…' : '准备分析') + '</button>' +
      (state.confirmAnalyze && canAnalyze() ? '<section class="fa-mirror-confirm" role="group" aria-labelledby="faceConfirmTitle">' +
        '<p tabindex="-1" id="faceConfirmTitle">将这张照片和所填内容发送给当前配置的视觉模型分析？</p>' +
        '<div class="fa-pair"><button id="btnFaceCancelConfirm" type="button">先不发送</button><button id="btnFaceConfirmAnalyze" type="button">确认发送</button></div></section>' : '') +
      (state.error ? '<p role="alert">' + escHtml(state.error) + '</p>' : '') +
      '<div class="fa-availability"><small class="fa-service" id="faceService" role="status">' + escHtml(statusText()) + '</small>' +
      '<button type="button" id="btnFaceRetry" ' + (!st || st.ready ? 'hidden' : '') + '>重试连接</button></div>' +
      '</fieldset>' + renderResultHtml();
    activeMountEl.querySelector('#faceGenderHint').value = state.genderHint;
    activeMountEl.querySelectorAll('.fa-notes [data-part]').forEach(function (el) {
      el.addEventListener('click', function () {
        if (!folio) return;
        folio.guide.open = true;
        selectPart(+el.dataset.part);
        folio.guide.querySelector('summary').focus({preventScroll:true});
        folio.guide.scrollIntoView({block:'nearest', behavior:'instant'});
      });
    });
    bindEvents();
  }

  function bindEvents() {
    var fileInput = document.getElementById('faceFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', function (e) {
        var file = e.target && e.target.files && e.target.files[0];
        if (!file) return;
        clearPhoto();
        var ticket = ++mediaEpoch;
        var filesOnly = iosNativePhotoOnly();
        if (!filesOnly && !/^image\/(jpeg|png|webp)$/i.test(file.type)) {
          state.error = '请上传 JPG、PNG 或 WEBP 格式照片。';
          render();
          return;
        }
        state.decoding = true;
        render();
        Promise.resolve(filesOnly ? iosDocumentPhoto(file) : file).then(function (imageFile) {
          if (!activeMountEl || !folio || !folio.take.open || ticket !== mediaEpoch) return null;
          return loadFileAsDataUrl(imageFile);
        }).then(function (compressed) {
          if (!compressed) return;
          if (!activeMountEl || !folio || !folio.take.open || ticket !== mediaEpoch) return;
          state.decoding = false;
          state.imageDataUrl = compressed.dataUrl;
          state.mimeType = compressed.mimeType;
          state.bytes = compressed.bytes;
          render();
        }).catch(function (err) {
          if (!activeMountEl || !folio || !folio.take.open || ticket !== mediaEpoch) return;
          state.decoding = false;
          state.error = (err && err.message) || '图片处理失败';
          render();
        });
      });
    }

    var btnClear = document.getElementById('btnFaceClearImg');
    if (btnClear) {
      btnClear.addEventListener('click', function () {
        stopCamera();
        clearPhoto();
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

    activeMountEl.querySelector('#btnFaceRetry').addEventListener('click', refreshStatus);
    var btnAnalyze = document.getElementById('btnFaceAnalyze');
    if (btnAnalyze) btnAnalyze.addEventListener('click', function () {
      if (!canAnalyze()) return;
      state.confirmAnalyze = true;
      render();
      // The trigger key may still be repeating. Read the question first; never autofocus Send.
      var confirm = activeMountEl.querySelector('#faceConfirmTitle');
      if (confirm) {
        confirm.focus({ preventScroll: true });
        confirm.parentElement.scrollIntoView({ block:'center', behavior:'instant' });
      }
    });
    var cancelConfirm = document.getElementById('btnFaceCancelConfirm');
    if (cancelConfirm) cancelConfirm.addEventListener('click', function () {
      state.confirmAnalyze = false;
      render();
      activeMountEl.querySelector('#btnFaceAnalyze').focus();
    });
    var sendConfirm = document.getElementById('btnFaceConfirmAnalyze');
    if (sendConfirm) sendConfirm.addEventListener('click', runAnalyze);

    var faceBoxEl = document.getElementById('faceResultBox');
    var btnFaceFs = document.getElementById('btnFaceFullscreen');
    var openFaceFs = function () {
      if (!faceBoxEl || !state.resultData || !ZQK.openFullscreenReader) return;
      ZQK.openFullscreenReader({
        title: '观面相法 · 面相观察报告',
        badge: state.resultData.model || '面相分析',
        html: (function(){var copy=faceBoxEl.cloneNode(true); copy.querySelector('footer').remove(); copy.querySelectorAll('button').forEach(function(btn){var row=document.createElement('p');row.textContent=btn.querySelector('strong').textContent+'：'+btn.querySelector('span').textContent;btn.replaceWith(row);});return copy.innerHTML;})(),
        theme: 'paper'
      });
    };
    if (btnFaceFs) {
      btnFaceFs.addEventListener('click', function (ev) {
        ev.stopPropagation();
        openFaceFs();
      });
    }


    var btnGuide = document.getElementById('btnFaceToGuide');
    if (btnGuide && typeof activeOnBridge === 'function' && state.resultData && state.resultData.result) {
      btnGuide.addEventListener('click', function () {
        var summary = state.analyzedQuestion
          ? '【当前问题】' + state.analyzedQuestion
          : '请帮我梳理近期的沟通与行动重心。';
        summary += '\n不根据照片或长相推断性格、健康或命运。';
        activeOnBridge(summary);
      });
    }

  }

  function mount(containerEl, opts) {
    if (activeMountEl === containerEl && containerEl.querySelector('.fa-sheet')) {
      activeOnBridge = opts && opts.onBridgeToGuide;
      return;
    }
    if (activeMountEl) unmount();
    activeMountEl = containerEl;
    activeOnBridge = (opts && typeof opts.onBridgeToGuide === 'function') ? opts.onBridgeToGuide : null;
    if (ZQK.State && ZQK.State.on) offConfig = ZQK.State.on('api:config', refreshStatus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    root.addEventListener('pagehide',onVisibilityChange);
    root.addEventListener('zqk-native-camera-background',onVisibilityChange);
    render();
  }

  function unmount() {
    if (!activeMountEl) return;
    stopVoice();
    stopCamera();
    clearPhoto();
    state.question = '';
    state.genderHint = 'unspecified';
    state.statusInfo = null;
    statusEpoch++;
    cancelRequest('face_status');
    if (offConfig) offConfig();
    offConfig = null;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    root.removeEventListener('pagehide',onVisibilityChange);
    root.removeEventListener('zqk-native-camera-background',onVisibilityChange);
    if (mirrorView && typeof mirrorView.destroy === 'function') mirrorView.destroy();
    if (mirrorAbort) mirrorAbort.abort();
    mirrorView = null;
    mirrorAbort = null;
    folio = null;
    selected = null;
    activeMountEl = null;
    activeOnBridge = null;
  }

  ZQK.FacePanel = {
    mount: mount,
    unmount: unmount
  };
})(typeof window !== 'undefined' ? window : globalThis);
