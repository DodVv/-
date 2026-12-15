/* 城影化锋 V18 只在宽屏首页加载，手机继续使用万象错页。 */
(() => {
  'use strict';
  const doc = document.documentElement;
  const button = document.getElementById('btnCitySwordReplay');
  const z = window.ZQK;
  if (!button || !z?.State || location.hash || new URLSearchParams(location.search).has('tab')) return;
  const isDesktop = () => innerWidth >= 681 && new URLSearchParams(location.search).get('phone') !== '1'
    && z.State.data.viewport === 'wide';
  const source = new URL('citySwordV18.js?v=20261215-v18', document.currentScript.src);
  let loading = null;
  function refreshButton() { button.hidden = !isDesktop(); }
  function load() {
    if (z.CitySwordIntro) return Promise.resolve(z.CitySwordIntro);
    if (loading) return loading;
    loading = new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=source;
      script.onload=()=>z.CitySwordIntro ? resolve(z.CitySwordIntro) : reject(new Error('Desktop intro unavailable'));
      script.onerror=()=>reject(new Error('Desktop intro failed to load'));
      document.head.append(script);
    }).catch(err=>{
      delete doc.dataset.csIntro;
      loading=null;
      throw err;
    });
    return loading;
  }
  refreshButton();
  addEventListener('resize',refreshButton,{passive:true});
  z.State.on('change', (event) => {
    if(event.keys.includes('viewport'))refreshButton();
  });
  button.addEventListener('click',()=>{
    if(!isDesktop())return;
    document.getElementById('introMenuPop')?.classList.remove('is-open');
    document.getElementById('btnReplayIntro')?.setAttribute('aria-expanded','false');
    if (z.State.data.view !== 'portal') {
      document.querySelector('.view-layer.is-active [data-action="release-home"]')?.click();
    }
    if (z.SplashIntro?.isPlaying()) z.SplashIntro.skip();
    if (z.CitySwordIntro){ z.CitySwordIntro.replay(); return; }
    load().then(api=>api.replay()).catch(err=>console.error('[CitySword]',err));
  });
  if(doc.dataset.csIntro==='pending') {
    if(isDesktop()) load().catch(err=>console.error('[CitySword]',err));
    else delete doc.dataset.csIntro;
  }
})();
