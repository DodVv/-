(() => {
  'use strict';
  const url = new URL(location.href);
  if (url.searchParams.has('dial') || url.searchParams.has('palms')) {
    url.searchParams.delete('dial');
    url.searchParams.delete('palms');
    history.replaceState(history.state, '', url);
  }
  if (url.searchParams.get('phone') === '1') {
    document.querySelector('[data-set-viewport="mobile"]')?.click();
  }
})();
