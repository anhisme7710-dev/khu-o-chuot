(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ran-va-thang"] = root.KOC.GameModules["ran-va-thang"] || {};
    root.KOC.GameModules["ran-va-thang"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["ran-va-thang"].rules;

  function chooseAction(state, playerId, level, rng) {
    const legal = rules.getLegalActions(state, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];
    const fn = typeof rng === "function" ? rng : Math.random;
    const idx = Math.floor(Math.min(Math.max(Number(fn()), 0), 0.999999) * legal.length);
    return legal[idx];
  }

  return { chooseAction };
});
