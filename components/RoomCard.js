window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.RoomCard = function RoomCard(room) {
  const esc = window.KOC.escapeHtml;
  const game = window.KOC.getGameBySlug(room.gameSlug);
  const gameName = game ? game.name : room.gameSlug;
  const dotsTotal = Math.min(room.maxPlayers, 8);
  const dotsFilled = Math.min(room.currentPlayers, dotsTotal);
  let dotsHtml = "";
  for (let i = 0; i < dotsTotal; i += 1) {
    dotsHtml += `<span class="room-dot${i < dotsFilled ? " filled" : ""}" aria-hidden="true"></span>`;
  }

  return `
    <article class="room-card" aria-label="Phòng ${esc(gameName)} mã ${esc(room.code)}">
      <div class="room-card-top">
        <span class="room-code-badge">#${esc(room.code)}</span>
        <span class="room-status">
          <span class="live-dot" aria-hidden="true"></span>
          ${esc(room.status)}
        </span>
      </div>

      <div>
        <h3 class="room-game-name">${esc(gameName)}</h3>
        <p class="room-host">Chủ phòng: ${esc(room.host)}</p>
      </div>

      <div class="room-meta-row">
        ${room.hasBot ? '<span class="tag tag-bot">Có bot</span>' : ""}
        ${room.locked ? '<span class="tag tag-lock">🔒 Mật khẩu</span>' : ""}
      </div>

      <div class="room-progress">
        <div class="room-dots" aria-hidden="true">${dotsHtml}</div>
        <span class="room-count-text">${room.currentPlayers}/${room.maxPlayers} người</span>
      </div>

      <button
        type="button"
        class="btn btn-primary btn-block"
        data-join-room="${esc(room.code)}"
      >
        Vào phòng
      </button>
    </article>
  `;
};
