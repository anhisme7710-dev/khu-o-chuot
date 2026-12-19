(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ba-cao"] = root.KOC.GameModules["ba-cao"] || {};
    root.KOC.GameModules["ba-cao"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function chooseAction(view, playerId, level, rng) {
    if (!view || view.status !== "playing") return null;
    const pid = String(playerId);
    if (view.myShownDown) return null;

    // Zero-cheat: reads ONLY viewer's own state from view
    const revealed = Array.isArray(view.myRevealed) ? view.myRevealed : [false, false, false];
    const hiddenIndices = [];
    for (let i = 0; i < 3; i += 1) {
      if (!revealed[i]) hiddenIndices.push(i);
    }

    const lv = level || "medium";
    const rand = typeof rng === "function" ? rng : Math.random;

    if (hiddenIndices.length === 0) {
      return { type: "showdown", playerId: pid };
    }

    if (lv === "easy" || (lv === "medium" && rand() < 0.4)) {
      return { type: "reveal", playerId: pid, cardIndex: hiddenIndices[0] };
    }

    return { type: "showdown", playerId: pid };
  }

  return { chooseAction };
});
