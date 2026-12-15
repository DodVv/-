(function (ZQK) {
  'use strict';

  const positions = ZQK.LiuYao.YAO_POS_NAMES;
  const el = id => document.getElementById(id);

  // One sheet for the whole cast. Keep the canvas, question and focused controls
  // mounted even when a late reading arrives from the server.
  function mount(host, ui) {
    host.innerHTML = `
      <section class="ly-folio" aria-labelledby="leftWsHeading">
        <div class="ly-front">
          <div id="lyCanvasStage">
            <canvas id="liuyaoCanvas" class="liuyao-canvas" role="button" tabindex="0"
              aria-label="轻点龟甲或铜钱，摇初爻">请使用摇爻按钮</canvas>
          </div>
          <div class="ly-voice">
            <div class="ly-title" aria-hidden="true"><span>天机</span>纸上六爻</div>
            <label class="ly-question">
              <span>问</span>
              <input id="liuyaoQuestion" type="text" placeholder="题写所问之事" aria-label="六爻所问之事" autocomplete="off">
            </label>
          </div>
          <div class="ly-cast">
            <ol id="liuyaoPills" class="ly-register" aria-label="六爻，自下而上"></ol>
            <div class="ly-status" role="status" aria-atomic="true">
              <span id="lyProgressText"></span><span id="lyControlReadout"></span>
            </div>
            <div class="ly-actions">
              <button class="ly-seal" type="button" id="btnLiuyaoOnce">摇初爻</button>
              <button class="ly-seal" type="button" id="lyRead" aria-controls="liuyaoRightPanel" hidden>阅卦辞</button>
              <button type="button" id="btnLiuyaoAuto">连摇六爻</button>
              <button type="button" id="btnLiuyaoReset">清盘</button>
            </div>
          </div>
        </div>
        <article id="liuyaoRightPanel" aria-label="卦象与断语" hidden></article>
      </section>`;
    const question = el('liuyaoQuestion');
    question.value = ui.question;
    question.addEventListener('input', () => { ui.question = question.value; });

    const paper = host.closest('.workspace-scroll');
    if (paper) paper.scrollTop = 0;
    el('lyRead').addEventListener('click', () => {
      const title = el('lyReadingTitle');
      if (!title) return;
      title.focus({ preventScroll: true });
      el('liuyaoRightPanel').scrollIntoView({
        block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
      });
    });

    const canvas = el('liuyaoCanvas');
    function cast() {
      if (canvas.getAttribute('aria-disabled') !== 'true') el('btnLiuyaoOnce').click();
    }
    // A tap casts; dragging the coins must never commit a line.
    let drag;
    canvas.addEventListener('pointerdown', e => {
      if (drag || !e.isPrimary || e.button !== 0) return;
      drag = { id:e.pointerId, x:e.clientX, y:e.clientY, startX:e.clientX, startY:e.clientY,
        canCast: canvas.getAttribute('aria-disabled') !== 'true' };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 7) drag.canCast = false;
      const dx = (e.clientX - drag.x) * .08;
      const dz = (e.clientY - drag.y) * .08;
      drag.x = e.clientX;
      drag.y = e.clientY;
      if (!drag.canCast && Math.abs(dx) + Math.abs(dz) > .12) ui.stage?.nudgeCoins?.(dx, dz);
    });
    canvas.addEventListener('pointerup', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const tap = drag.canCast && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) <= 7;
      drag = null;
      if (tap) cast();
    });
    canvas.addEventListener('lostpointercapture', () => { drag = null; });
    canvas.addEventListener('pointercancel', () => { drag = null; });
    canvas.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      if (!e.repeat) cast();
    });
    canvas.addEventListener('click', e => { if (!e.detail) cast(); });
    return canvas;
  }

  function mark(line, changed) {
    const type = line ? ((changed ? line.changedYang : line.isYang) ? 'yang' : 'yin') : 'empty';
    return `<i class="ly-stroke ly-${type}" aria-hidden="true"></i>`;
  }

  function renderRegister(ui, count) {
    const register = el('liuyaoPills');
    if (register.childElementCount === 0) {
      register.innerHTML = positions.map(name =>
        `<li><span>${name}</span>${mark()}<b></b></li>`).join('');
    }
    Array.from(register.children).forEach((row, i) => {
      const line = ui.yaos[i];
      row.classList.toggle('ly-current', i === count);
      if (line && row.dataset.sum !== String(line.sum)) {
        row.dataset.sum = line.sum;
        row.title = positions[i] + '爻 · ' + line.coinDesc + ' · ' + line.typeLabel + '（' + line.sum + '）';
        row.setAttribute('aria-label', row.title);
        row.classList.toggle('ly-moving', line.isMoving);
        row.innerHTML = `<span>${positions[i]}</span>${mark(line)}<b>${line.typeLabel}${line.mark}</b>`;
      } else if (!line && row.dataset.sum) {
        delete row.dataset.sum;
        row.removeAttribute('title');
        row.removeAttribute('aria-label');
        row.classList.remove('ly-moving');
        row.innerHTML = `<span>${positions[i]}</span>${mark()}<b></b>`;
      }
    });
  }

  function plate(yaos, hex, changed) {
    const meta = hex.upper.name + '上' + hex.lower.name + '下';
    const bars = yaos.map((line,i) => {
      const yang = changed ? line.changedYang : line.isYang;
      const name = positions[i] + '爻';
      const note = line.isMoving ? (changed ? '变' : line.mark) : '';
      return `<div class="ly-line${line.isMoving ? ' ly-moving' : ''}" role="img" aria-label="${name}，${yang ? '阳' : '阴'}${line.isMoving ? '，动爻' : ''}">
        <span>${name}</span>${mark(line, changed)}<span>${note}</span>
      </div>`;
    }).reverse().join('');
    return `<section class="ly-plate">
      <h4>${changed ? '之卦' : '本卦'}<strong>${hex.fullName}</strong></h4>
      <p>${meta} · ${hex.luck}</p>${bars}
    </section>`;
  }

  function printReading(panel, res) {
    const changed = res.changedHex;
    panel.innerHTML = `
      <h3 tabindex="-1" id="lyReadingTitle">${res.title}</h3>
      <div class="ly-context">${res.movingLabels.length ? '动爻 · ' + res.movingLabels.join('、') : '六爻皆静'}</div>
      <div class="ly-reading">
        <div class="ly-plates">${plate(res.yaos, res.baseHex, false)}${changed ? plate(res.yaos, changed, true) : ''}</div>
        <div class="ly-copy">
          <p class="ly-judgement">${res.baseHex.judgement}</p>
          <p>${res.baseHex.advice}</p>
          ${changed ? `<p><strong>之卦 · ${changed.fullName}</strong>${changed.advice}</p>` : ''}
          <div id="lyExtra"></div>
          <button type="button" class="ly-seal" id="btnLiuyaoToGuide">带入实事问策</button>
        </div>
      </div>`;
  }

  // Server and model text are always plain text, never HTML.
  function updateReading(ui) {
    const notes = {
      'invalid-json': '模型回复无法解析',
      'invalid-schema': '模型回复缺少字段',
      'chart-mismatch': '模型回复与装卦结果不一致',
      'invalid-commentary': '模型解读未通过校验',
      'upstream-error': '模型服务暂不可用'
    };
    const extra = el('lyExtra');
    extra.replaceChildren();
    function add(label, text, status) {
      const p = document.createElement('p');
      if (status) p.setAttribute('role', 'status');
      if (label) {
        const b = document.createElement('strong');
        b.textContent = label;
        p.append(b);
      }
      p.append(text);
      extra.append(p);
    }

    const chart = ui.serverChart;
    const gua = chart?.benGua;
    const date = chart?.calendar;
    if (gua && date) {
      add('京房装卦', `${gua.palaceName} · ${gua.rank}（世${gua.shiPosition} / 应${gua.yingPosition}） · ${date.monthBranch}月 ${date.dayStem}${date.dayBranch}日 · 旬空 ${date.xunKong?.join('') || '—'}`);
      const highlights = chart.analysis?.highlights;
      if (Array.isArray(highlights) && highlights.length) add('', highlights.slice(0, 3).join(' '));
    }
    if (ui.loadingBackend) {
      add('', '正在装卦与解读…', true);
      return;
    }
    if (ui.aiText) {
      const mode = ui.guideSeed?.source?.mode;
      const title = mode === 'llm' ? '模型解读' : mode === 'rule-only' ? '规则解读' : '六爻辞章';
      const note = notes[ui.fallbackReason];
      add(title + (note ? '（' + note + '）' : ''), String(ui.aiText));
    } else if (ui.aiError) {
      add('', '云端解读暂不可用：' + ui.aiError, true);
    }
    const source = document.createElement('small');
    source.textContent = ui.sourceLabel.replace(/^server-divine(?: · | )?/, '云端 · ');
    extra.append(source);
  }

  function update(ui) {
    const panel = el('liuyaoRightPanel');
    if (!panel) return;
    const once = el('btnLiuyaoOnce');
    const auto = el('btnLiuyaoAuto');
    const read = el('lyRead');
    const canvas = el('liuyaoCanvas');
    const count = ui.yaos.length;
    const last = ui.yaos[count - 1];
    const busy = !!ui.stage?.isBusy();
    const done = !!ui.result;
    const hold = done || !ui.stage || busy || ui.autoRolling;
    const next = positions[count] + '爻';
    const readout = el('lyControlReadout');
    const progress = el('lyProgressText');
    const wasHidden = panel.hidden;
    renderRegister(ui, count);
    progress.textContent = done ? ui.result.baseHex.fullName : (busy ? next + '起' : count ? positions[count - 1] + '爻' : '三钱起卦');
    readout.textContent = done ? (ui.result.changedHex ? '之 ' + ui.result.changedHex.fullName : '六爻皆静')
      : busy ? '落钱中…' : last ? `${last.coinDesc} · ${last.typeLabel}（${last.sum}）` : '自下而上';
    once.disabled = auto.disabled = !!hold;
    once.hidden = auto.hidden = done;
    once.textContent = done ? '六爻已成' : '摇' + next;
    auto.textContent = ui.autoRolling ? '连摇中…' : count > 0 && !done ? '连摇余爻' : '连摇六爻';
    read.hidden = !done;
    el('btnLiuyaoReset').disabled = !count && !busy && !ui.autoRolling;
    el('liuyaoQuestion').readOnly = done || busy || ui.autoRolling;
    canvas.setAttribute('aria-disabled', String(!!hold));
    canvas.setAttribute('aria-label', done ? '六爻已成，' + ui.result.title : '轻点龟甲或铜钱，摇' + next);
    panel.hidden = !done;
    if (!done) {
      if (!wasHidden) panel.replaceChildren();
      return;
    }
    if (wasHidden) printReading(panel, ui.result);
    updateReading(ui);
    if (wasHidden) return el('btnLiuyaoToGuide');
  }

  ZQK.LiuYaoFolio = { mount, update };
})(window.ZQK);
