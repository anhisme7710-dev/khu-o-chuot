(function () {
  const KOC = window.KOC;
  const C = KOC.Components;
  const esc = KOC.escapeHtml;
  const modal = C.Modal();

  const NICK_KEY = "koc_player_name";
  const savedNick = (() => {
    try { return window.localStorage.getItem(NICK_KEY) || ""; } catch (_) { return ""; }
  })();

  const state = {
    searchQuery: "",
    category: "all",
    playerBucket: "all",
    user: savedNick ? { name: savedNick } : null,
    rooms: [],
    roomsLive: false,
    wishlist: KOC.INITIAL_WISHLIST.map((w) => ({ ...w }))
  };

  function persistNick(name) {
    try {
      if (name) window.localStorage.setItem(NICK_KEY, name);
      else window.localStorage.removeItem(NICK_KEY);
    } catch (_) {}
  }

  function hasApi() {
    return Boolean(window.KOC && window.KOC.Api && typeof window.KOC.Api.listRooms === "function");
  }

  function normalizeRoom(raw) {
    if (!raw) return null;
    const players = Array.isArray(raw.players) ? raw.players : [];
    const hostPlayer = players.find((p) => p.id === raw.hostId) || players[0];
    return {
      code: String(raw.code || "").toUpperCase(),
      gameSlug: raw.gameSlug || raw.game || "co-caro",
      host: raw.host || (hostPlayer ? hostPlayer.name : "Chủ phòng"),
      currentPlayers: typeof raw.playersCount === "number"
        ? raw.playersCount
        : (typeof raw.currentPlayers === "number"
          ? raw.currentPlayers
          : (typeof raw.playerCount === "number" ? raw.playerCount : players.length)),
      maxPlayers: raw.maxPlayers || 4,
      hasBot: typeof raw.hasBot === "boolean" ? raw.hasBot : players.some((p) => p.isBot),
      locked: typeof raw.locked === "boolean" ? raw.locked : Boolean(raw.hasPassword || raw.locked),
      status: raw.status === "playing" ? "Đang chơi" : raw.status === "waiting" ? "Đang chờ" : (raw.status || "Đang chờ")
    };
  }

  async function loadLiveRooms() {
    if (!hasApi()) {
      state.rooms = [];
      state.roomsLive = true;
      renderHero();
      renderRooms();
      return;
    }
    try {
      const res = await window.KOC.Api.listRooms();
      const list = Array.isArray(res) ? res : (res && Array.isArray(res.rooms) ? res.rooms : []);
      state.rooms = list.map(normalizeRoom).filter(Boolean);
      state.roomsLive = true;
      renderHero();
      renderRooms();
    } catch (_) {
      state.rooms = [];
      state.roomsLive = false;
      renderHero();
      renderRooms();
    }
  }

  function showToast(message) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.textContent = message;
    root.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function normalize(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
  }

  function visibleGames() {
    return KOC.GAMES.filter((g) => !g.hidden);
  }

  function getFilteredGames() {
    const q = normalize(state.searchQuery.trim());
    return visibleGames().filter((game) => {
      if (state.category !== "all" && game.category !== state.category) return false;
      if (!KOC.matchesPlayerBucket(game, state.playerBucket)) return false;
      if (q) {
        const hay = normalize(`${game.name} ${game.tagline} ${game.categoryLabel} ${game.tags.join(" ")}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getFilteredRooms() {
    const q = normalize(state.searchQuery.trim());
    if (!q) return state.rooms;
    return state.rooms.filter((room) => {
      const game = KOC.getGameBySlug(room.gameSlug);
      const hay = normalize(`${room.code} ${room.host} ${game ? game.name : ""}`);
      return hay.includes(q);
    });
  }

  function renderHeader() {
    const mount = document.getElementById("app-header");
    if (!mount) return;
    mount.innerHTML = C.Header({ searchQuery: state.searchQuery, user: state.user });
  }

  function renderHero() {
    const mount = document.getElementById("hero-section");
    if (!mount) return;
    const totalPlaying = KOC.GAMES.reduce((sum, g) => sum + g.playingNow, 0);
    mount.innerHTML = C.Hero({
      onlineCount: totalPlaying,
      openRoomCount: state.rooms.length
    });
  }

  function renderRooms() {
    const mount = document.getElementById("rooms-grid");
    const badge = document.getElementById("rooms-count-badge");
    if (!mount) return;
    const rooms = getFilteredRooms();
    if (badge) badge.textContent = `${rooms.length} phòng`;

    if (rooms.length === 0) {
      mount.innerHTML = `
        <div class="empty-state">
          ${KOC.Illustrations.emptyMouse()}
          <h3 class="empty-state-title">Hẻm này đang vắng phòng</h3>
          <p class="empty-state-desc">Chưa có phòng chờ phù hợp. Bạn mở bàn mới rủ bạn bè vào chơi trước nhé!</p>
          <button type="button" class="btn btn-primary" data-open-modal="create-room">+ Tạo phòng đầu tiên</button>
        </div>
      `;
      return;
    }

    mount.innerHTML = rooms.map((room) => C.RoomCard(room)).join("");
  }

  function renderHotCarousel() {
    const mount = document.getElementById("hot-track");
    if (!mount) return;
    const hotGames = visibleGames().filter((g) => g.hot);
    mount.innerHTML = hotGames.map((game) => `
      <article class="hot-card">
        <div class="hot-card-media">
          ${KOC.Illustrations.gameArt(game.slug)}
          <span class="tag tag-hot hot-card-badge">Đang hot</span>
          <span class="hot-card-playing">${game.playingNow} đang chơi</span>
        </div>
        <div class="hot-card-body">
          <h3 class="hot-card-title">${esc(game.name)}</h3>
          <p class="hot-card-desc">${esc(game.tagline)}</p>
          <div class="hot-card-footer">
            <span class="tag">${esc(game.playersLabel)}</span>
            <button type="button" class="btn btn-lamp btn-sm" data-play-game="${esc(game.slug)}">Chơi ngay</button>
          </div>
        </div>
      </article>
    `).join("");
  }

  function renderFilterAndGames() {
    const filterMount = document.getElementById("filter-bar-mount");
    const gridMount = document.getElementById("games-grid");
    if (!filterMount || !gridMount) return;

    const filtered = getFilteredGames();
    filterMount.innerHTML = C.FilterBar({
      category: state.category,
      playerBucket: state.playerBucket,
      resultCount: filtered.length,
      totalCount: visibleGames().length,
      searchQuery: state.searchQuery
    });

    if (filtered.length === 0) {
      gridMount.innerHTML = `
        <div class="empty-state">
          ${KOC.Illustrations.emptyMouse()}
          <h3 class="empty-state-title">Không có game phù hợp</h3>
          <p class="empty-state-desc">Thử đổi thể loại, số người chơi hoặc xóa từ khóa tìm kiếm để xem toàn bộ kho game.</p>
          <button type="button" class="btn btn-lamp" data-action="reset-filters">Xóa bộ lọc</button>
        </div>
      `;
      return;
    }

    gridMount.innerHTML = filtered.map((game) => C.GameCard(game)).join("");
  }

  function renderWishlist() {
    const mount = document.getElementById("wishlist-list");
    if (!mount) return;
    mount.innerHTML = state.wishlist.map((item) => `
      <li class="wishlist-item">
        <div>
          <div class="wishlist-item-name">${esc(item.name)}</div>
          <div class="wishlist-item-meta">${esc(item.category)}</div>
        </div>
        <button
          type="button"
          class="vote-btn"
          data-vote-id="${esc(item.id)}"
          aria-pressed="${item.voted}"
          aria-label="Ủng hộ game ${esc(item.name)}"
        >+1 · ${item.votes}</button>
      </li>
    `).join("");
  }

  function renderFeedback() {
    const mount = document.getElementById("feedback-section");
    if (!mount) return;
    mount.innerHTML = `
      <div class="container">
        <div class="feedback-card">
          <div>
            <div class="feedback-header">
              ${KOC.Illustrations.alleyCat()}
              <div>
                <h2 class="section-title">Góp ý game tiếp theo</h2>
                <p style="font-size: var(--text-sm); color: var(--text-muted);">Thiếu trò dân gian nào tủ của bạn? Ghi lên bảng tin đầu hẻm nhé.</p>
              </div>
            </div>
            <form id="feedback-form" novalidate>
              <div class="field">
                <label for="fb-name">Tên game bạn muốn thêm</label>
                <input id="fb-name" name="name" type="text" placeholder="Ví dụ: Cờ Cá Ngựa, Ô Chữ..." required />
              </div>
              <div class="field">
                <label for="fb-cat">Thể loại</label>
                <select id="fb-cat" name="category">
                  <option value="Cờ bàn">Cờ bàn</option>
                  <option value="Game bài">Game bài</option>
                  <option value="Tụ tập">Tụ tập</option>
                  <option value="Kiểu khác">Kiểu khác</option>
                </select>
              </div>
              <div class="field">
                <label for="fb-note">Ghi chú (không bắt buộc)</label>
                <textarea id="fb-note" name="note" placeholder="Luật chơi hoặc ý tưởng vui bạn thích..."></textarea>
              </div>
              <button type="submit" class="btn btn-primary btn-block">Gửi lên bảng tin</button>
            </form>
          </div>

          <div>
            <h3 class="wishlist-title">Hàng xóm đang réo gọi</h3>
            <ul class="wishlist" id="wishlist-list"></ul>
          </div>
        </div>
      </div>
    `;
    renderWishlist();
  }

  function renderFooter() {
    const mount = document.getElementById("app-footer");
    if (!mount) return;
    mount.innerHTML = C.Footer();
  }

  function openLoginModal() {
    modal.open({
      title: "Đăng nhập vào hẻm",
      subtitle: "Đặt biệt danh để bạn bè nhận ra trong phòng. Không muốn đăng nhập cũng chơi ngay được!",
      bodyHtml: `
        <form id="login-form" novalidate>
          <div class="field">
            <label for="login-nickname">Biệt danh của bạn</label>
            <input id="login-nickname" name="nickname" type="text" maxlength="24" placeholder="Ví dụ: Tư Xúc Xắc" value="${state.user ? esc(state.user.name) : ""}" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-action="skip-login">Để sau</button>
            <button type="submit" class="btn btn-primary">Vào xóm</button>
          </div>
        </form>
      `
    });
  }

  function openCreateRoomModal(defaultSlug = "co-caro") {
    const options = visibleGames().map((g) => `
      <option value="${esc(g.slug)}"${g.slug === defaultSlug ? " selected" : ""}>
        ${esc(g.name)} (${esc(g.playersLabel)})${g.playable ? "" : " — Sắp ra mắt"}
      </option>
    `).join("");

    modal.open({
      title: "Tạo phòng mới",
      subtitle: hasApi()
        ? "Chọn game, số người và mở phòng thật để mời bạn bè vào chơi."
        : "Chọn game, số người và mở bàn. Bạn sẽ được đưa tới trang chi tiết game.",
      bodyHtml: `
        <form id="create-room-form" novalidate>
          <div class="field">
            <label for="cr-game">Chọn game</label>
            <select id="cr-game" name="gameSlug">${options}</select>
          </div>
          <div class="field">
            <label for="cr-players">Số người tối đa</label>
            <select id="cr-players" name="maxPlayers">
              <option value="2">2 người</option>
              <option value="4" selected>4 người</option>
              <option value="6">6 người</option>
            </select>
          </div>
          <label class="switch-row" for="cr-bot">
            <span>Thêm bot lấp chỗ trống</span>
            <input id="cr-bot" name="hasBot" type="checkbox" checked />
          </label>
          <div class="field">
            <label for="cr-pass">Mật khẩu phòng (không bắt buộc)</label>
            <input id="cr-pass" name="password" type="password" placeholder="Để trống nếu ai cũng vào được" />
          </div>
          <div class="modal-actions">
            <button type="button" class="btn btn-ghost" data-close-modal>Hủy</button>
            <button type="submit" class="btn btn-primary">Mở phòng ngay</button>
          </div>
        </form>
      `
    });
  }

  function openJoinRoomModal(rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code || code.length < 4) {
      modal.open({
        title: "Nhập mã phòng",
        subtitle: "Nhập mã phòng bạn bè gửi (ví dụ: HEM42) để vào bàn chơi ngay.",
        bodyHtml: `
          <form id="modal-join-form" novalidate>
            <div class="field">
              <label for="mj-code">Mã phòng</label>
              <input id="mj-code" class="room-code-input" name="code" maxlength="6" placeholder="HEM42" value="${esc(code)}" />
            </div>
            <div class="modal-actions">
              <a class="btn btn-ghost" href="./sanh/">Xem sảnh phòng</a>
              <button type="submit" class="btn btn-lamp">Vào phòng</button>
            </div>
          </form>
        `
      });
      return;
    }

    if (state.roomsLive || hasApi()) {
      window.location.href = `./phong/?code=${encodeURIComponent(code)}`;
      return;
    }

    const room = state.rooms.find((r) => r.code === code);
    if (!room) {
      modal.open({
        title: `Chưa thấy phòng #${code}`,
        subtitle: "Bạn có thể thử mở thẳng đường dẫn phòng hoặc vào sảnh xem phòng đang mở.",
        bodyHtml: `
          <div class="modal-actions">
            <a class="btn btn-ghost" href="./sanh/">Về sảnh phòng</a>
            <a class="btn btn-primary" href="./phong/?code=${encodeURIComponent(code)}">Thử vào #${esc(code)}</a>
          </div>
        `
      });
      return;
    }

    const game = KOC.getGameBySlug(room.gameSlug);
    modal.open({
      title: `Vào phòng #${room.code}`,
      subtitle: `${game ? game.name : room.gameSlug} • Chủ phòng: ${room.host} (${room.currentPlayers}/${room.maxPlayers} người)`,
      bodyHtml: `
        <p style="font-size: var(--text-sm); color: var(--text-muted); margin-bottom: var(--space-3);">
          ${room.locked ? "Phòng này có đặt mật khẩu. Chuyển sang trang phòng để nhập mật khẩu." : "Bấm vào bàn chơi để chuyển sang phòng trực tiếp."}
        </p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-close-modal>Hủy</button>
          <a class="btn btn-moss" href="./phong/?code=${encodeURIComponent(room.code)}">Vào bàn chơi</a>
        </div>
      `
    });
  }

  function openGamePreviewModal(slug) {
    const game = KOC.getGameBySlug(slug);
    if (!game) return;
    if (game.playable) {
      window.location.href = `./game/?slug=${encodeURIComponent(game.slug)}`;
      return;
    }
    const rulesList = game.rules.map((r) => `<li style="margin-bottom: 6px;">${esc(r)}</li>`).join("");
    modal.open({
      title: game.name,
      subtitle: `${game.categoryLabel} • ${game.playersLabel} • ${game.duration}`,
      bodyHtml: `
        <div style="border-radius: 12px; overflow: hidden; border: 2px solid var(--border-ink); margin-bottom: var(--space-4);">
          ${KOC.Illustrations.gameArt(game.slug)}
        </div>
        <p style="font-size: var(--text-sm); color: var(--accent-lamp); font-weight: 700; margin-bottom: var(--space-2);">Sắp ra mắt (chưa tới lô dựng)</p>
        <p style="font-size: var(--text-sm); margin-bottom: var(--space-3);">${esc(game.description)}</p>
        <h3 style="font-size: var(--text-sm); color: var(--accent-lamp); margin-bottom: var(--space-2);">Luật chơi tóm tắt</h3>
        <ul style="margin: 0 0 var(--space-4) 18px; padding: 0; font-size: var(--text-sm); color: var(--text-muted);">
          ${rulesList}
        </ul>
        <div class="modal-actions">
          <a class="btn btn-ghost" href="./sanh/">Xem sảnh phòng</a>
          <a class="btn btn-primary" href="./game/?slug=${encodeURIComponent(game.slug)}">Xem chi tiết</a>
        </div>
      `
    });
  }

  function handleSearchChange(value) {
    state.searchQuery = value;
    const clearBtn = document.getElementById("search-clear-btn");
    if (clearBtn) clearBtn.hidden = !value;
    renderRooms();
    renderFilterAndGames();
  }

  function resetFilters() {
    state.category = "all";
    state.playerBucket = "all";
    state.searchQuery = "";
    const input = document.getElementById("header-search-input");
    if (input) input.value = "";
    const clearBtn = document.getElementById("search-clear-btn");
    if (clearBtn) clearBtn.hidden = true;
    renderRooms();
    renderFilterAndGames();
    showToast("Đã xóa bộ lọc tìm kiếm.");
  }

  function bindGlobalEvents() {
    document.addEventListener("input", (event) => {
      if (event.target.id === "header-search-input") {
        handleSearchChange(event.target.value);
      }
      if (event.target.classList.contains("room-code-input")) {
        event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
      }
    });

    document.addEventListener("click", (event) => {
      const target = event.target;

      if (target.id === "search-clear-btn" || target.closest("#search-clear-btn")) {
        handleSearchChange("");
        const input = document.getElementById("header-search-input");
        if (input) input.focus();
        return;
      }

      const openModalBtn = target.closest("[data-open-modal]");
      if (openModalBtn) {
        const type = openModalBtn.dataset.openModal;
        if (type === "login") openLoginModal();
        if (type === "create-room") openCreateRoomModal();
        return;
      }

      if (target.id === "active-modal-backdrop" || target.closest("[data-close-modal]")) {
        modal.close();
        return;
      }

      const actionBtn = target.closest("[data-action]");
      if (actionBtn) {
        const action = actionBtn.dataset.action;
        if (action === "skip-login") {
          modal.close();
          showToast("Chế độ khách: chơi ngay khỏi cần đăng nhập!");
        } else if (action === "reset-filters") {
          resetFilters();
        } else if (action === "quick-match") {
          const openPublic = state.rooms.find((r) => !r.locked && r.currentPlayers < r.maxPlayers);
          if (openPublic) openJoinRoomModal(openPublic.code);
          else openCreateRoomModal();
        }
        return;
      }

      const catBtn = target.closest("[data-filter-category]");
      if (catBtn) {
        state.category = catBtn.dataset.filterCategory;
        renderFilterAndGames();
        return;
      }

      const playerBtn = target.closest("[data-filter-players]");
      if (playerBtn) {
        state.playerBucket = playerBtn.dataset.filterPlayers;
        renderFilterAndGames();
        return;
      }

      const joinBtn = target.closest("[data-join-room]");
      if (joinBtn) {
        openJoinRoomModal(joinBtn.dataset.joinRoom);
        return;
      }

      const playBtn = target.closest("[data-play-game]");
      if (playBtn) {
        openGamePreviewModal(playBtn.dataset.playGame);
        return;
      }

      const createForBtn = target.closest("[data-create-for-game]");
      if (createForBtn) {
        openCreateRoomModal(createForBtn.dataset.createForGame);
        return;
      }

      const botBtn = target.closest("[data-quick-bot]");
      if (botBtn) {
        const game = KOC.getGameBySlug(botBtn.dataset.quickBot);
        modal.close();
        showToast(`Đã chuẩn bị bàn luyện tập với bot: ${game ? game.name : "Game"} (bản demo).`);
        return;
      }

      const voteBtn = target.closest("[data-vote-id]");
      if (voteBtn) {
        const item = state.wishlist.find((w) => w.id === voteBtn.dataset.voteId);
        if (item) {
          item.voted = !item.voted;
          item.votes += item.voted ? 1 : -1;
          renderWishlist();
        }
        return;
      }

      const carouselBtn = target.closest("[data-carousel-dir]");
      if (carouselBtn) {
        const track = document.getElementById("hot-track");
        if (track) {
          const dir = Number(carouselBtn.dataset.carouselDir);
          track.scrollBy({ left: dir * 320, behavior: "smooth" });
        }
      }
    });

    document.addEventListener("submit", (event) => {
      const form = event.target;
      event.preventDefault();

      if (form.id === "header-search-form") {
        const grid = document.getElementById("danh-sach-game");
        if (grid) grid.scrollIntoView({ behavior: "smooth" });
        return;
      }

      if (form.id === "hero-join-form" || form.id === "modal-join-form") {
        const code = form.code.value.trim().toUpperCase();
        openJoinRoomModal(code);
        return;
      }

      if (form.id === "login-form") {
        const nick = form.nickname.value.trim();
        state.user = { name: nick || "Khách Hẻm" };
        persistNick(state.user.name);
        modal.close();
        renderHeader();
        showToast(`Chào mừng ${state.user.name} vào khu ổ chuột!`);
        return;
      }

      if (form.id === "create-room-form") {
        const gameSlug = form.gameSlug.value;
        const maxPlayers = Number(form.maxPlayers.value);
        const hasBot = form.hasBot.checked;
        const password = form.password.value.trim();
        const game = KOC.getGameBySlug(gameSlug);
        const hostName = state.user ? state.user.name : "Khách Hẻm";

        if (game && game.playable && hasApi()) {
          window.KOC.Api.createRoom({
            gameSlug,
            name: hostName,
            maxPlayers,
            password: password || undefined
          }).then(async (res) => {
            const code = (res && res.code) || (res && res.room && res.room.code);
            if (code) {
              if (res.playerToken) {
                window.KOC.Api.saveSession(code, {
                  playerId: res.playerId,
                  playerToken: res.playerToken,
                  name: hostName,
                  role: "player"
                });
              }
              if (hasBot && typeof window.KOC.Api.addBot === "function") {
                try { await window.KOC.Api.addBot(code, res.playerToken, { level: "medium" }); } catch (_) {}
              }
              window.location.href = `./phong/?code=${encodeURIComponent(code)}`;
            }
          }).catch(() => {
            window.location.href = `./game/?slug=${encodeURIComponent(gameSlug)}`;
          });
          return;
        }

        if (game && !game.playable) {
          modal.close();
          window.location.href = `./game/?slug=${encodeURIComponent(gameSlug)}`;
          return;
        }

        const code = KOC.generateRoomCode();
        state.rooms.unshift({
          code,
          gameSlug,
          host: hostName,
          currentPlayers: 1,
          maxPlayers,
          hasBot,
          locked: Boolean(password),
          status: password ? "Có mật khẩu" : "Đang chờ"
        });
        modal.close();
        renderHero();
        renderRooms();
        showToast(`Đã tạo phòng mẫu #${code}!`);
        const section = document.getElementById("phong-dang-mo");
        if (section) section.scrollIntoView({ behavior: "smooth" });
        return;
      }

      if (form.id === "confirm-join-form") {
        const code = form.dataset.roomCode;
        modal.close();
        window.location.href = `./phong/?code=${encodeURIComponent(code)}`;
        return;
      }

      if (form.id === "feedback-form") {
        const name = form.name.value.trim();
        if (!name) {
          showToast("Bạn nhập tên game trước khi gửi nhé.");
          form.name.focus();
          return;
        }
        state.wishlist.unshift({
          id: `w-${Date.now()}`,
          name,
          category: form.category.value,
          votes: 1,
          voted: true
        });
        form.reset();
        renderWishlist();
        showToast(`Đã ghi "${name}" lên bảng tin đầu hẻm!`);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        modal.close();
      }
    });
  }

  function init() {
    renderHeader();
    renderHero();
    renderRooms();
    renderHotCarousel();
    renderFilterAndGames();
    renderFeedback();
    renderFooter();
    bindGlobalEvents();
    loadLiveRooms();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
