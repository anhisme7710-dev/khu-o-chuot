/* Browser-side room engine for static hosting (GitHub Pages / file://).
 * Uses localStorage + BroadcastChannel so all 15 games work without a Node server
 * (single-player vs 3-level bots, pass-and-play, and multi-tab play in the same browser).
 */
(function () {
  window.KOC = window.KOC || {};

  const STORE_KEY = "koc_static_rooms_v1";
  const CHANNEL_NAME = "koc_static_rooms_v1";
  const STARTING_CHIPS = 1000;
  const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const BOT_NAMES = ["Bot Tí", "Bot Tèo", "Bot Mít", "Bot Béo", "Bot Còi", "Bot Bông"];
  const CLOCK_PRESETS = {
    unlimited: null,
    "5+0": { initialMs: 5 * 60 * 1000, incrementMs: 0 },
    "10+0": { initialMs: 10 * 60 * 1000, incrementMs: 0 },
    "10+5": { initialMs: 10 * 60 * 1000, incrementMs: 5000 }
  };

  let channel = null;
  try {
    if (typeof BroadcastChannel === "function") {
      channel = new BroadcastChannel(CHANNEL_NAME);
    }
  } catch (_e) {}

  const localSubscribers = new Map();
  const botTimers = new Map();

  function randHex(len) {
    const arr = new Uint8Array(len);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < len; i += 1) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  function makeId(prefix) {
    return `${prefix}_${randHex(5)}`;
  }

  function makeCode(existing) {
    for (let i = 0; i < 40; i += 1) {
      let c = "";
      for (let j = 0; j < 5; j += 1) {
        c += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!existing[c]) return c;
    }
    return `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  function loadStore() {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_e) {
      return {};
    }
  }

  function saveStore(store) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (_e) {}
  }

  function clone(val) {
    return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
  }

  function stripPrivate(val) {
    if (val === null || typeof val !== "object") return val;
    if (Array.isArray(val)) return val.map(stripPrivate);
    const out = {};
    for (const k of Object.keys(val)) {
      if (k.startsWith("_")) continue;
      out[k] = stripPrivate(val[k]);
    }
    return out;
  }

  function getMod(slug) {
    const gm = window.KOC && window.KOC.GameModules;
    if (gm && gm[slug] && gm[slug].rules) return gm[slug];
    return null;
  }

  function getMeta(slug) {
    const mod = getMod(slug);
    if (mod && mod.meta) return mod.meta;
    if (window.KOC && typeof window.KOC.getGameBySlug === "function") {
      return window.KOC.getGameBySlug(slug);
    }
    return null;
  }

  function getCurrentPlayerId(state, players) {
    if (!state || typeof state !== "object") return null;
    if (typeof state.currentPlayerId === "string") return state.currentPlayerId;
    if (typeof state.turnPlayerId === "string") return state.turnPlayerId;
    if (typeof state.currentPlayer === "string") return state.currentPlayer;
    if (typeof state.currentPlayerIndex === "number") {
      const list = Array.isArray(state.players) ? state.players : players;
      const p = list && list[state.currentPlayerIndex];
      return p ? (typeof p === "string" ? p : p.id) : null;
    }
    if (typeof state.currentTurn === "number") {
      const list = Array.isArray(state.players) ? state.players : players;
      const p = list && list[state.currentTurn];
      return p ? (typeof p === "string" ? p : p.id) : null;
    }
    return null;
  }

  function actionsMatch(candidate, legal) {
    if (!candidate || !legal) return false;
    if (typeof candidate !== "object" || typeof legal !== "object") return candidate === legal;
    for (const key of Object.keys(legal)) {
      if (JSON.stringify(candidate[key]) !== JSON.stringify(legal[key])) return false;
    }
    return true;
  }

  function sanitizeName(name, fallback) {
    return String(name || "").trim().slice(0, 24) || fallback || "Khách hẻm";
  }

  function normalizeCode(code) {
    return String(code || "").trim().toUpperCase();
  }

  function buildRoomView(room, viewerId) {
    const mod = getMod(room.gameSlug);
    const meta = getMeta(room.gameSlug) || { slug: room.gameSlug, name: room.gameSlug };
    const currentId = room.state ? getCurrentPlayerId(room.state, room.players) : null;
    const effectiveViewer =
      room.passAndPlay && viewerId === room.hostId && currentId ? currentId : viewerId;

    let gameView = null;
    let legalActions = [];
    if (room.state && mod && mod.rules) {
      gameView = mod.rules.getPlayerView
        ? mod.rules.getPlayerView(clone(room.state), effectiveViewer)
        : stripPrivate(room.state);
      if (room.status === "playing" && effectiveViewer) {
        legalActions = mod.rules.getLegalActions(room.state, effectiveViewer) || [];
      }
    }

    let initialView = null;
    if (room.initialState && mod && mod.rules) {
      initialView = mod.rules.getPlayerView
        ? mod.rules.getPlayerView(clone(room.initialState), effectiveViewer)
        : stripPrivate(room.initialState);
    }

    const moveHistory = (room.history || []).map((entry, idx) => ({
      ply: idx + 1,
      playerId: entry.playerId,
      notation: entry.notation || "",
      action: entry.action || null,
      viewState:
        entry.stateSnapshot && mod && mod.rules && mod.rules.getPlayerView
          ? mod.rules.getPlayerView(clone(entry.stateSnapshot), effectiveViewer)
          : stripPrivate(entry.stateSnapshot)
    }));

    return {
      code: room.code,
      gameSlug: room.gameSlug,
      gameName: meta.name || room.gameSlug,
      hostId: room.hostId,
      status: room.status,
      config: clone(room.config || {}),
      bet: room.bet || 0,
      pot: room.pot || 0,
      turnSeconds: room.turnSeconds || 30,
      clockPreset: room.clockPreset || "unlimited",
      clocks: room.clocks ? clone(room.clocks) : null,
      maxPlayers: room.maxPlayers || 4,
      locked: Boolean(room.password),
      passAndPlay: Boolean(room.passAndPlay),
      passAndPlayTurnPlayerId: room.passAndPlay ? currentId : null,
      roundNumber: room.roundNumber || 1,
      stateVersion: room.stateVersion || 0,
      turnCount: room.turnCount || 0,
      turnDeadline: room.turnDeadline || null,
      currentPlayerId: currentId,
      pendingDraw: room.pendingDraw ? clone(room.pendingDraw) : null,
      pendingUndo: room.pendingUndo ? clone(room.pendingUndo) : null,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === room.hostId,
        isBot: Boolean(p.isBot),
        tempBot: Boolean(p.tempBot),
        botLevel: p.botLevel || null,
        ready: Boolean(p.ready),
        chips: typeof p.chips === "number" ? p.chips : STARTING_CHIPS,
        connected: true
      })),
      playersCount: room.players.length,
      spectatorsCount: (room.spectators || []).length,
      chat: clone(room.chat || []),
      result: room.result ? clone(room.result) : null,
      gameView,
      legalActions,
      initialView,
      moveHistory,
      viewerId: viewerId || null,
      viewerRole: viewerId && room.players.some((p) => p.id === viewerId) ? "player" : "spectator",
      isLocalMode: true
    };
  }

  function resolveByToken(room, token) {
    if (!token) return null;
    const p = room.players.find((x) => x.token === token);
    if (p) return { kind: "player", actor: p };
    const s = (room.spectators || []).find((x) => x.token === token);
    if (s) return { kind: "spectator", actor: s };
    return null;
  }

  function notifyCode(code) {
    const c = normalizeCode(code);
    const store = loadStore();
    const room = store[c];
    const subs = localSubscribers.get(c);
    if (subs) {
      for (const sub of subs) {
        if (!room) {
          if (sub.handlers.onClosed) sub.handlers.onClosed();
        } else {
          const found = resolveByToken(room, sub.token);
          const vid = found ? found.actor.id : null;
          if (sub.handlers.onSnapshot) sub.handlers.onSnapshot(buildRoomView(room, vid));
        }
      }
    }
    if (channel) {
      try { channel.postMessage({ code: c, ts: Date.now() }); } catch (_e) {}
    }
  }

  if (channel) {
    channel.addEventListener("message", (ev) => {
      const code = ev && ev.data && ev.data.code;
      if (!code) return;
      const store = loadStore();
      const room = store[normalizeCode(code)];
      const subs = localSubscribers.get(normalizeCode(code));
      if (!subs || !room) return;
      for (const sub of subs) {
        const found = resolveByToken(room, sub.token);
        if (sub.handlers.onSnapshot) {
          sub.handlers.onSnapshot(buildRoomView(room, found ? found.actor.id : null));
        }
      }
    });
  }

  window.addEventListener("storage", (ev) => {
    if (ev.key !== STORE_KEY) return;
    const store = loadStore();
    for (const [code, subs] of localSubscribers.entries()) {
      const room = store[code];
      if (!room) continue;
      for (const sub of subs) {
        const found = resolveByToken(room, sub.token);
        if (sub.handlers.onSnapshot) {
          sub.handlers.onSnapshot(buildRoomView(room, found ? found.actor.id : null));
        }
      }
    }
  });

  function settleChips(room, result, meta) {
    if (room.settled) return;
    room.settled = true;
    const usesCustom = Boolean(meta && meta.usesCustomChips);
    if (usesCustom && result && result.chipDeltas) {
      const chipsHelper = window.KOC && window.KOC.CardChips;
      const balances = {};
      for (const p of room.players) balances[p.id] = p.chips;
      if (chipsHelper && typeof chipsHelper.settleZeroSum === "function") {
        const settled = chipsHelper.settleZeroSum(balances, result.chipDeltas);
        for (const p of room.players) p.chips = settled.balances[p.id];
      } else {
        for (const p of room.players) {
          p.chips = Math.max(0, p.chips + (Number(result.chipDeltas[p.id]) || 0));
        }
      }
      return;
    }
    if (!room.pot || room.pot <= 0) return;
    const winners =
      result && Array.isArray(result.winners) && result.winners.length > 0
        ? result.winners
        : result && result.winnerId
          ? [result.winnerId]
          : [];
    if (result && result.isDraw || winners.length === 0) {
      for (const p of room.players) p.chips += room.bet;
      return;
    }
    const wp = room.players.filter((p) => winners.includes(p.id));
    if (wp.length === 0) {
      for (const p of room.players) p.chips += room.bet;
      return;
    }
    const share = Math.floor(room.pot / wp.length);
    const rem = room.pot - share * wp.length;
    wp.forEach((p, idx) => { p.chips += share + (idx < rem ? 1 : 0); });
  }

  function finishRoom(room, result, meta) {
    clearBotTimer(room.code);
    room.status = "finished";
    room.result = result || { winnerId: null, winners: [], isDraw: true, reason: "Kết thúc", rankings: [] };
    room.turnDeadline = null;
    settleChips(room, room.result, meta);
  }

  function clearBotTimer(code) {
    const t = botTimers.get(code);
    if (t) {
      clearTimeout(t);
      botTimers.delete(code);
    }
  }

  function scheduleBot(code) {
    clearBotTimer(code);
    const store = loadStore();
    const room = store[code];
    if (!room || room.status !== "playing" || !room.state) return;
    const curId = getCurrentPlayerId(room.state, room.players);
    const cur = room.players.find((p) => p.id === curId);
    if (!cur || !cur.isBot) return;
    const mod = getMod(room.gameSlug);
    const delay =
      mod && mod.bot && typeof mod.bot.getBotDelayMs === "function"
        ? Math.min(900, mod.bot.getBotDelayMs(cur.botLevel || "medium"))
        : 380;
    const timer = setTimeout(() => {
      botTimers.delete(code);
      try { runBotStep(code); } catch (_e) {}
    }, delay);
    botTimers.set(code, timer);
  }

  function applyAuthAction(room, actorId, rawAction) {
    const mod = getMod(room.gameSlug);
    if (!mod || !mod.rules) throw new Error("Game này chưa tải xong trên trình duyệt.");
    const meta = getMeta(room.gameSlug);
    const curId = getCurrentPlayerId(room.state, room.players);
    if (curId && curId !== actorId) throw new Error("Chưa tới lượt của bạn.");

    const action = rawAction && typeof rawAction === "object"
      ? Object.assign({ playerId: actorId }, rawAction)
      : rawAction;
    const legal = mod.rules.getLegalActions(room.state, actorId) || [];
    if (!legal.some((l) => actionsMatch(action, l))) {
      throw new Error("Nước đi không hợp lệ.");
    }

    const now = Date.now();
    const preset = CLOCK_PRESETS[room.clockPreset];
    if (preset && room.clocks && typeof room.clocks[actorId] === "number" && room.lastClockTickAt) {
      const elapsed = Math.max(0, now - room.lastClockTickAt);
      room.clocks[actorId] = Math.max(0, room.clocks[actorId] - elapsed) + preset.incrementMs;
    }

    const notation = mod.rules.formatMove ? (mod.rules.formatMove(room.state, action) || "") : "";
    const nextState = mod.rules.applyAction(room.state, action, Math.random);
    room.state = nextState;
    room.stateVersion = (room.stateVersion || 0) + 1;
    room.turnCount = (room.turnCount || 0) + 1;
    room.pendingDraw = null;
    room.pendingUndo = null;
    room.history = room.history || [];
    room.history.push({ playerId: actorId, action: clone(action), notation, stateSnapshot: clone(nextState) });

    if (mod.rules.isGameOver(room.state)) {
      finishRoom(room, mod.rules.getResult(room.state), meta);
    } else {
      room.lastClockTickAt = now;
      const nextId = getCurrentPlayerId(room.state, room.players);
      if (preset && room.clocks && nextId && typeof room.clocks[nextId] === "number") {
        room.turnDeadline = now + room.clocks[nextId];
      } else {
        room.turnDeadline = now + (room.turnSeconds || 30) * 1000;
      }
    }
  }

  function runBotStep(code) {
    const store = loadStore();
    const room = store[code];
    if (!room || room.status !== "playing" || !room.state) return;
    const mod = getMod(room.gameSlug);
    if (!mod || !mod.rules) return;
    const curId = getCurrentPlayerId(room.state, room.players);
    const cur = room.players.find((p) => p.id === curId);
    if (!cur || !cur.isBot) return;

    const view = mod.rules.getPlayerView ? mod.rules.getPlayerView(clone(room.state), cur.id) : clone(room.state);
    let action = null;
    if (mod.bot && typeof mod.bot.chooseAction === "function") {
      action = mod.bot.chooseAction(view, cur.id, cur.botLevel || "medium", Math.random);
    }
    if (!action) {
      const legal = mod.rules.getLegalActions(room.state, cur.id) || [];
      action = legal[0] || null;
    }
    if (!action) return;

    applyAuthAction(room, cur.id, action);
    saveStore(store);
    notifyCode(code);
    if (room.status === "playing") scheduleBot(code);
  }

  function beginRound(room) {
    const mod = getMod(room.gameSlug);
    const meta = getMeta(room.gameSlug);
    if (!mod || !mod.rules) throw new Error("Game này chưa hỗ trợ chơi trực tiếp trên trình duyệt.");
    if (room.players.length < (meta.minPlayers || 2)) {
      throw new Error(`Cần ít nhất ${meta.minPlayers || 2} người để bắt đầu.`);
    }

    const usesCustom = Boolean(meta && meta.usesCustomChips);
    if (!usesCustom && room.bet > 0) {
      const broke = room.players.find((p) => p.chips < room.bet);
      if (broke) throw new Error(`${broke.name} không đủ ${room.bet} xu ảo.`);
      for (const p of room.players) p.chips -= room.bet;
      room.pot = room.bet * room.players.length;
    } else {
      room.pot = 0;
    }
    room.settled = false;
    room.config = Object.assign({}, room.config || {}, { roundNumber: room.roundNumber || 1 });
    const rulePlayers = room.players.map((p) => ({
      id: p.id, name: p.name, isBot: Boolean(p.isBot), botLevel: p.botLevel || "medium", chips: p.chips
    }));
    room.state = mod.rules.createState(room.config, rulePlayers);
    room.initialState = clone(room.state);
    room.history = [];
    room.stateVersion = (room.stateVersion || 0) + 1;
    room.status = "playing";
    room.result = null;
    room.pendingDraw = null;
    room.pendingUndo = null;
    room.turnCount = 0;

    const now = Date.now();
    const preset = CLOCK_PRESETS[room.clockPreset];
    if (preset) {
      room.clocks = {};
      for (const p of room.players) room.clocks[p.id] = preset.initialMs;
      room.lastClockTickAt = now;
      room.turnDeadline = now + preset.initialMs;
    } else {
      room.clocks = null;
      room.turnDeadline = now + (room.turnSeconds || 30) * 1000;
    }

    if (mod.rules.isGameOver(room.state)) {
      finishRoom(room, mod.rules.getResult(room.state), meta);
    }
  }

  const LocalBackend = {
    async listGames() {
      const games = (window.KOC && window.KOC.GAMES) || [];
      return { games: games.filter((g) => g.playable && !g.hidden) };
    },

    async listRooms(gameSlug) {
      const store = loadStore();
      const rooms = Object.values(store)
        .filter((r) => !gameSlug || r.gameSlug === gameSlug)
        .filter((r) => r.status === "waiting" || r.status === "playing")
        .map((r) => ({
          code: r.code,
          gameSlug: r.gameSlug,
          gameName: r.gameName,
          host: (r.players.find((p) => p.id === r.hostId) || {}).name || "Chủ phòng",
          playersCount: r.players.length,
          maxPlayers: r.maxPlayers,
          hasBot: r.players.some((p) => p.isBot),
          locked: Boolean(r.password),
          status: r.status
        }));
      return { rooms };
    },

    async createRoom(payload = {}) {
      const slug = payload.gameSlug || "co-caro";
      const meta = getMeta(slug) || { slug, name: slug, minPlayers: 2, maxPlayers: 4 };
      const store = loadStore();
      const code = makeCode(store);
      const hostId = makeId("p");
      const playerToken = randHex(16);
      const hostName = sanitizeName(payload.hostName || payload.name, "Chủ hẻm");
      const maxPlayers = Math.max(meta.minPlayers || 2, Math.min(meta.maxPlayers || 6, Number(payload.maxPlayers) || meta.maxPlayers || 2));
      const clockPreset = CLOCK_PRESETS[payload.clockPreset] !== undefined ? payload.clockPreset : "unlimited";

      const room = {
        code,
        gameSlug: slug,
        gameName: meta.name || slug,
        hostId,
        status: "waiting",
        config: clone(payload.config || {}),
        bet: Math.max(0, Number(payload.bet) || 0),
        pot: 0,
        turnSeconds: Math.max(10, Math.min(120, Number(payload.turnSeconds) || 30)),
        clockPreset,
        clocks: null,
        maxPlayers,
        password: payload.password ? String(payload.password) : "",
        passAndPlay: Boolean(payload.passAndPlay),
        roundNumber: 1,
        stateVersion: 0,
        turnCount: 0,
        players: [{
          id: hostId, token: playerToken, name: hostName, isBot: false, tempBot: false,
          ready: true, chips: STARTING_CHIPS, refillsToday: 0, refillDate: ""
        }],
        spectators: [],
        chat: [],
        state: null,
        initialState: null,
        history: [],
        result: null
      };
      store[code] = room;
      saveStore(store);
      return { code, playerId: hostId, playerToken, role: "player", room: buildRoomView(room, hostId) };
    },

    async getRoom(code, token) {
      const store = loadStore();
      const room = store[normalizeCode(code)];
      if (!room) throw new Error("Không tìm thấy phòng.");
      const found = resolveByToken(room, token);
      return { room: buildRoomView(room, found ? found.actor.id : null) };
    },

    async joinRoom(code, payload = {}) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      if (payload.playerToken) {
        const found = resolveByToken(room, payload.playerToken);
        if (found) {
          return {
            code: c, playerId: found.actor.id, playerToken: found.actor.token,
            role: found.kind, room: buildRoomView(room, found.actor.id)
          };
        }
      }
      if (payload.role === "spectator") {
        const sid = makeId("s");
        const stoken = randHex(16);
        room.spectators.push({ id: sid, token: stoken, name: sanitizeName(payload.name, "Khán giả") });
        saveStore(store);
        notifyCode(c);
        return { code: c, playerId: sid, playerToken: stoken, role: "spectator", room: buildRoomView(room, sid) };
      }
      if (room.password && String(payload.password || "") !== room.password) {
        throw new Error("Mật khẩu phòng không đúng.");
      }
      if (room.status !== "waiting") throw new Error("Ván đã bắt đầu, bạn có thể vào xem (Khán giả).");
      if (room.players.length >= room.maxPlayers) throw new Error("Phòng đã đủ người.");

      const pid = makeId("p");
      const ptoken = randHex(16);
      room.players.push({
        id: pid, token: ptoken, name: sanitizeName(payload.name, `Người chơi ${room.players.length + 1}`),
        isBot: false, tempBot: false, ready: true, chips: STARTING_CHIPS, refillsToday: 0, refillDate: ""
      });
      saveStore(store);
      notifyCode(c);
      return { code: c, playerId: pid, playerToken: ptoken, role: "player", room: buildRoomView(room, pid) };
    },

    async toggleReady(code, token, ready) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền.");
      found.actor.ready = typeof ready === "boolean" ? ready : !found.actor.ready;
      saveStore(store);
      notifyCode(c);
      return { room: buildRoomView(room, found.actor.id) };
    },

    async addBot(code, token, opts = {}) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      if (room.players.length >= room.maxPlayers) throw new Error("Phòng đã đủ người.");
      const level = ["easy", "medium", "hard"].includes(opts.level) ? opts.level : "medium";
      const used = new Set(room.players.map((p) => p.name));
      const base = BOT_NAMES.find((n) => !used.has(n)) || `Bot ${room.players.length + 1}`;
      const botId = makeId("bot");
      room.players.push({
        id: botId, token: randHex(8), name: opts.name || base,
        isBot: true, tempBot: false, botLevel: level, ready: true, chips: STARTING_CHIPS
      });
      saveStore(store);
      notifyCode(c);
      const found = resolveByToken(room, token);
      return { botId, room: buildRoomView(room, found ? found.actor.id : null) };
    },

    async removeBot(code, token, botId) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      room.players = room.players.filter((p) => !(p.id === botId && p.isBot));
      saveStore(store);
      notifyCode(c);
      const found = resolveByToken(room, token);
      return { room: buildRoomView(room, found ? found.actor.id : null) };
    },

    async startGame(code, token) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền bắt đầu.");
      beginRound(room);
      saveStore(store);
      notifyCode(c);
      scheduleBot(c);
      return { room: buildRoomView(room, found.actor.id) };
    },

    async submitAction(code, token, action) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room || room.status !== "playing") throw new Error("Ván chơi chưa bắt đầu hoặc đã kết thúc.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền thực hiện nước đi.");
      const curId = getCurrentPlayerId(room.state, room.players);
      const effectiveId = room.passAndPlay && found.actor.id === room.hostId && curId ? curId : found.actor.id;
      applyAuthAction(room, effectiveId, action);
      saveStore(store);
      notifyCode(c);
      if (room.status === "playing") scheduleBot(c);
      return { room: buildRoomView(room, found.actor.id) };
    },

    async sendChat(code, token, text) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      const found = resolveByToken(room, token);
      const cleaned = String(text || "").trim().slice(0, 140);
      if (!cleaned) return { room: buildRoomView(room, found ? found.actor.id : null) };
      room.chat = room.chat || [];
      room.chat.push({
        id: makeId("m"),
        senderId: found ? found.actor.id : null,
        senderName: found ? found.actor.name : "Khách",
        text: cleaned,
        ts: Date.now()
      });
      if (room.chat.length > 50) room.chat = room.chat.slice(-50);
      saveStore(store);
      notifyCode(c);
      return { room: buildRoomView(room, found ? found.actor.id : null) };
    },

    async rematch(code, token) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền.");
      room.roundNumber = (room.roundNumber || 1) + 1;
      beginRound(room);
      saveStore(store);
      notifyCode(c);
      scheduleBot(c);
      return { room: buildRoomView(room, found.actor.id) };
    },

    async resign(code, token) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room || room.status !== "playing") throw new Error("Ván chơi chưa bắt đầu hoặc đã kết thúc.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền.");
      const curId = getCurrentPlayerId(room.state, room.players);
      const loserId = room.passAndPlay && found.actor.id === room.hostId && curId ? curId : found.actor.id;
      const winners = room.players.filter((p) => p.id !== loserId).map((p) => p.id);
      finishRoom(room, {
        winnerId: winners.length === 1 ? winners[0] : null,
        winners,
        isDraw: winners.length === 0,
        reason: "Đối thủ xin thua",
        rankings: [...winners, loserId]
      }, getMeta(room.gameSlug));
      saveStore(store);
      notifyCode(c);
      return { room: buildRoomView(room, found.actor.id) };
    },

    async sendOffer(code, token, payload = {}) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room || room.status !== "playing") throw new Error("Ván chưa bắt đầu.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền.");
      const type = payload.type;
      const decision = payload.decision || "offer";
      if (type === "draw") {
        if (decision === "offer") {
          const otherHumans = room.players.filter((p) => !p.isBot && p.id !== found.actor.id);
          if (room.passAndPlay || otherHumans.length === 0) {
            finishRoom(room, { winnerId: null, winners: [], isDraw: true, reason: "Hai bên đồng ý hòa", rankings: room.players.map((p) => p.id) }, getMeta(room.gameSlug));
          } else {
            room.pendingDraw = { by: found.actor.id, byName: found.actor.name, ts: Date.now() };
          }
        } else if (decision === "accept") {
          finishRoom(room, { winnerId: null, winners: [], isDraw: true, reason: "Hai bên đồng ý hòa", rankings: room.players.map((p) => p.id) }, getMeta(room.gameSlug));
        } else {
          room.pendingDraw = null;
        }
      } else if (type === "undo") {
        if (decision === "offer" || decision === "accept") {
          const hist = room.history || [];
          let targetIdx = -1;
          for (let i = hist.length - 1; i >= 0; i -= 1) {
            if (hist[i].playerId === found.actor.id || decision === "accept") {
              targetIdx = i;
              break;
            }
          }
          if (targetIdx >= 0) {
            room.history = hist.slice(0, targetIdx);
            room.state = targetIdx === 0 ? clone(room.initialState) : clone(room.history[targetIdx - 1].stateSnapshot);
            room.turnCount = room.history.length;
            room.pendingUndo = null;
          }
        } else {
          room.pendingUndo = null;
        }
      }
      saveStore(store);
      notifyCode(c);
      return { room: buildRoomView(room, found.actor.id) };
    },

    async claimFreeChips(code, token) {
      const c = normalizeCode(code);
      const store = loadStore();
      const room = store[c];
      if (!room) throw new Error("Không tìm thấy phòng.");
      const found = resolveByToken(room, token);
      if (!found || found.kind !== "player") throw new Error("Không có quyền.");
      const today = new Date().toISOString().slice(0, 10);
      if (found.actor.refillDate !== today) {
        found.actor.refillDate = today;
        found.actor.refillsToday = 0;
      }
      if (found.actor.chips >= 200) throw new Error("Chỉ nhận miễn phí khi chip dưới 200.");
      if (found.actor.refillsToday >= 3) throw new Error("Hôm nay bạn đã nhận đủ 3 lần chip miễn phí.");
      found.actor.chips += 1000;
      found.actor.refillsToday += 1;
      saveStore(store);
      notifyCode(c);
      return { added: 1000, room: buildRoomView(room, found.actor.id) };
    },

    async electNewHost(code, token) {
      return this.getRoom(code, token);
    },

    async leaveRoom(code) {
      clearBotTimer(normalizeCode(code));
      return { ok: true };
    },

    subscribeRoom(code, token, handlers = {}) {
      const c = normalizeCode(code);
      const sub = { token, handlers };
      if (!localSubscribers.has(c)) localSubscribers.set(c, new Set());
      localSubscribers.get(c).add(sub);
      setTimeout(() => {
        if (handlers.onOpen) handlers.onOpen();
        const store = loadStore();
        const room = store[c];
        if (room && handlers.onSnapshot) {
          const found = resolveByToken(room, token);
          handlers.onSnapshot(buildRoomView(room, found ? found.actor.id : null));
        }
      }, 20);
      return {
        close() {
          const set = localSubscribers.get(c);
          if (set) set.delete(sub);
        }
      };
    }
  };

  window.KOC.LocalBackend = LocalBackend;
})();
