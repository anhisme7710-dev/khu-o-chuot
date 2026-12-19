(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.KOC = root.KOC || {};
  root.KOC.CardDeck = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // Bích < Chuồn < Rô < Cơ (Vietnamese Tiến Lên standard order)
  const SUITS = ["S", "C", "D", "H"];
  const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
  const SUIT_LABEL = { S: "♠", C: "♣", D: "♦", H: "♥" };
  const SUIT_NAME = { S: "Bích", C: "Chuồn", D: "Rô", H: "Cơ" };
  const SUIT_VALUE = { S: 0, C: 1, D: 2, H: 3 };
  const RANK_VALUE = Object.fromEntries(RANKS.map((r, i) => [r, i]));

  function getWebCrypto() {
    if (typeof globalThis !== "undefined" && globalThis.crypto && typeof globalThis.crypto.getRandomValues === "function") {
      return globalThis.crypto;
    }
    if (typeof require === "function") {
      try {
        const nodeCrypto = require("node:crypto");
        if (nodeCrypto.webcrypto && typeof nodeCrypto.webcrypto.getRandomValues === "function") {
          return nodeCrypto.webcrypto;
        }
      } catch (_err) {
        // Fallback unavailable.
      }
    }
    return null;
  }

  function cryptoRandomInt(maxExclusive) {
    if (maxExclusive <= 1) return 0;
    const wc = getWebCrypto();
    if (!wc) {
      throw new Error("crypto.getRandomValues is required for secure shuffling.");
    }
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let val;
    do {
      wc.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % maxExclusive;
  }

  function createDeck(opts = {}) {
    const jokers = Boolean(opts.jokers);
    const deck = [];
    for (const rank of RANKS) {
      for (const suit of SUITS) {
        deck.push({ id: `${rank}${suit}`, rank, suit });
      }
    }
    if (jokers) {
      deck.push({ id: "JOKER_B", rank: "JOKER", suit: "B" });
      deck.push({ id: "JOKER_R", rank: "JOKER", suit: "R" });
    }
    return deck;
  }

  function cryptoShuffle(cards, rng) {
    const copy = cards.map((c) => (c && typeof c === "object" ? Object.assign({}, c) : c));
    const useInjected = typeof rng === "function";
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = useInjected ? Math.floor(rng() * (i + 1)) : cryptoRandomInt(i + 1);
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function deal(deck, numPlayers, countPerPlayer) {
    const n = Math.max(0, Math.floor(Number(numPlayers) || 0));
    const per = Math.max(0, Math.floor(Number(countPerPlayer) || 0));
    const hands = Array.from({ length: n }, () => []);
    let cursor = 0;
    for (let round = 0; round < per; round += 1) {
      for (let p = 0; p < n; p += 1) {
        if (cursor >= deck.length) break;
        hands[p].push(Object.assign({}, deck[cursor]));
        cursor += 1;
      }
    }
    const remaining = deck.slice(cursor).map((c) => Object.assign({}, c));
    return { hands, remaining };
  }

  function draw(deck, count = 1) {
    const k = Math.max(0, Math.min(deck.length, Math.floor(Number(count) || 0)));
    return {
      drawn: deck.slice(0, k).map((c) => Object.assign({}, c)),
      remaining: deck.slice(k).map((c) => Object.assign({}, c))
    };
  }

  function defaultComparator(a, b) {
    const ra = RANK_VALUE[a.rank] !== undefined ? RANK_VALUE[a.rank] : 99;
    const rb = RANK_VALUE[b.rank] !== undefined ? RANK_VALUE[b.rank] : 99;
    if (ra !== rb) return ra - rb;
    const sa = SUIT_VALUE[a.suit] !== undefined ? SUIT_VALUE[a.suit] : 99;
    const sb = SUIT_VALUE[b.suit] !== undefined ? SUIT_VALUE[b.suit] : 99;
    return sa - sb;
  }

  function sortHand(cards, comparator) {
    const cmp = typeof comparator === "function" ? comparator : defaultComparator;
    return cards.map((c) => Object.assign({}, c)).sort(cmp);
  }

  function compareCards(a, b) {
    return defaultComparator(a, b);
  }

  return {
    SUITS,
    RANKS,
    SUIT_LABEL,
    SUIT_NAME,
    SUIT_VALUE,
    RANK_VALUE,
    createDeck,
    cryptoShuffle,
    deal,
    draw,
    sortHand,
    compareCards
  };
});
