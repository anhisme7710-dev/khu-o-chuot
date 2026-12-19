(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof window !== "undefined") {
    window.KOC = window.KOC || {};
    window.KOC.Registry = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SLUGS = [
    "tic-tac-toe",
    "co-caro",
    "ran-va-thang",
    "co-ca-ngua",
    "co-tuong",
    "tien-len",
    "co-vua",
    "co-dam",
    "o-an-quan",
    "co-lat",
    "xi-dach",
    "ba-cao",
    "cat-te",
    "phom-ta-la",
    "dai-gia-hem"
  ];
  const registry = new Map();
  let nodeLoaded = false;

  function loadNodeGames() {
    if (nodeLoaded) return;
    nodeLoaded = true;
    if (typeof require !== "function") return;
    for (const slug of SLUGS) {
      if (registry.has(slug)) continue;
      try {
        const meta = require(`../games/${slug}/meta.js`);
        const rules = require(`../games/${slug}/rules.js`);
        const bot = require(`../games/${slug}/bot.js`);
        registry.set(slug, { slug, meta, rules, bot, ui: null });
      } catch (err) {
        if (err && err.code !== "MODULE_NOT_FOUND") {
          throw err;
        }
      }
    }
  }

  function loadBrowserGame(slug) {
    if (typeof window === "undefined") return null;
    const mods = window.KOC && window.KOC.GameModules;
    if (!mods || !mods[slug]) return null;
    const m = mods[slug];
    if (!m.meta) return null;
    return {
      slug,
      meta: m.meta,
      rules: m.rules || null,
      bot: m.bot || null,
      ui: m.ui || null
    };
  }

  function registerGame(slug, mod) {
    if (!slug || !mod || !mod.meta || !mod.rules) {
      throw new Error("Game module must include slug, meta, and rules.");
    }
    registry.set(slug, {
      slug,
      meta: mod.meta,
      rules: mod.rules,
      bot: mod.bot || null,
      ui: mod.ui || null
    });
  }

  function unregisterGame(slug) {
    registry.delete(slug);
  }

  function getGame(slug) {
    if (registry.has(slug)) return registry.get(slug);
    const browserMod = loadBrowserGame(slug);
    if (browserMod) {
      registry.set(slug, browserMod);
      return browserMod;
    }
    loadNodeGames();
    return registry.get(slug) || null;
  }

  function hasGame(slug) {
    return getGame(slug) !== null;
  }

  function listGames() {
    loadNodeGames();
    if (typeof window !== "undefined" && window.KOC && window.KOC.GameModules) {
      for (const slug of SLUGS) {
        if (!registry.has(slug)) {
          const browserMod = loadBrowserGame(slug);
          if (browserMod) registry.set(slug, browserMod);
        }
      }
    }
    const list = [];
    for (const slug of SLUGS) {
      if (registry.has(slug)) list.push(registry.get(slug).meta);
    }
    for (const [slug, mod] of registry.entries()) {
      if (!SLUGS.includes(slug)) list.push(mod.meta);
    }
    return list;
  }

  return {
    SLUGS,
    getGame,
    hasGame,
    listGames,
    registerGame,
    unregisterGame
  };
});
