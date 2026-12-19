(function () {
  const KOC = window.KOC;
  const C = KOC.Components;
  const esc = KOC.escapeHtml;
  const modal = C.Modal();
  const NICK_KEY = "koc_player_name";
  const QUICK_EMOJIS = ["😄", "😂", "🔥", "👏", "😭", "🤝"];

  const state = {
    code: "",
    room: null,
    playerId: null,
    playerToken: null,
    isSpectator: false,
    connStatus: "connecting", // connecting | online | reconnecting
    unsubscribe: null,
    clockTimer: null,
    chatMessages: [],
    error: "",
    needsJoin: false,
    boardKey: "",
    user: (() => {
      try {
        const n = window.localStorage.getItem(NICK_KEY);
        return n ? { name: n } : null;
      } catch (_) {
        return null;
      }
    })()
  };

  function getNickname() {
    return (state.user && state.user.name) ? state.user.name : "Khách Hẻm";
  }

  function saveNickname(name) {
    const clean = String(name || "").trim().slice(0, 24) || "Khách Hẻm";
    state.user = { name: clean };
    try { window.localStorage.setItem(NICK_KEY, clean); } catch (_) {}
  }

  function showToast(msg) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.textContent = msg;
    root.appendChild(el);
    window.setTimeout(() => el.remove(), 3200);
  }

  function getRoomCodeFromLocation() {
    const match = window.location.pathname.match(/\/phong\/([^/]+)\/?/);
    if (match && match[1] && match[1] !== "index.html") {
      return decodeURIComponent(match[1]).toUpperCase();
    }
    const params = new URLSearchParams(window.location.search);
    return (params.get("code") || "").toUpperCase();
  }

  function getRoomGameSlug(room) {
    return (room && (room.gameSlug || room.game)) || "";
  }

  function getGameModule(slug) {
    return (KOC.GameModules && KOC.GameModules[slug]) || null;
  }

  function getMyPlayer(room) {
    if (!room || !Array.isArray(room.players)) return null;
    return room.players.find((p) => p.id === state.playerId) || null;
  }

  function isHost(room) {
    if (!room || !state.playerId) return false;
    return room.hostId === state.playerId;
  }

  function updateConnBadge(status) {
    state.connStatus = status;
    const text = document.getElementById("conn-status-text");
    const badge = document.getElementById("conn-status-badge");
    if (!text || !badge) return;
    if (status === "online" || status === "open" || status === "connected") {
      text.textContent = "Trực tuyến";
      badge.dataset.status = "online";
    } else if (status === "reconnecting" || status === "error" || status === "closed") {
      text.textContent = "Đang nối lại...";
      badge.dataset.status = "reconnecting";
    } else {
      text.textContent = "Đang kết nối";
      badge.dataset.status = "connecting";
    }
  }

  function updateTopBar() {
    const codePill = document.getElementById("room-code-pill");
    const gamePill = document.getElementById("room-game-pill");
    if (codePill) codePill.textContent = state.code ? `#${state.code}` : "#------";
    if (gamePill) {
      const slug = getRoomGameSlug(state.room);
      const game = KOC.getGameBySlug(slug);
      gamePill.textContent = game ? game.name : (slug || "Phòng chơi");
    }
    if (state.room) {
      const g = KOC.getGameBySlug(getRoomGameSlug(state.room));
      document.title = `Phòng #${state.code}${g ? ` · ${g.name}` : ""} — khu ổ chuột`;
    }
  }

  function renderHeaderFooter() {
    const h = document.getElementById("app-header");
    if (h) h.innerHTML = C.Header({ user: state.user, basePath: "/" });
    const f = document.getElementById("app-footer");
    if (f) f.innerHTML = C.Footer();
  }

  function renderMissingCode() {
    const mount = document.getElementById("room-page-mount");
    if (!mount) return;
    mount.innerHTML = `
      <div class="empty-state">
        ${KOC.Illustrations.emptyMouse()}
        <h1 class="empty-state-title">Thiếu mã phòng</h1>
        <p class="empty-state-desc">Vui lòng chọn một phòng ở sảnh hoặc mở đường dẫn có dạng /phong/MÃ-PHÒNG/.</p>
        <a class="btn btn-primary" href="../sanh/">Về sảnh phòng</a>
      </div>
    `;
  }

  function renderError(msg) {
    const mount = document.getElementById("room-page-mount");
    if (!mount) return;
    mount.innerHTML = `
      <div class="empty-state">
        ${KOC.Illustrations.emptyMouse()}
        <h1 class="empty-state-title">Không thể vào phòng #${esc(state.code)}</h1>
        <p class="empty-state-desc">${esc(msg)}</p>
        <div style="display: flex; flex-wrap: wrap; gap: 10px; justify-content: center;">
          <a class="btn btn-primary" href="../sanh/">Về sảnh phòng</a>
          <button type="button" class="btn btn-ghost" id="btn-retry-room">Thử lại</button>
        </div>
      </div>
    `;
  }

  function renderJoinCard(room) {
    const mount = document.getElementById("room-page-mount");
    if (!mount) return;
    const slug = getRoomGameSlug(room);
    const game = KOC.getGameBySlug(slug);
    const locked = Boolean(room && (room.locked || room.hasPassword));
    const players = (room && Array.isArray(room.players)) ? room.players : [];
    const maxP = (room && room.maxPlayers) || 4;
    const isFull = players.length >= maxP;
    const playing = room && room.status === "playing";

    mount.innerHTML = `
      <section class="join-card" style="max-width: 480px; margin: 0 auto; padding: var(--space-6); background: var(--bg-card); border: 3px solid var(--border-ink); border-radius: var(--radius-lg); box-shadow: var(--shadow-card);">
        <div style="margin-bottom: var(--space-4);">
          <span class="tag">${esc(game ? game.name : (slug || "Board game"))}</span>
          <h1 style="font-family: var(--font-display); font-size: var(--text-2xl); color: var(--accent-lamp); margin-top: 8px;">Vào phòng #${esc(state.code)}</h1>
          <p style="font-size: var(--text-sm); color: var(--text-muted); margin-top: 4px;">
            ${room ? `${players.length}/${maxP} người • ${playing ? "Đang chơi" : "Đang chờ"}` : "Nhập biệt danh để tham gia bàn chơi hoặc ngồi xem."}
          </p>
        </div>

        <form id="room-join-form" novalidate>
          <div class="field">
            <label for="rj-name">Biệt danh của bạn</label>
            <input id="rj-name" name="name" type="text" maxlength="24" value="${esc(getNickname())}" placeholder="Ví dụ: Tư Xúc Xắc" required />
          </div>
          ${locked ? `
            <div class="field">
              <label for="rj-password">Mật khẩu phòng</label>
              <input id="rj-password" name="password" type="password" placeholder="Nhập mật khẩu" required />
            </div>
          ` : ""}
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: var(--space-2); margin-top: var(--space-4);">
            <button type="submit" class="btn btn-primary" data-join-mode="play" ${(isFull || playing) ? "disabled" : ""}>
              ${playing ? "Đang chơi" : (isFull ? "Phòng đầy" : "Vào chơi")}
            </button>
            <button type="submit" class="btn btn-ghost" data-join-mode="spectate">
              Vào xem (Khán giả)
            </button>
          </div>
        </form>
      </section>
    `;
  }

  function formatOptionSummary(room) {
    if (!room) return "";
    const parts = [];
    if (room.bet > 0) parts.push(`Cược: ${room.bet} xu ảo`);
    else parts.push("Chơi vui (0 xu)");
    if (room.turnSeconds > 0) parts.push(`Đồng hồ lượt: ${room.turnSeconds}s`);
    if (room.clockPreset && room.clockPreset !== "unlimited") parts.push(`Đồng hồ cờ: ${room.clockPreset}`);
    if (room.passAndPlay) parts.push("Chế độ: Chung máy");
    if (room.locked || room.hasPassword) parts.push("Có mật khẩu");
    const opts = room.options || room.config || {};
    if (typeof opts.blockTwoEnds === "boolean") {
      parts.push(opts.blockTwoEnds ? "Chặn 2 đầu: Bật" : "Chặn 2 đầu: Tắt");
    }
    if (typeof opts.exactFinish === "boolean") {
      parts.push(opts.exactFinish ? "Đúng số ô về đích: Bật" : "Đúng số ô về đích: Tắt");
    }
    if (opts.exitDice) {
      parts.push(opts.exitDice === "6-only" || opts.exitDice === "6only" ? "Xuất chuồng: Chỉ ra 6" : "Xuất chuồng: 1 hoặc 6");
    }
    if (opts.dealerMode) {
      parts.push(opts.dealerMode === "fixed" ? "Cái: Cố định" : "Cái: Xoay vòng");
    }
    if (opts.mode && getRoomGameSlug(room) === "ba-cao") {
      parts.push(opts.mode === "chicken" ? "Chế độ: Chơi gà" : "Chế độ: Có cái");
    }
    if (typeof opts.eatQuanAnytime === "boolean") {
      parts.push(opts.eatQuanAnytime ? "Ăn quan mọi lúc: Bật" : "Ăn quan mọi lúc: Tắt");
    }
    if (typeof opts.allowUKhan === "boolean") {
      parts.push(opts.allowUKhan ? "Ù khan: Bật" : "Ù khan: Tắt");
    }
    if (typeof opts.enableDen3Cay === "boolean") {
      parts.push(opts.enableDen3Cay ? "Đền 3 cây: Bật" : "Đền 3 cây: Tắt");
    }
    if (opts.startingCash) {
      parts.push(`Vốn: ${opts.startingCash} xu`);
    }
    if (typeof opts.enableAuction === "boolean") {
      parts.push(opts.enableAuction ? "Đấu giá: Bật" : "Đấu giá: Tắt");
    }
    if (opts.teamMode) {
      parts.push("Tổ đội: 2v2");
    }
    if (opts.timeLimitMinutes > 0) {
      parts.push(`Giới hạn: ${opts.timeLimitMinutes} phút`);
    }
    return parts.map((p) => `<span class="tag">${esc(p)}</span>`).join("");
  }

  function renderChatBox() {
    const msgs = state.chatMessages.slice(-40);
    const listHtml = msgs.length === 0
      ? `<p style="font-size: var(--text-xs); color: var(--text-dim); margin: 0;">Chưa có tin nhắn. Thả emoji khuấy động bàn chơi nào!</p>`
      : msgs.map((m) => `
          <div class="chat-msg">
            <strong style="color: var(--accent-lamp);">${esc(m.sender || m.name || "Người chơi")}:</strong>
            <span>${esc(m.text || m.message || "")}</span>
          </div>
        `).join("");

    return `
      <aside class="chat-panel" aria-label="Chat emoji phòng chơi" style="background: var(--bg-card); border: 2.5px solid var(--border-ink); border-radius: var(--radius-lg); padding: var(--space-4); box-shadow: var(--shadow-card); display: flex; flex-direction: column; gap: var(--space-2);">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <h2 style="font-size: var(--text-sm); font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: var(--accent-lamp);">Trò chuyện</h2>
          <span style="font-size: var(--text-xs); color: var(--text-dim);">${msgs.length} tin</span>
        </div>
        <div id="room-chat-list" style="max-height: 180px; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: var(--space-2); background: var(--bg-input); border: 2px solid var(--border-warm); border-radius: var(--radius-sm);">
          ${listHtml}
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;" role="group" aria-label="Gửi emoji nhanh">
          ${QUICK_EMOJIS.map((em) => `<button type="button" class="btn btn-ghost btn-icon" style="font-size: 1.15rem;" data-send-emoji="${em}" aria-label="Gửi ${em}">${em}</button>`).join("")}
        </div>
        <form id="room-chat-form" style="display: flex; gap: 8px; min-width: 0;">
          <label for="room-chat-input" class="sr-only">Nhập tin nhắn</label>
          <input id="room-chat-input" name="text" type="text" maxlength="160" placeholder="Nhắn nhanh..." style="flex: 1 1 0; min-width: 0; min-height: var(--tap-min); padding: 0 12px; background: var(--bg-input); border: 2px solid var(--border-warm); border-radius: var(--radius-sm); color: var(--text-cream); font-size: var(--text-sm);" />
          <button type="submit" class="btn btn-primary btn-sm">Gửi</button>
        </form>
      </aside>
    `;
  }

  function renderWaitingRoom(room) {
    const mount = document.getElementById("room-page-mount");
    if (!mount) return;
    const slug = getRoomGameSlug(room);
    const game = KOC.getGameBySlug(slug);
    const players = Array.isArray(room.players) ? room.players : [];
    const myPlayer = getMyPlayer(room);
    const host = isHost(room);
    const minP = game ? game.minPlayers : 2;
    const maxP = room.maxPlayers || (game ? game.maxPlayers : 4);
    const canAddBot = host && players.length < maxP;
    const canStart = host && players.length >= minP;

    const playersHtml = players.map((p) => {
      const chips = typeof p.chips === "number" ? p.chips : 1000;
      const isMe = p.id === state.playerId;
      const isBot = Boolean(p.isBot);
      const ready = Boolean(p.ready || isBot || p.id === room.hostId);
      return `
        <li class="player-row" style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: var(--space-3); background: var(--bg-input); border: 2px solid ${isMe ? "var(--accent-lamp)" : "var(--border-warm)"}; border-radius: var(--radius-md);">
          <div style="display: flex; align-items: center; gap: 10px; min-width: 0;">
            <span style="width: 34px; height: 34px; border-radius: 50%; background: var(--bg-elevated); border: 2px solid var(--border-ink); display: inline-flex; align-items: center; justify-content: center; font-weight: 800; color: var(--accent-lamp); flex-shrink: 0;">
              ${esc((p.name || "?").charAt(0).toUpperCase())}
            </span>
            <div style="min-width: 0;">
              <div style="font-weight: 700; font-size: var(--text-sm); display: flex; flex-wrap: wrap; gap: 6px; align-items: center;">
                <span>${esc(p.name || "Người chơi")}${isMe ? " (Bạn)" : ""}</span>
                ${p.id === room.hostId ? '<span class="tag tag-lock">Chủ phòng</span>' : ""}
                ${isBot ? `<span class="tag tag-bot">BOT${p.botLevel ? ` · ${esc(p.botLevel === "easy" ? "Dễ" : p.botLevel === "hard" ? "Khó" : "Vừa")}` : ""}</span>` : ""}
                ${p.tempBot ? '<span class="tag tag-lock">BOT (tạm thay)</span>' : ""}
              </div>
              <div style="font-size: var(--text-xs); color: var(--text-muted); font-family: var(--font-mono);">🪙 ${chips} xu ảo</div>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 8px;">
            <span class="tag" style="${ready ? "border-color: var(--accent-moss); color: #8FE0A9;" : ""}">
              ${ready ? "Sẵn sàng" : "Chưa sẵn sàng"}
            </span>
            ${(host && isBot) ? `<button type="button" class="btn btn-ghost btn-sm" data-remove-bot="${esc(p.id)}" aria-label="Gỡ bot ${esc(p.name)}">Gỡ</button>` : ""}
          </div>
        </li>
      `;
    }).join("");

    mount.innerHTML = `
      <div class="room-layout-grid room-layout-grid--waiting">
        <section style="background: var(--bg-card); border: 2.5px solid var(--border-ink); border-radius: var(--radius-lg); padding: var(--space-5); box-shadow: var(--shadow-card); display: flex; flex-direction: column; gap: var(--space-4);">
          <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;">
            <div>
              <h1 style="font-family: var(--font-display); font-size: var(--text-2xl); color: var(--text-cream);">Phòng chờ ${esc(game ? game.name : slug)}</h1>
              <p style="font-size: var(--text-sm); color: var(--text-muted);">Đang chờ đủ người (${players.length}/${maxP}). Chia sẻ link mời bạn bè vào ngay!</p>
            </div>
          </div>

          ${state.isSpectator ? `<div class="spectate-banner" style="padding: var(--space-3); background: rgba(122, 155, 176, 0.16); border: 2px solid var(--accent-tin); border-radius: var(--radius-md); font-size: var(--text-sm); font-weight: 700;">Bạn đang ở chế độ Khán giả (chỉ xem và trò chuyện).</div>` : ""}

          <div style="display: flex; flex-wrap: wrap; gap: 6px;">${formatOptionSummary(room)}</div>

          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; background: var(--bg-input); border: 1.5px dashed var(--border-warm); border-radius: var(--radius-sm); font-size: var(--text-xs); color: var(--text-muted);">
            <span>🪙 Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.</span>
            ${(!state.isSpectator && myPlayer && (typeof myPlayer.chips === "number" ? myPlayer.chips : 1000) < 200) ? `
              <button type="button" class="btn btn-lamp btn-sm" id="btn-claim-free-chips">Nhận 1.000 chip miễn phí</button>
            ` : ""}
          </div>

          <ul style="list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2);">
            ${playersHtml}
          </ul>

          <div style="display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center;">
            ${(!state.isSpectator && myPlayer && !host) ? `
              <button type="button" class="btn ${myPlayer.ready ? "btn-ghost" : "btn-moss"}" id="btn-toggle-ready">
                ${myPlayer.ready ? "Hủy sẵn sàng" : "Sẵn sàng"}
              </button>
            ` : ""}
            ${canAddBot ? `
              <select id="add-bot-level" aria-label="Chọn độ khó bot" style="min-height: var(--tap-min); padding: 0 12px; background: var(--bg-input); border: 2px solid var(--border-warm); border-radius: var(--radius-md); color: var(--text-cream); font-size: var(--text-sm); font-weight: 700;">
                <option value="easy">Bot: Dễ</option>
                <option value="medium" selected>Bot: Vừa</option>
                <option value="hard">Bot: Khó</option>
              </select>
              <button type="button" class="btn btn-lamp" id="btn-add-bot">+ Thêm bot</button>
            ` : ""}
            ${host ? `
              <button type="button" class="btn btn-primary" id="btn-start-game" ${canStart ? "" : "disabled"}>
                Bắt đầu ván
              </button>
            ` : ""}
            <button type="button" class="btn btn-ghost" id="btn-leave-room">Rời phòng</button>
          </div>
        </section>

        ${renderChatBox()}
      </div>
    `;
  }

  function getTurnPlayer(room) {
    if (!room || !Array.isArray(room.players)) return null;
    const view = room.gameView || {};
    const turnId = room.turnPlayerId || view.currentPlayerId || view.turnPlayerId || null;
    if (turnId) return room.players.find((p) => p.id === turnId) || null;
    if (typeof view.currentPlayerIndex === "number") return room.players[view.currentPlayerIndex] || null;
    return null;
  }

  function formatRemainingSeconds(deadline) {
    if (!deadline) return "";
    const ms = (typeof deadline === "number" ? deadline : Date.parse(deadline)) - Date.now();
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return `${sec}s`;
  }

  function startTurnClock(deadline) {
    if (state.clockTimer) {
      window.clearInterval(state.clockTimer);
      state.clockTimer = null;
    }
    const el = document.getElementById("turn-clock-value");
    if (!el || !deadline) return;
    const tick = () => {
      const target = document.getElementById("turn-clock-value");
      if (!target) return;
      target.textContent = formatRemainingSeconds(deadline);
    };
    tick();
    state.clockTimer = window.setInterval(tick, 500);
  }

  function renderResultPanel(room) {
    if (!room || room.status !== "finished") return "";
    const view = room.gameView || {};
    const result = room.result || view.result || {};
    const winnerId = result.winnerId || view.winnerId || room.winnerId || null;
    const winner = winnerId ? (room.players || []).find((p) => p.id === winnerId) : null;
    const isDraw = Boolean(result.draw || view.isDraw || (!winnerId && result.reason === "draw"));
    const title = isDraw ? "Ván đấu hòa!" : (winner ? `Chúc mừng ${winner.name} thắng!` : "Ván đấu kết thúc");
    const deltas = result.chipDeltas || room.chipDeltas || {};

    const deltaRows = (room.players || []).map((p) => {
      const d = Number(deltas[p.id] || 0);
      const sign = d > 0 ? "+" : "";
      const color = d > 0 ? "#8FE0A9" : (d < 0 ? "#FF8A8A" : "var(--text-muted)");
      return `
        <div style="display: flex; justify-content: space-between; gap: 12px; font-size: var(--text-sm);">
          <span>${esc(p.name)}</span>
          <strong style="font-family: var(--font-mono); color: ${color};">${sign}${d} xu (còn ${typeof p.chips === "number" ? p.chips : 1000})</strong>
        </div>
      `;
    }).join("");

    return `
      <section class="result-panel" style="padding: var(--space-5); background: var(--bg-elevated); border: 3px solid var(--accent-lamp); border-radius: var(--radius-lg); box-shadow: var(--shadow-card); display: flex; flex-direction: column; gap: var(--space-3);">
        <h2 style="font-family: var(--font-display); font-size: var(--text-xl); color: var(--accent-lamp);">${esc(title)}</h2>
        <div style="display: flex; flex-direction: column; gap: 6px;">${deltaRows}</div>
        <div style="display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: 4px;">
          ${!state.isSpectator ? `<button type="button" class="btn btn-primary" id="btn-rematch">Chơi lại (Rematch)</button>` : ""}
          <a class="btn btn-ghost" href="../sanh/">Về sảnh</a>
        </div>
      </section>
    `;
  }

  function renderPlayingRoom(room) {
    const mount = document.getElementById("room-page-mount");
    if (!mount) return;
    const slug = getRoomGameSlug(room);
    const mod = getGameModule(slug);
    const players = Array.isArray(room.players) ? room.players : [];
    const turnPlayer = getTurnPlayer(room);
    const isMyTurn = Boolean(turnPlayer && (turnPlayer.id === state.playerId || room.passAndPlay));
    const deadline = room.turnDeadline || (room.gameView && room.gameView.turnDeadline) || null;

    const chipsStrip = players.map((p) => {
      const isTurn = turnPlayer && turnPlayer.id === p.id && room.status === "playing";
      return `
        <div class="player-chip-pill" style="display: inline-flex; align-items: center; gap: 8px; padding: 8px 12px; background: var(--bg-input); border: 2px solid ${isTurn ? "var(--accent-lamp)" : "var(--border-warm)"}; border-radius: var(--radius-pill); font-size: var(--text-sm);">
          <strong style="color: ${isTurn ? "var(--accent-lamp)" : "var(--text-cream)"};">${esc(p.name)}</strong>
          ${p.isBot ? '<span class="tag tag-bot" style="padding: 1px 6px;">BOT</span>' : ""}
          ${p.tempBot ? '<span class="tag tag-lock" style="padding: 1px 6px;">BOT (tạm thay)</span>' : ""}
          <span style="font-family: var(--font-mono); font-size: var(--text-xs); color: var(--text-muted);">🪙 ${typeof p.chips === "number" ? p.chips : 1000}</span>
        </div>
      `;
    }).join("");

    mount.innerHTML = `
      <div class="room-layout-grid room-layout-grid--playing">
        <div style="display: flex; flex-direction: column; gap: var(--space-3); min-width: 0;">
          ${state.isSpectator ? `<div style="padding: var(--space-3); background: rgba(122, 155, 176, 0.16); border: 2px solid var(--accent-tin); border-radius: var(--radius-md); font-size: var(--text-sm); font-weight: 700;">Bạn đang xem trận đấu (Chế độ Khán giả).</div>` : ""}
          ${(room.passAndPlay && room.status === "playing" && turnPlayer) ? `<div style="padding: var(--space-3); background: rgba(245, 197, 66, 0.14); border: 2px solid var(--accent-lamp); border-radius: var(--radius-md); font-size: var(--text-sm); font-weight: 800; color: var(--accent-lamp);">Chơi chung máy — Đến lượt của: ${esc(turnPlayer.name)}</div>` : ""}

          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); padding: var(--space-3) var(--space-4); background: var(--bg-card); border: 2.5px solid var(--border-ink); border-radius: var(--radius-md); box-shadow: var(--shadow-sticker-sm);">
            <div style="font-weight: 800; font-size: var(--text-sm); color: ${isMyTurn ? "var(--accent-lamp)" : "var(--text-cream)"};">
              ${room.status === "finished"
                ? "Ván đấu đã kết thúc"
                : (turnPlayer ? (isMyTurn && !room.passAndPlay ? "Đến lượt của bạn!" : `Lượt của: ${esc(turnPlayer.name)}`) : "Đang diễn ra")}
            </div>
            ${(deadline && room.status === "playing") ? `<span class="tag tag-lock" style="font-family: var(--font-mono);">⏱ <span id="turn-clock-value">${formatRemainingSeconds(deadline)}</span></span>` : ""}
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 8px;" aria-label="Danh sách người chơi và xu ảo">${chipsStrip}</div>

          ${renderResultPanel(room)}

          <div id="game-board-mount" style="background: var(--bg-card); border: 2.5px solid var(--border-ink); border-radius: var(--radius-lg); padding: var(--space-4); box-shadow: var(--shadow-card); min-height: 240px; overflow-x: auto;"></div>
        </div>

        <div style="display: flex; flex-direction: column; gap: var(--space-3); min-width: 0;">
          ${renderChatBox()}
          <div style="display: flex; flex-wrap: wrap; gap: 8px;">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-leave-room">Rời phòng</button>
            <a class="btn btn-ghost btn-sm" href="../sanh/">Về sảnh</a>
          </div>
        </div>
      </div>
    `;

    startTurnClock(deadline);

    const boardEl = document.getElementById("game-board-mount");
    if (!boardEl) return;

    if (mod && mod.ui && typeof mod.ui.render === "function") {
      try {
        mod.ui.render(boardEl, room.gameView || {}, {
          playerId: state.playerId,
          isSpectator: state.isSpectator,
          legalActions: room.legalActions || [],
          onAction: handleGameAction,
          gameMeta: mod.meta || null,
          status: room.status,
          passAndPlay: Boolean(room.passAndPlay),
          isPassAndPlay: Boolean(room.passAndPlay),
          passAndPlayTurnPlayerId: room.passAndPlayTurnPlayerId || (room.passAndPlay ? (room.currentPlayerId || null) : null),
          players: room.players || [],
          currentPlayerId: room.currentPlayerId || null,
          turnDeadline: room.turnDeadline || null,
          result: room.result || null,
          clockPreset: room.clockPreset || "unlimited",
          clocks: room.clocks || null,
          pendingDraw: room.pendingDraw || null,
          pendingUndo: room.pendingUndo || null,
          moveHistory: Array.isArray(room.moveHistory) ? room.moveHistory : [],
          initialView: room.initialView || null,
          onResign: handleResign,
          onOfferDraw: () => handleOffer("draw", "offer"),
          onRespondDraw: (decision) => handleOffer("draw", decision),
          onOfferUndo: () => handleOffer("undo", "offer"),
          onRespondUndo: (decision) => handleOffer("undo", decision)
        });
      } catch (err) {
        boardEl.innerHTML = `<p style="color: var(--accent-rust); font-size: var(--text-sm);">Không thể hiển thị bàn chơi: ${esc(err.message)}</p>`;
      }
    } else {
      boardEl.innerHTML = `<p style="color: var(--text-muted); font-size: var(--text-sm);">Đang tải giao diện game ${esc(slug)}...</p>`;
    }
  }

  function render() {
    updateTopBar();
    if (!state.code) {
      renderMissingCode();
      return;
    }
    if (state.error && !state.room) {
      renderError(state.error);
      return;
    }
    if (state.needsJoin) {
      renderJoinCard(state.room);
      return;
    }
    if (!state.room) return;
    if (state.room.status === "cancelled") {
      const mount = document.getElementById("room-page-mount");
      if (mount) {
        mount.innerHTML = `
          <div class="empty-state">
            ${KOC.Illustrations.emptyMouse()}
            <h1 class="empty-state-title">Ván bị hủy</h1>
            <p class="empty-state-desc">${esc((state.room.result && state.room.result.reason) || state.room.cancelReason || "Chủ phòng đã ngắt kết nối và không thể khôi phục ván chơi.")}</p>
            <a class="btn btn-primary" href="../sanh/">Về sảnh phòng</a>
          </div>
        `;
      }
      return;
    }
    if (state.room.status === "waiting") {
      renderWaitingRoom(state.room);
    } else {
      renderPlayingRoom(state.room);
    }
  }

  async function handleGameAction(action) {
    if (!state.room || state.isSpectator || !state.playerToken) return;
    try {
      await KOC.Api.submitAction(state.code, state.playerToken, action);
    } catch (err) {
      showToast((err && err.message) ? err.message : "Nước đi không hợp lệ.");
    }
  }

  async function handleResign() {
    if (!state.room || state.isSpectator || !state.playerToken) return;
    if (typeof KOC.Api.resign !== "function") {
      showToast("Chưa hỗ trợ đầu hàng ở phiên bản API hiện tại.");
      return;
    }
    try {
      await KOC.Api.resign(state.code, state.playerToken);
      showToast("Bạn đã xin thua ván này.");
    } catch (err) {
      showToast((err && err.message) ? err.message : "Không thể đầu hàng lúc này.");
    }
  }

  async function handleOffer(type, decision) {
    if (!state.room || state.isSpectator || !state.playerToken) return;
    if (typeof KOC.Api.sendOffer !== "function") {
      showToast("Chưa hỗ trợ đề nghị hòa/đi lại ở phiên bản API hiện tại.");
      return;
    }
    try {
      await KOC.Api.sendOffer(state.code, state.playerToken, { type, decision });
    } catch (err) {
      showToast((err && err.message) ? err.message : "Không thể gửi yêu cầu lúc này.");
    }
  }

  function applyRoomUpdate(payload) {
    const room = (payload && payload.room) ? payload.room : payload;
    if (!room) return;
    state.room = room;
    state.error = "";
    if (Array.isArray(room.chat)) {
      state.chatMessages = room.chat;
    } else if (Array.isArray(room.messages)) {
      state.chatMessages = room.messages;
    }
    if (room.playerId && !state.playerId) state.playerId = room.playerId;
    if (KOC.RealtimeAdapter && typeof KOC.RealtimeAdapter.cacheSnapshot === "function") {
      try { KOC.RealtimeAdapter.cacheSnapshot(state.code, room); } catch (_) {}
    } else if (KOC.RealtimeAdapter && typeof KOC.RealtimeAdapter.saveSnapshot === "function") {
      try { KOC.RealtimeAdapter.saveSnapshot(state.code, room); } catch (_) {}
    }
    render();
  }

  function startSubscription() {
    if (state.unsubscribe && typeof state.unsubscribe.close === "function") {
      try { state.unsubscribe.close(); } catch (_) {}
      state.unsubscribe = null;
    } else if (typeof state.unsubscribe === "function") {
      try { state.unsubscribe(); } catch (_) {}
      state.unsubscribe = null;
    }
    if (!KOC.Api || typeof KOC.Api.subscribeRoom !== "function") return;
    updateConnBadge("connecting");
    state.unsubscribe = KOC.Api.subscribeRoom(
      state.code,
      state.playerToken,
      {
        onOpen() {
          updateConnBadge("online");
        },
        onSnapshot(update) {
          updateConnBadge("online");
          applyRoomUpdate(update);
        },
        onError() {
          updateConnBadge("reconnecting");
        },
        onClosed() {
          updateConnBadge("reconnecting");
        }
      }
    );
  }

  async function loadInitialRoom() {
    state.code = getRoomCodeFromLocation();
    updateTopBar();
    if (!state.code) {
      renderMissingCode();
      return;
    }
    if (!KOC.Api || typeof KOC.Api.getRoom !== "function") {
      state.error = "Chưa tải được API client (/js/api-client.js).";
      render();
      return;
    }

    const saved = typeof KOC.Api.getSession === "function" ? KOC.Api.getSession(state.code) : null;
    if (saved && saved.playerToken) {
      state.playerId = saved.playerId || null;
      state.playerToken = saved.playerToken;
      state.isSpectator = saved.role === "spectator";
    }

    try {
      const res = await KOC.Api.getRoom(state.code, state.playerToken);
      const room = (res && res.room) ? res.room : res;
      if (!room) throw new Error("Không tìm thấy phòng này.");
      state.room = room;
      if (Array.isArray(room.chat)) state.chatMessages = room.chat;
      const inRoom = state.playerId && Array.isArray(room.players) && room.players.some((p) => p.id === state.playerId);
      const spectatorJoined = state.isSpectator && state.playerToken;
      if (inRoom || spectatorJoined) {
        state.needsJoin = false;
        render();
        startSubscription();
      } else {
        state.needsJoin = true;
        render();
      }
    } catch (err) {
      if (saved && saved.playerToken && typeof KOC.Api.clearSession === "function") {
        KOC.Api.clearSession(state.code);
        state.playerId = null;
        state.playerToken = null;
        state.isSpectator = false;
      }
      state.error = (err && err.message) ? err.message : "Phòng không tồn tại hoặc đã đóng.";
      render();
    }
  }

  function bindEvents() {
    document.addEventListener("click", async (event) => {
      const t = event.target;

      if (t.id === "active-modal-backdrop" || t.closest("[data-close-modal]")) {
        modal.close();
        return;
      }

      if (t.closest("[data-open-modal='login']")) {
        modal.open({
          title: "Đặt biệt danh",
          subtitle: "Áp dụng cho các phòng mới bạn tham gia.",
          bodyHtml: `
            <form id="login-form" novalidate>
              <div class="field">
                <label for="login-nickname">Biệt danh</label>
                <input id="login-nickname" name="nickname" type="text" maxlength="24" value="${esc(getNickname())}" />
              </div>
              <div class="modal-actions">
                <button type="button" class="btn btn-ghost" data-close-modal>Đóng</button>
                <button type="submit" class="btn btn-primary">Lưu</button>
              </div>
            </form>
          `
        });
        return;
      }

      if (t.id === "btn-retry-room") {
        state.error = "";
        loadInitialRoom();
        return;
      }

      if (t.id === "btn-copy-invite" || t.closest("#btn-copy-invite")) {
        const url = window.location.href;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
          }
          showToast(`Đã sao chép link mời phòng #${state.code}!`);
        } catch (_) {
          showToast(`Link mời: ${url}`);
        }
        return;
      }

      if (t.id === "btn-toggle-ready") {
        const me = getMyPlayer(state.room);
        if (!me) return;
        try {
          await KOC.Api.toggleReady(state.code, state.playerToken, !me.ready);
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không thể cập nhật trạng thái sẵn sàng.");
        }
        return;
      }

      if (t.id === "btn-add-bot") {
        const sel = document.getElementById("add-bot-level");
        const level = sel ? sel.value : "medium";
        try {
          await KOC.Api.addBot(state.code, state.playerToken, { level });
          showToast("Đã thêm bot vào bàn!");
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không thể thêm bot.");
        }
        return;
      }

      const removeBotBtn = t.closest("[data-remove-bot]");
      if (removeBotBtn) {
        try {
          await KOC.Api.removeBot(state.code, state.playerToken, removeBotBtn.dataset.removeBot);
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không thể gỡ bot.");
        }
        return;
      }

      if (t.id === "btn-start-game") {
        try {
          await KOC.Api.startGame(state.code, state.playerToken);
        } catch (err) {
          showToast((err && err.message) ? err.message : "Chưa thể bắt đầu ván đấu.");
        }
        return;
      }

      if (t.id === "btn-rematch") {
        try {
          await KOC.Api.rematch(state.code, state.playerToken);
          showToast("Bắt đầu ván mới!");
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không thể tạo ván mới.");
        }
        return;
      }

      if (t.id === "btn-claim-free-chips") {
        if (!KOC.Api || typeof KOC.Api.claimFreeChips !== "function") {
          showToast("Chưa hỗ trợ nhận chip miễn phí ở phiên bản API hiện tại.");
          return;
        }
        try {
          await KOC.Api.claimFreeChips(state.code, state.playerToken);
          showToast("Đã nhận +1.000 chip ảo miễn phí!");
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không thể nhận chip lúc này.");
        }
        return;
      }

      if (t.id === "btn-leave-room") {
        try {
          if (state.playerToken && typeof KOC.Api.leaveRoom === "function") {
            await KOC.Api.leaveRoom(state.code, state.playerToken);
          }
        } catch (_) {}
        if (typeof KOC.Api.clearSession === "function") KOC.Api.clearSession(state.code);
        window.location.href = "../sanh/";
        return;
      }

      const emojiBtn = t.closest("[data-send-emoji]");
      if (emojiBtn && state.playerToken && typeof KOC.Api.sendChat === "function") {
        try {
          await KOC.Api.sendChat(state.code, state.playerToken, emojiBtn.dataset.sendEmoji);
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không gửi được emoji.");
        }
      }
    });

    document.addEventListener("submit", async (event) => {
      const form = event.target;

      if (form.id === "login-form") {
        event.preventDefault();
        saveNickname(form.nickname.value);
        modal.close();
        renderHeaderFooter();
        showToast(`Đã lưu biệt danh: ${getNickname()}`);
        return;
      }

      if (form.id === "header-search-form") {
        event.preventDefault();
        window.location.href = "../sanh/";
        return;
      }

      if (form.id === "room-join-form") {
        event.preventDefault();
        const submitter = event.submitter;
        const asSpectator = Boolean(submitter && submitter.dataset.joinMode === "spectate");
        const name = form.name.value.trim() || getNickname();
        const password = form.password ? form.password.value.trim() : undefined;
        saveNickname(name);
        try {
          const role = asSpectator ? "spectator" : "player";
          const res = await KOC.Api.joinRoom(state.code, { name, password, role });
          if (res && res.playerToken) {
            state.playerId = res.playerId || null;
            state.playerToken = res.playerToken;
            state.isSpectator = asSpectator || res.role === "spectator";
            if (typeof KOC.Api.saveSession === "function") {
              KOC.Api.saveSession(state.code, {
                playerId: state.playerId,
                playerToken: state.playerToken,
                name,
                role: state.isSpectator ? "spectator" : "player"
              });
            }
          }
          if (res && res.room) state.room = res.room;
          state.needsJoin = false;
          render();
          startSubscription();
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không thể vào phòng.");
        }
        return;
      }

      if (form.id === "room-chat-form") {
        event.preventDefault();
        const text = form.text.value.trim();
        if (!text || !state.playerToken) return;
        form.text.value = "";
        try {
          await KOC.Api.sendChat(state.code, state.playerToken, text);
        } catch (err) {
          showToast((err && err.message) ? err.message : "Không gửi được tin nhắn.");
        }
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") modal.close();
    });
  }

  function init() {
    renderHeaderFooter();
    bindEvents();
    loadInitialRoom();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
