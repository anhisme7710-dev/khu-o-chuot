/* Realtime transport adapter for "khu ổ chuột".
 * Wraps KOC.Api SSE streaming and caches the latest sanitized room snapshot + stateVersion
 * in localStorage for seamless reload & host-failover recovery.
 *
 * Optional future cloud transport hook:
 *   window.KOC_SUPABASE_CONFIG = { url: "https://<project>.supabase.co", anonKey: "<key>" };
 * When configured with a compatible Supabase Realtime client, `getTransportMode()` reports
 * "supabase-ready" while falling back to the authoritative Node SSE server by default.
 */
(function () {
  window.KOC = window.KOC || {};

  const CACHE_PREFIX = "koc_room_snapshot_";

  function normalizeCode(code) {
    return String(code || "").trim().toUpperCase();
  }

  function cacheSnapshot(code, roomView) {
    if (!roomView || typeof roomView !== "object") return;
    try {
      const payload = {
        code: normalizeCode(code),
        stateVersion: typeof roomView.stateVersion === "number" ? roomView.stateVersion : 0,
        status: roomView.status || "waiting",
        savedAt: Date.now(),
        roomView
      };
      window.localStorage.setItem(CACHE_PREFIX + normalizeCode(code), JSON.stringify(payload));
    } catch (_err) {
      // Ignore storage quota/privacy errors.
    }
  }

  function getCachedSnapshot(code) {
    try {
      const raw = window.localStorage.getItem(CACHE_PREFIX + normalizeCode(code));
      return raw ? JSON.parse(raw) : null;
    } catch (_err) {
      return null;
    }
  }

  function clearCachedSnapshot(code) {
    try {
      window.localStorage.removeItem(CACHE_PREFIX + normalizeCode(code));
    } catch (_err) {
      // Ignore.
    }
  }

  function getTransportMode() {
    if (window.KOC_SUPABASE_CONFIG && window.KOC_SUPABASE_CONFIG.url && window.KOC_SUPABASE_CONFIG.anonKey) {
      return "supabase-ready";
    }
    return "sse";
  }

  function subscribe(code, token, handlers = {}) {
    const api = window.KOC.Api;
    if (!api || typeof api.subscribeRoom !== "function") {
      throw new Error("KOC.Api.subscribeRoom is required.");
    }
    return api.subscribeRoom(code, token, {
      onOpen: handlers.onOpen,
      onSnapshot(data) {
        cacheSnapshot(code, data);
        if (typeof handlers.onSnapshot === "function") handlers.onSnapshot(data);
      },
      onError: handlers.onError,
      onClosed: handlers.onClosed
    });
  }

  async function requestFailover(code, token, opts = {}) {
    const cached = getCachedSnapshot(code);
    const payload = {
      stateVersion: opts.stateVersion !== undefined
        ? opts.stateVersion
        : (cached ? cached.stateVersion : 0),
      stateSnapshot: opts.stateSnapshot !== undefined ? opts.stateSnapshot : undefined
    };
    return window.KOC.Api.electNewHost(code, token, payload);
  }

  window.KOC.RealtimeAdapter = {
    cacheSnapshot,
    getCachedSnapshot,
    clearCachedSnapshot,
    getTransportMode,
    subscribe,
    requestFailover
  };
})();
