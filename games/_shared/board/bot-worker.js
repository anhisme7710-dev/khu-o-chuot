/* Dual-mode Web Worker + browser helper for heavy board game AI search.
 * - As a Web Worker (`new Worker("/games/_shared/board/bot-worker.js")`):
 *   loads `./search.js`, `/games/<slug>/rules.js`, `/games/<slug>/bot.js` via importScripts
 *   and responds to `{ id, slug, state, playerId, level, timeLimitMs }`.
 * - As a <script defer> in browser:
 *   exposes `window.KOC.BoardBotWorker.requestMove({ slug, state, playerId, level, timeLimitMs })`.
 */
(function (root) {
  const isWorkerGlobal =
    typeof WorkerGlobalScope !== "undefined" && root instanceof WorkerGlobalScope;

  if (isWorkerGlobal) {
    const loadedSlugs = new Set();
    let searchLoaded = false;
    const workerBase = (function () {
      try {
        // Worker URL is .../games/_shared/board/bot-worker.js -> .../games/
        return new URL("../../", root.location.href).href;
      } catch (_e) {
        return "/games/";
      }
    })();

    function ensureLoaded(slug) {
      if (!searchLoaded) {
        if (!root.KOC || !root.KOC.BoardSearch) {
          root.importScripts(`${workerBase}_shared/board/search.js`);
        }
        searchLoaded = true;
      }
      if (!loadedSlugs.has(slug)) {
        const mods = root.KOC && root.KOC.GameModules && root.KOC.GameModules[slug];
        if (!mods || !mods.rules) {
          root.importScripts(`${workerBase}${slug}/rules.js`);
        }
        if (!mods || !mods.bot) {
          root.importScripts(`${workerBase}${slug}/bot.js`);
        }
        loadedSlugs.add(slug);
      }
    }

    root.addEventListener("message", function (ev) {
      const msg = ev.data || {};
      const { id, slug, state, playerId, level = "medium", timeLimitMs } = msg;
      try {
        ensureLoaded(slug);
        const mod = root.KOC && root.KOC.GameModules && root.KOC.GameModules[slug];
        if (!mod || !mod.bot) {
          throw new Error(`Bot module not found for "${slug}".`);
        }
        const t0 = Date.now();
        let result;
        if (typeof mod.bot.findBestMove === "function") {
          result = mod.bot.findBestMove(state, playerId, { level, timeLimitMs });
        } else {
          const action = mod.bot.chooseAction(state, playerId, level, Math.random);
          result = { action, score: 0, depth: 0, nodes: 0, elapsedMs: Date.now() - t0 };
        }
        root.postMessage({
          id,
          ok: true,
          result: {
            action: result && result.action !== undefined ? result.action : result,
            score: (result && result.score) || 0,
            depth: (result && result.depth) || 0,
            nodes: (result && result.nodes) || 0,
            elapsedMs: (result && result.elapsedMs) || Date.now() - t0
          }
        });
      } catch (err) {
        root.postMessage({
          id,
          ok: false,
          error: (err && err.message) || "Bot worker failed"
        });
      }
    });
    return;
  }

  // --- Browser main-thread client API ---
  root.KOC = root.KOC || {};
  const workerScriptUrl = (function () {
    try {
      if (document && document.currentScript && document.currentScript.src) {
        return document.currentScript.src;
      }
    } catch (_e) {}
    return "../games/_shared/board/bot-worker.js";
  })();
  let worker = null;
  let seq = 0;
  const pending = new Map();

  function getWorker() {
    if (worker) return worker;
    if (typeof Worker !== "function") return null;
    try {
      worker = new Worker(workerScriptUrl);
      worker.addEventListener("message", (ev) => {
        const msg = ev.data || {};
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        if (msg.ok) entry.resolve(msg.result);
        else entry.reject(new Error(msg.error || "Bot worker error"));
      });
      worker.addEventListener("error", (err) => {
        for (const entry of pending.values()) {
          entry.reject(err instanceof Error ? err : new Error("Bot worker crashed"));
        }
        pending.clear();
        worker = null;
      });
      return worker;
    } catch (_err) {
      return null;
    }
  }

  function fallbackMainThread(params) {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          const { slug, state, playerId, level = "medium", timeLimitMs } = params;
          const mod = root.KOC && root.KOC.GameModules && root.KOC.GameModules[slug];
          if (!mod || !mod.bot) {
            throw new Error(`Bot module not found for "${slug}".`);
          }
          const t0 = Date.now();
          if (typeof mod.bot.findBestMove === "function") {
            const res = mod.bot.findBestMove(state, playerId, { level, timeLimitMs });
            resolve(res);
          } else {
            const action = mod.bot.chooseAction(state, playerId, level, Math.random);
            resolve({ action, score: 0, depth: 0, nodes: 0, elapsedMs: Date.now() - t0 });
          }
        } catch (err) {
          reject(err);
        }
      }, 0);
    });
  }

  function requestMove(params = {}) {
    const w = getWorker();
    if (!w) return fallbackMainThread(params);
    return new Promise((resolve, reject) => {
      seq += 1;
      const id = seq;
      pending.set(id, { resolve, reject });
      try {
        w.postMessage({
          id,
          slug: params.slug,
          state: params.state,
          playerId: params.playerId,
          level: params.level || "medium",
          timeLimitMs: params.timeLimitMs
        });
      } catch (_err) {
        pending.delete(id);
        fallbackMainThread(params).then(resolve, reject);
      }
    });
  }

  function terminate() {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    for (const entry of pending.values()) {
      entry.reject(new Error("Bot worker terminated"));
    }
    pending.clear();
  }

  root.KOC.BoardBotWorker = {
    requestMove,
    terminate
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
