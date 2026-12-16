(function () {
  const view = document.getElementById('viewStrategy');
  const toggle = view.querySelector('.guide-menu-toggle');
  const layer = view.querySelector('.guide-drawer-layer');
  const main = [...view.querySelectorAll('.workspace-header, .workspace-scroll, .guide-composer')];
  const scrim = view.querySelector('.guide-drawer-scrim');
  const firstItem = view.querySelector('#rightWsNav button');
  let origin = null;

  function show(open, moveFocus = true) {
    if (open === !layer.inert) return;
    if (open && !view.classList.contains('is-active')) return;
    if (open) document.activeElement?.blur();
    view.classList.toggle('guide-drawer-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    layer.inert = !open;
    main.forEach(node => {node.inert = open;});
    if (moveFocus) (open ? firstItem : toggle).focus({preventScroll:true});
  }
  toggle.addEventListener('click', () => show(true));
  scrim.addEventListener('click', () => show(false));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || layer.inert) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    show(false);
  }, true);
  view.addEventListener('touchstart', event => {
    const touch=event.touches[0];
    origin=event.touches.length===1 && touch && (!layer.inert || touch.clientX<=28)
      ? {x:touch.clientX,y:touch.clientY} : null;
  },{passive:true});
  view.addEventListener('touchend', event => {
    const touch=event.changedTouches[0], start=origin;origin=null;
    if (!touch || !start) return;
    const dx=touch.clientX-start.x, dy=touch.clientY-start.y;
    if (Math.abs(dx)<54 || Math.abs(dx)<1.5*Math.abs(dy)) return;
    if (layer.inert && dx>0) show(true);
    else if (!layer.inert && dx<0) show(false);
  },{passive:true});
  view.addEventListener('touchcancel',()=>{origin=null;},{passive:true});
  new MutationObserver(() => {
    if (!view.classList.contains('is-active')) show(false,false);
  }).observe(view,{attributes:true,attributeFilter:['class']});
  function fitKeyboard() {
    const viewport=window.visualViewport;
    const covered=viewport && matchMedia('(pointer: coarse)').matches
      ? Math.max(0,innerHeight-viewport.height-viewport.offsetTop) : 0;
    view.style.setProperty('--guide-keyboard', covered > 120 ? covered+'px' : '0px');
  }
  window.visualViewport?.addEventListener('resize',fitKeyboard);
  window.visualViewport?.addEventListener('scroll',fitKeyboard);
  window.ZQK.GuideDrawer={close:()=>show(false),isOpen:()=>!layer.inert};
})();
