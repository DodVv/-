/* Local, click-to-play narration for the living physiognomy folio. */
(() => {
  'use strict';
  const app = window.ZQK || (window.ZQK = {});
  const voiceDir = new URL('../../assets/face/voice/',
    document.currentScript?.src || new URL('js/core/faceVoice.js', document.baseURI));
  // 40 Hz amplitude envelopes from the exact packaged narration. No mic or Web Audio permission.
  const pulse = ["00000145599995430011034544222330000000000000000000001113999643430009999997025356554200019999832335566540242699974310000000000000000000000000000000000000000000099999984202636996336459984443344269988535542222000000000000000000000146999701239977510369976320047975432003335899634303223875432011108996331011024433221000000000000000000000000000000000000000000","000000489996530121045554223420000000000000000000002222999654432245877864043699975333000999972002445530034322220000000000000000000000000000000000000000000045997888743100000000000000000000069999865210000000000000000000000145677751212259997204631799743310179875300000000000000000000069999654553787530003399976532334302999963211699630001199996331323599999733799974004456553000000000000000000000000000000000000000000","00000034439999960010013444322231000000000000000000000110799754442000134554002443321000199976324447999971008766420000000000000000000000000000000000000000013436999742031259999520000003334334339999502543312565322202368875432000000000000000000000006999975337986200134439999975100112499732102159743002310454332220001005675224329999620222135666640000000000000000000000000000000000000000","00000017999878530000000000000000000000199999642233578997221017987547999842110011158775100000000000000000000000000000000000000000003688764444999996532457786643221344435765799898642011455565322220000000000000000000000158886422343799993000699974343103677775422469952001443221222310069999421000345999996667898652001310244444432000000000000000000000000000000000000000000","00000005798877765300000000000000000000269998500111389998524666469974334778985002324999986652000000000000000000000329997530289999621321267654200042999997222455665100079974431000000000000000000000059999962000115888630014378863214454246640242036764323444534875222355765435775443321000000000000000000000000000000000000000000","00000015877776320000000000000000000001334999960003455106998742000334651144999997522445546984234798764246675433043489998943000000000000000000003325999940015665430338987510047987422455535765399999754235555433214258899895200000000000000000000000000000000000000000","0000000334456543000000000000000000000699998554347985200057588615389974435999982000014456404279997632200000000000000000000054999522423675554355599962222558986432000000000000000000000000000000000000000000599963123553899999742345553775100344564567899998522200000000000000000000003567740338998754300110489984469998520000589963327960002445332234332000000000000000000000000000000000000000000","000000322339999996533100000000000000000000003899974100331478654452556479975530442789950332157865323455546864024225764332355489997420000000000000000000000049999631000179999754313445458630022379887205447998986300000000000000000000000000000000000000000245499995320331277653233202379876436899854227852000047775355414653322320034499999741043214653220007996432000000000000000000000000000000000000000000"];
  const HZ = 40;
  const TIMEOUT = 5000;
  let active = null;

  function speakState(session, state) {
    if (session.state === state) return;
    session.state = state;
    session.onState?.(state);
  }

  function silence(session) {
    cancelAnimationFrame(session.raf);
    session.raf = 0;
    session.mouth = 0;
    session.onMouth?.(0);
  }

  function clearTimeoutFor(session) {
    clearTimeout(session.timeout);
    session.timeout = 0;
  }

  function releaseMedia(session) {
    const media = session.media;
    session.media = null;
    if (media) {
      for (const [type, fn] of session.events) media.removeEventListener(type, fn);
      session.events = [];
      media.pause();
      media.removeAttribute('src');
      media.load();
    }
    if (session.utterance) {
      const utterance = session.utterance;
      session.utterance = null;
      utterance.onstart = utterance.onend = utterance.onerror = utterance.onboundary = null;
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
  }

  function finish(session, result) {
    if (active !== session) return;
    active = null;
    clearTimeoutFor(session);
    releaseMedia(session);
    silence(session);
    speakState(session, result);
  }

  function stop() {
    if (active) finish(active, 'stopped');
  }

  function animate(session) {
    cancelAnimationFrame(session.raf);
    let lastTime = -1, lastMovement = 0;
    session.raf = requestAnimationFrame(function tick(now) {
      session.raf = 0;
      if (active !== session || session.state !== 'playing') return;
      let target = 0;
      if (session.media && !session.media.paused) {
        const elapsed = session.media.currentTime;
        if (elapsed !== lastTime) {
          lastTime = elapsed;
          lastMovement = now;
        }
        const envelope = pulse[session.id] || '';
        const at = elapsed * HZ;
        const atIndex = Math.floor(at);
        const first = Number(envelope[atIndex] || 0);
        const next = Number(envelope[atIndex + 1] || 0);
        if (now - lastMovement < 160) target = (first + (next - first) * (at - atIndex)) / 9;
      } else if (session.utterance) {
        const sampleAge = now - session.lastSyllable;
        if (sampleAge < 260) target = (0.25 + 0.33 * Math.sin(sampleAge / 35) ** 2) * (1 - sampleAge / 360);
      }
      session.mouth += (target - session.mouth) * (target > session.mouth ? 0.62 : 0.42);
      if (session.mouth < 0.008) session.mouth = 0;
      session.onMouth?.(session.mouth);
      if (active === session && session.state === 'playing') session.raf = requestAnimationFrame(tick);
    });
  }

  function began(session) {
    if (active !== session || session.state === 'paused') return;
    clearTimeoutFor(session);
    speakState(session, 'playing');
    if (active === session) animate(session);
  }

  // An opt-in system-voice fallback only. Never choose a cloud TTS service.
  function fallback(session) {
    if (active !== session || session.utterance || session.state === 'paused') return;
    clearTimeoutFor(session);
    releaseMedia(session);
    const synth = window.speechSynthesis;
    const text = session.text || session.title;
    let voice;
    try {
      voice = synth?.getVoices().find(v => v.localService === true &&
        /^(zh[-_](cn|hans)(?:[-_]|$)|zh$)/i.test(v.lang));
    } catch (_) {}
    if (!voice || !text || typeof window.SpeechSynthesisUtterance !== 'function') {
      finish(session, 'unavailable');
      return;
    }
    const utterance = new window.SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = 0.90;
    session.utterance = utterance;
    session.lastSyllable = performance.now();
    utterance.onstart = () => {
      session.lastSyllable = performance.now();
      began(session);
    };
    utterance.onboundary = () => { session.lastSyllable = performance.now(); };
    utterance.onend = () => finish(session, 'ended');
    utterance.onerror = () => finish(session, 'unavailable');
    session.timeout = setTimeout(() => finish(session, 'unavailable'), TIMEOUT);
    try { synth.speak(utterance); } catch (_) { finish(session, 'unavailable'); }
  }

  function requestMedia(session) {
    const media = session.media;
    if (!media || active !== session) return;
    clearTimeoutFor(session);
    session.timeout = setTimeout(() => fallback(session), TIMEOUT);
    try {
      // Directly in the click event for mobile Chrome and Safari.
      const attempt = media.play();
      if (attempt?.catch) attempt.catch(() => {
        if (active === session && session.media === media && session.state !== 'paused') fallback(session);
      });
    } catch (_) { fallback(session); }
  }

  function play({ id, title = '', text = '', onState, onMouth } = {}) {
    stop();
    if (active) return false;
    const key = String(id);
    const session = {
      id: /^[0-7]$/.test(key) ? Number(key) : -1,
      title: String(title).slice(0, 150), text: String(text).slice(0, 1000),
      onState, onMouth, state: '', media: null, utterance: null,
      events: [], mouth: 0, raf: 0, timeout: 0
    };
    active = session;
    speakState(session, 'loading');
    if (active !== session) return false;
    if (!pulse[session.id] || typeof window.Audio !== 'function') {
      fallback(session);
      return active === session;
    }
    const media = new window.Audio();
    media.preload = 'none';
    media.playsInline = true;
    session.media = media;
    session.events = [
      ['playing', () => began(session)],
      ['waiting', () => { if (active === session) silence(session); }],
      ['ended', () => finish(session, 'ended')],
      ['error', () => fallback(session)],
      ['pause', () => {
        if (active === session && !media.ended && session.state === 'playing') pause();
      }]
    ];
    for (const [type, fn] of session.events) media.addEventListener(type, fn);
    media.src = new URL(session.id + '.mp3', voiceDir).href;
    requestMedia(session);
    return active === session;
  }

  function pause() {
    const session = active;
    if (!session || session.state === 'paused') return false;
    clearTimeoutFor(session);
    silence(session);
    speakState(session, 'paused');
    if (active !== session) return false;
    if (session.media) session.media.pause();
    else if (session.utterance) window.speechSynthesis.pause();
    return true;
  }

  function resume() {
    const session = active;
    if (!session || session.state !== 'paused') return false;
    if (session.media) {
      speakState(session, 'loading');
      requestMedia(session);
    } else if (session.utterance) {
      speakState(session, 'loading');
      if (active === session) {
        session.lastSyllable = performance.now();
        window.speechSynthesis.resume();
        began(session);
      }
    } else {
      speakState(session, 'loading');
      fallback(session);
    }
    return active === session;
  }

  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  app.FaceVoice = Object.freeze({ play, pause, resume, stop });
})();