/* ==========================================================================
   掌中乾坤 · 纯前端 Canvas 高清长图海报生成器（素宣水墨风 & 暗夜鎏金风）
   - 零后端成本，浏览器 / Capacitor 安卓端均可一键导出 PNG 与系统分享
   - 支持塔罗牌阵（自动合成已实装的真实艺术卡面）、紫微论命、六爻解卦、观面相、右掌问策
   ========================================================================== */
(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var STYLE_ID = 'zqkPosterModalStyles';
  var MODAL_ID = 'zqkPosterModal';

  function ensureModalStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.zqk-poster-overlay{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px 12px calc(16px + env(safe-area-inset-bottom,0px));background:rgba(8,10,18,0.78);backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity 0.22s ease;}',
      '.zqk-poster-overlay.is-open{opacity:1;pointer-events:auto;}',
      '.zqk-poster-dialog{width:min(460px,96vw);max-height:92vh;display:flex;flex-direction:column;border-radius:16px;overflow:hidden;background:#faf5ea;border:1px solid rgba(154,116,58,0.34);box-shadow:0 24px 64px rgba(0,0,0,0.45);color:#2a221a;}',
      '.zqk-poster-dialog.is-arcane{background:#0b0f22;border-color:rgba(214,178,110,0.42);color:#f3e6c8;}',
      '.zqk-poster-head{display:flex;align-items:center;justify-content:space-between;padding:12px 16px;border-bottom:1px solid rgba(154,116,58,0.18);}',
      '.zqk-poster-dialog.is-arcane .zqk-poster-head{border-bottom-color:rgba(214,178,110,0.22);}',
      '.zqk-poster-title{font-size:14.5px;font-weight:700;letter-spacing:0.08em;}',
      '.zqk-poster-close{appearance:none;border:none;background:transparent;color:inherit;font-size:20px;line-height:1;padding:4px 8px;cursor:pointer;opacity:0.75;}',
      '.zqk-poster-body{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px;display:flex;flex-direction:column;align-items:center;gap:10px;background:rgba(0,0,0,0.06);}',
      '.zqk-poster-dialog.is-arcane .zqk-poster-body{background:rgba(0,0,0,0.28);}',
      '.zqk-poster-img{flex:none;width:100%;max-width:410px;height:auto;border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,0.26);display:block;}',
      '.zqk-poster-tip{font-size:11.5px;opacity:0.7;text-align:center;}',
      '.zqk-poster-foot{display:flex;gap:10px;padding:12px 16px;border-top:1px solid rgba(154,116,58,0.18);}',
      '.zqk-poster-dialog.is-arcane .zqk-poster-foot{border-top-color:rgba(214,178,110,0.22);}',
      '.zqk-poster-btn{flex:1;appearance:none;cursor:pointer;min-height:40px;padding:9px 14px;border-radius:999px;font-size:13px;font-weight:600;letter-spacing:0.05em;border:1px solid rgba(154,116,58,0.38);background:transparent;color:inherit;}',
      '.zqk-poster-btn--primary{background:linear-gradient(135deg,#9f3025,#782119);border-color:#9f3025;color:#fff9f0;}',
      '.zqk-poster-dialog.is-arcane .zqk-poster-btn--primary{background:linear-gradient(135deg,#c99c47,#946924);border-color:#e7c57c;color:#fff9eb;}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function loadTarotCardArt(cardId) {
    if (!cardId) return Promise.resolve(null);
    return loadImage('assets/tarot/' + cardId + '.webp').then(function (img) {
      if (img) return img;
      return loadImage('assets/tarot/' + cardId + '.jpg');
    });
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var paragraphs = String(text || '').replace(/\r/g, '').split('\n');
    var lines = [];
    for (var p = 0; p < paragraphs.length; p++) {
      var raw = paragraphs[p];
      if (!raw.trim()) {
        if (lines.length && lines[lines.length - 1] !== '') lines.push('');
        continue;
      }
      var cur = '';
      for (var i = 0; i < raw.length; i++) {
        var ch = raw[i];
        var next = cur + ch;
        if (ctx.measureText(next).width > maxWidth && cur) {
          lines.push(cur);
          cur = ch;
          if (maxLines && lines.length >= maxLines) {
            lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + '…';
            return lines;
          }
        } else {
          cur = next;
        }
      }
      if (cur) {
        lines.push(cur);
        if (maxLines && lines.length >= maxLines) {
          if (p < paragraphs.length - 1) {
            lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + '…';
          }
          return lines;
        }
      }
    }
    return lines;
  }

  function formatDateStamp() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '.' + m + '.' + day;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function showPosterModal(dataUrl, filename, theme, title) {
    ensureModalStyles();
    var old = document.getElementById(MODAL_ID);
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var overlay = document.createElement('div');
    overlay.id = MODAL_ID;
    overlay.className = 'zqk-poster-overlay';
    var isArcane = theme === 'arcane';
    var canShare = !!(navigator && typeof navigator.share === 'function' && typeof File === 'function');

    overlay.innerHTML =
      '<div class="zqk-poster-dialog' + (isArcane ? ' is-arcane' : '') + '" role="dialog" aria-modal="true" aria-label="生成长图海报">' +
      '  <div class="zqk-poster-head">' +
      '    <span class="zqk-poster-title">' + (title || '签文长图已生成') + '</span>' +
      '    <button type="button" class="zqk-poster-close" id="zqkPosterClose" aria-label="关闭">×</button>' +
      '  </div>' +
      '  <div class="zqk-poster-body">' +
      '    <img class="zqk-poster-img" src="' + dataUrl + '" alt="掌中乾坤结果长图" />' +
      '    <div class="zqk-poster-tip">手机端可点击下方保存/分享，或直接长按图片存入相册</div>' +
      '  </div>' +
      '  <div class="zqk-poster-foot">' +
      (canShare ? '<button type="button" class="zqk-poster-btn" id="zqkPosterShare">系统分享</button>' : '') +
      '    <button type="button" class="zqk-poster-btn zqk-poster-btn--primary" id="zqkPosterSave">保存高清长图</button>' +
      '  </div>' +
      '</div>';

    var opener = document.activeElement;
    var closing = false;
    document.body.appendChild(overlay);
    requestAnimationFrame(function () {
      if (closing || !overlay.isConnected) return;
      overlay.classList.add('is-open');
      btnClose.focus({ preventScroll: true });
    });

    function close() {
      if (closing) return;
      closing = true;
      overlay.classList.remove('is-open');
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 220);
    }

    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) close();
    });
    var btnClose = document.getElementById('zqkPosterClose');
    if (btnClose) btnClose.addEventListener('click', close);

    var btnSave = document.getElementById('zqkPosterSave');
    if (btnSave) {
      btnSave.addEventListener('click', function () {
        try {
          var a = document.createElement('a');
          a.href = dataUrl;
          a.download = filename || ('zhangzhongqiankun-' + Date.now() + '.png');
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          btnSave.textContent = '已触发保存 ✓';
        } catch (_) {
          btnSave.textContent = '请长按上方图片保存';
        }
      });
    }

    var btnShare = document.getElementById('zqkPosterShare');
    if (btnShare && canShare) {
      btnShare.addEventListener('click', function () {
        fetch(dataUrl)
          .then(function (r) { return r.blob(); })
          .then(function (blob) {
            var file = new File([blob], filename || 'zqk-poster.png', { type: 'image/png' });
            if (navigator.canShare && !navigator.canShare({ files: [file] })) {
              throw new Error('不支持文件分享');
            }
            return navigator.share({ title: title || '掌中乾坤 · 签文长图', files: [file] });
          })
          .catch(function () {
            btnShare.textContent = '请点右侧保存';
          });
      });
    }
  }

  /**
   * 生成「暗夜鎏金风」塔罗牌阵长图
   */
  function openTarotPoster(opts) {
    var reading = opts && opts.reading;
    if (!reading || !Array.isArray(reading.cards) || !reading.cards.length) return;
    var interpretText = (opts && opts.interpretText) || '';

    var artPromises = reading.cards.map(function (it) {
      return loadTarotCardArt(it.card && it.card.id);
    });

    Promise.all(artPromises).then(function (artImages) {
      var W = 900;
      var pad = 54;
      var innerW = W - pad * 2;
      var cards = reading.cards;
      var cols = cards.length === 1 ? 1 : (cards.length <= 3 ? cards.length : 3);
      var rows = Math.ceil(cards.length / cols);
      var cardGap = 22;
      var cardW = cols === 1 ? 260 : Math.floor((innerW - cardGap * (cols - 1)) / cols);
      var artH = Math.round(cardW * 1.48);
      var cardTotalH = artH + 74;

      // 预计算文字高度
      var measureCanvas = document.createElement('canvas');
      var mctx = measureCanvas.getContext('2d');
      mctx.font = '24px "Songti SC", "Noto Serif SC", Georgia, serif';
      var qLines = wrapLines(mctx, '所问：' + (reading.question || '近期综合指引'), innerW - 24, 2);

      var bodySource = interpretText.trim();
      if (!bodySource) {
        bodySource = cards.map(function (it, idx) {
          var rev = it.orientation === 'reversed';
          var m = rev ? it.card.reversedMeaning : it.card.uprightMeaning;
          return (idx + 1) + '. ' + it.positionTitle + ' · ' + it.card.nameZh + (rev ? '（逆位）' : '（正位）') + '：' + m;
        }).join('\n');
      }
      mctx.font = '23px "PingFang SC", "Microsoft YaHei", sans-serif';
      var textLines = wrapLines(mctx, bodySource, innerW - 48, 34);

      var headerH = 190 + qLines.length * 34;
      var cardsAreaH = rows * cardTotalH + (rows - 1) * 24 + 26;
      var textBoxH = Math.max(150, textLines.length * 35 + 88);
      var footerH = 112;
      var H = headerH + cardsAreaH + textBoxH + footerH;

      var canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      var ctx = canvas.getContext('2d');

      // 1. 幽夜星穹渐变背景
      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#070a18');
      bg.addColorStop(0.45, '#111632');
      bg.addColorStop(1, '#050712');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // 顶部柔光星晕
      var glow = ctx.createRadialGradient(W / 2, 160, 20, W / 2, 160, 420);
      glow.addColorStop(0, 'rgba(130, 96, 224, 0.24)');
      glow.addColorStop(0.6, 'rgba(214, 178, 110, 0.08)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, 620);

      // 细密星尘点缀
      for (var s = 0; s < 56; s++) {
        var sx = ((s * 173 + 41) % (W - 60)) + 30;
        var sy = ((s * 293 + 29) % (H - 60)) + 30;
        var sr = (s % 3 === 0) ? 1.8 : 1.1;
        ctx.fillStyle = s % 4 === 0 ? 'rgba(134, 222, 255, 0.5)' : 'rgba(255, 232, 168, 0.55)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. 双层古典鎏金画框
      ctx.strokeStyle = 'rgba(214, 178, 110, 0.56)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, 22, 22, W - 44, H - 44, 18);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(214, 178, 110, 0.24)';
      ctx.lineWidth = 1;
      roundRectPath(ctx, 32, 32, W - 64, H - 64, 14);
      ctx.stroke();

      // 3. 顶部抬头
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(214, 178, 110, 0.85)';
      ctx.font = '600 18px Georgia, serif';
      ctx.fillText('✦  ARCANA · ASTROLABIUM TAROT  ✦', W / 2, 86);

      ctx.fillStyle = '#f8e9c6';
      ctx.font = '700 38px "Songti SC", "Noto Serif SC", Georgia, serif';
      ctx.fillText(reading.spread.name, W / 2, 138);

      ctx.fillStyle = 'rgba(235, 220, 188, 0.86)';
      ctx.font = '24px "Songti SC", "Noto Serif SC", Georgia, serif';
      var qY = 182;
      for (var qi = 0; qi < qLines.length; qi++) {
        ctx.fillText(qLines[qi], W / 2, qY + qi * 34);
      }

      // 4. 牌阵卡牌区
      var curY = headerH;
      for (var rIdx = 0; rIdx < rows; rIdx++) {
        var rowStart = rIdx * cols;
        var rowCount = Math.min(cols, cards.length - rowStart);
        var rowW = rowCount * cardW + (rowCount - 1) * cardGap;
        var startX = (W - rowW) / 2;

        for (var cIdx = 0; cIdx < rowCount; cIdx++) {
          var idx = rowStart + cIdx;
          var item = cards[idx];
          var art = artImages[idx];
          var isRev = item.orientation === 'reversed';
          var cx = startX + cIdx * (cardW + cardGap);
          var cy = curY;

          // 卡框底色
          ctx.save();
          roundRectPath(ctx, cx, cy, cardW, artH, 12);
          ctx.fillStyle = '#141935';
          ctx.fill();
          ctx.clip();

          if (art) {
            // 居中裁切绘制真实艺术卡面（逆位旋转 180°）
            var scale = Math.max(cardW / art.width, artH / art.height);
            var dw = art.width * scale;
            var dh = art.height * scale;
            ctx.save();
            ctx.translate(cx + cardW / 2, cy + artH / 2);
            if (isRev) ctx.rotate(Math.PI);
            ctx.drawImage(art, -dw / 2, -dh / 2, dw, dh);
            ctx.restore();
          } else {
            // 无图时绘制优雅鎏金星盘占位卡面
            var cardGrad = ctx.createLinearGradient(cx, cy, cx, cy + artH);
            cardGrad.addColorStop(0, '#fbf3e2');
            cardGrad.addColorStop(1, '#efe0be');
            ctx.fillStyle = cardGrad;
            ctx.fillRect(cx, cy, cardW, artH);

            ctx.strokeStyle = 'rgba(154, 107, 36, 0.5)';
            ctx.lineWidth = 2;
            ctx.strokeRect(cx + 10, cy + 10, cardW - 20, artH - 20);

            ctx.fillStyle = '#9a6b24';
            ctx.textAlign = 'center';
            ctx.font = '700 22px Georgia, serif';
            ctx.fillText(item.card.code || '', cx + cardW / 2, cy + 56);

            ctx.beginPath();
            ctx.arc(cx + cardW / 2, cy + artH * 0.45, Math.min(44, cardW * 0.2), 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(154, 107, 36, 0.55)';
            ctx.stroke();

            ctx.fillStyle = '#241a12';
            ctx.font = '700 28px "Songti SC", "Noto Serif SC", serif';
            ctx.fillText(item.card.nameZh, cx + cardW / 2, cy + artH * 0.72);
            ctx.fillStyle = '#6f5b42';
            ctx.font = '15px Georgia, serif';
            ctx.fillText(item.card.nameEn, cx + cardW / 2, cy + artH * 0.81);
          }
          ctx.restore();

          // 鎏金卡边
          ctx.strokeStyle = isRev ? 'rgba(226, 114, 102, 0.82)' : 'rgba(232, 196, 118, 0.85)';
          ctx.lineWidth = 2.2;
          roundRectPath(ctx, cx, cy, cardW, artH, 12);
          ctx.stroke();

          // 牌下标注
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f6e4bc';
          ctx.font = '700 21px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText(item.card.nameZh + (isRev ? ' · 逆位' : ' · 正位'), cx + cardW / 2, cy + artH + 30);

          ctx.fillStyle = 'rgba(214, 198, 164, 0.78)';
          ctx.font = '17px "PingFang SC", "Microsoft YaHei", sans-serif';
          ctx.fillText('位 ' + (idx + 1) + ' · ' + item.positionTitle, cx + cardW / 2, cy + artH + 56);
        }
        curY += cardTotalH + 24;
      }

      // 5. 解析文字匣
      var boxY = headerH + cardsAreaH - 6;
      roundRectPath(ctx, pad, boxY, innerW, textBoxH, 14);
      ctx.fillStyle = 'rgba(12, 16, 36, 0.86)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(214, 178, 110, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#f4d999';
      ctx.font = '700 22px "Songti SC", "Noto Serif SC", serif';
      ctx.fillText(interpretText ? '✦ 牌阵解读' : '✦ 牌面释义', pad + 24, boxY + 42);

      ctx.fillStyle = '#ede2c8';
      ctx.font = '23px "PingFang SC", "Microsoft YaHei", sans-serif';
      var ty = boxY + 80;
      for (var ti = 0; ti < textLines.length; ti++) {
        ctx.fillText(textLines[ti], pad + 24, ty + ti * 35);
      }

      // 6. 底部落款
      var footY = H - 68;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(214, 178, 110, 0.85)';
      ctx.font = '600 19px "Songti SC", "Noto Serif SC", serif';
      ctx.fillText('掌中乾坤 · 日月星仪   |   ' + formatDateStamp(), W / 2, footY);
      ctx.fillStyle = 'rgba(214, 200, 168, 0.56)';
      ctx.font = '15px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('本内容仅供传统文化科普与自我觉察参考，不构成任何决策依据', W / 2, footY + 28);

      var dataUrl = canvas.toDataURL('image/png');
      showPosterModal(dataUrl, 'tarot-poster-' + Date.now() + '.png', 'arcane', '✦ 塔罗牌阵长图已生成');
    });
  }

  /**
   * 生成「素宣水墨风」通用签文长图（紫微 / 六爻 / 面相 / 右掌问策）
   */
  function openInkPoster(opts) {
    var title = (opts && opts.title) || '掌中乾坤 · 签文手稿';
    var subtitle = (opts && opts.subtitle) || '';
    var badge = (opts && opts.badge) || '传统文化手稿';
    var plainText = String((opts && opts.text) || '').trim();
    if (!plainText) return;

    var W = 900;
    var pad = 58;
    var innerW = W - pad * 2;

    var measureCanvas = document.createElement('canvas');
    var mctx = measureCanvas.getContext('2d');
    mctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
    // 保留长文末尾的行动提示，仍为移动浏览器限制画布高度。
    var bodyLines = wrapLines(mctx, plainText, innerW - 36, 300);
    mctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
    var subtitleLines = wrapLines(mctx, subtitle, innerW, 10);

    var headerH = subtitle ? 215 + (subtitleLines.length - 1) * 30 : 180;
    var bodyH = Math.max(200, bodyLines.length * 38 + 56);
    var footerH = 120;
    var H = headerH + bodyH + footerH;

    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    // 1. 暖白素宣底色
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#fbf7ee');
    bg.addColorStop(0.5, '#f6efe0');
    bg.addColorStop(1, '#f1e7d2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 宣纸柔和淡墨晕染
    var inkGlow = ctx.createRadialGradient(W - 140, 120, 10, W - 140, 120, 260);
    inkGlow.addColorStop(0, 'rgba(166, 52, 35, 0.06)');
    inkGlow.addColorStop(1, 'rgba(166, 52, 35, 0)');
    ctx.fillStyle = inkGlow;
    ctx.fillRect(0, 0, W, 420);

    // 2. 古典书卷双线边框
    ctx.strokeStyle = 'rgba(130, 102, 62, 0.42)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, 24, 24, W - 48, H - 48, 12);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(130, 102, 62, 0.18)';
    ctx.lineWidth = 1;
    roundRectPath(ctx, 34, 34, W - 68, H - 68, 8);
    ctx.stroke();

    // 右上角朱砂方印「掌中乾坤」
    var sealX = W - pad - 56;
    var sealY = 64;
    ctx.save();
    ctx.strokeStyle = '#a83226';
    ctx.lineWidth = 2.4;
    roundRectPath(ctx, sealX, sealY, 54, 54, 6);
    ctx.stroke();
    ctx.fillStyle = '#a83226';
    ctx.textAlign = 'center';
    ctx.font = '700 18px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText('掌乾', sealX + 27, sealY + 23);
    ctx.fillText('中坤', sealX + 27, sealY + 45);
    ctx.restore();

    // 3. 标题与标签
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9c2b25';
    ctx.font = '600 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('「 ' + badge + ' 」', pad, 84);

    ctx.fillStyle = '#211b15';
    ctx.font = '700 38px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText(title.slice(0, 18), pad, 136);

    if (subtitle) {
      ctx.fillStyle = '#6d5c48';
      ctx.font = '20px "PingFang SC", "Microsoft YaHei", sans-serif';
      subtitleLines.forEach(function (line, i) { ctx.fillText(line, pad, 174 + i * 30); });
    }

    // 分隔线
    ctx.strokeStyle = 'rgba(130, 102, 62, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad, headerH - 18);
    ctx.lineTo(W - pad, headerH - 18);
    ctx.stroke();

    // 4. 正文排版
    ctx.fillStyle = '#2b231b';
    var y = headerH + 24;
    for (var i = 0; i < bodyLines.length; i++) {
      var line = bodyLines[i];
      var isHeading = /^【.+】/.test(line);
      if (isHeading) {
        ctx.fillStyle = '#9c2b25';
        ctx.font = '700 25px "Songti SC", "Noto Serif SC", serif';
      } else {
        ctx.fillStyle = '#2b231b';
        ctx.font = '24px "PingFang SC", "Microsoft YaHei", sans-serif';
      }
      ctx.fillText(line, pad + 14, y + i * 38);
    }

    // 5. 底部落款
    var footY = H - 72;
    ctx.strokeStyle = 'rgba(130, 102, 62, 0.22)';
    ctx.beginPath();
    ctx.moveTo(pad, footY - 26);
    ctx.lineTo(W - pad, footY - 26);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#6c5840';
    ctx.font = '600 19px "Songti SC", "Noto Serif SC", serif';
    ctx.fillText('掌中乾坤 · 东方术数与辩证策论   |   ' + formatDateStamp(), W / 2, footY);
    ctx.fillStyle = 'rgba(108, 88, 64, 0.7)';
    ctx.font = '15px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('本内容仅供传统文化科普与个人思考参考，不构成任何决策依据', W / 2, footY + 28);

    var dataUrl = canvas.toDataURL('image/png');
    showPosterModal(dataUrl, 'zqk-poster-' + Date.now() + '.png', 'ink', '长图已生成');
  }

  ZQK.PosterExporter = {
    closePreview: function () {
      var close = document.getElementById('zqkPosterClose');
      if (!close) return false;
      close.click();
      return true;
    },
    openTarotPoster: openTarotPoster,
    openInkPoster: openInkPoster
  };
})(typeof window !== 'undefined' ? window : globalThis);
