(function () {
  const KOC = window.KOC;
  const C = KOC.Components;
  const esc = KOC.escapeHtml;
  const modal = C.Modal();
  const NICK_KEY = "koc_player_name";

  const DEFAULT_VARIANTS = {
    "co-caro": [
      { key: "blockTwoEnds", label: "Chặn hai đầu (chuỗi 5 bị chặn cả 2 đầu không tính thắng)", type: "boolean", default: true }
    ],
    "ran-va-thang": [
      { key: "exactFinish", label: "Phải đổ đúng số ô mới về đích 100", type: "boolean", default: true }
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

  let user = (() => {
    try {
      const n = window.localStorage.getItem(NICK_KEY);
      return n ? { name: n } : null;
    } catch (_) {
      return null;
    }
  })();

  let currentGame = null;
  let busy = false;

  function getNickname() {
    return (user && user.name) ? user.name : "Khách Hẻm";
  }

  function saveNickname(name) {
    const clean = String(name || "").trim().slice(0, 24) || "Khách Hẻm";
    user = { name: clean };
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
    window.setTimeout(() => el.remove(), 3400);
  }

  function getSlugFromLocation() {
    const match = window.location.pathname.match(/\/game\/([^/]+)\/?/);
    if (match && match[1] && match[1] !== "index.html") {
      return decodeURIComponent(match[1]);
    }
    const params = new URLSearchParams(window.location.search);
    return params.get("slug") || "";
  }

  function getVariantFields(slug) {
    const mod = KOC.GameModules && KOC.GameModules[slug];
    if (mod && mod.meta && Array.isArray(mod.meta.options) && mod.meta.options.length > 0) {
      return mod.meta.options;
    }
    return DEFAULT_VARIANTS[slug] || [];
  }

  function renderHeaderFooter() {
    const h = document.getElementById("app-header");
    if (h) h.innerHTML = C.Header({ user, basePath: "/" });
    const f = document.getElementById("app-footer");
    if (f) f.innerHTML = C.Footer();
  }

  function renderNotFound(slug) {
    const mount = document.getElementById("game-detail-mount");
    const crumb = document.getElementById("breadcrumb-game-name");
    if (crumb) crumb.textContent = "Không tìm thấy game";
    if (!mount) return;
    mount.innerHTML = `
      <div class="empty-state">
        ${KOC.Illustrations.emptyMouse()}
        <h1 class="empty-state-title">Không tìm thấy trò chơi${slug ? ` "${esc(slug)}"` : ""}</h1>
        <p class="empty-state-desc">Có thể đường dẫn bị sai hoặc trò chơi này chưa có trong kho game.</p>
        <div style="display: flex; flex-wrap: wrap; gap: 10px; justify-content: center;">
          <a class="btn btn-primary" href="../sanh/">Về sảnh phòng</a>
          <a class="btn btn-ghost" href="../">Về trang chủ</a>
        </div>
      </div>
    `;
  }

  function renderVariantControls(slug) {
    const fields = getVariantFields(slug);
    if (!fields.length) {
      return `<p style="font-size: var(--text-sm); color: var(--text-dim);">Game này dùng luật chuẩn cổ điển, không cần chỉnh thêm biến thể.</p>`;
    }
    return fields.map((f) => {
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
    }).join("");
  }

  function renderGame(game) {
    const mount = document.getElementById("game-detail-mount");
    const crumb = document.getElementById("breadcrumb-game-name");
    if (crumb) crumb.textContent = game.name;
    document.title = `${game.name} — khu ổ chuột`;
    if (!mount) return;

    const rulesHtml = (game.rules || []).map((r) => `<li>${esc(r)}</li>`).join("");

    const playablePanel = game.playable ? `
      <div class="room-panel" style="margin-top: var(--space-5); padding: var(--space-5); background: var(--bg-card); border: 2.5px solid var(--border-ink); border-radius: var(--radius-lg); box-shadow: var(--shadow-card);">
        <h2 style="font-family: var(--font-display); font-size: var(--text-xl); color: var(--accent-lamp); margin-bottom: var(--space-4);">Thiết lập &amp; Bắt đầu chơi</h2>

        <div class="field">
          <label for="gp-nickname">Biệt danh của bạn</label>
          <input id="gp-nickname" type="text" maxlength="24" value="${esc(getNickname())}" placeholder="Ví dụ: Tư Xúc Xắc" />
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--space-3);">
          <div class="field">
            <label for="gp-bot-level">Độ khó bot</label>
            <select id="gp-bot-level">
              <option value="easy">Dễ</option>
              <option value="medium" selected>Vừa</option>
              <option value="hard">Khó</option>
            </select>
          </div>
          <div class="field">
            <label for="gp-bet">Cược xu ảo</label>
            <select id="gp-bet">
              <option value="0" selected>0 xu (chơi vui)</option>
              <option value="50">50 xu</option>
              <option value="100">100 xu</option>
              <option value="200">200 xu</option>
            </select>
          </div>
          <div class="field">
            <label for="gp-turn-sec">Thời gian mỗi lượt</label>
            <select id="gp-turn-sec">
              <option value="0">Không giới hạn</option>
              <option value="30" selected>30 giây</option>
              <option value="45">45 giây</option>
              <option value="60">60 giây</option>
            </select>
          </div>
          <div class="field">
            <label for="gp-clock-preset">Đồng hồ cờ</label>
            <select id="gp-clock-preset">
              <option value="unlimited" selected>Không giới hạn</option>
              <option value="5+0">5+0 (5 phút)</option>
              <option value="10+0">10+0 (10 phút)</option>
              <option value="10+5">10+5 (10 phút + 5s/nước)</option>
            </select>
          </div>
        </div>

        <div style="margin: var(--space-3) 0 var(--space-4);">
          <div style="font-size: var(--text-xs); font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Tùy chọn luật chơi</div>
          ${renderVariantControls(game.slug)}
        </div>

        <p style="font-size: var(--text-xs); color: var(--text-muted); margin-bottom: var(--space-3); padding: 8px 12px; background: var(--bg-input); border: 1.5px dashed var(--border-warm); border-radius: var(--radius-sm);">
          🪙 Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.
        </p>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: var(--space-3);">
          <button type="button" class="btn btn-primary" data-start-mode="online">
            Tạo phòng online
          </button>
          <button type="button" class="btn btn-lamp" data-start-mode="bot">
            Chơi với bot
          </button>
          ${game.supportsPassAndPlay === false ? "" : `
            <button type="button" class="btn btn-moss" data-start-mode="pass-and-play">
              Chơi chung máy (Pass &amp; Play)
            </button>
          `}
        </div>
      </div>
    ` : `
      <div style="margin-top: var(--space-5); padding: var(--space-5); background: rgba(245, 197, 66, 0.08); border: 2.5px dashed var(--accent-lamp); border-radius: var(--radius-lg); display: flex; flex-direction: column; gap: var(--space-3); align-items: flex-start;">
        <div style="font-family: var(--font-display); font-size: var(--text-xl); color: var(--accent-lamp);">Sắp ra mắt</div>
        <p style="font-size: var(--text-base); color: var(--text-cream); max-width: 56ch;">
          Game này đang trong danh sách sắp ra mắt (chưa tới lô dựng). Hiện tại bạn có thể chơi ngay 4 game Lô 1: <strong>Cờ XO</strong>, <strong>Cờ Caro</strong>, <strong>Rắn và Thang</strong> và <strong>Cờ Cá Ngựa</strong>.
        </p>
        <a class="btn btn-primary" href="../sanh/">← Quay về Sảnh phòng</a>
      </div>
    `;

    mount.innerHTML = `
      <article class="game-detail-card" style="background: var(--bg-card); border: 3px solid var(--border-ink); border-radius: var(--radius-lg); overflow: hidden; box-shadow: var(--shadow-card);">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 0;">
          <div style="min-height: 200px; border-bottom: 2.5px solid var(--border-ink); background: #231E1A;">
            ${KOC.Illustrations.gameArt(game.slug)}
          </div>
          <div style="padding: var(--space-5); display: flex; flex-direction: column; gap: var(--space-3);">
            <div style="display: flex; flex-wrap: wrap; gap: 6px;">
              <span class="tag">${esc(game.categoryLabel)}</span>
              <span class="tag">${esc(game.playersLabel)}</span>
              <span class="tag">${esc(game.duration)}</span>
              ${game.hasBot ? '<span class="tag tag-bot">Có bot</span>' : ""}
              ${game.playable ? '<span class="tag" style="border-color: var(--accent-moss); color: #8FE0A9;">Chơi được ngay</span>' : '<span class="tag tag-lock">Sắp ra mắt</span>'}
            </div>
            <h1 style="font-family: var(--font-display); font-size: var(--text-2xl); line-height: 1.15; color: var(--text-cream);">${esc(game.name)}</h1>
            <p style="color: var(--text-muted); font-size: var(--text-base);">${esc(game.description)}</p>
            <div>
              <h2 style="font-size: var(--text-sm); color: var(--accent-lamp); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px;">Luật chơi cơ bản</h2>
              <ul style="margin: 0; padding-left: 20px; color: var(--text-muted); font-size: var(--text-sm); display: flex; flex-direction: column; gap: 6px;">
                ${rulesHtml}
              </ul>
            </div>
          </div>
        </div>
      </article>
      ${playablePanel}
      ${game.slug === "co-tuong" ? `<section id="co-tuong-puzzles-mount" style="margin-top: var(--space-5);"></section>` : ""}
      ${game.slug === "co-vua" ? `<section id="co-vua-puzzles-mount" style="margin-top: var(--space-5);"></section>` : ""}
    `;

    if (game.slug === "co-tuong") {
      mountBoardPuzzles("co-tuong", "co-tuong-puzzles-mount", "Cờ thế luyện chiếu bí");
    } else if (game.slug === "co-vua") {
      mountBoardPuzzles("co-vua", "co-vua-puzzles-mount", "Thế cờ vua luyện chiếu hết");
    }
  }

  function mountBoardPuzzles(slug, mountId, headingText) {
    const root = document.getElementById(mountId);
    const mod = KOC.GameModules && KOC.GameModules[slug];
    if (!root || !mod || !mod.puzzles || !mod.rules || !mod.ui) return;
    const rawPuzzles = Array.isArray(mod.puzzles)
      ? mod.puzzles
      : (Array.isArray(mod.puzzles.PUZZLES) ? mod.puzzles.PUZZLES : []);
    if (!rawPuzzles.length) return;

    const p0Side = slug === "co-vua" ? "white" : "red";
    const p1Side = slug === "co-vua" ? "black" : "black";

    let idx = 0;
    let state = null;
    let message = "";
    let solved = false;
    let showHint = false;
    const players = [
      { id: p0Side, name: slug === "co-vua" ? "Trắng (Bạn)" : "Đỏ (Bạn)", side: p0Side },
      { id: p1Side, name: "Đen (Máy)", side: p1Side }
    ];

    function initPuzzle(i) {
      idx = ((i % rawPuzzles.length) + rawPuzzles.length) % rawPuzzles.length;
      const p = rawPuzzles[idx];
      if (typeof mod.rules.createStateFromFEN === "function" && p.fen) {
        state = mod.rules.createStateFromFEN(p.fen, players);
      } else if (typeof mod.rules.createStateFromBoard === "function" && p.board) {
        state = mod.rules.createStateFromBoard(p.board, p.turn || p0Side, players);
      } else {
        state = mod.rules.createState({}, players);
      }
      solved = false;
      showHint = false;
      message = p.goal || p.description || "Tìm nước chiếu hết!";
      draw();
    }

    function onPuzzleAction(action) {
      if (!state || solved) return;
      const p = rawPuzzles[idx];
      const actorId = state.turnPlayerId || state.currentPlayerId || (state.turn === "black" ? "black" : p0Side);
      const legal = mod.rules.getLegalActions(state, actorId) || [];
      const match = legal.find((l) => {
        if (l.from && action.from && l.to && action.to) {
          const sameCoords = l.from.r === action.from.r && l.from.c === action.from.c && l.to.r === action.to.r && l.to.c === action.to.c;
          if (!sameCoords) return false;
          if (action.promotion && l.promotion) return action.promotion === l.promotion;
          return true;
        }
        return JSON.stringify(l) === JSON.stringify(action);
      });
      if (!match) {
        message = "Nước đi không hợp lệ, thử lại nhé!";
        draw();
        return;
      }
      state = mod.rules.applyAction(state, match);
      if (mod.rules.isGameOver(state)) {
        const res = mod.rules.getResult(state);
        if (res && !res.isDraw) {
          solved = true;
          message = `Chính xác! Bạn đã hoàn thành (${p.title || `Thế ${idx + 1}`}).`;
        } else {
          message = "Chưa chiếu hết được, bấm Làm lại nhé!";
        }
      } else {
        const oppId = state.turnPlayerId || state.currentPlayerId || (state.turn === "black" ? "black" : p0Side);
        const oppLegal = mod.rules.getLegalActions(state, oppId) || [];
        if (oppLegal.length > 0 && (p.movesToMate || 1) >= 2) {
          state = mod.rules.applyAction(state, oppLegal[0]);
          if (mod.rules.isGameOver(state)) {
            solved = true;
            message = "Hoàn thành thế cờ!";
          } else {
            message = "Tốt lắm! Đen đã đỡ — đi nước kết thúc chiếu hết!";
          }
        } else {
          message = "Chưa phải nước chiếu hết! Thử nước khác nhé.";
        }
      }
      draw();
    }

    function draw() {
      const p = rawPuzzles[idx];
      const activeId = state.turnPlayerId || state.currentPlayerId || (state.turn === "black" ? "black" : p0Side);
      const view = typeof mod.rules.getPlayerView === "function" ? mod.rules.getPlayerView(state, activeId) : state;
      const legal = solved ? [] : (mod.rules.getLegalActions(state, activeId) || []);
      const chips = rawPuzzles.map((item, i) => `
        <button type="button" class="filter-chip" data-puzzle-idx="${i}" aria-pressed="${i === idx}" style="min-height: 44px; padding: 0 12px;">
          #${i + 1}
        </button>
      `).join("");

      root.innerHTML = `
        <div style="background: var(--bg-card); border: 2.5px solid var(--border-ink); border-radius: var(--radius-lg); padding: var(--space-5); box-shadow: var(--shadow-card); display: flex; flex-direction: column; gap: var(--space-3);">
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;">
            <div>
              <h2 style="font-family: var(--font-display); font-size: var(--text-xl); color: var(--accent-lamp);">${esc(headingText)} (${rawPuzzles.length} thế)</h2>
              <p style="font-size: var(--text-sm); color: var(--text-muted); margin-top: 2px;"><strong>Thế #${idx + 1}: ${esc(p.title || p.name || "Luyện chiếu hết")}</strong> — ${esc(p.hint && showHint ? p.hint : (p.goal || `Chiếu hết trong ${p.movesToMate || 1} nước`))}</p>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 8px;">
              <button type="button" class="btn btn-ghost btn-sm" data-puzzle-act="prev">← Trước</button>
              <button type="button" class="btn btn-ghost btn-sm" data-puzzle-act="reset">Làm lại</button>
              ${p.hint ? `<button type="button" class="btn btn-lamp btn-sm" data-puzzle-act="hint">Gợi ý</button>` : ""}
              <button type="button" class="btn btn-primary btn-sm" data-puzzle-act="next">Thế tiếp →</button>
            </div>
          </div>

          <div style="display: flex; flex-wrap: wrap; gap: 6px;" role="group" aria-label="Chọn thế cờ">${chips}</div>

          <div role="status" aria-live="polite" style="padding: 10px 14px; background: ${solved ? "rgba(95, 175, 122, 0.16)" : "var(--bg-input)"}; border: 2px solid ${solved ? "var(--accent-moss)" : "var(--border-warm)"}; border-radius: var(--radius-md); font-size: var(--text-sm); font-weight: 700; color: ${solved ? "#8FE0A9" : "var(--text-cream)"};">
            ${esc(message)}
          </div>

          <div id="${esc(mountId)}-board" style="overflow-x: auto;"></div>
        </div>
      `;

      const boardEl = document.getElementById(`${mountId}-board`);
      if (boardEl) {
        mod.ui.render(boardEl, view, {
          playerId: activeId,
          isSpectator: false,
          legalActions: legal,
          onAction: onPuzzleAction,
          gameMeta: mod.meta || null,
          isPractice: true
        });
      }

      root.querySelectorAll("[data-puzzle-idx]").forEach((btn) => {
        btn.addEventListener("click", () => initPuzzle(Number(btn.dataset.puzzleIdx)));
      });
      root.querySelectorAll("[data-puzzle-act]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const act = btn.dataset.puzzleAct;
          if (act === "prev") initPuzzle(idx - 1);
          else if (act === "next") initPuzzle(idx + 1);
          else if (act === "reset") initPuzzle(idx);
          else if (act === "hint") {
            showHint = !showHint;
            draw();
          }
        });
      });
    }

    initPuzzle(0);
  }

  function collectOptions() {
    const options = {};
    document.querySelectorAll("[data-rule-opt]").forEach((el) => {
      const key = el.dataset.ruleOpt;
      if (el.type === "checkbox") options[key] = el.checked;
      else if (key === "startingCash" || key === "timeLimitMinutes" || key === "baseBet") options[key] = Number(el.value);
      else options[key] = el.value;
    });
    return options;
  }

  function setModeButtonsDisabled(disabled) {
    document.querySelectorAll("[data-start-mode]").forEach((btn) => {
      btn.disabled = disabled;
    });
  }

  async function handleStartMode(mode) {
    if (!currentGame || !currentGame.playable || busy) return;
    if (!KOC.Api || typeof KOC.Api.createRoom !== "function") {
      showToast("Chưa tải được API client để tạo phòng.");
      return;
    }

    busy = true;
    setModeButtonsDisabled(true);

    const nickInput = document.getElementById("gp-nickname");
    const hostName = (nickInput ? nickInput.value.trim() : "") || getNickname();
    saveNickname(hostName);

    const botLevelSel = document.getElementById("gp-bot-level");
    const botLevel = botLevelSel ? botLevelSel.value : "medium";
    const betSel = document.getElementById("gp-bet");
    const bet = Number(betSel ? betSel.value : 0);
    const turnSel = document.getElementById("gp-turn-sec");
    const turnSeconds = Number(turnSel ? turnSel.value : 30);
    const clockPresetSel = document.getElementById("gp-clock-preset");
    const clockPreset = clockPresetSel ? clockPresetSel.value : "unlimited";
    const options = collectOptions();
    if (CARD_SLUGS.has(currentGame.slug) && options.baseBet === undefined) {
      options.baseBet = bet || 50;
    }

    try {
      const isPassAndPlay = mode === "pass-and-play";
      const res = await KOC.Api.createRoom({
        gameSlug: currentGame.slug,
        name: hostName,
        maxPlayers: currentGame.minPlayers || 2,
        bet,
        turnSeconds,
        clockPreset,
        passAndPlay: isPassAndPlay,
        options
      });

      const code = (res && res.code) || (res && res.room && res.room.code);
      if (!code) {
        throw new Error("Không nhận được mã phòng từ máy chủ.");
      }

      const token = res.playerToken;
      if (token && typeof KOC.Api.saveSession === "function") {
        KOC.Api.saveSession(code, {
          playerId: res.playerId,
          playerToken: token,
          name: hostName,
          role: "player"
        });
      }

      if (mode === "bot") {
        if (typeof KOC.Api.addBot === "function") {
          await KOC.Api.addBot(code, token, { level: botLevel });
        }
        if (typeof KOC.Api.startGame === "function") {
          await KOC.Api.startGame(code, token);
        }
      } else if (isPassAndPlay) {
        try {
          const p2Res = await KOC.Api.joinRoom(code, { name: "Người chơi 2", skipAuth: true });
          if (!p2Res.ok) throw new Error(`HTTP ${p2Res.status}`);
        } catch (_) {
          if (typeof KOC.Api.addBot === "function") {
            await KOC.Api.addBot(code, token, { level: botLevel });
          }
        }
        if (typeof KOC.Api.startGame === "function") {
          await KOC.Api.startGame(code, token);
        }
      }

      window.location.href = `../phong/?code=${encodeURIComponent(code)}`;
    } catch (err) {
      showToast((err && err.message) ? err.message : "Không thể tạo phòng. Vui lòng thử lại.");
      busy = false;
      setModeButtonsDisabled(false);
    }
  }

  function openLoginModal() {
    modal.open({
      title: "Đặt biệt danh",
      subtitle: "Hiển thị trong phòng chơi và bảng điểm.",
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
  }

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const t = event.target;
      if (t.id === "active-modal-backdrop" || t.closest("[data-close-modal]")) {
        modal.close();
        return;
      }
      if (t.closest("[data-open-modal='login']")) {
        openLoginModal();
        return;
      }
      const modeBtn = t.closest("[data-start-mode]");
      if (modeBtn) {
        handleStartMode(modeBtn.dataset.startMode);
      }
    });

    document.addEventListener("submit", (event) => {
      const form = event.target;
      if (form.id === "login-form") {
        event.preventDefault();
        saveNickname(form.nickname.value);
        modal.close();
        renderHeaderFooter();
        const gpNick = document.getElementById("gp-nickname");
        if (gpNick) gpNick.value = getNickname();
        showToast(`Đã lưu biệt danh: ${getNickname()}`);
      } else if (form.id === "header-search-form") {
        event.preventDefault();
        window.location.href = "../sanh/";
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") modal.close();
    });
  }

  function init() {
    renderHeaderFooter();
    const slug = getSlugFromLocation();
    currentGame = KOC.getGameBySlug(slug);
    if (!currentGame) {
      renderNotFound(slug);
    } else {
      renderGame(currentGame);
    }
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
