(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.KOC = root.KOC || {};
  root.KOC.CardChips = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const NOTICE_TEXT =
    "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.";
  const STARTING_CHIPS = 1000;
  const DAILY_REFILL_AMOUNT = 1000;
  const DAILY_REFILL_THRESHOLD = 200;
  const DAILY_REFILL_MAX = 3;

  const CHIPS_KEY = "koc_virtual_chips";
  const REFILL_KEY = "koc_daily_refill_log";

  /**
   * Zero-sum settlement guaranteeing:
   *  - Every player's final balance >= 0
   *  - Exact conservation: sum(after) === sum(before)
   *
   * Debtors are clamped to their available balance. If total collected < total raw credits,
   * credits are scaled proportionally with deterministic largest-remainder distribution.
   */
  function settleZeroSum(balancesById, rawDeltas) {
    const ids = Array.from(
      new Set([...Object.keys(balancesById || {}), ...Object.keys(rawDeltas || {})])
    ).sort();

    const before = {};
    const raw = {};
    for (const id of ids) {
      before[id] = Math.max(0, Math.floor(Number(balancesById[id]) || 0));
      raw[id] = Math.round(Number(rawDeltas[id]) || 0);
    }

    const deltas = {};
    let totalCollected = 0;
    const creditors = [];

    for (const id of ids) {
      if (raw[id] < 0) {
        const pay = Math.min(before[id], -raw[id]);
        deltas[id] = -pay;
        totalCollected += pay;
      } else if (raw[id] > 0) {
        creditors.push({ id, want: raw[id] });
        deltas[id] = 0;
      } else {
        deltas[id] = 0;
      }
    }

    const totalWanted = creditors.reduce((sum, c) => sum + c.want, 0);
    if (totalWanted > 0 && totalCollected > 0) {
      if (totalCollected >= totalWanted) {
        for (const c of creditors) deltas[c.id] = c.want;
        // Return any excess collected (in case rawDeltas wasn't balanced) to debtors deterministically.
        let excess = totalCollected - totalWanted;
        if (excess > 0) {
          const debtors = ids.filter((id) => deltas[id] < 0);
          let idx = 0;
          while (excess > 0 && debtors.length > 0) {
            const id = debtors[idx % debtors.length];
            if (deltas[id] < 0) {
              deltas[id] += 1;
              excess -= 1;
            }
            idx += 1;
            if (idx > debtors.length * 10000) break;
          }
        }
      } else {
        const parts = creditors.map((c, idx) => {
          const exact = (c.want * totalCollected) / totalWanted;
          const floorVal = Math.floor(exact);
          return { id: c.id, idx, floorVal, frac: exact - floorVal };
        });
        let assigned = 0;
        for (const p of parts) {
          deltas[p.id] = p.floorVal;
          assigned += p.floorVal;
        }
        let remainder = totalCollected - assigned;
        parts.sort((a, b) => (b.frac !== a.frac ? b.frac - a.frac : a.id.localeCompare(b.id)));
        for (let i = 0; i < remainder; i += 1) {
          deltas[parts[i % parts.length].id] += 1;
        }
      }
    } else if (totalCollected > 0 && totalWanted === 0) {
      // Refund everything if there are no creditors.
      for (const id of ids) deltas[id] = 0;
    }

    const balances = {};
    for (const id of ids) {
      balances[id] = before[id] + deltas[id];
    }

    return { deltas, balances };
  }

  function todayString(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function safeGet(key) {
    try {
      return typeof window !== "undefined" && window.localStorage
        ? window.localStorage.getItem(key)
        : null;
    } catch (_err) {
      return null;
    }
  }

  function safeSet(key, val) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, val);
      }
    } catch (_err) {
      // Ignore storage errors.
    }
  }

  function getLocalChips() {
    const raw = safeGet(CHIPS_KEY);
    if (raw === null) return STARTING_CHIPS;
    const n = Math.floor(Number(raw));
    return Number.isFinite(n) && n >= 0 ? n : STARTING_CHIPS;
  }

  function setLocalChips(amount) {
    const val = Math.max(0, Math.floor(Number(amount) || 0));
    safeSet(CHIPS_KEY, String(val));
    return val;
  }

  function getRefillLog() {
    const raw = safeGet(REFILL_KEY);
    const today = todayString();
    if (!raw) return { date: today, count: 0 };
    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === today) {
        return { date: today, count: Math.max(0, Math.floor(Number(parsed.count) || 0)) };
      }
    } catch (_err) {
      // Reset malformed log.
    }
    return { date: today, count: 0 };
  }

  function canClaimDailyChips(balance) {
    const bal = balance !== undefined ? balance : getLocalChips();
    const log = getRefillLog();
    return bal < DAILY_REFILL_THRESHOLD && log.count < DAILY_REFILL_MAX;
  }

  function claimDailyChips() {
    const bal = getLocalChips();
    const log = getRefillLog();
    if (bal >= DAILY_REFILL_THRESHOLD) {
      return { ok: false, reason: "Chỉ nhận chip miễn phí khi dưới 200 xu.", chips: bal, remainingClaims: DAILY_REFILL_MAX - log.count };
    }
    if (log.count >= DAILY_REFILL_MAX) {
      return { ok: false, reason: "Đã hết 3 lượt nhận chip miễn phí hôm nay.", chips: bal, remainingClaims: 0 };
    }
    const nextChips = setLocalChips(bal + DAILY_REFILL_AMOUNT);
    const nextCount = log.count + 1;
    safeSet(REFILL_KEY, JSON.stringify({ date: log.date, count: nextCount }));
    return {
      ok: true,
      chips: nextChips,
      added: DAILY_REFILL_AMOUNT,
      remainingClaims: DAILY_REFILL_MAX - nextCount
    };
  }

  return {
    NOTICE_TEXT,
    STARTING_CHIPS,
    DAILY_REFILL_AMOUNT,
    DAILY_REFILL_THRESHOLD,
    DAILY_REFILL_MAX,
    settleZeroSum,
    todayString,
    getLocalChips,
    setLocalChips,
    canClaimDailyChips,
    claimDailyChips
  };
});
