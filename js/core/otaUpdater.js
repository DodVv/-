/* ==========================================================================
   掌中乾坤 · 前端一键热更新引擎 (Capacitor Capgo OTA + 浏览器版本检查)
   - 拉取 GitHub 托管的 ota/manifest.json（支持主源 + 国内镜像自动兜底）
   - 在 Capacitor Android/iOS 原生 App 内直接调用 @capgo/capacitor-updater
     静默下载 www-bundle.zip、解压并热切换前端，失败自动回滚到内置版本
   ========================================================================== */
(function (root) {
  'use strict';
  var ZQK = (root.ZQK = root.ZQK || {});

  var STORAGE_KEY = 'zqk_ota_config_v1';
var BUILTIN_VERSION = '1.0.22';
  var DEFAULT_MANIFEST_URLS = [
    'https://raw.githubusercontent.com/DodVv/-/main/ota/manifest.json',
    'https://dodvv.github.io/-/ota/manifest.json',
    'https://cdn.jsdelivr.net/gh/DodVv/-@main/ota/manifest.json'
  ];

  function loadConfig() {
    var cfg = {
      manifestUrl: DEFAULT_MANIFEST_URLS[0],
      currentVersion: BUILTIN_VERSION,
      lastCheckedAt: ''
    };
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (parsed.manifestUrl) cfg.manifestUrl = parsed.manifestUrl;
          if (parsed.currentVersion && compareSemver(parsed.currentVersion, BUILTIN_VERSION) >= 0) {
            cfg.currentVersion = parsed.currentVersion;
          }
          if (parsed.lastCheckedAt) cfg.lastCheckedAt = parsed.lastCheckedAt;
        }
      }
    } catch (_) {}
    return cfg;
  }

  function saveConfig(patch) {
    var cur = loadConfig();
    for (var k in patch) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) cur[k] = patch[k];
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cur));
    } catch (_) {}
    return cur;
  }

  function getCapacitorUpdater() {
    try {
      // 优先使用 Capacitor 已注入的原生插件代理。
      if (root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.CapacitorUpdater) {
        return root.Capacitor.Plugins.CapacitorUpdater;
      }
      // IIFE 项目未加载插件 ESM 模块时，显式注册 Capgo OTA 插件。
      if (root.Capacitor && typeof root.Capacitor.registerPlugin === 'function') {
        var plugin = root.Capacitor.registerPlugin('CapacitorUpdater');
        if (plugin) return plugin;
      }
    } catch (_) {}
    return null;
  }

  function isNativeApp() {
    try {
      return !!(root.Capacitor && typeof root.Capacitor.isNativePlatform === 'function' && root.Capacitor.isNativePlatform());
    } catch (_) {
      return false;
    }
  }

  function compareSemver(a, b) {
    var pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
    var pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map(function (n) { return parseInt(n, 10) || 0; });
    for (var i = 0; i < 3; i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  }

  async function notifyAppReady() {
    var updater = getCapacitorUpdater();
    if (!updater || typeof updater.notifyAppReady !== 'function') return;
    try {
      await updater.notifyAppReady();
      if (typeof updater.current === 'function') {
        var cur = await updater.current();
        if (cur && cur.bundle && cur.bundle.version) {
          var nextVer = cur.bundle.version === 'builtin' ? BUILTIN_VERSION : cur.bundle.version;
          saveConfig({ currentVersion: nextVer });
        }
      }
    } catch (err) {
      if (console && console.warn) console.warn('[ZQK.OTA] notifyAppReady:', err);
    }
  }

  async function fetchManifest(customUrl) {
    var cfg = loadConfig();
    var candidates = [];
    if (customUrl) candidates.push(customUrl);
    if (cfg.manifestUrl && candidates.indexOf(cfg.manifestUrl) === -1) candidates.push(cfg.manifestUrl);
    for (var i = 0; i < DEFAULT_MANIFEST_URLS.length; i++) {
      if (candidates.indexOf(DEFAULT_MANIFEST_URLS[i]) === -1) candidates.push(DEFAULT_MANIFEST_URLS[i]);
    }

    var lastErr = null;
    for (var c = 0; c < candidates.length; c++) {
      var u = candidates[c];
      var bust = u + (u.indexOf('?') > -1 ? '&' : '?') + 't=' + Date.now();
      try {
        var resp = await fetch(bust, { cache: 'no-store' });
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        var json = await resp.json();
        if (json && json.version && json.url) {
          var hasValidSha = typeof json.checksum === 'string' && /^[a-f0-9]{64}$/i.test(json.checksum.trim());
          if (isNativeApp() && !hasValidSha) {
            throw new Error('该更新源清单缺少有效 SHA-256 校验和，自动尝试备用源');
          }
          return { ok: true, manifest: json, sourceUrl: u };
        }
        throw new Error('manifest 格式缺少 version 或 url');
      } catch (e) {
        lastErr = e;
      }
    }
    return { ok: false, error: lastErr ? (lastErr.message || String(lastErr)) : '无法连接热更新源' };
  }

  async function checkUpdate(customUrl) {
    var cfg = loadConfig();
    var res = await fetchManifest(customUrl);
    var nowStr = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    saveConfig({ lastCheckedAt: nowStr });
    if (!res.ok) {
      return {
        ok: false,
        currentVersion: cfg.currentVersion,
        error: res.error
      };
    }
    var m = res.manifest;
    var hasUpdate = compareSemver(m.version, cfg.currentVersion) > 0;
    return {
      ok: true,
      hasUpdate: hasUpdate,
      currentVersion: cfg.currentVersion,
      latestVersion: m.version,
      notes: m.notes || '前端视觉与交互优化更新',
      bundleUrl: m.url,
      checksum: m.checksum || '',
      publishedAt: m.publishedAt || '',
      isNative: isNativeApp()
    };
  }

  async function applyHotUpdate(manifestInfo, onProgress) {
    var updater = getCapacitorUpdater();
    if (!updater) {
      // 网页预览环境：清缓存硬刷新模拟提示
      if (onProgress) onProgress(100, '当前为浏览器预览模式，手机安装包内可秒级静默热更新');
      return { ok: false, webOnly: true, message: '当前运行在浏览器中；安装 Android APK 或 iOS IPA 后，点此按钮即可直接热更新前端资源。' };
    }

    var progressHandle = null;
    try {
      if (typeof updater.addListener === 'function' && onProgress) {
        progressHandle = await updater.addListener('download', function (info) {
          if (info && typeof info.percent === 'number') {
            onProgress(info.percent, '正在下载热更包 ' + Math.round(info.percent) + '%');
          }
        });
      }
      if (onProgress) onProgress(5, '正在连接 GitHub Releases 拉取前端热更包…');
      if (!manifestInfo.checksum) {
        return { ok: false, error: '热更清单缺少 SHA-256 校验和，请重新触发云端发版' };
      }
      var bundle = await updater.download({
        url: manifestInfo.bundleUrl,
        version: manifestInfo.latestVersion,
        checksum: manifestInfo.checksum
      });
      if (onProgress) onProgress(95, '校验完成，正在热切换至 v' + manifestInfo.latestVersion + '…');
      await updater.set(bundle);
      saveConfig({ currentVersion: manifestInfo.latestVersion });
      return { ok: true, version: manifestInfo.latestVersion };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    } finally {
      if (progressHandle && typeof progressHandle.remove === 'function') {
        try { progressHandle.remove(); } catch (_) {}
      }
    }
  }

  async function rollbackToBuiltin() {
    var updater = getCapacitorUpdater();
    if (!updater || typeof updater.reset !== 'function') {
      return { ok: false, message: '仅手机端安装包支持回滚内置版本' };
    }
    try {
      await updater.reset();
      saveConfig({ currentVersion: BUILTIN_VERSION });
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  }

  // 启动即回报原生壳“当前前端正常”，避免被自动回滚
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', notifyAppReady);
    } else {
      notifyAppReady();
    }
  }

  ZQK.OTA = {
    BUILTIN_VERSION: BUILTIN_VERSION,
    getConfig: loadConfig,
    setConfig: saveConfig,
    isNativeApp: isNativeApp,
    checkUpdate: checkUpdate,
    applyHotUpdate: applyHotUpdate,
    rollbackToBuiltin: rollbackToBuiltin
  };
})(typeof window !== 'undefined' ? window : globalThis);
