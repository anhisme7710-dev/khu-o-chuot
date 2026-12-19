(function () {
  const KOC = window.KOC;
  const C = KOC.Components;
  const esc = KOC.escapeHtml;
  const modal = C.Modal();
  const NICK_KEY = "koc_player_name";

  const state = {
    gameFilter: "all",
    searchQuery: "",
    rooms: [],
    loading: false,
    error: "",
    user: (() => {
      try {
        const n = window.localStorage.getItem(NICK_KEY);
        return n ? { name: n } : null;
      } catch (_) {
        return null;
      }
    })()
  };

  const DEFAULT_VARIANTS = {
    "co-caro": [
      { key: "blockTwoEnds", label: "Chặn hai đầu (chuỗi 5 bị chặn 2 đầu không thắng)", type: "boolean", default: true }
    ],
    "ran-va-thang": [
      { key: "exactFinish", label: "Đổ đúng số ô mới về đích 100", type: "boolean", default: true }
    ],
    "co-ca-ngua": [
      {
        key: "exitDice",
        label: "Mặt xúc xắc để xuất chuồng",
        type: "select",
        default: "1or6",
        options: [
          { value: "1or6", label: "Ra 1 hoặc 6" },
          { value: "6only", label: "Chỉ ra 6" }
        ]
      }
    ],
    "tic-tac-toe": [],
    "tien-len": [
      { key: "allowInstantWin", label: "Cho phép Tới trắng", type: "boolean", default: true },
      { key: "enableThoiPenalty", label: "Tính phạt thối heo / hàng", type: "boolean", default: true }
    ],
    "o-an-quan": [
      { key: "eatQuanAnytime", label: "Ăn quan bất kỳ lúc nào (không cần đủ dân)", type: "boolean", default: true }
    ],
    "xi-dach": [
      {
        key: "dealerMode",
        label: "Chế độ nhà cái",
        type: "select",
        default: "rotate",
        options: [
          { value: "rotate", label: "Xoay cái mỗi ván" },
          { value: "fixed", label: "Giữ nguyên chủ phòng làm cái" }
        ]
      }
    ],
    "ba-cao": [
      {
        key: "mode",
        label: "Chế độ chơi",
        type: "select",
        default: "dealer",
        options: [
          { value: "dealer", label: "Có cái (so điểm với nhà cái)" },
          { value: "chicken", label: "Chơi gà (không cái, cao nhất ăn)" }
        ]
      }
    ],
    "phom-ta-la": [
      { key: "allowUKhan", label: "Cho phép Ù khan", type: "boolean", default: true },
      { key: "enableDen3Cay", label: "Tính đền 3 cây ăn liên tiếp", type: "boolean", default: true }
    ],
    "dai-gia-hem": [
      {
        key: "startingCash",
        label: "Vốn khởi đầu",
        type: "select",
        default: "1500",
        options: [
          { value: "1000", label: "1.000 xu" },
          { value: "1500", label: "1.500 xu" },
          { value: "2000", label: "2.000 xu" }
        ]
      },
      { key: "enableAuction", label: "Bật đấu giá khi không mua đất", type: "boolean", default: true },
      { key: "teamMode", label: "Chế độ tổ đội 2v2", type: "boolean", default: false },
      {
        key: "timeLimitMinutes",
        label: "Giới hạn thời gian ván",
        type: "select",
        default: "0",
        options: [
          { value: "0", label: "Không giới hạn" },
          { value: "15", label: "15 phút" },
          { value: "30", label: "30 phút" },
          { value: "45", label: "45 phút" }
        ]
      }
    ]
  };
  const CARD_SLUGS = new Set(["tien-len", "xi-dach", "ba-cao", "cat-te", "phom-ta-la"]);

  function getNickname() {
    if (state.user && state.user.name) return state.user.name;
    return "Khách Hẻm";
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

  function playableGames() {
    return KOC.GAMES.filter((g) => g.playable && !g.hidden);
  }

  function getGameMeta(slug) {
    const mod = KOC.GameModules && KOC.GameModules[slug];
    if (mod && mod.meta) return mod.meta;
    return null;
  }

  function getVariantFields(slug) {
    const meta = getGameMeta(slug);
    if (meta && Array.isArray(meta.options) && meta.options.length > 0) {
      return meta.options;
    }
    return DEFAULT_VARIANTS[slug] || [];
  }

  function renderHeaderAndFooter() {
    const header = document.getElementById("app-header");
    if (header) header.innerHTML = C.Header({ searchQuery: state.searchQuery, user: state.user, basePath: "/" });
    const footer = document.getElementById("app-footer");
    if (footer) footer.innerHTML = C.Footer();
  }

  function renderFilters() {
    const mount = document.getElementById("lobby-game-filters");
    if (!mount) return;
    const games = playableGames();
    const chips = [{ slug: "all", name: "Tất cả game" }, ...games];
    mount.innerHTML = `
      <span class="filter-label">Trò chơi</span>
      ${chips.map((item) => {
        const pressed = state.gameFilter === item.slug;
        return `<button type="button" class="filter-chip" data-lobby-filter="${esc(item.slug)}" aria-pressed="${pressed}">${esc(item.name)}</button>`;
      }).join("")}
    `;
  }

  function normalizeRoom(raw) {
    if (!raw) return null;
    const players = Array.isArray(raw.players) ? raw.players : [];
    const hostPlayer = players.find((p) => p.id === raw.hostId) || players[0];
    const currentPlayers = typeof raw.playersCount === "number"
      ? raw.playersCount
      : (typeof raw.currentPlayers === "number"
        ? raw.currentPlayers
        : (typeof raw.playerCount === "number" ? raw.playerCount : players.length));
    return {
      code: String(raw.code || "").toUpperCase(),
      gameSlug: raw.gameSlug || raw.game || "co-caro",
      host: raw.host || raw.hostName || (hostPlayer ? hostPlayer.name : "Chủ phòng"),
      currentPlayers,
      maxPlayers: raw.maxPlayers || 4,
      hasBot: typeof raw.hasBot === "boolean" ? raw.hasBot : players.some((p) => p.isBot),
      locked: Boolean(raw.locked || raw.hasPassword),
      passAndPlay: Boolean(raw.passAndPlay),
      bet: Number(raw.bet || raw.stake || 0),
      status: raw.status || "waiting"
    };
  }

  function statusLabel(status) {
    if (status === "playing") return "Đang chơi";
    if (status === "finished") return "Đã xong";
    return "Đang chờ";
  }

  function normalizeText(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  }

  function getVisibleRooms() {
    const q = normalizeText(state.searchQuery.trim());
    return state.rooms.filter((r) => {
      if (state.gameFilter !== "all" && r.gameSlug !== state.gameFilter) return false;
      if (q) {
        const game = KOC.getGameBySlug(r.gameSlug);
        const hay = normalizeText(`${r.code} ${r.host} ${game ? game.name : r.gameSlug}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderRooms() {
    const grid = document.getElementById("lobby-rooms-grid");
    const statusText = document.getElementById("lobby-status-text");
    if (!grid) return;

    if (state.loading && state.rooms.length === 0) {
      if (statusText) statusText.textContent = "Đang tải phòng đang mở...";
      grid.innerHTML = `<div class="empty-state"><p class="empty-state-desc">Đang kết nối sảnh phòng...</p></div>`;
      return;
    }

    if (state.error) {
      if (statusText) statusText.textContent = state.error;
      grid.innerHTML = `
        <div class="empty-state">
          ${KOC.Illustrations.emptyMouse()}
          <h3 class="empty-state-title">Chưa kết nối được máy chủ phòng</h3>
          <p class="empty-state-desc">${esc(state.error)}</p>
          <button type="button" class="btn btn-lamp" id="btn-retry-load">Thử tải lại</button>
        </div>
      `;
      return;
    }

    const visible = getVisibleRooms();
    if (statusText) {
      statusText.textContent = `Hiển thị ${visible.length} phòng đang mở${state.loading ? " (đang cập nhật...)" : ""}`;
    }

    if (visible.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          ${KOC.Illustrations.emptyMouse()}
          <h3 class="empty-state-title">Chưa có phòng nào đang mở</h3>
          <p class="empty-state-desc">Rủ bạn bè vào hẻm hoặc tạo phòng mới thêm bot chơi trước ngay bây giờ!</p>
          <button type="button" class="btn btn-primary" data-action="open-create">+ Tạo phòng đầu tiên</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = visible.map((room) => {
      const game = KOC.getGameBySlug(room.gameSlug);
      const gameName = game ? game.name : room.gameSlug;
      const dotsTotal = Math.min(room.maxPlayers, 8);
      const dotsFilled = Math.min(room.currentPlayers, dotsTotal);
      let dotsHtml = "";
      for (let i = 0; i < dotsTotal; i += 1) {
        dotsHtml += `<span class="room-dot${i < dotsFilled ? " filled" : ""}" aria-hidden="true"></span>`;
      }
      const isFull = room.currentPlayers >= room.maxPlayers;
      const ctaText = room.status === "playing" ? "Vào xem" : (isFull ? "Vào xem" : "Vào phòng");
      return `
        <article class="room-card" aria-label="Phòng ${esc(gameName)} mã ${esc(room.code)}">
          <div class="room-card-top">
            <span class="room-code-badge">#${esc(room.code)}</span>
            <span class="room-status">
              <span class="live-dot" aria-hidden="true"></span>
              ${esc(statusLabel(room.status))}
            </span>
          </div>
          <div>
            <h3 class="room-game-name">${esc(gameName)}</h3>
            <p class="room-host">Chủ phòng: ${esc(room.host)}</p>
          </div>
          <div class="room-meta-row">
            ${room.hasBot ? '<span class="tag tag-bot">Có bot</span>' : ""}
            ${room.locked ? '<span class="tag tag-lock">🔒 Mật khẩu</span>' : ""}
            ${room.passAndPlay ? '<span class="tag">Chung máy</span>' : ""}
            ${room.bet > 0 ? `<span class="tag">🪙 ${room.bet} xu</span>` : ""}
          </div>
          <div class="room-progress">
            <div class="room-dots" aria-hidden="true">${dotsHtml}</div>
            <span class="room-count-text">${room.currentPlayers}/${room.maxPlayers} người</span>
          </div>
          <a class="btn ${room.status === "playing" ? "btn-ghost" : "btn-primary"} btn-block" href="../phong/?code=${encodeURIComponent(room.code)}">
            ${esc(ctaText)}
          </a>
        </article>
      `;
    }).join("");
  }

  async function loadRooms() {
    if (!KOC.Api || typeof KOC.Api.listRooms !== "function") {
      state.error = "Chưa tải được API client (/js/api-client.js).";
      renderRooms();
      return;
    }
    state.loading = true;
    state.error = "";
    renderRooms();
    try {
      const slug = state.gameFilter === "all" ? undefined : state.gameFilter;
      const res = await KOC.Api.listRooms(slug);
      const list = Array.isArray(res) ? res : (res && Array.isArray(res.rooms) ? res.rooms : []);
      state.rooms = list.map(normalizeRoom).filter(Boolean);
    } catch (err) {
      state.error = (err && err.message) ? err.message : "Không thể tải danh sách phòng.";
    } finally {
      state.loading = false;
      renderRooms();
    }
  }

  function renderVariantInputs(slug) {
    const fields = getVariantFields(slug);
    if (!fields.length) return "";
    return `
      <div style="margin-bottom: var(--space-3);">
        <div style="font-size: var(--text-xs); font-weight: 800; color: var(--accent-lamp); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Luật tùy chọn</div>
        ${fields.map((f) => {
          const key = esc(f.key);
          const label = esc(f.label || f.key);
          if (f.type === "boolean") {
            return `
              <label class="switch-row" for="opt-${key}">
                <span>${label}</span>
                <input id="opt-${key}" type="checkbox" data-rule-opt="${key}" ${f.default ? "checked" : ""} />
              </label>
            `;
          }
          if (f.type === "select" && Array.isArray(f.options)) {
            return `
              <div class="field">
                <label for="opt-${key}">${label}</label>
                <select id="opt-${key}" data-rule-opt="${key}">
                  ${f.options.map((o) => `<option value="${esc(o.value)}"${o.value === f.default ? " selected" : ""}>${esc(o.label)}</option>`).join("")}
                </select>
              </div>
            `;
          }
          return "";
        }).join("")}
      </div>
    `;
  }

  function openCreateRoomModal(defaultSlug = "co-caro") {
    const games = playableGames();
    const initialSlug = games.some((g) => g.slug === defaultSlug) ? defaultSlug : (games[0] ? games[0].slug : "co-caro");
    const gameOptions = games.map((g) => `
      <option value="${esc(g.slug)}"${g.slug === initialSlug ? " selected" : ""}>
        ${esc(g.name)} (${esc(g.playersLabel)})
      </option>
    `).join("");

    const selectedGame = KOC.getGameBySlug(initialSlug);
    const maxP = selectedGame ? selectedGame.maxPlayers : 4;

    modal.open({
      title: "Tạo phòng mới",
      subtitle: "Thiết lập luật chơi, xu ảo và chế độ rồi mở bàn ngay.",
      bodyHtml: `
        <form id="lobby-create-form" novalidate>
          <div class="field">
            <label for="lc-nick">Biệt danh của bạn</label>
            <input id="lc-nick" name="name" type="text" maxlength="24" value="${esc(getNickname())}" placeholder="Ví dụ: Tư Xúc Xắc" />
          </div>
          <div class="field">
            <label for="lc-game">Chọn game</label>
            <select id="lc-game" name="gameSlug">${gameOptions}</select>
          </div>
          <div id="lc-variants">${renderVariantInputs(initialSlug)}</div>
          <div class="field">
            <label for="lc-max-players">Số người tối đa</label>
            <select id="lc-max-players" name="maxPlayers">
              ${buildMaxPlayerOptions(initialSlug, maxP)}
            </select>
          </div>
          <div class="field">
            <label for="lc-bet">Cược xu ảo (miễn phí)</label>
            <select id="lc-bet" name="bet">
              <option value="0" selected>0 xu (chơi vui)</option>
              <option value="50">50 xu</option>
              <option value="100">100 xu</option>
              <option value="200">200 xu</option>
              <option value="500">500 xu</option>
            </select>
          </div>
          <div class="field">
            <label for="lc-clock">Đồng hồ mỗi lượt</label>
            <select id="lc-clock" name="turnSeconds">
              <option value="0">Không giới hạn</option>
              <option value="30" selected>30 giây</option>
              <option value="45">45 giây</option>
              <option value="60">60 giây</option>
              <option value="90">90 giây</option>
            </select>
          </div>
          <div class="field">
            <label for="lc-clock-preset">Đồng hồ cờ (cho cờ bàn)</label>
            <select id="lc-clock-preset" name="clockPreset">
              <option value="unlimited" selected>Không giới hạn</option>
              <option value="5+0">5+0 (5 phút)</option>
              <option value="10+0">10+0 (10 phút)</option>
              <option value="10+5">10+5 (10 phút + 5s/nước)</option>
            </select>
          </div>
          <div class="field">
            <label for="lc-pass">Mật khẩu phòng (không bắt buộc)</label>
            <input id="lc-pass" name="password" type="password" placeholder="Để trống nếu mở công khai" />
          </div>
          <label class="switch-row" for="lc-pnp" id="lc-pnp-row" ${selectedGame && selectedGame.supportsPassAndPlay === false ? "hidden" : ""}>
            <span>Chơi chung máy (Pass &amp; Play)</span>
            <input id="lc-pnp" name="passAndPlay" type="checkbox" />
          </label>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Hủy</button>
            <button type="submit" class="btn btn-primary" id="lc-submit-btn">Mở phòng ngay</button>
          </div>
        </form>
      `
    });
  }

  function buildMaxPlayerOptions(slug, defaultVal) {
    const game = KOC.getGameBySlug(slug);
    const min = game ? game.minPlayers : 2;
    const max = game ? game.maxPlayers : 4;
    let html = "";
    for (let i = min; i <= max; i += 1) {
      html += `<option value="${i}"${i === defaultVal ? " selected" : ""}>${i} người</option>`;
    }
    return html;
  }

  function openLoginModal() {
    modal.open({
      title: "Đặt biệt danh",
      subtitle: "Dùng để hiển thị khi bạn vào phòng chơi hoặc tạo bàn mới.",
      bodyHtml: `
        <form id="login-form" novalidate>
          <div class="field">
            <label for="login-nickname">Biệt danh</label>
            <input id="login-nickname" name="nickname" type="text" maxlength="24" value="${esc(getNickname())}" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Đóng</button>
            <button type="submit" class="btn btn-primary">Lưu biệt danh</button>
          </div>
        </form>
      `
    });
  }

  function collectRuleOptions(form) {
    const options = {};
    form.querySelectorAll("[data-rule-opt]").forEach((el) => {
      const key = el.dataset.ruleOpt;
      if (el.type === "checkbox") options[key] = el.checked;
      else if (key === "startingCash" || key === "timeLimitMinutes" || key === "baseBet") options[key] = Number(el.value);
      else options[key] = el.value;
    });
    return options;
  }

  function bindEvents() {
    document.addEventListener("input", (event) => {
      if (event.target.id === "header-search-input") {
        state.searchQuery = event.target.value;
        const clearBtn = document.getElementById("search-clear-btn");
        if (clearBtn) clearBtn.hidden = !state.searchQuery;
        renderRooms();
      }
      if (event.target.classList.contains("room-code-input")) {
        event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      }
    });

    document.addEventListener("change", (event) => {
      if (event.target.id === "lc-game") {
        const slug = event.target.value;
        const wrap = document.getElementById("lc-variants");
        if (wrap) wrap.innerHTML = renderVariantInputs(slug);
        const maxSel = document.getElementById("lc-max-players");
        const g = KOC.getGameBySlug(slug);
        if (maxSel && g) maxSel.innerHTML = buildMaxPlayerOptions(slug, g.maxPlayers);
        const pnpRow = document.getElementById("lc-pnp-row");
        const pnpInput = document.getElementById("lc-pnp");
        if (pnpRow && g) {
          const disabled = g.supportsPassAndPlay === false;
          pnpRow.hidden = disabled;
          if (disabled && pnpInput) pnpInput.checked = false;
        }
      }
    });

    document.addEventListener("click", (event) => {
      const t = event.target;
      if (t.id === "search-clear-btn" || t.closest("#search-clear-btn")) {
        state.searchQuery = "";
        const inp = document.getElementById("header-search-input");
        if (inp) inp.value = "";
        const clearBtn = document.getElementById("search-clear-btn");
        if (clearBtn) clearBtn.hidden = true;
        renderRooms();
        return;
      }
      if (t.id === "active-modal-backdrop" || t.closest("[data-close-modal]")) {
        modal.close();
        return;
      }
      if (t.closest("[data-open-modal='login']")) {
        openLoginModal();
        return;
      }
      if (t.id === "btn-open-create-room" || t.closest("#btn-open-create-room") || t.closest("[data-action='open-create']")) {
        openCreateRoomModal(state.gameFilter === "all" ? "co-caro" : state.gameFilter);
        return;
      }
      if (t.id === "btn-refresh-rooms" || t.closest("#btn-refresh-rooms") || t.id === "btn-retry-load") {
        loadRooms();
        return;
      }
      const filterBtn = t.closest("[data-lobby-filter]");
      if (filterBtn) {
        state.gameFilter = filterBtn.dataset.lobbyFilter;
        renderFilters();
        loadRooms();
      }
    });

    document.addEventListener("submit", async (event) => {
      const form = event.target;
      event.preventDefault();

      if (form.id === "header-search-form") {
        renderRooms();
        return;
      }

      if (form.id === "lobby-join-code-form") {
        const code = form.code.value.trim().toUpperCase();
        if (!code) {
          showToast("Bạn nhập mã phòng trước nhé.");
          form.code.focus();
          return;
        }
        window.location.href = `../phong/?code=${encodeURIComponent(code)}`;
        return;
      }

      if (form.id === "login-form") {
        saveNickname(form.nickname.value);
        modal.close();
        renderHeaderAndFooter();
        showToast(`Đã đổi biệt danh thành ${getNickname()}.`);
        return;
      }

      if (form.id === "lobby-create-form") {
        const btn = document.getElementById("lc-submit-btn");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Đang tạo...";
        }
        const hostName = form.name.value.trim() || getNickname();
        saveNickname(hostName);
        const gameSlug = form.gameSlug.value;
        const maxPlayers = Number(form.maxPlayers.value);
        const bet = Number(form.bet.value || 0);
        const turnSeconds = Number(form.turnSeconds.value || 0);
        const clockPreset = form.clockPreset ? form.clockPreset.value : "unlimited";
        const password = form.password.value.trim();
        const passAndPlay = form.passAndPlay.checked;
        const options = collectRuleOptions(form);
        if (CARD_SLUGS.has(gameSlug) && options.baseBet === undefined) {
          options.baseBet = bet || 50;
        }

        try {
          const res = await KOC.Api.createRoom({
            gameSlug,
            name: hostName,
            maxPlayers,
            bet,
            turnSeconds,
            clockPreset,
            password: password || undefined,
            passAndPlay,
            options
          });
          const code = (res && res.code) || (res && res.room && res.room.code);
          if (code) {
            if (res.playerToken && typeof KOC.Api.saveSession === "function") {
              KOC.Api.saveSession(code, {
                playerId: res.playerId,
                playerToken: res.playerToken,
                name: hostName,
                role: "player"
              });
            }
            window.location.href = `../phong/?code=${encodeURIComponent(code)}`;
            return;
          }
          throw new Error("Không nhận được mã phòng từ máy chủ.");
        } catch (err) {
          showToast((err && err.message) ? err.message : "Tạo phòng thất bại.");
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Mở phòng ngay";
          }
        }
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") modal.close();
    });
  }

  function init() {
    renderHeaderAndFooter();
    renderFilters();
    renderRooms();
    bindEvents();
    loadRooms();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
