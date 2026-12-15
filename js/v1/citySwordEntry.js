/* 城影化锋 V18：桌面打开首页时播放；手机继续用独立竖版片头。 */
(() => {
  'use strict';
  const doc = document.documentElement;
  if (doc.dataset.csIntro !== 'pending') return;
  const z = window.ZQK, params = new URLSearchParams(location.search);
  if (!z?.State || z.State.data.viewport !== 'wide' || innerWidth < 681 || params.get('phone') === '1') {
    delete doc.dataset.csIntro;
    return;
  }
  const script = document.createElement('script');
  script.src = new URL('citySwordV18.js?v=20261215-daytear', document.currentScript.src);
  script.onerror = () => {
    delete doc.dataset.csIntro;
    console.error('[CitySword] Desktop intro failed to load');
  };
  document.head.append(script);
})();
