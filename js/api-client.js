(function () {
  window.KOC = window.KOC || {};

  const NAME_KEY = "koc_display_name";
  const ROOM_KEY_PREFIX = "koc_room_session_";

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_err) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_err) {
      // Ignore storage quota/privacy errors.
    }
  }

  function safeStorageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_err) {
      // Ignore.
    }
  }

  function normalizeCode(code) {
    return String(code || "").trim().toUpperCase();
  }

  function getDisplayName() {
    return safeStorageGet(NAME_KEY) || "";
  }

  function setDisplayName(name) {
    const cleaned = String(name || "").trim().slice(0, 24);
    if (cleaned) safeStorageSet(NAME_KEY, cleaned);
    return cleaned;
  }

  function saveSession(code, session) {
    const key = ROOM_KEY_PREFIX + normalizeCode(code);
    if (!session) return;
    safeStorageSet(
      key,
      JSON.stringify({
        playerId: session.playerId || null,
        playerToken: session.playerToken || null,
        role: session.role || "player",
        name: session.name || getDisplayName()
      })
    );
    if (session.name) setDisplayName(session.name);
  }

  function getSession(code) {
    const raw = safeStorageGet(ROOM_KEY_PREFIX + normalizeCode(code));
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_err) {
      return null;
    }
  }

  function clearSession(code) {
    safeStorageRemove(ROOM_KEY_PREFIX + normalizeCode(code));
  }

  async function request(url, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    const fetchOpts = {
      method: options.method || "GET",
      headers
    };
    if (options.token) {
      headers["X-Player-Token"] = options.token;
    }
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
      fetchOpts.body = JSON.stringify(options.body);
    }

    const res = await fetch(url, fetchOpts);
    let data = null;
    try {
      data = await res.json();
    } catch (_err) {
      data = null;
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function isStaticOnlyHost() {
    try {
      const h = window.location.hostname || "";
      return (
        window.location.protocol === "file:" ||
        h.endsWith("github.io") ||
        h.endsWith("githubusercontent.com")
      );
    } catch (_e) {
      return false;
    }
  }

  function hasLocalBackend() {
    return Boolean(window.KOC && window.KOC.LocalBackend);
  }

  async function withFallback(remoteFn, localFn) {
    if (isStaticOnlyHost() && hasLocalBackend()) {
      return localFn();
    }
    try {
      return await remoteFn();
    } catch (err) {
      const isNetworkOrStatic = !err || !err.status || err.status === 404 || err.status === 405 || err.status === 501;
      if (isNetworkOrStatic && hasLocalBackend()) {
        return localFn();
      }
      throw err;
    }
  }

  function listGames() {
    return withFallback(
      () => request("/api/games"),
      () => window.KOC.LocalBackend.listGames()
    );
  }

  function listRooms(gameSlug) {
    const q = gameSlug ? `?game=${encodeURIComponent(gameSlug)}` : "";
    return withFallback(
      () => request(`/api/rooms${q}`),
      () => window.KOC.LocalBackend.listRooms(gameSlug)
    );
  }

  async function createRoom(payload) {
    const data = await withFallback(
      () => request("/api/rooms", { method: "POST", body: payload }),
      () => window.KOC.LocalBackend.createRoom(payload)
    );
    if (data && data.code) {
      saveSession(data.code, {
        playerId: data.playerId,
        playerToken: data.playerToken,
        role: data.role || "player",
        name: payload.hostName || payload.name || ""
      });
    }
    return data;
  }

  function getRoom(code, token) {
    const c = encodeURIComponent(normalizeCode(code));
    const q = token ? `?token=${encodeURIComponent(token)}` : "";
    return withFallback(
      () => request(`/api/rooms/${c}${q}`),
      () => window.KOC.LocalBackend.getRoom(code, token)
    );
  }

  async function joinRoom(code, payload = {}) {
    const c = normalizeCode(code);
    const saved = payload.skipAuth ? null : getSession(c);
    const body = Object.assign({}, payload);
    delete body.skipAuth;
    if (!body.playerToken && saved && saved.playerToken) {
      body.playerToken = saved.playerToken;
    }
    const data = await withFallback(
      () =>
        request(`/api/rooms/${encodeURIComponent(c)}/join`, {
          method: "POST",
          body,
          token: body.playerToken
        }),
      () => window.KOC.LocalBackend.joinRoom(c, body)
    );
    if (!payload.skipAuth && data && data.playerToken) {
      saveSession(c, {
        playerId: data.playerId,
        playerToken: data.playerToken,
        role: data.role,
        name: body.name || (saved && saved.name) || ""
      });
    }
    return data;
  }

  function toggleReady(code, token, ready) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/ready`, { method: "POST", token, body: { ready } }),
      () => window.KOC.LocalBackend.toggleReady(code, token, ready)
    );
  }

  function addBot(code, token, opts = {}) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/bots`, { method: "POST", token, body: opts }),
      () => window.KOC.LocalBackend.addBot(code, token, opts)
    );
  }

  function removeBot(code, token, botId) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/bots/${encodeURIComponent(botId)}`, { method: "DELETE", token }),
      () => window.KOC.LocalBackend.removeBot(code, token, botId)
    );
  }

  function startGame(code, token) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/start`, { method: "POST", token, body: {} }),
      () => window.KOC.LocalBackend.startGame(code, token)
    );
  }

  function submitAction(code, token, action) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/action`, { method: "POST", token, body: { action } }),
      () => window.KOC.LocalBackend.submitAction(code, token, action)
    );
  }

  function sendChat(code, token, text) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/chat`, { method: "POST", token, body: { text } }),
      () => window.KOC.LocalBackend.sendChat(code, token, text)
    );
  }

  function rematch(code, token) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/rematch`, { method: "POST", token, body: {} }),
      () => window.KOC.LocalBackend.rematch(code, token)
    );
  }

  function resign(code, token) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/resign`, { method: "POST", token, body: {} }),
      () => window.KOC.LocalBackend.resign(code, token)
    );
  }

  function sendOffer(code, token, payload) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/offer`, { method: "POST", token, body: payload || {} }),
      () => window.KOC.LocalBackend.sendOffer(code, token, payload)
    );
  }

  function claimFreeChips(code, token) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/refill-chips`, { method: "POST", token, body: {} }),
      () => window.KOC.LocalBackend.claimFreeChips(code, token)
    );
  }

  function electNewHost(code, token, payload) {
    const c = encodeURIComponent(normalizeCode(code));
    return withFallback(
      () => request(`/api/rooms/${c}/failover`, { method: "POST", token, body: payload || {} }),
      () => window.KOC.LocalBackend.electNewHost(code, token, payload)
    );
  }

  async function leaveRoom(code, token, opts = {}) {
    const c = normalizeCode(code);
    const res = await withFallback(
      () => request(`/api/rooms/${encodeURIComponent(c)}/leave`, { method: "POST", token, body: opts }),
      () => window.KOC.LocalBackend.leaveRoom(c, token, opts)
    );
    clearSession(c);
    return res;
  }

  function subscribeRoom(code, token, handlers = {}) {
    if (isStaticOnlyHost() && hasLocalBackend()) {
      return window.KOC.LocalBackend.subscribeRoom(code, token, handlers);
    }
    const c = normalizeCode(code);
    const q = token ? `?token=${encodeURIComponent(token)}` : "";
    const url = `/api/rooms/${encodeURIComponent(c)}/stream${q}`;
    let closed = false;
    let source = null;
    let localSub = null;
    let retryMs = 1000;
    let retryTimer = null;
    let openedOnce = false;

    function connect() {
      if (closed) return;
      source = new EventSource(url);

      source.addEventListener("open", () => {
        openedOnce = true;
        retryMs = 1000;
        if (typeof handlers.onOpen === "function") handlers.onOpen();
      });

      source.addEventListener("room", (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (typeof handlers.onSnapshot === "function") handlers.onSnapshot(data);
        } catch (_err) {
          // Ignore malformed event.
        }
      });

      source.addEventListener("closed", () => {
        if (typeof handlers.onClosed === "function") handlers.onClosed();
        close();
      });

      source.addEventListener("error", () => {
        if (!openedOnce && hasLocalBackend()) {
          source.close();
          source = null;
          localSub = window.KOC.LocalBackend.subscribeRoom(code, token, handlers);
          return;
        }
        if (typeof handlers.onError === "function") handlers.onError();
        if (closed) return;
        source.close();
        clearTimeout(retryTimer);
        retryTimer = setTimeout(connect, retryMs);
        retryMs = Math.min(8000, retryMs * 1.5);
      });
    }

    function close() {
      closed = true;
      clearTimeout(retryTimer);
      if (localSub) {
        localSub.close();
        localSub = null;
      }
      if (source) {
        source.close();
        source = null;
      }
    }

    connect();
    return { close };
  }

  window.KOC.Api = {
    getDisplayName,
    setDisplayName,
    saveSession,
    getSession,
    clearSession,
    listGames,
    listRooms,
    createRoom,
    getRoom,
    joinRoom,
    toggleReady,
    addBot,
    removeBot,
    startGame,
    submitAction,
    sendChat,
    rematch,
    resign,
    sendOffer,
    claimFreeChips,
    electNewHost,
    leaveRoom,
    subscribeRoom
  };
})();
