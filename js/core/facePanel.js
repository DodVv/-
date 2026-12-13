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
    decoding: false,
    cameraPending: false,
    analyzedQuestion: '',
    error: '',
    cameraActive: false,
    cameraError: '',
    statusInfo: null,
    resultData: null,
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
    if (state.loading) cancelRequest('face_analyze');
    state.loading = false;
  }

  function clearPhoto() {
    cancelAnalysis();
    state.imageDataUrl = '';
    state.bytes = 0;
    state.resultData = null;
    state.analyzedQuestion = '';
    state.error = '';
    state.cameraError = '';
  }

  function canAnalyze() {
    var status = state.statusInfo;
    return !!(state.imageDataUrl && !state.loading && !state.decoding &&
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
    var video = activeMountEl && activeMountEl.querySelector('#faceLiveVideo');
    if (video) video.srcObject = null;
    state.cameraActive = false;
  }

  function onVisibilityChange() {
    if (document.hidden && (state.cameraActive || state.cameraPending)) {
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

  function startCamera() {
    state.cameraError = '';
    state.error = '';
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      state.cameraError = '当前环境不支持摄像头实时取景（需 localhost 或 HTTPS），请改用「上传正面照」。';
      render();
      return;
    }

    stopCamera();
    var request = mediaEpoch;
    state.cameraPending = true;
    render();
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
      audio: false
    }).then(function (stream) {
      // 用户在异步授权期间可能已切走页面或切回上传模式
      if (!activeMountEl || request !== mediaEpoch || state.captureMethod !== 'camera') {
        var tracks = stream.getTracks();
        for (var i = 0; i < tracks.length; i++) tracks[i].stop();
        return;
      }
      state.cameraPending = false;
      state.stream = stream;
      state.cameraActive = true;
      var track = stream.getVideoTracks && stream.getVideoTracks()[0];
      if (track) track.addEventListener('ended', function () {
        if (request !== mediaEpoch || !activeMountEl) return;
        stopCamera();
        state.cameraError = '镜头已断开，可重新取景或改用上传。';
        render();
      }, { once: true });
      render();
    }).catch(function (err) {
      if (!activeMountEl || request !== mediaEpoch) return;
      state.cameraPending = false;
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
      clearPhoto();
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

  function statusText() {
    var st = state.statusInfo;
    if (!st) return '正在检查视觉服务…';
    if (st.offline) return '离线演示中，可查阅图谱。请切换「系统 · 实时后端」后再分析。';
    if (!st.ready) return '暂时连不上视觉服务，请检查接口设置。';
    if (st.mode !== 'openai') return '视觉模型未配置，仅供查阅图谱。';
    return '已连接 · ' + st.model;
  }

  function updateStatus() {
    var status = activeMountEl.querySelector('.fa-service');
    if (!status) return;
    status.textContent = statusText();
    activeMountEl.querySelector('#btnFaceAnalyze').disabled = !canAnalyze();
    activeMountEl.querySelector('#btnFaceRetry').hidden = !state.statusInfo || state.statusInfo.ready;
  }

  function refreshStatus() {
    if (!activeMountEl) return;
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
      if (id !== statusEpoch || !activeMountEl) return;
      state.statusInfo = st || {ready: false};
      updateStatus();
    }
    ZQK.ApiClient.getFaceStatus().then(settle, function () { settle(null); });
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
      if (!activeMountEl || id !== analysisEpoch) return;
      state.loading = false;
      if (res && res.result && typeof res.result.isValidFace === 'boolean') {
        state.resultData = res;
      } else {
        state.error = '返回内容不完整，请稍后重试。';
      }
      if (activeMountEl) render();
    }).catch(function (err) {
      if (!activeMountEl || id !== analysisEpoch) return;
      state.loading = false;
      state.error = (err && err.message) || '面相分析失败';
      if (activeMountEl) render();
    });
  }

  // The atlas is a location guide, never an inferred reading of the selected photo.
  var selected = 0;
  var parts = [
    ['上停','天庭','发际至眉间，额部居中。','upper',151,95,18,82],
    ['中停','眉眼鼻颧','眉间至鼻底，横看两颧。','middle',120,191,18,194],
    ['下停','人中口颔','鼻底至颏下，含人中与口唇。','lower',169,277,18,290],
    ['耳','采听官','面颊两侧，循耳轮至耳垂。','',286,180,354,171],
    ['眉','保寿官','眼眶上缘，分眉头、眉峰与眉尾。','',236,137,354,81],
    ['眼','监察官','眉下两目，内眦至外眦。','',226,160,354,127],
    ['鼻','审辨官','双目之间向下，循鼻梁至鼻翼。','',207,211,354,223],
    ['口','出纳官','人中以下，含唇峰、唇线与两侧口角。','',215,243,354,279]
  ];
  function atlas() {
    var half = '<path d="M190 31C126 26 98 67 102 136Q102 152 105 169C104 192 109 221 121 245Q137 273 172 293Q180 296 190 296M107 164C89 139 80 156 89 179S93 206 111 210M100 172Q88 151 91 172L98 190Q105 187 100 179M103 195Q98 202 106 203M103 147Q106 83 130 76Q163 72 190 59M114 100Q110 122 109 152M143 269Q146 305 125 316L69 342M138 304L190 342M111 323L155 352"/>' +
      '<path fill="currentColor" d="M117 140Q137 119 169 139Q172 146 159 141Q137 131 117 140M122 158Q142 146 164 162Q144 151 122 158"/>' +
      '<path d="M122 158Q140 173 164 162M127 151Q143 143 158 154M128 168Q143 174 152 169M176 154Q179 174 171 193M171 196C161 205 168 216 177 213Q185 215 190 217M172 210Q175 207 181 211M184 222L181 230M158 242Q167 241 180 237Q185 236 190 239M158 242Q172 246 190 244M163 243Q178 255 190 254M181 264Q186 266 190 266"/>' +
      '<path fill="currentColor" d="M137 154q-1 12 9 10q6-1 5-9z"/><circle cx="141" cy="157" r="1.5" stroke="none" fill="var(--ws-paper)"/>' +
      '<g opacity=".48" stroke-width=".7"><path d="M106 125C111 56 146 41 188 36M110 133C115 69 140 50 189 45M113 122Q125 61 189 49M114 118Q136 60 190 52M120 89Q142 74 178 62M115 116Q119 85 139 79M147 293L167 310M146 297L159 310M144 301L150 308M125 319L161 345M121 321L160 348M141 310L190 344M99 157Q93 154 93 164M127 167Q132 171 137 171"/></g>'+
      '<g opacity=".49" stroke-width=".8"><path d="M104 131Q98 59 171 38M110 104Q122 56 183 38M112 89Q142 59 189 42M134 76Q151 65 187 50M122 126Q130 114 146 113M121 185Q133 195 139 198M147 204Q150 215 157 219M163 287L157 305M128 316L179 350"/></g>';
    // Fine ridges around the hairline and crossed collar evoke a woodcut without obscuring the guide dots.
    half += '<path fill="currentColor" stroke="none" opacity=".095" d="M102 143C90 48 141 23 190 30V59Q154 73 130 76Q109 80 102 143Z"/>'+
      '<g stroke-width=".66" opacity=".68"><path d="M103 113C104 53 153 31 187 34M104 109C105 56 151 35 182 36M105 119C110 66 151 42 181 40M110 98Q125 60 185 44M116 97Q133 60 186 47M120 96Q141 64 182 52M136 71Q151 64 177 58M138 73Q159 66 180 60M102 111Q101 131 105 152M103 97Q100 128 104 145M116 108Q113 122 110 157M105 121L106 146M118 137Q138 121 161 133M122 133Q140 120 161 134M123 150Q137 141 156 150M125 162Q130 168 142 169M108 190L112 205M109 206L114 215M112 215L116 222M112 219L118 230M116 230L123 239M120 238L126 246M125 247L134 256M131 256L143 267M143 269L155 277M148 275L161 283M156 281L171 289"/></g>'+
      '<g stroke-width=".8" opacity=".55"><path d="M144 292L157 306M143 296L152 307M140 300L146 307M139 316L183 347M112 329Q100 332 91 343M105 328Q98 331 90 340M128 333L152 350M123 335L143 350M117 337L133 350"/></g>';
    var crown = '<g stroke-width="1.1" opacity=".87"><path d="M160 34Q151 18 166 11Q184 2 207 9C223 12 226 25 217 34M163 32Q151 13 188 9Q221 8 216 31M166 31Q162 17 185 12C208 10 216 19 212 29M170 30Q171 18 190 15Q208 14 209 29M174 30Q180 20 191 18Q202 17 205 29M160 32Q182 24 220 31M162 29Q184 22 220 28"/><path stroke="var(--ws-gold)" d="M145 28Q181 24 233 17M145 29Q181 26 233 18"/><path d="M144 28q-4-4-6 0q0 4 6 1"/></g>';
    return '<figure class="fa-plate"><figcaption>三停五官图 <small>轻点朱印，循线读注</small></figcaption><div class="fa-drawing"><svg viewBox="0 0 380 350" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="190" cy="165" r="132" stroke="var(--ws-gold-line)" stroke-width=".8"/><path stroke="var(--ws-gold-line)" stroke-dasharray="3 5" d="M190 15V311M67 72H313M67 137H313M67 217H313M67 296H313"/>'+crown+half+'<g transform="translate(380 0) scale(-1 1)">'+half+'</g>'+
      parts.map(function(p,i){var end=i<3?65:315;return '<g data-ink="'+i+'"><path d="M'+p[4]+' '+p[5]+' L'+(i<3?85:296)+' '+p[7]+' H'+end+'"/><circle cx="'+p[4]+'" cy="'+p[5]+'" r="2.4"/></g>';}).join('')+'</svg>'+
      parts.map(function(p,i){return '<button type="button" class="fa-label" data-part="'+i+'" style="'+(i<3?'left:0':'right:0')+';top:'+p[7]/3.5+'%" aria-label="'+p[0]+' · '+p[1]+'">'+p[0]+'</button><button type="button" tabindex="-1" class="fa-point" data-part="'+i+'" aria-label="'+p[0]+'" style="left:'+p[4]/3.8+'%;top:'+p[5]/3.5+'%"></button>';}).join('')+'</div><div class="fa-plate-note" aria-live="polite"></div></figure>';
  }
  function reading(i) {
    var d=state.resultData, r=d && d.result, p=parts[i];
    if (!r || d.fallback || !r.isValidFace) return p[2];
    var o=i<3 ? (r.threeStops||{})[p[3]] : (r.fiveOfficers||[]).find(function(x){return String(x.name).includes(p[0]) || String(x.name).includes(p[1]);});
    return o ? [o.scoreLabel || o.trait, o.observation || o.interpretation].filter(Boolean).join(' · ') : '本次未返回该部位观察。';
  }
  function selectPart(i) {
    if (!activeMountEl || !parts[i]) return;
    selected=i;
    activeMountEl.querySelectorAll('[data-part]').forEach(function(el){el.setAttribute('aria-pressed',String(+el.dataset.part===i));});
    activeMountEl.querySelectorAll('[data-ink]').forEach(function(el){el.classList.toggle('fa-picked',+el.dataset.ink===i);});
    var detail = parts[i][0] + ' · ' + parts[i][1] + '　' + reading(i);
    activeMountEl.querySelector('.fa-summary').textContent = detail;
    activeMountEl.querySelector('.fa-plate-note').textContent = detail;
  }
  function renderResultHtml() {
    var d=state.resultData || {}, r=d.result || {}, safe=d.safety || {}, meta=d.imageMeta || {};
    var valid=r.isValidFace && !d.fallback;
    function notes(title,list){return list && list.length ? '<h4>'+title+'</h4><ul>'+list.map(function(t){return '<li>'+escHtml(t)+'</li>';}).join('')+'</ul>' : '';}
    return '<article id="faceResultBox" class="fa-notes"><header><b>相书眉批</b><small>'+ (state.loading?'正在分析…':d.fallback?'未完成识别':valid?'本次观察':d.result?'请重拍':state.imageDataUrl?'待分析':'待采图起相')+'</small></header>'+
      (d.fallback?'<p role="alert">本次仅返回占位结果，未作为个人结论。'+escHtml(d.fallbackReason)+'</p>':'')+
      (d.result?'<p>'+escHtml(d.model)+' · '+escHtml(meta.mimeType)+' · '+Math.ceil((meta.bytes||0)/1024)+' KB</p>':'')+
      (d.result && !d.fallback?'<p'+(valid?'':' role="alert"')+'>'+escHtml(r.qualityNote)+'</p>':'')+
      (valid?'<h4>整体神气</h4><p>'+escHtml(r.overallImpression)+'</p>':'<p>图中所示为传统部位方位，不是个人相断。</p>')+
      '<div class="fa-summary" aria-live="polite"></div>'+parts.map(function(p,i){return (i===0?'<h4>三停分论</h4>':i===3?'<h4>五官分察</h4>':'')+'<button type="button" data-part="'+i+'"><strong>'+p[0]+' · '+p[1]+'</strong><span>'+escHtml(reading(i))+'</span></button>';}).join('')+
      (valid?notes('核心要点',r.highlights)+notes('调适建议',r.suggestions):'')+notes('注意',safe.warnings)+
      (d.safety?'<p>'+escHtml(safe.disclaimer)+(safe.imageStored===false?' · 服务端不存图':'')+'</p>':'')+
      (valid?'<footer><button class="ws-ghost-btn" id="btnFaceFullscreen">全屏慢读</button><button class="ws-ghost-btn" id="btnFaceToGuide">结合面相带入右掌问策 →</button></footer>':'')+'</article>';
  }
  function render() {
    if (!activeMountEl) return;
    var cam=state.captureMethod==='camera', img=state.imageDataUrl, st=state.statusInfo;
    activeMountEl.innerHTML='<section class="fa-sheet"><div class="fa-left">'+atlas()+
      '<fieldset class="fa-collect" '+(state.loading?'disabled':'')+'><legend>取像</legend><div class="fa-pair"><button id="btnFaceModeUpload" aria-pressed="'+!cam+'">上传正面照</button><button id="btnFaceModeCamera" aria-pressed="'+cam+'">实时取景</button></div>'+
      (!cam?'<input aria-label="上传正面照" id="faceFileInput" type="file" accept="image/jpeg,image/png,image/webp">'+(state.decoding?'<small role="status">正在处理照片…</small>':''):state.cameraPending?'<button id="btnFaceStopCam">等待摄像头授权 · 取消</button>':state.cameraActive?'<video id="faceLiveVideo" autoplay playsinline muted></video><div class="fa-pair"><button id="btnFaceSnap" disabled>抓拍定帧</button><button id="btnFaceStopCam">关闭镜头</button></div>':'<button id="btnFaceStartCam">'+(img?'重新取景':'开启摄像头')+'</button>')+
      (img && !state.cameraActive?'<div class="fa-preview"><img alt="待分析照片" src="'+img+'"><small>'+Math.ceil(state.bytes/1024)+' KB</small><button id="btnFaceClearImg">清除</button></div>':'')+
      '<div class="fa-pair"><select id="faceGenderHint" aria-label="称谓"><option value="unspecified">称谓不限</option><option value="male">男</option><option value="female">女</option></select><input id="faceQuestionInput" maxlength="200" aria-label="关注点" placeholder="关注点（选填）" value="'+escHtml(state.question)+'"></div>'+
      '<small><span class="fa-service" role="status">'+escHtml(statusText())+'</span><button type="button" id="btnFaceRetry" '+(!st||st.ready?'hidden':'')+'>重试连接</button>　点击「开始相面」后才发送照片，请先取得授权。</small>'+
      '<button id="btnFaceAnalyze" '+(!canAnalyze()?'disabled':'')+'>'+(state.loading?'正在分析…':'开始相面')+'</button>'+
      (state.error||state.cameraError?'<p role="alert">'+escHtml(state.error||state.cameraError)+'</p>':'')+'</fieldset></div>'+renderResultHtml()+'</section>';
    activeMountEl.querySelector('#faceGenderHint').value=state.genderHint;
    activeMountEl.querySelectorAll('[data-part]').forEach(function(el){el.addEventListener('click',function(){selectPart(+el.dataset.part);});});
    selectPart(selected);
    bindEvents();
  }

  function bindEvents() {
    var btnUpload = document.getElementById('btnFaceModeUpload');
    if (btnUpload) {
      btnUpload.addEventListener('click', function () {
        if (state.captureMethod === 'upload') return;
        stopCamera();
        clearPhoto();
        state.captureMethod = 'upload';
        render();
      });
    }

    var btnCam = document.getElementById('btnFaceModeCamera');
    if (btnCam) {
      btnCam.addEventListener('click', function () {
        if (state.captureMethod === 'camera') return;
        stopCamera();
        clearPhoto();
        state.captureMethod = 'camera';
        render();
      });
    }

    var fileInput = document.getElementById('faceFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', function (e) {
        var file = e.target && e.target.files && e.target.files[0];
        if (!file) return;
        clearPhoto();
        var ticket = ++mediaEpoch;
        if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) {
          state.error = '请上传 JPG、PNG 或 WEBP 格式照片。';
          render();
          return;
        }
        state.decoding = true;
        render();
        loadFileAsDataUrl(file).then(function (compressed) {
          if (!activeMountEl || ticket !== mediaEpoch) return;
          state.decoding = false;
          state.imageDataUrl = compressed.dataUrl;
          state.mimeType = compressed.mimeType;
          state.bytes = compressed.bytes;
          render();
        }).catch(function (err) {
          if (!activeMountEl || ticket !== mediaEpoch) return;
          state.decoding = false;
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
    if (btnAnalyze) btnAnalyze.addEventListener('click', runAnalyze);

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
        var r = state.resultData.result;
        var summary = [
          '【面相观察背景】' + (r.overallImpression || ''),
          state.analyzedQuestion ? '【当前问题】' + state.analyzedQuestion : '请结合上述面相气质与状态，为我梳理近期沟通与行动重心'
        ].join('\n');
        activeOnBridge(summary);
      });
    }

    if (state.cameraActive && state.stream) {
      var videoEl = document.getElementById('faceLiveVideo');
      if (videoEl && videoEl.srcObject !== state.stream) {
        var cameraTicket = mediaEpoch;
        videoEl.addEventListener('loadeddata', function () {
          if (activeMountEl && cameraTicket === mediaEpoch && videoEl.isConnected) {
            activeMountEl.querySelector('#btnFaceSnap').disabled = false;
          }
        }, { once: true });
        videoEl.srcObject = state.stream;
        var playing = videoEl.play();
        if (playing) playing.catch(function () {
          if (cameraTicket !== mediaEpoch || !videoEl.isConnected) return;
          stopCamera();
          state.cameraError = '镜头预览失败，请重新取景或上传照片。';
          render();
        });
      }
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
    refreshStatus();
  }

  function unmount() {
    if (!activeMountEl) return;
    stopCamera();
    cancelAnalysis();
    statusEpoch++;
    cancelRequest('face_status');
    if (offConfig) offConfig();
    offConfig = null;
    document.removeEventListener('visibilitychange', onVisibilityChange);
    activeMountEl = null;
    activeOnBridge = null;
  }

  ZQK.FacePanel = {
    mount: mount,
    unmount: unmount
  };
})(typeof window !== 'undefined' ? window : globalThis);
