(function () {
  const storageKey = 'qiushi-dialogue-deepseek-v1';
  const state = { topic:'', focus:'', detail:'', actionDraft:'', action:'', adopted:false, review:'', messages:[] };
  let turn = null;
  let pending = false;
  let archiveId = null;
  let saving = false;
  let failure = '';
  async function advance(mount, adoptAction, useClassic) {
    if (pending) return;
    pending = true;
    failure = '';
    render(mount, '', adoptAction, useClassic);
    try {
      const data = await window.ZQK.ApiClient.sendDialogue(state.messages.map(([speaker, content])=>({
        role:speaker==='user'?'user':'assistant',content
      })));
      turn = data;
    } catch (error) {
      failure = readableFailure(error);
    } finally {
      pending=false;
      if (mount.querySelector('.guide-dialogue')) {
        render(mount, '', adoptAction, useClassic);
        mount.querySelector('.dialogue-log > :last-child, .dialogue-retry')?.scrollIntoView({block:'nearest'});
      }
    }
  }
  // 后端/网络报错只说人话，不把状态码与原始 JSON 摆进对话卷。
  function readableFailure(error) {
    if (error && error.name === 'TimeoutError') return '这轮等待超时，可以重试。';
    const message = (error && error.message) || '';
    if (/接口返回\s*\d{3}|Failed to fetch|NetworkError|Load failed/i.test(message)) {
      return '后端这会儿没接上，这一轮没能生成追问，可以重试。';
    }
    return message || '这轮没能生成追问。';
  }
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, handler) {
    const node = el('button', text, 'ws-ghost-btn');
    node.type = 'button';
    node.addEventListener('click', handler);
    return node;
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.adopted && saved.action && Array.isArray(saved.messages)) Object.assign(state, saved);
    } catch (_) { /* Storage unavailable. */ }
  }
  load();
  function render(mount, initialTopic, adoptAction, useClassic) {
    const composer = document.getElementById('guideComposer');
    composer.replaceChildren();
    composer.hidden = true;
    const panel = el('section', '', 'guide-dialogue mao-paper-stage');
    mount.replaceChildren(panel);
    const head = el('header', '', 'dialogue-head');
    head.append(el('span', '引导问策 · DeepSeek 本地试版', 'dialogue-kicker'));
    if (!state.topic) head.append(el('span', '发送后，对话会交给 DeepSeek 生成下一问。', 'dialogue-hint'));
    panel.append(head);
    const log = el('div', '', 'dialogue-log');
    log.setAttribute('role', 'log');
    for (const [speaker, line] of state.messages) log.append(el('p', line, 'dialogue-' + speaker));
    panel.append(log);
    const error = el('p', '', 'dialogue-error');
    error.setAttribute('role','status');
    if (!state.action) {
      const question = turn?.question || '最近有什么事，让你拿不定主意？';
      if (pending) {
        log.append(el('p','我在想接下来该问什么…','dialogue-assistant dialogue-waiting'));
        composer.append(el('p','正在回复…','dialogue-composer-status'));
        composer.hidden = false;
        return;
      }
      if (failure) {
        log.append(el('p', failure, 'dialogue-assistant'));
        const retry=button('重试这一轮',()=>advance(mount,adoptAction,useClassic));
        retry.classList.add('dialogue-retry');
        panel.append(retry,button('改用原版问策',()=>useClassic(state.topic)));
        return;
      }
      log.append(el('p',question,'dialogue-assistant'));
      const choices=el('div','','dialogue-choices');
      if (turn?.action) {
        log.append(el('p',turn.action,'dialogue-assistant'));
        choices.append(button('就做这一步',()=>{
          state.messages.push(['assistant',turn.question+' '+turn.action],['user','就做这一步']);
          state.action=turn.action;
          render(mount,'',adoptAction,useClassic);
        }));
      }
      function answer(value) {
        const text=value.trim();
        if (!text || pending) return;
        if (turn) state.messages.push(['assistant',turn.question+(turn.action?' '+turn.action:'')]);
        state.messages.push(['user',text]);
        if (!state.topic) state.topic=text;
        void advance(mount,adoptAction,useClassic);
      }
      for (const option of turn?.options || []) choices.append(button(option,()=>answer(option)));
      panel.append(choices);
      const form=el('form','','dialogue-form'), input=el('textarea');
      input.rows=2;input.maxLength=300;
      input.setAttribute('aria-label',state.topic?'自己的回答':'说说你的处境');
      input.placeholder=turn?.action?'也可以说说这一步哪里不合适':'也可以用自己的话说';
      input.value=!state.topic?initialTopic||'':'';
      form.append(input, el('button', '发送', 'dialogue-send'));
      form.addEventListener('submit',event=>{event.preventDefault();answer(input.value);});
      composer.append(form);
      composer.hidden = false;
    } else {
      log.append(el('p','好，先做这一步。','dialogue-assistant'));
      const result = el('section','','dialogue-action');
      result.append(el('strong','下一步'),el('p',state.action));
      const controls = el('div','','dialogue-choices');
      async function adopt(review) {
        if (saving) return;
        saving=true;
        for (const control of controls.children) control.disabled=true;
        archiveId ||= crypto.randomUUID();
        try {
          await adoptAction({id:archiveId,topic:state.topic,action:state.action,messages:state.messages},review);
          Object.assign(state,{topic:'',focus:'',detail:'',actionDraft:'',action:'',adopted:false,review:'',messages:[]});
          try {localStorage.removeItem(storageKey);} catch (_) {}
          turn=null;archiveId=null;
        } catch (exception) {
          error.textContent=exception.message || '暂时无法保存行动，请重试。';
        } finally {
          saving=false;
          for (const control of controls.children) control.disabled=false;
        }
      }
      controls.append(button('采用',()=>void adopt(false)));
      controls.append(button('复盘',()=>void adopt(true)));
      result.append(controls);
      panel.append(result);
    }
    panel.append(error);
  }
  window.ZQK = window.ZQK || {};
  function reset() {
    if (pending || saving) return false;
    try { localStorage.removeItem(storageKey); } catch (_) {}
    turn=null;archiveId=null;failure='';
    Object.assign(state,{topic:'',focus:'',detail:'',actionDraft:'',action:'',adopted:false,review:'',messages:[]});
    return true;
  }
  window.ZQK.GuideDialogue = {render,reset,isSettled:()=>!!state.action};
})();
