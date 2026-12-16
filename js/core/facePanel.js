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
      render();
      var report = activeMountEl.querySelector('#faceResultBox');
      if (report) {
        report.focus({ preventScroll: true });
        report.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }).catch(function (err) {
      if (!activeMountEl || id !== analysisEpoch) return;
      state.loading = false;
      state.error = (err && err.message) || '面相分析失败';
      render();
    });
  }

  // The atlas is a location guide, never an inferred reading of the selected photo.
  var selected = 0;
  // Position of the feature, then the height of its margin label (560 × 430 folio).
  var parts = [
    ['上停', '天庭', '发际至眉间，额部居中。', 'upper', 210, 137, 137],
    ['中停', '眉眼鼻颧', '眉间至鼻底，横看两颧。', 'middle', 193, 217, 217],
    ['下停', '人中口颔', '鼻底至颏下，含人中与口唇。', 'lower', 219, 297, 297],
    ['耳', '采听官', '面颊两侧，循耳轮至耳垂。', '', 390, 221, 212],
    ['眉', '保寿官', '眼眶上缘，分眉头、眉峰与眉尾。', '', 342, 174, 84],
    ['眼', '监察官', '眉下两目，内眦至外眦。', '', 347, 204, 148],
    ['鼻', '审辨官', '双目之间向下，循鼻梁至鼻翼。', '', 300, 252, 276],
    ['口', '出纳官', '人中以下，含唇峰、唇线与两侧口角。', '', 307, 283, 340]
  ];

  // Painted separately from the guides so marks never enter the camera or photo.
  function portrait() {
    return `
      <defs>
        <linearGradient id="fa-wash" x2="0" y2="1">
          <stop stop-color="var(--ws-gold)" stop-opacity=".13"/>
          <stop offset="1" stop-color="var(--ws-gold)" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="fa-fade" x2="0" y2="1">
          <stop offset=".86" stop-color="white"/><stop offset="1" stop-color="black"/>
        </linearGradient>
        <mask id="fa-crop"><rect width="560" height="430" fill="url(#fa-fade)"/></mask>
      </defs>
      <g fill="none" stroke="var(--ws-gold)" stroke-width=".9">
        <circle cx="274" cy="226" r="177" opacity=".44" fill="url(#fa-wash)"/>
        <path d="M132 118A179 179 0 0 1 416 118M409 345A179 179 0 0 1 140 345" opacity=".56"/>
      </g>
      <g mask="url(#fa-crop)" stroke-linecap="round" stroke-linejoin="round">
        <!-- The rear knot, silk tie and the long fall of hair. -->
        <g fill="var(--fa-hair)" stroke="var(--fa-contour)" stroke-width="1.25">
          <path d="M224 75C200 53 211 26 236 17C248 11 256 13 266 9C287 1 324 15 335 34Q346 63 313 77Z"/>
          <path d="M165 197C153 157 158 107 189 81C210 64 244 55 273 52C316 52 346 59 372 97C393 127 391 168 382 204C386 249 374 284 391 320C397 334 418 349 431 369L400 384L150 388L123 368C152 349 171 306 163 264Z"/>
        </g>
        <g fill="none" stroke="var(--fa-thread)" stroke-width="1.3">
          <path d="M221 58Q202 28 259 15M226 52C214 29 256 13 278 12M230 48Q228 23 286 12M236 49Q238 22 294 14M243 43Q258 21 299 16M255 38Q305 8 327 40M266 34Q313 16 328 49M273 36Q311 26 325 52M292 38Q313 36 321 59M305 47L314 59"/>
          <path d="M167 261C170 322 154 346 121 369M174 267C177 306 166 341 142 362M179 258Q188 317 158 360M184 270Q192 330 175 358M378 265C374 329 402 339 421 369M372 266C369 313 388 341 408 359M367 266Q360 310 389 349M361 269Q353 312 377 347"/>
        </g>
        <path d="M220 61Q259 28 321 52L326 65Q272 55 222 75Z" fill="var(--ws-paper)" stroke="var(--fa-contour)" stroke-width="1.4"/>
        <path d="M221 65Q268 35 321 55M218 70Q269 40 326 61" fill="none" stroke="var(--ws-gold)" stroke-width="2"/>
        <path d="M183 66L375 28L373 31L184 69Z" fill="var(--ws-gold)"/>
        <path d="M182 68q-5-3-12 2q9 3 12-2Z" fill="var(--ws-cinnabar)" stroke="var(--ws-gold)"/>
        <!-- Neck and crossed robe: the two folds meet off axis. -->
        <path d="M219 278Q228 326 205 351L170 371L283 424L383 379L337 348Q319 315 329 277Z" fill="var(--ws-paper)" stroke="currentColor" stroke-width="2"/>
        <path d="M222 287L325 296Q314 324 333 340Q307 317 264 349Q239 343 222 323Z" fill="currentColor" opacity=".08"/>
        <path d="M226 308Q232 340 253 359M237 323L247 343M323 313Q315 349 288 370M318 327Q309 349 305 351" fill="none" stroke="currentColor" opacity=".36"/>
        <path d="M38 428Q74 391 152 363L209 337C219 364 261 380 277 393Q295 376 337 336L387 364C422 382 461 388 507 428" fill="var(--ws-paper)" stroke="currentColor" stroke-width="1.7"/>
        <path d="M172 363L201 345Q212 370 268 400L255 424Q211 407 172 363M318 416L367 372L395 380L358 423Z" fill="var(--ws-qimen-soft)"/>
        <path d="M207 343C211 351 244 376 275 393L269 402Q208 365 207 343M335 338Q316 369 240 422C286 395 326 361 335 338Z" fill="currentColor"/>
        <g stroke="currentColor" fill="none">
          <path stroke-width="1.6" d="M198 346Q216 377 263 405M172 361Q192 389 235 418M347 344Q314 383 258 422M385 370Q344 400 311 425"/>
          <path d="M193 348Q207 373 232 387M164 366Q188 396 221 414M354 350Q332 376 303 396M376 363Q334 402 301 422M366 358Q324 402 295 414M152 374L103 405M154 381Q127 394 119 406M390 375Q429 392 445 410M392 387L423 407M118 387L103 398" opacity=".62"/>
        </g>
        <!-- Frontispiece, in ink lines of varying weight. -->
        <g fill="var(--ws-paper)" stroke="var(--fa-contour)" stroke-width="1.65">
          <path d="M170 203C154 178 140 199 149 217C155 228 153 252 174 248L184 235M379 201C395 180 406 199 400 215C394 228 394 252 374 247L366 234"/>
          <path d="M173 163C178 119 213 96 257 99Q288 102 308 97C363 102 383 150 377 201Q378 229 369 252C364 274 342 296 313 318Q294 334 275 335C255 335 244 327 229 316C195 289 179 269 175 242Q167 217 173 163Z"/>
        </g>
        <g fill="none" stroke="currentColor" stroke-width="1.2">
          <path d="M167 209C154 189 147 206 156 218M160 204Q153 207 158 214L165 229L168 227M162 233Q164 242 170 240M381 209Q398 185 395 210L389 223M385 204Q395 201 385 221L382 230M380 236Q389 237 391 221" opacity=".8"/>
          <path d="M192 262Q200 284 229 304M320 305Q351 282 357 261M186 227Q188 237 199 243M365 218Q362 230 354 239" opacity=".27"/>
        </g>
        <path fill="currentColor" opacity=".045" d="M171 178Q178 132 208 115C250 97 291 111 316 105Q372 111 377 182Q367 152 350 133Q320 107 257 113Q217 109 187 151L173 209Z"/>
        <path fill="var(--fa-hair)" stroke="var(--fa-contour)" stroke-width="1.1" d="M174 221C164 192 148 124 182 93C213 60 252 54 290 53Q364 51 386 130L383 172L374 221L371 187C369 171 362 169 368 158Q364 141 347 130Q325 125 303 102C285 104 278 108 249 102C222 94 218 114 199 121Q180 130 180 156Q189 168 176 194Z"/>
        <g fill="none" stroke="var(--fa-thread)" stroke-width="1.35">
          <path d="M174 188C136 79 264 93 284 55M169 172C147 88 247 99 276 56M168 145C164 90 239 93 267 57M167 135Q171 104 215 89Q238 79 245 66M171 118Q177 98 204 88M175 156C171 111 240 104 269 79M175 146Q181 119 222 105M175 135Q182 119 204 111M177 163Q180 178 173 191"/>
          <path d="M177 108C196 85 262 71 267 62M184 97Q205 78 239 71M193 84Q221 66 257 61M243 98Q285 86 294 57M249 98Q284 86 295 65M258 98Q283 91 292 79M269 100Q286 92 298 78M287 98L299 91"/>
          <path d="M300 56Q307 90 348 107Q380 122 377 187M304 58Q317 86 357 108Q380 120 381 158M304 69Q321 98 345 109Q372 123 374 153M299 79Q309 106 344 116Q359 121 365 131M297 90Q313 111 348 124M310 60Q332 84 356 98Q377 109 379 121M319 62Q337 83 355 92M332 66Q355 90 366 96M376 159Q370 169 375 178"/>
        </g>
        <g fill="none" stroke="currentColor" opacity=".58" stroke-width=".95">
          <path d="M156 168Q148 108 189 81M157 179Q148 144 154 118M379 104Q401 131 391 179M384 105Q407 136 392 186M172 217Q181 185 185 186M368 168Q371 202 375 205M196 127Q207 124 217 114M242 103L260 106M333 125Q349 132 354 138"/>
        </g>
        <!-- Brows, eyelids and pupils; no measurement grid crossing the gaze. -->
        <g fill="currentColor">
          <path opacity=".81" d="M190 179C209 163 224 169 248 174Q256 178 250 179C231 177 213 169 190 179Z"/>
          <path opacity=".81" d="M297 176C323 170 343 163 359 179C340 169 320 177 306 179Q294 180 297 176Z"/>
          <path fill="var(--fa-eye)" d="M199 201Q219 190 247 205Q218 212 199 201M302 205Q329 190 350 201Q332 212 302 205"/>
          <path d="M195 199Q213 189 235 198L249 206Q218 193 195 199Z"/>
          <path d="M300 206C318 193 331 190 355 199C330 194 316 200 300 206Z"/>
          <path fill="var(--fa-pupil)" d="M213 195Q211 207 222 206Q231 206 230 198Q221 194 213 195M319 198Q318 208 328 206Q337 206 336 195Q326 195 319 198"/>
          <circle cx="218.5" cy="198" r="1.75" fill="var(--fa-white)"/><circle cx="324" cy="199" r="1.75" fill="var(--fa-white)"/>
        </g>
        <g fill="none" stroke="currentColor">
          <path d="M197 199C209 200 210 214 248 205M302 206Q334 212 347 200L354 198" stroke-width="1.2"/>
          <path d="M194 174Q209 160 235 169M205 166L220 166M300 174Q324 165 338 165M350 171L358 177M202 192Q217 182 244 198M306 197Q333 182 346 191M210 209Q223 215 238 209M313 210Q331 213 338 209" opacity=".63"/>
          <path d="M254 193C265 202 257 214 259 221M291 192Q285 199 289 217M290 225Q290 230 294 237M254 240C242 248 249 260 261 256Q269 257 273 260Q281 260 285 256C299 259 307 250 295 240" stroke-width="1.3"/>
          <path d="M269 265L266 274M279 264L282 271M289 263Q292 270 298 272M262 263Q255 271 251 272M250 247L249 251M273 250Q278 251 284 248M260 305Q274 300 288 305" opacity=".49"/>
        </g>
        <path d="M254 254Q258 248 268 255Q263 254 254 254M282 255Q291 249 295 254Q288 254 282 255" fill="currentColor"/>
        <path d="M238 283Q250 284 266 277Q274 280 281 277Q299 283 310 282Q279 311 238 283" fill="var(--ws-cinnabar)" opacity=".10"/>
        <path d="M237 282C244 285 263 280 274 283Q292 280 312 282C307 283 292 284 282 285Q255 285 237 282Z" fill="currentColor"/>
        <path d="M242 283C255 283 264 274 273 280C282 275 286 280 298 281M249 288Q273 302 298 288" fill="none" stroke="currentColor" stroke-width="1.05" opacity=".68"/>
      </g>`;
  }

  function atlas() {
    var guides = parts.map(function (p, i) {
      var path = i < 3
        ? 'M84 ' + p[6] + 'H' + p[4] + 'M93 ' + (p[6]-35) + 'v70'
        : 'M' + p[4] + ' ' + p[5] + 'L436 ' + p[6] + 'H488';
      return '<g data-ink="' + i + '"><path d="' + path + '"/><circle cx="' + p[4] +
        '" cy="' + p[5] + '" r="3.4"/></g>';
    }).join('');
    var labels = parts.map(function (p, i) {
      return '<button type="button" class="fa-label" data-part="' + i + '" style="' +
        (i < 3 ? 'left:0' : 'right:0') + ';top:' + p[6] / 4.3 + '%" aria-label="' +
        p[0] + ' · ' + p[1] + '">' + p[0] + '</button>' +
        '<button type="button" tabindex="-1" class="fa-point" data-part="' + i +
        '" aria-label="' + p[0] + '" style="left:' + p[4] / 5.6 + '%;top:' + p[5] / 4.3 + '%"></button>';
    }).join('');
    return '<figure class="fa-plate"><figcaption>三停五官图</figcaption>' +
      '<div class="fa-drawing"><svg viewBox="0 0 560 430" fill="none" aria-hidden="true">' +
      portrait() + '<path d="M84 97H149M84 177H149M84 257H149M84 337H149" stroke="var(--ws-gold)" opacity=".55"/>' +
      guides + '</svg>' + labels + '</div>' +
      '<div class="fa-marginalia" aria-live="polite" aria-atomic="true"><strong></strong><span></span></div></figure>';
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
    var note = activeMountEl.querySelector('.fa-marginalia');
    note.querySelector('strong').textContent = parts[i][0] + ' · ' + parts[i][1];
    note.querySelector('span').textContent = reading(i) || parts[i][2];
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
      (valid ? '<h4>整体神气</h4><p>' + escHtml(r.overallImpression) + '</p>' +
        observations + notes('核心要点', r.highlights) + notes('调适建议', r.suggestions) : '') +
      notes('注意', safe.warnings) +
      (d.safety ? '<p>' + escHtml(safe.disclaimer) + (safe.imageStored === false ? ' · 服务端不存图' : '') + '</p>' : '') +
      '<small>' + escHtml(d.model) + ' · ' + escHtml(meta.mimeType) + ' · ' + Math.ceil((meta.bytes || 0) / 1024) + ' KB</small>' +
      (valid ? '<footer><button class="ws-ghost-btn" id="btnFaceFullscreen">全屏慢读</button>' +
        '<button class="ws-ghost-btn" id="btnFaceToGuide">带入右掌问策 →</button></footer>' : '') + '</article>';
  }

  function captureField(cam, img) {
    if (!cam) {
      return '<label class="fa-file' + (img ? ' fa-replace' : '') + '">' +
        '<input id="faceFileInput" type="file" accept="image/jpeg,image/png,image/webp" aria-label="上传正面照">' +
        (!img ? '<svg aria-hidden="true" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.4">' +
          '<path d="M3 15V5H14M30 5H41V15M3 29V39H14M30 39H41V29M22 29V13M15 20L22 13L29 20M13 31H31"/></svg>' : '') +
        (state.decoding ? '<span role="status">正在处理照片…</span>' : img ? '更换照片' : '选择正面照<small>JPG · PNG · WEBP</small>') +
        '</label>';
    }
    if (state.cameraPending) return '<button id="btnFaceStopCam">等待摄像头授权 · 取消</button>';
    if (!state.cameraActive) return '<button id="btnFaceStartCam">' + (img ? '重新取景' : '开启摄像头') + '</button>';
    return '<video id="faceLiveVideo" autoplay playsinline muted></video>' +
      '<div class="fa-pair"><button id="btnFaceSnap" disabled>抓拍定帧</button><button id="btnFaceStopCam">关闭镜头</button></div>';
  }

  function render() {
    if (!activeMountEl) return;
    var cam = state.captureMethod === 'camera', img = state.imageDataUrl, st = state.statusInfo;
    activeMountEl.innerHTML = '<section class="fa-sheet">' + atlas() +
      '<div class="fa-side"><fieldset class="fa-collect" ' + (state.loading ? 'disabled' : '') + '>' +
      '<legend>取像</legend><div class="fa-pair fa-modes">' +
      '<button id="btnFaceModeUpload" aria-pressed="' + !cam + '">上传照片</button>' +
      '<button id="btnFaceModeCamera" aria-pressed="' + cam + '">实时取景</button></div>' +
      (img && !state.cameraActive ? '<div class="fa-preview"><img alt="待分析照片" src="' + img +
        '"><small>' + Math.ceil(state.bytes / 1024) + ' KB</small><button id="btnFaceClearImg">清除</button></div>' : '') +
      captureField(cam, img) +
      '<div class="fa-pair fa-inputs"><select id="faceGenderHint" aria-label="称谓">' +
      '<option value="unspecified">称谓不限</option><option value="male">男</option><option value="female">女</option></select>' +
      '<input id="faceQuestionInput" maxlength="200" aria-label="关注点" placeholder="关注点（选填）" value="' + escHtml(state.question) + '"></div>' +
      '<small class="fa-privacy" id="facePrivacy">请先取得本人授权。点击「开始相面」后，照片会发送给当前配置的视觉模型分析。</small>' +
      '<button id="btnFaceAnalyze" aria-describedby="facePrivacy faceService" ' + (!canAnalyze() ? 'disabled' : '') + '>' +
      (state.loading ? '正在分析…' : '开始相面') + '</button>' +
      (state.error || state.cameraError ? '<p role="alert">' + escHtml(state.error || state.cameraError) + '</p>' : '') +
      '<div class="fa-availability"><small class="fa-service" id="faceService" role="status">' + escHtml(statusText()) + '</small>' +
      '<button type="button" id="btnFaceRetry" ' + (!st || st.ready ? 'hidden' : '') + '>重试连接</button></div>' +
      '</fieldset>' + renderResultHtml() + '</div></section>';
    activeMountEl.querySelector('#faceGenderHint').value = state.genderHint;
    activeMountEl.querySelectorAll('[data-part]').forEach(function (el) {
      el.addEventListener('click', function () { selectPart(+el.dataset.part); });
    });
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
