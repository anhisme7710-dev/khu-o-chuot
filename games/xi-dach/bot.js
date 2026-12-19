(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["xi-dach"] = root.KOC.GameModules["xi-dach"] || {};
    root.KOC.GameModules["xi-dach"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const rules =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["xi-dach"].rules;

  function chooseAction(view, playerId, level, rng) {
    if (!view || view.status !== "playing") return null;
    const pid = String(playerId);
    if (String(view.currentPlayerId) !== pid) return null;

    // Zero-cheat: inspect ONLY view.myHand and public metadata (cardCount, phase)
    const myHand = Array.isArray(view.myHand) ? view.myHand : [];
    const ev = rules.evaluateHand(myHand);
    const rand = typeof rng === "function" ? rng : Math.random;
    const lv = level || "medium";

    if (view.phase === "players") {
      if (ev.type === "non" && myHand.length < rules.MAX_CARDS) {
        return { type: "hit", playerId: pid };
      }
      if (ev.type === "quac" || ev.type === "ngu_linh" || ev.type === "xi_ban" || ev.type === "xi_dach") {
        return { type: "stand", playerId: pid };
      }
      if (myHand.length >= rules.MAX_CARDS) {
        return { type: "stand", playerId: pid };
      }

      if (lv === "easy") {
        if (ev.score <= 16 && rand() < 0.65) {
          return { type: "hit", playerId: pid };
        }
        return { type: "stand", playerId: pid };
      }

      if (lv === "hard") {
        if (myHand.length === 4 && ev.score <= 17) return { type: "hit", playerId: pid };
        if (ev.score <= 16) return { type: "hit", playerId: pid };
        return { type: "stand", playerId: pid };
      }

      // Medium
      if (ev.score <= 16 && myHand.length <= 3) return { type: "hit", playerId: pid };
      return { type: "stand", playerId: pid };
    }

    if (view.phase === "dealer") {
      const players = Array.isArray(view.players) ? view.players : [];
      const unchecked = players.filter((p) => !p.isDealer && !p.isRevealed);

      if (ev.type === "quac" || ev.type === "ngu_linh" || myHand.length >= rules.MAX_CARDS) {
        return unchecked.length > 0
          ? { type: "checkAll", playerId: pid }
          : { type: "stand", playerId: pid };
      }

      if (ev.score < rules.MIN_DEALER_CHECK) {
        return { type: "hit", playerId: pid };
      }

      if (lv === "hard") {
        // Check players who drew 4-5 cards when dealer is at 18+, else stand/hit cautiously
        const bigHandTarget = unchecked.find((p) => (p.cardCount || 0) >= 4);
        if (ev.score >= 18 && bigHandTarget) {
          return { type: "check", playerId: pid, targetId: bigHandTarget.id };
        }
        if (ev.score === 15 && myHand.length < 4) {
          return { type: "hit", playerId: pid };
        }
        if (ev.score === 16 && myHand.length <= 3) {
          return { type: "hit", playerId: pid };
        }
        return { type: "checkAll", playerId: pid };
      }

      if (lv === "easy") {
        if (ev.score < 17 && rand() < 0.5) return { type: "hit", playerId: pid };
        return { type: "checkAll", playerId: pid };
      }

      // Medium dealer
      if (ev.score <= 16 && myHand.length < 4) return { type: "hit", playerId: pid };
      if (ev.score >= 17 && unchecked.length > 0) return { type: "checkAll", playerId: pid };
      return { type: "stand", playerId: pid };
    }

    return null;
  }

  return { chooseAction };
});
