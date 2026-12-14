(function (root) {
  'use strict';

  // One private annotation per guide. Only an explicit save writes to storage.
  var prefix = 'zqk.nextStep.v1:';
  var scope = '';
  var version = 0;

  async function selectIdentity(config) {
    var revision = ++version;
    scope = '';
    var url = new URL(config.baseUrl || location.origin, location.origin);
    var identity = [config.mode, config.userId, url.origin + url.pathname];
    if (config.token) {
      // Never put credentials in the storage key. Fail closed on insecure origins.
      if (!root.crypto.subtle) return;
      var bytes = new TextEncoder().encode(config.token);
      var hash = await root.crypto.subtle.digest('SHA-256', bytes);
      if (revision !== version) return;
      identity.push(Array.from(new Uint8Array(hash)));
    }
    scope = prefix + JSON.stringify(identity) + ':';
  }

  function read(id) {
    if (!scope || !id) return null;
    var row = JSON.parse(localStorage.getItem(scope + id));
    if (!row || row.id !== id || typeof row.step !== 'string' || typeof row.original !== 'string'
        || typeof row.result !== 'string' || !Number.isFinite(row.updated)) return null;
    return row;
  }

  function latest() {
    if (!scope) return null;
    var newest = null;
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      if (!key || !key.startsWith(scope)) continue;
      var row;
      try { row = read(key.slice(scope.length)); } catch (_) { continue; }
      if (row && !row.result && (!newest || row.updated > newest.updated)) newest = row;
    }
    return newest;
  }

  function save(id, original, field, text) {
    if (!scope || !id || !original || !text.trim()) throw new Error('Missing step');
    var row = read(id);
    if (!row) {
      if (field !== 'step') throw new Error('Missing guide');
      row = { id: id, original: original, step: '', result: '' };
    }
    if (row.result || (field !== 'step' && field !== 'result')) return row;
    row[field] = text.trim();
    row.updated = Date.now();
    localStorage.setItem(scope + id, JSON.stringify(row));
    return row;
  }

  root.ZQK.NextStep = {
    selectIdentity: selectIdentity, read: read, latest: latest, save: save,
    remove: function (id) { if (scope && id) localStorage.removeItem(scope + id); },
    isStepKey: function (key) { return !key || (!!scope && key.startsWith(scope)); }
  };
})(window);
