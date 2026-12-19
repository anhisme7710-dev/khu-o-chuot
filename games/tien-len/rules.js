(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tien-len"] = root.KOC.GameModules["tien-len"] || {};
    root.KOC.GameModules["tien-len"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const CardDeck =
    typeof require === "function"
      ? require("../_shared/cards/deck.js")
      : globalThis.KOC.CardDeck;
  const CardChips =
    typeof require === "function"
      ? require("../_shared/cards/chips.js")
      : globalThis.KOC.CardChips;

  const RANKS = ["3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A", "2"];
  const SUITS = ["S", "C", "D", "H"];

  const RANK_VALUE = {};
  for (let i = 0; i < RANKS.length; i += 1) {
    RANK_VALUE[RANKS[i]] = i;
  }
  const SUIT_VALUE = { S: 0, C: 1, D: 2, H: 3 };

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function cardPower(card) {
    return RANK_VALUE[card.rank] * 4 + SUIT_VALUE[card.suit];
  }

  function compareCards(a, b) {
    return cardPower(a) - cardPower(b);
  }

  function sortCards(cards) {
    return cards.slice().sort(compareCards);
  }

  function isTwo(card) {
    return card.rank === "2";
  }

  function isRedTwo(card) {
    return card.rank === "2" && (card.suit === "D" || card.suit === "H");
  }

  function comboValueLabel(combo) {
    if (!combo) return "Không hợp lệ";
    if (combo.type === "single") return "Lẻ " + combo.topCard.rank;
    if (combo.type === "pair") return "Đôi " + combo.topCard.rank;
    if (combo.type === "triple") return "Sám " + combo.topCard.rank;
    if (combo.type === "quad") return "Tứ quý " + combo.topCard.rank;
    if (combo.type === "straight") return "Sảnh " + combo.length + " lá";
    if (combo.type === "double_seq") return combo.pairCount + " đôi thông";
    return combo.type;
  }

  function classifyCombo(rawCards) {
    if (!Array.isArray(rawCards) || rawCards.length === 0) return null;
    const seen = new Set();
    for (let i = 0; i < rawCards.length; i += 1) {
      const c = rawCards[i];
      if (!c || !Object.prototype.hasOwnProperty.call(RANK_VALUE, c.rank) || !Object.prototype.hasOwnProperty.call(SUIT_VALUE, c.suit)) {
        return null;
      }
      const id = c.id || c.rank + c.suit;
      if (seen.has(id)) return null;
      seen.add(id);
    }

    const cards = sortCards(rawCards);
    const len = cards.length;
    const topCard = cards[len - 1];
    const power = cardPower(topCard);

    if (len === 1) {
      return { type: "single", length: 1, rank: topCard.rank, rankVal: RANK_VALUE[topCard.rank], topCard, power, pairCount: 0, cards };
    }

    // Check same rank (pair, triple, quad)
    const allSame = cards.every((c) => c.rank === cards[0].rank);
    if (allSame) {
      if (len === 2) return { type: "pair", length: 2, rank: topCard.rank, rankVal: RANK_VALUE[topCard.rank], topCard, power, pairCount: 1, cards };
      if (len === 3) return { type: "triple", length: 3, rank: topCard.rank, rankVal: RANK_VALUE[topCard.rank], topCard, power, pairCount: 0, cards };
      if (len === 4) return { type: "quad", length: 4, rank: topCard.rank, rankVal: RANK_VALUE[topCard.rank], topCard, power, pairCount: 0, cards };
      return null;
    }

    // Straights and double sequences cannot contain 2
    if (cards.some(isTwo)) return null;

    // Straight: len >= 3, strictly consecutive ranks
    if (len >= 3) {
      let isStraight = true;
      for (let i = 1; i < len; i += 1) {
        if (RANK_VALUE[cards[i].rank] !== RANK_VALUE[cards[i - 1].rank] + 1) {
          isStraight = false;
          break;
        }
      }
      if (isStraight) {
        return { type: "straight", length: len, rank: topCard.rank, rankVal: RANK_VALUE[topCard.rank], topCard, power, pairCount: 0, cards };
      }
    }

    // Double sequence (đôi thông): len >= 6, even, consecutive pairs
    if (len >= 6 && len % 2 === 0) {
      let isDSeq = true;
      const pairCount = len / 2;
      for (let i = 0; i < pairCount; i += 1) {
        const a = cards[i * 2];
        const b = cards[i * 2 + 1];
        if (a.rank !== b.rank) {
          isDSeq = false;
          break;
        }
        if (i > 0 && RANK_VALUE[a.rank] !== RANK_VALUE[cards[(i - 1) * 2].rank] + 1) {
          isDSeq = false;
          break;
        }
      }
      if (isDSeq) {
        return { type: "double_seq", length: len, rank: topCard.rank, rankVal: RANK_VALUE[topCard.rank], topCard, power, pairCount, cards };
      }
    }

    return null;
  }

  function isChopCombo(combo) {
    return combo && (combo.type === "quad" || combo.type === "double_seq");
  }

  function canBeat(playInput, targetInput) {
    const play = Array.isArray(playInput) ? classifyCombo(playInput) : playInput;
    if (!play) return false;
    if (!targetInput) return true;
    const target = Array.isArray(targetInput) ? classifyCombo(targetInput) : targetInput;
    if (!target) return true;

    // Normal same-type, same-length comparison
    if (play.type === target.type && play.length === target.length) {
      return play.power > target.power;
    }

    const targetIsSingleTwo = target.type === "single" && target.rank === "2";
    const targetIsPairTwo = target.type === "pair" && target.rank === "2";

    // 3 đôi thông beats single 2
    if (play.type === "double_seq" && play.pairCount === 3) {
      return targetIsSingleTwo;
    }

    // Tứ quý beats single 2, pair of 2s, 3 đôi thông
    if (play.type === "quad") {
      if (targetIsSingleTwo || targetIsPairTwo) return true;
      if (target.type === "double_seq" && target.pairCount === 3) return true;
      return false;
    }

    // 4+ đôi thông beats single 2, pair of 2s, quad, smaller đôi thông
    if (play.type === "double_seq" && play.pairCount >= 4) {
      if (targetIsSingleTwo || targetIsPairTwo || target.type === "quad") return true;
      if (target.type === "double_seq" && play.pairCount > target.pairCount) return true;
      return false;
    }

    return false;
  }

  function isSpecialChop(playCombo, targetCombo) {
    if (!playCombo || !targetCombo) return false;
    if (!canBeat(playCombo, targetCombo)) return false;
    if (targetCombo.type === "single" && targetCombo.rank === "2" && isChopCombo(playCombo)) return true;
    if (targetCombo.type === "pair" && targetCombo.rank === "2" && isChopCombo(playCombo)) return true;
    if (isChopCombo(targetCombo) && isChopCombo(playCombo)) return true;
    return false;
  }

  function getChopPenaltyValue(combo, baseBet) {
    if (!combo) return 0;
    if (combo.type === "single" && combo.rank === "2") {
      return (isRedTwo(combo.topCard) ? 2 : 1) * baseBet;
    }
    if (combo.type === "pair" && combo.rank === "2") {
      let sum = 0;
      for (let i = 0; i < combo.cards.length; i += 1) {
        sum += (isRedTwo(combo.cards[i]) ? 2 : 1) * baseBet;
      }
      return sum;
    }
    if (combo.type === "quad") return 4 * baseBet;
    if (combo.type === "double_seq") {
      return (combo.pairCount >= 4 ? 5 : 3) * baseBet;
    }
    return 0;
  }

  function groupByRank(cards) {
    const map = {};
    for (let i = 0; i < cards.length; i += 1) {
      const c = cards[i];
      if (!map[c.rank]) map[c.rank] = [];
      map[c.rank].push(c);
    }
    const ranks = Object.keys(map);
    for (let i = 0; i < ranks.length; i += 1) {
      map[ranks[i]].sort(compareCards);
    }
    return map;
  }

  function findLongestConsecutivePairs(byRank) {
    let bestLen = 0;
    let curLen = 0;
    for (let rv = 0; rv < 12; rv += 1) {
      const r = RANKS[rv];
      if (byRank[r] && byRank[r].length >= 2) {
        curLen += 1;
        if (curLen > bestLen) bestLen = curLen;
      } else {
        curLen = 0;
      }
    }
    return bestLen;
  }

  function checkInstantWin(hand, isFirstRound) {
    if (!Array.isArray(hand) || hand.length < 12) return null;
    const byRank = groupByRank(hand);

    // Sảnh rồng: all 12 ranks 3..A
    let hasAll12 = true;
    for (let rv = 0; rv < 12; rv += 1) {
      if (!byRank[RANKS[rv]] || byRank[RANKS[rv]].length === 0) {
        hasAll12 = false;
        break;
      }
    }
    if (hasAll12) {
      return { type: "dragon_straight", label: "Sảnh rồng", multiplier: 4 };
    }

    // Tứ quý 2
    if (byRank["2"] && byRank["2"].length === 4) {
      return { type: "four_twos", label: "Tứ quý 2", multiplier: 4 };
    }

    // Tứ quý 3 on first round
    if (isFirstRound && byRank["3"] && byRank["3"].length === 4) {
      return { type: "four_threes", label: "Tứ quý 3 (ván đầu)", multiplier: 3 };
    }

    // 5 đôi thông
    if (findLongestConsecutivePairs(byRank) >= 5) {
      return { type: "five_pair_seq", label: "5 đôi thông", multiplier: 3 };
    }

    // 6 đôi bất kỳ
    let pairCount = 0;
    const keys = Object.keys(byRank);
    for (let i = 0; i < keys.length; i += 1) {
      pairCount += Math.floor(byRank[keys[i]].length / 2);
    }
    if (pairCount >= 6) {
      return { type: "six_pairs", label: "6 đôi bất kỳ", multiplier: 2 };
    }

    return null;
  }

  function calculateThoiPenalty(hand, baseBet) {
    const byRank = groupByRank(hand);
    let penalty = 0;
    const labels = [];

    // 2s (skipping quad of 2s handled separately)
    const twos = byRank["2"] || [];
    if (twos.length === 4) {
      penalty += 8 * baseBet;
      labels.push("tứ quý 2");
    } else if (twos.length > 0) {
      for (let i = 0; i < twos.length; i += 1) {
        const red = isRedTwo(twos[i]);
        penalty += (red ? 2 : 1) * baseBet;
        labels.push(red ? "heo đỏ " + twos[i].id : "heo đen " + twos[i].id);
      }
    }

    // Quads (excluding 2s)
    const usedRanks = new Set();
    for (let rv = 0; rv < 12; rv += 1) {
      const r = RANKS[rv];
      if (byRank[r] && byRank[r].length === 4) {
        penalty += 4 * baseBet;
        labels.push("tứ quý " + r);
        usedRanks.add(r);
      }
    }

    // Consecutive pairs (đôi thông) not already counted in a quad
    let run = 0;
    for (let rv = 0; rv < 12; rv += 1) {
      const r = RANKS[rv];
      if (!usedRanks.has(r) && byRank[r] && byRank[r].length >= 2) {
        run += 1;
      } else {
        if (run >= 4) {
          penalty += 5 * baseBet;
          labels.push(run + " đôi thông");
        } else if (run === 3) {
          penalty += 3 * baseBet;
          labels.push("3 đôi thông");
        }
        run = 0;
      }
    }
    if (run >= 4) {
      penalty += 5 * baseBet;
      labels.push(run + " đôi thông");
    } else if (run === 3) {
      penalty += 3 * baseBet;
      labels.push("3 đôi thông");
    }

    return { amount: penalty, labels };
  }

  function flushCurrentChop(state) {
    if (state.currentChop) {
      state.chopEvents.push({
        from: state.currentChop.victimId,
        to: state.currentChop.chopperId,
        amount: state.currentChop.totalPenalty,
        label: state.currentChop.labels.join(" + ")
      });
      state.currentChop = null;
    }
  }

  function generateValidCombos(hand, targetCombo, mustPlayCardId) {
    const sorted = sortCards(hand);
    const byRank = groupByRank(sorted);
    const combos = [];

    function pushIfValid(cards) {
      if (mustPlayCardId && !cards.some((c) => c.id === mustPlayCardId)) return;
      const combo = classifyCombo(cards);
      if (combo && canBeat(combo, targetCombo)) {
        combos.push(combo);
      }
    }

    const needAllTypes = !targetCombo;
    const tType = targetCombo ? targetCombo.type : null;
    const tLen = targetCombo ? targetCombo.length : 0;

    // Singles
    if (needAllTypes || tType === "single") {
      for (let i = 0; i < sorted.length; i += 1) {
        pushIfValid([sorted[i]]);
      }
    }

    // Pairs
    if (needAllTypes || tType === "pair") {
      for (let rv = 0; rv < RANKS.length; rv += 1) {
        const grp = byRank[RANKS[rv]];
        if (!grp || grp.length < 2) continue;
        // Emit lowest pair and highest pair if >2 cards, or all pairs for small groups
        for (let i = 0; i < grp.length; i += 1) {
          for (let j = i + 1; j < grp.length; j += 1) {
            pushIfValid([grp[i], grp[j]]);
          }
        }
      }
    }

    // Triples
    if (needAllTypes || tType === "triple") {
      for (let rv = 0; rv < RANKS.length; rv += 1) {
        const grp = byRank[RANKS[rv]];
        if (!grp || grp.length < 3) continue;
        for (let i = 0; i < grp.length; i += 1) {
          for (let j = i + 1; j < grp.length; j += 1) {
            for (let k = j + 1; k < grp.length; k += 1) {
              pushIfValid([grp[i], grp[j], grp[k]]);
            }
          }
        }
      }
    }

    // Quads (can lead, beat quad, or chop 2 / pair 2 / 3 đôi thông)
    if (
      needAllTypes ||
      tType === "quad" ||
      (tType === "single" && targetCombo.rank === "2") ||
      (tType === "pair" && targetCombo.rank === "2") ||
      (tType === "double_seq" && targetCombo.pairCount === 3)
    ) {
      for (let rv = 0; rv < RANKS.length; rv += 1) {
        const grp = byRank[RANKS[rv]];
        if (grp && grp.length === 4) {
          pushIfValid(grp.slice());
        }
      }
    }

    // Straights (no 2)
    if (needAllTypes || tType === "straight") {
      const minLen = tType === "straight" ? tLen : 3;
      const maxLen = tType === "straight" ? tLen : 12;
      for (let start = 0; start < 12; start += 1) {
        if (!byRank[RANKS[start]]) continue;
        for (let len = minLen; len <= maxLen && start + len <= 12; len += 1) {
          let ok = true;
          for (let off = 0; off < len; off += 1) {
            if (!byRank[RANKS[start + off]]) {
              ok = false;
              break;
            }
          }
          if (!ok) break;

          // Representative low card for each intermediate rank
          const chosen = [];
          for (let off = 0; off < len - 1; off += 1) {
            const grp = byRank[RANKS[start + off]];
            const must = mustPlayCardId ? grp.find((c) => c.id === mustPlayCardId) : null;
            chosen.push(must || grp[0]);
          }
          // Vary top card so suit tie-breaking works cleanly
          const topGrp = byRank[RANKS[start + len - 1]];
          for (let ti = 0; ti < topGrp.length; ti += 1) {
            pushIfValid(chosen.concat([topGrp[ti]]));
          }
        }
      }
    }

    // Double sequences (đôi thông, no 2) — can lead, beat double_seq, or chop 2 / pair 2 / quad
    if (
      needAllTypes ||
      tType === "double_seq" ||
      tType === "quad" ||
      (tType === "single" && targetCombo.rank === "2") ||
      (tType === "pair" && targetCombo.rank === "2")
    ) {
      for (let start = 0; start < 12; start += 1) {
        if (!byRank[RANKS[start]] || byRank[RANKS[start]].length < 2) continue;
        for (let pairs = 3; pairs <= 6 && start + pairs <= 12; pairs += 1) {
          let ok = true;
          for (let off = 0; off < pairs; off += 1) {
            const g = byRank[RANKS[start + off]];
            if (!g || g.length < 2) {
              ok = false;
              break;
            }
          }
          if (!ok) break;

          const chosen = [];
          for (let off = 0; off < pairs - 1; off += 1) {
            const grp = byRank[RANKS[start + off]];
            const must = mustPlayCardId ? grp.find((c) => c.id === mustPlayCardId) : null;
            if (must) {
              const other = grp.find((c) => c.id !== must.id);
              chosen.push(must, other);
            } else {
              chosen.push(grp[0], grp[1]);
            }
          }
          const topGrp = byRank[RANKS[start + pairs - 1]];
          pushIfValid(chosen.concat([topGrp[0], topGrp[1]]));
          if (topGrp.length > 2) {
            pushIfValid(chosen.concat([topGrp[topGrp.length - 2], topGrp[topGrp.length - 1]]));
          }
        }
      }
    }

    // Deduplicate by sorted card IDs
    const unique = [];
    const seenKeys = new Set();
    for (let i = 0; i < combos.length; i += 1) {
      const key = combos[i].cards.map((c) => c.id).join(",");
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        unique.push(combos[i]);
      }
    }
    return unique;
  }

  function settleGame(state, finishOrder, instantWinInfo) {
    flushCurrentChop(state);

    const baseBet = state.config.baseBet;
    const n = state.players.length;
    const balancesById = {};
    const rawDeltas = {};
    for (let i = 0; i < n; i += 1) {
      const p = state.players[i];
      balancesById[p.id] = typeof p.chips === "number" ? p.chips : 1000;
      rawDeltas[p.id] = 0;
    }

    const thoiEvents = [];
    const winnerId = finishOrder[0];

    if (instantWinInfo) {
      const pay = baseBet * instantWinInfo.multiplier;
      for (let i = 0; i < n; i += 1) {
        const p = state.players[i];
        if (p.id === winnerId) continue;
        rawDeltas[p.id] -= pay;
        rawDeltas[winnerId] += pay;
      }
    } else {
      // Base ranking payout (strictly zero-sum)
      let baseSchedule = [baseBet, -baseBet];
      if (n === 3) baseSchedule = [baseBet, 0, -baseBet];
      else if (n === 4) baseSchedule = [baseBet * 2, baseBet, -baseBet, -baseBet * 2];

      for (let r = 0; r < finishOrder.length; r += 1) {
        rawDeltas[finishOrder[r]] += baseSchedule[r] || 0;
      }

      // Chặt heo / chặt chồng transfers
      for (let i = 0; i < state.chopEvents.length; i += 1) {
        const ev = state.chopEvents[i];
        rawDeltas[ev.from] -= ev.amount;
        rawDeltas[ev.to] += ev.amount;
      }

      // Thối heo / hàng penalties (losers pay winner)
      if (state.config.enableThoiPenalty) {
        for (let i = 1; i < finishOrder.length; i += 1) {
          const pid = finishOrder[i];
          const p = state.players.find((pl) => pl.id === pid);
          if (!p || p.hand.length === 0) continue;
          const thoi = calculateThoiPenalty(p.hand, baseBet);
          if (thoi.amount > 0) {
            rawDeltas[pid] -= thoi.amount;
            rawDeltas[winnerId] += thoi.amount;
            thoiEvents.push({
              from: pid,
              to: winnerId,
              amount: thoi.amount,
              label: thoi.labels.join(", ")
            });
          }
        }
      }
    }

    const settled = CardChips.settleZeroSum(balancesById, rawDeltas);
    for (let i = 0; i < n; i += 1) {
      const p = state.players[i];
      p.chips = settled.balances[p.id];
      p.finishedRank = finishOrder.indexOf(p.id) + 1;
    }

    const rankLabels = n === 2 ? ["Nhất", "Bét"] : n === 3 ? ["Nhất", "Nhì", "Bét"] : ["Nhất", "Nhì", "Ba", "Bét"];
    const rankings = finishOrder.map((pid, idx) => {
      const p = state.players.find((pl) => pl.id === pid);
      return {
        playerId: pid,
        name: p ? p.name : pid,
        rank: idx + 1,
        rankLabel: rankLabels[idx] || "#" + (idx + 1),
        cardsLeft: p ? p.hand.length : 0,
        chipDelta: settled.deltas[pid] || 0,
        chipsAfter: settled.balances[pid]
      };
    });

    const winner = state.players.find((p) => p.id === winnerId);
    const reason = instantWinInfo
      ? (winner ? winner.name : winnerId) + " TỚI TRẮNG: " + instantWinInfo.label + "!"
      : (winner ? winner.name : winnerId) + " về Nhất!";

    state.thoiEvents = thoiEvents;
    state.status = "finished";
    state.result = {
      winnerId,
      winners: [winnerId],
      isDraw: false,
      reason,
      instantWin: instantWinInfo || null,
      rankings,
      chipDeltas: settled.deltas,
      chopEvents: clone(state.chopEvents),
      thoiEvents: clone(thoiEvents)
    };
  }

  function nextActivePlayerIndex(state, fromIdx) {
    const n = state.players.length;
    for (let step = 1; step <= n; step += 1) {
      const idx = (fromIdx + step) % n;
      if (state.players[idx].hand.length > 0 && state.players[idx].finishedRank === null) {
        return idx;
      }
    }
    return fromIdx;
  }

  function nextTrickEligiblePlayerIndex(state, fromIdx) {
    const n = state.players.length;
    const passed = new Set(state.passedPlayerIds);
    for (let step = 1; step <= n; step += 1) {
      const idx = (fromIdx + step) % n;
      const p = state.players[idx];
      if (p.hand.length > 0 && p.finishedRank === null && !passed.has(p.id)) {
        return idx;
      }
    }
    return -1;
  }

  function createState(config, players) {
    const cfg = config || {};
    const list = Array.isArray(players) ? players : [];
    if (list.length < 2 || list.length > 4) {
      throw new Error("Tiến Lên Miền Nam cần 2–4 người chơi.");
    }

    const baseBet = typeof cfg.baseBet === "number" && cfg.baseBet > 0 ? Math.floor(cfg.baseBet) : 50;
    const allowInstantWin = cfg.allowInstantWin !== false;
    const enableThoiPenalty = cfg.enableThoiPenalty !== false;
    const turnSeconds = typeof cfg.turnSeconds === "number" && cfg.turnSeconds > 0 ? cfg.turnSeconds : 20;
    const isFirstRound = cfg.isFirstRound !== false;
    const rng = typeof cfg.rng === "function" ? cfg.rng : undefined;

    const deck = CardDeck.cryptoShuffle(CardDeck.createDeck({ jokers: false }), rng);
    const dealt = CardDeck.deal(deck, list.length, 13);

    const normalizedPlayers = list.map((p, idx) => ({
      id: String(p.id),
      name: p.name ? String(p.name) : "Người chơi " + (idx + 1),
      seatIndex: idx,
      chips: typeof p.chips === "number" ? Math.max(0, Math.floor(p.chips)) : 1000,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      hand: sortCards(dealt.hands[idx] || []),
      finishedRank: null
    }));

    // Determine starting player (3S holder on first round, else seat 0 or previousWinnerId)
    let startIdx = 0;
    let mustPlayCardId = null;
    if (isFirstRound) {
      const threeSIdx = normalizedPlayers.findIndex((p) => p.hand.some((c) => c.id === "3S"));
      if (threeSIdx >= 0) {
        startIdx = threeSIdx;
        mustPlayCardId = "3S";
      }
    } else if (cfg.previousWinnerId) {
      const prevIdx = normalizedPlayers.findIndex((p) => p.id === String(cfg.previousWinnerId));
      if (prevIdx >= 0) startIdx = prevIdx;
    }

    const state = {
      game: "tien-len",
      config: {
        baseBet,
        allowInstantWin,
        enableThoiPenalty,
        turnSeconds,
        isFirstRound
      },
      players: normalizedPlayers,
      currentPlayerIndex: startIdx,
      lastPlay: null,
      passedPlayerIds: [],
      mustPlayCardId,
      playedCards: [],
      finishOrder: [],
      chopEvents: [],
      thoiEvents: [],
      currentChop: null,
      turnCount: 0,
      status: "playing",
      result: null,
      lastEvent: {
        type: "start",
        playerId: normalizedPlayers[startIdx].id,
        text: mustPlayCardId
          ? "Bắt đầu ván mới! " + normalizedPlayers[startIdx].name + " có 3♠ đi trước."
          : "Bắt đầu ván mới! " + normalizedPlayers[startIdx].name + " đi trước."
      }
    };

    // Check Tới trắng immediately after deal
    if (allowInstantWin) {
      let bestWin = null;
      let bestWinnerIdx = -1;
      for (let step = 0; step < normalizedPlayers.length; step += 1) {
        const idx = (startIdx + step) % normalizedPlayers.length;
        const winInfo = checkInstantWin(normalizedPlayers[idx].hand, isFirstRound);
        if (winInfo && (!bestWin || winInfo.multiplier > bestWin.multiplier)) {
          bestWin = winInfo;
          bestWinnerIdx = idx;
        }
      }
      if (bestWin && bestWinnerIdx >= 0) {
        const winner = normalizedPlayers[bestWinnerIdx];
        const order = [winner.id].concat(
          normalizedPlayers
            .filter((p) => p.id !== winner.id)
            .sort((a, b) => a.seatIndex - b.seatIndex)
            .map((p) => p.id)
        );
        state.finishOrder = order;
        settleGame(state, order, bestWin);
        state.lastEvent = {
          type: "instant_win",
          playerId: winner.id,
          text: winner.name + " TỚI TRẮNG (" + bestWin.label + ")!"
        };
      }
    }

    return state;
  }

  function isGameOver(state) {
    return !state || state.status === "finished" || Boolean(state.result);
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    return clone(state.result);
  }

  function getLegalActions(state, playerId) {
    if (isGameOver(state)) return [];
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.id !== String(playerId)) return [];
    if (state.passedPlayerIds.indexOf(current.id) >= 0) return [];

    const target = state.lastPlay ? state.lastPlay.combo : null;
    const combos = generateValidCombos(current.hand, target, state.lastPlay ? null : state.mustPlayCardId);

    const actions = [];
    if (state.lastPlay) {
      actions.push({ type: "pass", playerId: current.id });
    }
    for (let i = 0; i < combos.length; i += 1) {
      actions.push({
        type: "play",
        playerId: current.id,
        cards: combos[i].cards
      });
    }
    return actions;
  }

  function applyAction(state, action) {
    if (isGameOver(state)) {
      throw new Error("Ván đấu đã kết thúc.");
    }
    if (!action || !action.type) {
      throw new Error("Hành động không hợp lệ.");
    }
    const current = state.players[state.currentPlayerIndex];
    if (!current || current.id !== String(action.playerId)) {
      throw new Error("Chưa đến lượt của bạn.");
    }

    const next = clone(state);
    const player = next.players[next.currentPlayerIndex];

    if (action.type === "pass") {
      if (!next.lastPlay) {
        throw new Error("Bạn đang cầm cái, không thể bỏ lượt.");
      }
      if (next.passedPlayerIds.indexOf(player.id) < 0) {
        next.passedPlayerIds.push(player.id);
      }
      next.turnCount += 1;

      const nextIdx = nextTrickEligiblePlayerIndex(next, next.currentPlayerIndex);
      const ownerId = next.lastPlay.playerId;
      const owner = next.players.find((p) => p.id === ownerId);

      // Check if trick resets
      if (nextIdx === -1 || (next.players[nextIdx].id === ownerId)) {
        flushCurrentChop(next);
        next.lastPlay = null;
        next.passedPlayerIds = [];
        if (owner && owner.hand.length > 0 && owner.finishedRank === null) {
          next.currentPlayerIndex = next.players.indexOf(owner);
        } else {
          next.currentPlayerIndex = nextActivePlayerIndex(next, next.currentPlayerIndex);
        }
        next.lastEvent = {
          type: "trick_reset",
          playerId: player.id,
          text: player.name + " bỏ lượt · Vòng mới, " + next.players[next.currentPlayerIndex].name + " đi trước."
        };
      } else {
        next.currentPlayerIndex = nextIdx;
        next.lastEvent = {
          type: "pass",
          playerId: player.id,
          text: player.name + " bỏ lượt."
        };
      }
      return next;
    }

    if (action.type !== "play" || !Array.isArray(action.cards) || action.cards.length === 0) {
      throw new Error("Nước đánh không hợp lệ.");
    }

    // Resolve cards strictly from player's actual hand
    const handIds = new Set(player.hand.map((c) => c.id));
    const requestedCards = [];
    const seenReq = new Set();
    for (let i = 0; i < action.cards.length; i += 1) {
      const item = action.cards[i];
      const id = typeof item === "string" ? item : item && item.id;
      if (!id || !handIds.has(id) || seenReq.has(id)) {
        throw new Error("Lá bài không có trong tay bạn.");
      }
      seenReq.add(id);
      const cardObj = player.hand.find((c) => c.id === id);
      requestedCards.push(cardObj);
    }

    const combo = classifyCombo(requestedCards);
    if (!combo) {
      throw new Error("Bộ bài không hợp lệ.");
    }

    if (!next.lastPlay && next.mustPlayCardId) {
      if (!combo.cards.some((c) => c.id === next.mustPlayCardId)) {
        throw new Error("Lượt đầu tiên phải đánh có lá 3♠.");
      }
    }

    const targetCombo = next.lastPlay ? next.lastPlay.combo : null;
    if (!canBeat(combo, targetCombo)) {
      throw new Error("Bộ bài không chặt được bài trên bàn.");
    }

    // Track chặt heo / chặt chồng
    let chopText = "";
    if (targetCombo && isSpecialChop(combo, targetCombo)) {
      const penaltyAdd = getChopPenaltyValue(targetCombo, next.config.baseBet);
      const victimId = next.lastPlay.playerId;
      const victim = next.players.find((p) => p.id === victimId);
      if (next.currentChop && next.currentChop.chopperId === victimId) {
        next.currentChop = {
          victimId,
          chopperId: player.id,
          totalPenalty: next.currentChop.totalPenalty + penaltyAdd,
          labels: next.currentChop.labels.concat([comboValueLabel(combo) + " chặt chồng " + comboValueLabel(targetCombo)])
        };
        chopText = " · CHẶT CHỒNG " + (victim ? victim.name : "") + "!";
      } else {
        next.currentChop = {
          victimId,
          chopperId: player.id,
          totalPenalty: penaltyAdd,
          labels: [comboValueLabel(combo) + " chặt " + comboValueLabel(targetCombo)]
        };
        chopText = " · CHẶT " + comboValueLabel(targetCombo) + "!";
      }
    }

    // Remove played cards from hand
    const playSet = new Set(combo.cards.map((c) => c.id));
    player.hand = player.hand.filter((c) => !playSet.has(c.id));
    for (let i = 0; i < combo.cards.length; i += 1) {
      next.playedCards.push(combo.cards[i]);
    }
    next.mustPlayCardId = null;
    next.turnCount += 1;

    next.lastPlay = {
      playerId: player.id,
      playerName: player.name,
      cards: combo.cards,
      combo
    };

    // Check if player just emptied hand
    if (player.hand.length === 0) {
      next.finishOrder.push(player.id);
      player.finishedRank = next.finishOrder.length;

      const remaining = next.players.filter((p) => p.hand.length > 0 && p.finishedRank === null);
      if (remaining.length <= 1) {
        if (remaining.length === 1) {
          next.finishOrder.push(remaining[0].id);
        }
        settleGame(next, next.finishOrder, null);
        next.lastEvent = {
          type: "win",
          playerId: player.id,
          text: player.name + " đánh " + comboValueLabel(combo) + chopText + " · VỀ NHẤT!"
        };
        return next;
      }

      next.lastEvent = {
        type: "finished_player",
        playerId: player.id,
        text: player.name + " về hạng " + player.finishedRank + "!" + chopText
      };
    } else {
      next.lastEvent = {
        type: chopText ? "chop" : "play",
        playerId: player.id,
        text: player.name + " đánh " + comboValueLabel(combo) + chopText
      };
    }

    // Advance to next eligible player in current trick
    const nextIdx = nextTrickEligiblePlayerIndex(next, next.currentPlayerIndex);
    if (nextIdx === -1 || next.players[nextIdx].id === player.id) {
      flushCurrentChop(next);
      next.lastPlay = null;
      next.passedPlayerIds = [];
      next.currentPlayerIndex =
        player.hand.length > 0 ? next.players.indexOf(player) : nextActivePlayerIndex(next, next.currentPlayerIndex);
    } else {
      next.currentPlayerIndex = nextIdx;
    }

    return next;
  }

  function getPlayerView(state, playerId) {
    const viewerId = playerId === null || playerId === undefined ? null : String(playerId);
    const viewer = viewerId ? state.players.find((p) => p.id === viewerId) : null;
    const over = isGameOver(state);

    const handCounts = {};
    const revealedHands = over ? {} : null;
    const players = state.players.map((p) => {
      handCounts[p.id] = p.hand.length;
      if (over) {
        revealedHands[p.id] = clone(p.hand);
      }
      return {
        id: p.id,
        name: p.name,
        seatIndex: p.seatIndex,
        chips: p.chips,
        isBot: p.isBot,
        botLevel: p.botLevel,
        finishedRank: p.finishedRank,
        cardCount: p.hand.length
      };
    });

    const current = state.players[state.currentPlayerIndex] || null;
    return {
      game: "tien-len",
      viewerId,
      status: state.status,
      config: clone(state.config),
      players,
      currentPlayerIndex: state.currentPlayerIndex,
      currentPlayerId: current ? current.id : null,
      myHand: viewer ? clone(viewer.hand) : [],
      handCounts,
      lastPlay: state.lastPlay ? clone(state.lastPlay) : null,
      passedPlayerIds: state.passedPlayerIds.slice(),
      mustPlayCardId: viewer && current && viewer.id === current.id ? state.mustPlayCardId : null,
      playedCards: clone(state.playedCards),
      chopEvents: clone(state.chopEvents),
      currentChop: state.currentChop ? clone(state.currentChop) : null,
      finishOrder: state.finishOrder.slice(),
      turnCount: state.turnCount,
      lastEvent: state.lastEvent ? clone(state.lastEvent) : null,
      revealedHands,
      result: over ? clone(state.result) : null
    };
  }

  return {
    RANKS,
    SUITS,
    RANK_VALUE,
    SUIT_VALUE,
    cardPower,
    sortCards,
    comboValueLabel,
    classifyCombo,
    canBeat,
    checkInstantWin,
    calculateThoiPenalty,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView
  };
});
