window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.GameCard = function GameCard(game) {
  const esc = window.KOC.escapeHtml;
  const { gameArt } = window.KOC.Illustrations;

  return `
    <article class="game-card" data-game-slug="${esc(game.slug)}">
      <div class="game-card-art">
        ${gameArt(game.slug)}
        <span class="game-card-cat">${esc(game.categoryLabel)}</span>
      </div>

      <div class="game-card-body">
        <h3 class="game-card-title">${esc(game.name)}</h3>
        <p class="game-card-desc">${esc(game.tagline)}</p>

        <div class="game-card-tags">
          <span class="tag">${esc(game.playersLabel)}</span>
          ${game.hasBot ? '<span class="tag tag-bot">Có bot</span>' : ""}
          <span class="tag">${esc(game.duration)}</span>
        </div>

        <div class="game-card-actions">
          <button
            type="button"
            class="btn btn-primary btn-block"
            data-play-game="${esc(game.slug)}"
          >
            Chơi
          </button>
        </div>
      </div>
    </article>
  `;
};
