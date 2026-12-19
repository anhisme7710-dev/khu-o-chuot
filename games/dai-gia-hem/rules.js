(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["dai-gia-hem"] = root.KOC.GameModules["dai-gia-hem"] || {};
    root.KOC.GameModules["dai-gia-hem"]["rules"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DATA =
    typeof require === "function"
      ? require("./data.js")
      : globalThis.KOC.GameModules["dai-gia-hem"].data;

  const BOARD_SIZE = DATA.BOARD_SIZE;
  const TILES = DATA.TILES;
  const GROUPS = DATA.GROUPS;
  const MAX_HOUSES = DATA.MAX_HOUSES;
  const MAX_STOREFRONTS = DATA.MAX_STOREFRONTS;
  const JAIL_TILE = DATA.JAIL_TILE;
  const JAIL_FINE = DATA.JAIL_FINE;
  const GO_SALARY = DATA.GO_SALARY;

  function getCryptoRng() {
    if (typeof globalThis !== "undefined" && globalThis.crypto && globalThis.crypto.getRandomValues) {
      return () => {
        const buf = new Uint32Array(1);
        globalThis.crypto.getRandomValues(buf);
        return buf[0] / 4294967296;
      };
    }
    if (typeof require === "function") {
      try {
        const { webcrypto } = require("node:crypto");
        if (webcrypto && webcrypto.getRandomValues) {
          return () => {
            const buf = new Uint32Array(1);
            webcrypto.getRandomValues(buf);
            return buf[0] / 4294967296;
          };
        }
      } catch (_e) {
        // fallback below
      }
    }
    return Math.random;
  }

  function shuffle(items, rng) {
    const fn = typeof rng === "function" ? rng : getCryptoRng();
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(fn() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function rollDie(rng) {
    const fn = typeof rng === "function" ? rng : getCryptoRng();
    return 1 + Math.floor(fn() * 6);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function stripPrivate(value) {
    if (Array.isArray(value)) return value.map(stripPrivate);
    if (value && typeof value === "object") {
      const out = {};
      for (const k of Object.keys(value)) {
        if (k.startsWith("_")) continue;
        out[k] = stripPrivate(value[k]);
      }
      return out;
    }
    return value;
  }

  function addLog(state, text) {
    if (!Array.isArray(state.log)) state.log = [];
    state.log.push({ turn: state.turnNumber, text });
    if (state.log.length > 60) state.log = state.log.slice(-60);
  }

  function getPlayer(state, playerId) {
    return state.players.find((p) => p.id === playerId) || null;
  }

  function activePlayers(state) {
    return state.players.filter((p) => !p.bankrupt);
  }

  function ownsFullGroup(state, playerId, group) {
    const idxs = GROUPS[group];
    if (!idxs) return false;
    return idxs.every((i) => state.properties[i] && state.properties[i].ownerId === playerId);
  }

  function anyMortgagedInGroup(state, group) {
    const idxs = GROUPS[group];
    if (!idxs) return false;
    return idxs.some((i) => state.properties[i] && state.properties[i].mortgaged);
  }

  function countOwnedByType(state, playerId, type) {
    let n = 0;
    for (let i = 0; i < TILES.length; i++) {
      if (TILES[i].type === type && state.properties[i] && state.properties[i].ownerId === playerId) {
        n++;
      }
    }
    return n;
  }

  function countHousesAndStorefronts(state) {
    let houses = 0;
    let storefronts = 0;
    for (const k of Object.keys(state.properties)) {
      const prop = state.properties[k];
      if (!prop) continue;
      if (prop.houses === 5) storefronts++;
      else houses += prop.houses || 0;
    }
    return { houses, storefronts };
  }

  function getNetWorth(state, playerId) {
    const p = getPlayer(state, playerId);
    if (!p || p.bankrupt) return 0;
    let worth = p.cash;
    for (const k of Object.keys(state.properties)) {
      const prop = state.properties[k];
      if (!prop || prop.ownerId !== playerId) continue;
      const tile = TILES[Number(k)];
      if (!tile) continue;
      worth += prop.mortgaged ? Math.floor(tile.price / 2) : tile.price;
      if (prop.houses > 0 && tile.houseCost) {
        worth += prop.houses * Math.floor(tile.houseCost / 2);
      }
    }
    return worth;
  }

  // Strictly conserved transfers
  function bankToPlayer(state, player, amount) {
    const actual = Math.max(0, Math.min(state.bankCash, Math.round(amount)));
    state.bankCash -= actual;
    player.cash += actual;
    return actual;
  }

  function playerToBank(state, player, amount) {
    const a = Math.max(0, Math.round(amount));
    player.cash -= a;
    state.bankCash += a;
    return a;
  }

  function playerToPlayer(from, to, amount) {
    const a = Math.max(0, Math.round(amount));
    from.cash -= a;
    to.cash += a;
    return a;
  }

  function calculateRent(state, tileIndex, diceTotal) {
    const tile = TILES[tileIndex];
    const prop = state.properties[tileIndex];
    if (!prop || !prop.ownerId || prop.mortgaged) return 0;
    if (tile.type === "station") {
      const count = countOwnedByType(state, prop.ownerId, "station");
      return DATA.STATION_RENTS[Math.min(4, count)];
    }
    if (tile.type === "utility") {
      const count = countOwnedByType(state, prop.ownerId, "utility");
      const mult = DATA.UTILITY_MULTIPLIERS[Math.min(2, count)];
      return mult * Math.max(2, diceTotal || 7);
    }
    if (tile.type === "property") {
      const h = prop.houses || 0;
      if (h > 0) return tile.rent[Math.min(5, h)];
      const base = tile.rent[0];
      return ownsFullGroup(state, prop.ownerId, tile.group) && !anyMortgagedInGroup(state, tile.group)
        ? base * 2
        : base;
    }
    return 0;
  }

  function chargePlayer(state, player, creditorId, amount, reason) {
    const a = Math.max(0, Math.round(amount));
    if (a === 0) return;
    if (player.cash >= a) {
      if (creditorId) {
        const cred = getPlayer(state, creditorId);
        if (cred && !cred.bankrupt) playerToPlayer(player, cred, a);
        else playerToBank(state, player, a);
      } else {
        playerToBank(state, player, a);
      }
      return;
    }
    // Enter debt phase (must sell/mortgage/trade or declare bankruptcy)
    state.debt = { playerId: player.id, creditorId: creditorId || null, amount: a, reason };
    state.phase = "debt";
    addLog(state, `${player.name} thiếu tiền trả ${a} xu (${reason}). Cần bán nhà, thế chấp hoặc tuyên bố phá sản.`);
  }

  function sendToJail(state, player) {
    player.position = JAIL_TILE;
    player.inJail = true;
    player.jailTurns = 0;
    player.doublesCount = 0;
    state.extraTurn = false;
    state.phase = "post_roll";
    addLog(state, `${player.name} bị đưa vào Đồn Phạt (ô ${JAIL_TILE}).`);
  }

  function checkGameOverCondition(state) {
    const alive = activePlayers(state);
    if (state.config && state.config.teamMode && state.players.length === 4) {
      const teamsAlive = new Set(alive.map((p) => p.team));
      if (teamsAlive.size <= 1) {
        const winTeam = teamsAlive.size === 1 ? [...teamsAlive][0] : 0;
        const winners = state.players.filter((p) => p.team === winTeam);
        state.phase = "over";
        state.winnerId = winners[0].id;
        state.winnerIds = winners.map((p) => p.id);
        state.currentPlayerId = null;
        state.reason = "team-victory";
        addLog(state, `Đội ${winTeam + 1} (${winners.map((w) => w.name).join(" & ")}) giành chiến thắng!`);
        return true;
      }
    } else if (alive.length <= 1) {
      state.phase = "over";
      state.winnerId = alive.length === 1 ? alive[0].id : null;
      state.winnerIds = state.winnerId ? [state.winnerId] : [];
      state.currentPlayerId = null;
      state.reason = "last-standing";
      if (alive.length === 1) addLog(state, `${alive[0].name} là Đại Gia Hẻm cuối cùng!`);
      return true;
    }

    const maxTurns = (state.config && state.config.maxTurns) || 400;
    const timeLimitMs = (state.config && state.config.timeLimitMinutes > 0)
      ? state.config.timeLimitMinutes * 60000
      : 0;
    const timeUp = timeLimitMs > 0 && state.startedAtMs && (Date.now() - state.startedAtMs >= timeLimitMs);

    if (state.turnNumber >= maxTurns || timeUp) {
      const ranked = alive
        .map((p) => ({ p, worth: getNetWorth(state, p.id) }))
        .sort((a, b) => b.worth - a.worth);
      const topWorth = ranked[0] ? ranked[0].worth : 0;
      const winners = ranked.filter((r) => r.worth === topWorth).map((r) => r.p.id);
      state.phase = "over";
      state.isDraw = winners.length > 1;
      state.winnerId = winners.length === 1 ? winners[0] : null;
      state.winnerIds = winners;
      state.currentPlayerId = null;
      state.reason = timeUp ? "time-limit" : "max-turns";
      addLog(state, `Hết giờ! Xét tổng tài sản: ${ranked[0].p.name} dẫn đầu với ${topWorth} xu.`);
      return true;
    }
    return false;
  }

  function advanceTurn(state) {
    if (checkGameOverCondition(state)) return;
    const curr = getPlayer(state, state.currentPlayerId);
    if (curr && !curr.bankrupt && !curr.inJail && state.extraTurn) {
      state.extraTurn = false;
      state.phase = "roll";
      addLog(state, `${curr.name} đổ đôi nên được đi thêm lượt!`);
      return;
    }
    state.extraTurn = false;
    const currIdx = state.players.findIndex((p) => p.id === state.currentPlayerId);
    let nextIdx = currIdx;
    for (let i = 1; i <= state.players.length; i++) {
      const cand = (currIdx + i) % state.players.length;
      if (!state.players[cand].bankrupt) {
        nextIdx = cand;
        break;
      }
    }
    state.currentPlayerId = state.players[nextIdx].id;
    state.turnNumber += 1;
    state.phase = "roll";
    state.tradesThisTurn = 0;
    if (state.players[nextIdx].doublesCount) state.players[nextIdx].doublesCount = 0;
    checkGameOverCondition(state);
  }

  function drawCard(state, deckName, rng) {
    const key = deckName === "ba-tam" ? "_baTamDeck" : "_hopThuDeck";
    const source = deckName === "ba-tam" ? DATA.BA_TAM_CARDS : DATA.HOP_THU_CARDS;
    if (!Array.isArray(state[key]) || state[key].length === 0) {
      state[key] = shuffle(source.map((c) => c.id), rng);
    }
    const cardId = state[key].shift();
    const card = source.find((c) => c.id === cardId) || source[0];
    if (!card.keepable) {
      state[key].push(card.id);
    }
    return card;
  }

  function resolveLanding(state, player, diceTotal, rng, depth) {
    if (depth > 4) {
      state.phase = "post_roll";
      return;
    }
    const tile = TILES[player.position];
    state.lastMove = {
      type: "land",
      playerId: player.id,
      tileIndex: tile.index,
      tileName: tile.name
    };

    if (tile.type === "go" || tile.type === "parking" || tile.type === "jail") {
      addLog(state, `${player.name} ghé ${tile.name}.`);
      state.phase = "post_roll";
      return;
    }

    if (tile.type === "go_to_jail") {
      sendToJail(state, player);
      return;
    }

    if (tile.type === "tax") {
      addLog(state, `${player.name} gặp ${tile.name}: phải nộp ${tile.amount} xu.`);
      state.phase = "post_roll";
      chargePlayer(state, player, null, tile.amount, tile.name);
      return;
    }

    if (tile.type === "card") {
      const card = drawCard(state, tile.deck, rng);
      state.lastCard = { deck: tile.deck, id: card.id, title: card.title, text: card.text, playerId: player.id };
      addLog(state, `${player.name} rút thẻ [${card.title}]: ${card.text}`);
      state.phase = "post_roll";

      if (card.effect === "gain") {
        bankToPlayer(state, player, card.amount);
      } else if (card.effect === "pay") {
        chargePlayer(state, player, null, card.amount, card.title);
      } else if (card.effect === "jail_free") {
        player.jailFreeCards = (player.jailFreeCards || 0) + 1;
      } else if (card.effect === "go_to_jail") {
        sendToJail(state, player);
      } else if (card.effect === "move_to") {
        if (card.collectGo && card.target < player.position) {
          bankToPlayer(state, player, GO_SALARY);
          addLog(state, `${player.name} qua Cổng Hẻm nhận +${GO_SALARY} xu.`);
        }
        player.position = card.target;
        resolveLanding(state, player, diceTotal, rng, depth + 1);
      } else if (card.effect === "move_rel") {
        player.position = (player.position + card.delta + BOARD_SIZE) % BOARD_SIZE;
        resolveLanding(state, player, diceTotal, rng, depth + 1);
      } else if (card.effect === "move_nearest_station") {
        const stations = [4, 13, 22, 31];
        const target = stations.find((s) => s > player.position) ?? stations[0];
        if (target < player.position) bankToPlayer(state, player, GO_SALARY);
        player.position = target;
        resolveLanding(state, player, diceTotal, rng, depth + 1);
      } else if (card.effect === "move_nearest_utility") {
        const utils = [11, 25];
        const target = utils.find((s) => s > player.position) ?? utils[0];
        if (target < player.position) bankToPlayer(state, player, GO_SALARY);
        player.position = target;
        resolveLanding(state, player, diceTotal, rng, depth + 1);
      } else if (card.effect === "repairs") {
        let total = 0;
        for (const k of Object.keys(state.properties)) {
          const prop = state.properties[k];
          if (!prop || prop.ownerId !== player.id) continue;
          if (prop.houses === 5) total += card.perStorefront;
          else total += (prop.houses || 0) * card.perHouse;
        }
        if (total > 0) chargePlayer(state, player, null, total, card.title);
      } else if (card.effect === "pay_each") {
        const others = activePlayers(state).filter((p) => p.id !== player.id);
        const total = others.length * card.amount;
        if (player.cash >= total) {
          for (const o of others) playerToPlayer(player, o, card.amount);
        } else {
          chargePlayer(state, player, null, total, card.title);
        }
      } else if (card.effect === "collect_each") {
        const others = activePlayers(state).filter((p) => p.id !== player.id);
        for (const o of others) {
          const paid = Math.min(Math.max(0, o.cash), card.amount);
          playerToPlayer(o, player, paid);
        }
      }
      return;
    }

    // Buyable tile (property / station / utility)
    const prop = state.properties[tile.index];
    if (!prop || !prop.ownerId) {
      state.phase = "buy";
      addLog(state, `${player.name} tới đất trống ${tile.name} (giá ${tile.price} xu).`);
      return;
    }

    if (prop.ownerId === player.id) {
      addLog(state, `${player.name} về thăm đất nhà ${tile.name}.`);
      state.phase = "post_roll";
      return;
    }

    const owner = getPlayer(state, prop.ownerId);
    if (!owner || owner.bankrupt) {
      state.phase = "post_roll";
      return;
    }

    if (state.config && state.config.teamMode && owner.team === player.team) {
      addLog(state, `${player.name} ghé đất đồng đội ${owner.name} (${tile.name}) — miễn phí thuê!`);
      state.phase = "post_roll";
      return;
    }

    if (prop.mortgaged) {
      addLog(state, `${tile.name} đang thế chấp — ${player.name} không phải trả tiền thuê.`);
      state.phase = "post_roll";
      return;
    }

    const rent = calculateRent(state, tile.index, diceTotal);
    addLog(state, `${player.name} trả ${rent} xu tiền thuê cho ${owner.name} tại ${tile.name}.`);
    state.phase = "post_roll";
    chargePlayer(state, player, owner.id, rent, `Thuê ${tile.name}`);
  }

  function startAuction(state, tileIndex) {
    const bidders = activePlayers(state).map((p) => p.id);
    if (bidders.length === 0) {
      state.phase = "post_roll";
      return;
    }
    state.phase = "auction";
    state.auction = {
      tileIndex,
      currentBid: 0,
      highestBidderId: null,
      activeBidderIds: bidders,
      currentBidderId: bidders[0]
    };
    addLog(state, `Mở đấu giá ô ${TILES[tileIndex].name}!`);
  }

  function createState(config, players, rng) {
    if (!Array.isArray(players) || players.length < 2 || players.length > 6) {
      throw new Error("Đại Gia Hẻm requires 2–6 players.");
    }
    const cfg = config && typeof config === "object" ? clone(config) : {};
    const startingCash = [1000, 1500, 2000].includes(Number(cfg.startingCash))
      ? Number(cfg.startingCash)
      : 1500;
    const teamMode = Boolean(cfg.teamMode) && players.length === 4;
    const normalizedConfig = {
      startingCash,
      enableAuction: cfg.enableAuction !== false,
      teamMode,
      timeLimitMinutes: Number(cfg.timeLimitMinutes) || 0,
      maxTurns: Number(cfg.maxTurns) || 400
    };

    const normalizedPlayers = players.map((p, idx) => ({
      id: p.id,
      name: p.name || `Người chơi ${idx + 1}`,
      isBot: Boolean(p.isBot),
      botLevel: p.botLevel || "medium",
      tokenId: p.tokenId || DATA.TOKENS[idx % DATA.TOKENS.length].id,
      team: teamMode ? idx % 2 : idx,
      cash: startingCash,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      doublesCount: 0,
      bankrupt: false
    }));

    const initialTotalMoney = DATA.INITIAL_BANK_CASH + normalizedPlayers.length * startingCash;

    return {
      size: BOARD_SIZE,
      config: normalizedConfig,
      players: normalizedPlayers,
      properties: {},
      bankCash: DATA.INITIAL_BANK_CASH,
      initialTotalMoney,
      currentPlayerId: normalizedPlayers[0].id,
      phase: "roll",
      turnNumber: 1,
      extraTurn: false,
      lastDice: null,
      lastCard: null,
      lastMove: null,
      auction: null,
      debt: null,
      pendingTrade: null,
      tradesThisTurn: 0,
      startedAtMs: Date.now(),
      winnerId: null,
      winnerIds: [],
      isDraw: false,
      reason: null,
      log: [{ turn: 1, text: `Ván Đại Gia Hẻm bắt đầu! Mỗi người nhận ${startingCash} xu.` }],
      _baTamDeck: shuffle(DATA.BA_TAM_CARDS.map((c) => c.id), rng),
      _hopThuDeck: shuffle(DATA.HOP_THU_CARDS.map((c) => c.id), rng)
    };
  }

  function isGameOver(state) {
    return Boolean(state && (state.phase === "over" || state.winnerId !== null || state.isDraw));
  }

  function addManagementActions(state, player, out) {
    if (player.bankrupt) return;
    const counts = countHousesAndStorefronts(state);

    for (let i = 0; i < TILES.length; i++) {
      const tile = TILES[i];
      const prop = state.properties[i];
      if (!prop || prop.ownerId !== player.id) continue;

      if (tile.type === "property") {
        const groupIdxs = GROUPS[tile.group];
        const houseCounts = groupIdxs.map((gi) => (state.properties[gi] ? state.properties[gi].houses || 0 : 0));
        const minH = Math.min(...houseCounts);
        const maxH = Math.max(...houseCounts);
        const myH = prop.houses || 0;

        // Build house (even build rule + bank limits)
        if (
          ownsFullGroup(state, player.id, tile.group) &&
          !anyMortgagedInGroup(state, tile.group) &&
          myH < 5 &&
          myH === minH &&
          player.cash >= tile.houseCost
        ) {
          const needStorefront = myH === 4;
          if ((needStorefront && counts.storefronts < MAX_STOREFRONTS) || (!needStorefront && counts.houses < MAX_HOUSES)) {
            out.push({ type: "build_house", playerId: player.id, tileIndex: i });
          }
        }

        // Sell house (even sell rule)
        if (myH > 0 && myH === maxH) {
          const canDowngrade = myH < 5 || counts.houses + 4 <= MAX_HOUSES;
          if (canDowngrade) {
            out.push({ type: "sell_house", playerId: player.id, tileIndex: i });
          }
        }
      }

      // Mortgage / Unmortgage
      if (!prop.mortgaged) {
        const groupHasHouses =
          tile.type === "property" &&
          GROUPS[tile.group].some((gi) => state.properties[gi] && (state.properties[gi].houses || 0) > 0);
        if (!groupHasHouses) {
          out.push({ type: "mortgage", playerId: player.id, tileIndex: i });
        }
      } else {
        const cost = Math.ceil(tile.mortgage * 1.1);
        if (player.cash >= cost) {
          out.push({ type: "unmortgage", playerId: player.id, tileIndex: i });
        }
      }
    }
  }

  function getLegalActions(state, playerId) {
    if (!state || isGameOver(state)) return [];
    const player = getPlayer(state, playerId);
    if (!player || player.bankrupt) return [];
    const out = [];

    if (state.phase === "auction" && state.auction) {
      if (state.auction.currentBidderId !== playerId) return [];
      const minBid = state.auction.currentBid + 10;
      if (player.cash >= minBid) {
        out.push({ type: "bid", playerId, amount: minBid });
        if (player.cash >= state.auction.currentBid + 50) {
          out.push({ type: "bid", playerId, amount: state.auction.currentBid + 50 });
        }
      }
      out.push({ type: "pass_bid", playerId });
      return out;
    }

    if (state.phase === "trade" && state.pendingTrade) {
      if (state.pendingTrade.toPlayerId !== playerId) return [];
      out.push({ type: "accept_trade", playerId });
      out.push({ type: "decline_trade", playerId });
      return out;
    }

    if (state.phase === "debt" && state.debt) {
      if (state.debt.playerId !== playerId) return [];
      if (player.cash >= state.debt.amount) {
        out.push({ type: "pay_debt", playerId });
      }
      addManagementActions(state, player, out);
      out.push({ type: "declare_bankruptcy", playerId });
      return out;
    }

    if (state.currentPlayerId !== playerId) return [];

    if (state.phase === "roll") {
      if (player.inJail) {
        out.push({ type: "roll_jail", playerId });
        if (player.cash >= JAIL_FINE) out.push({ type: "pay_jail", playerId });
        if ((player.jailFreeCards || 0) > 0) out.push({ type: "use_jail_card", playerId });
      } else {
        out.push({ type: "roll", playerId });
      }
      addManagementActions(state, player, out);
      return out;
    }

    if (state.phase === "buy") {
      const tile = TILES[player.position];
      if (tile && tile.price && player.cash >= tile.price) {
        out.push({ type: "buy", playerId, tileIndex: tile.index });
      }
      out.push({ type: "decline_buy", playerId, tileIndex: player.position });
      addManagementActions(state, player, out);
      return out;
    }

    if (state.phase === "post_roll") {
      addManagementActions(state, player, out);
      out.push({ type: "end_turn", playerId });
      return out;
    }

    return out;
  }

  function applyAction(state, action, rng) {
    if (!state) throw new Error("State is required.");
    if (isGameOver(state)) throw new Error("Game is already over.");
    if (!action || !action.type || !action.playerId) throw new Error("Invalid action.");

    const next = clone(state);
    const player = getPlayer(next, action.playerId);
    if (!player || player.bankrupt) throw new Error("Player not active.");

    const type = action.type;

    if (type === "roll") {
      if (next.currentPlayerId !== player.id || next.phase !== "roll" || player.inJail) {
        throw new Error("Illegal roll.");
      }
      const d1 = rollDie(rng);
      const d2 = rollDie(rng);
      const total = d1 + d2;
      const isDouble = d1 === d2;
      next.lastDice = [d1, d2];

      if (isDouble) {
        player.doublesCount = (player.doublesCount || 0) + 1;
        if (player.doublesCount >= 3) {
          addLog(next, `${player.name} đổ đôi lần 3 (${d1}+${d2}) — vào Đồn Phạt!`);
          sendToJail(next, player);
          return next;
        }
        next.extraTurn = true;
      } else {
        player.doublesCount = 0;
        next.extraTurn = false;
      }

      const oldPos = player.position;
      const newPos = (oldPos + total) % BOARD_SIZE;
      if (newPos < oldPos) {
        bankToPlayer(next, player, GO_SALARY);
        addLog(next, `${player.name} đổ ${d1}+${d2}=${total}, qua Cổng Hẻm nhận +${GO_SALARY} xu.`);
      } else {
        addLog(next, `${player.name} đổ ${d1}+${d2}=${total}, tiến tới ${TILES[newPos].name}.`);
      }
      player.position = newPos;
      resolveLanding(next, player, total, rng, 0);
      return next;
    }

    if (type === "roll_jail") {
      if (next.currentPlayerId !== player.id || next.phase !== "roll" || !player.inJail) {
        throw new Error("Illegal roll_jail.");
      }
      const d1 = rollDie(rng);
      const d2 = rollDie(rng);
      const total = d1 + d2;
      next.lastDice = [d1, d2];
      if (d1 === d2) {
        player.inJail = false;
        player.jailTurns = 0;
        next.extraTurn = false;
        const newPos = (player.position + total) % BOARD_SIZE;
        player.position = newPos;
        addLog(next, `${player.name} đổ đôi (${d1}+${d2}) thoát Đồn Phạt, tiến tới ${TILES[newPos].name}.`);
        resolveLanding(next, player, total, rng, 0);
      } else {
        player.jailTurns = (player.jailTurns || 0) + 1;
        if (player.jailTurns >= 3) {
          player.inJail = false;
          player.jailTurns = 0;
          addLog(next, `${player.name} hết 3 lượt Đồn Phạt, nộp phạt ${JAIL_FINE} xu và ra ngoài.`);
          const newPos = (player.position + total) % BOARD_SIZE;
          player.position = newPos;
          next.phase = "post_roll";
          chargePlayer(next, player, null, JAIL_FINE, "Phạt Đồn Phạt");
          if (next.phase !== "debt") resolveLanding(next, player, total, rng, 0);
        } else {
          addLog(next, `${player.name} đổ ${d1}+${d2} chưa thoát Đồn Phạt (${player.jailTurns}/3).`);
          next.phase = "post_roll";
        }
      }
      return next;
    }

    if (type === "pay_jail") {
      if (next.currentPlayerId !== player.id || next.phase !== "roll" || !player.inJail) {
        throw new Error("Illegal pay_jail.");
      }
      if (player.cash < JAIL_FINE) throw new Error("Not enough cash to pay jail fine.");
      playerToBank(next, player, JAIL_FINE);
      player.inJail = false;
      player.jailTurns = 0;
      addLog(next, `${player.name} nộp ${JAIL_FINE} xu ra khỏi Đồn Phạt.`);
      return next;
    }

    if (type === "use_jail_card") {
      if (next.currentPlayerId !== player.id || next.phase !== "roll" || !player.inJail || (player.jailFreeCards || 0) <= 0) {
        throw new Error("Illegal use_jail_card.");
      }
      player.jailFreeCards -= 1;
      player.inJail = false;
      player.jailTurns = 0;
      addLog(next, `${player.name} dùng thẻ miễn phạt ra khỏi Đồn Phạt.`);
      return next;
    }

    if (type === "buy") {
      if (next.currentPlayerId !== player.id || next.phase !== "buy") {
        throw new Error("Illegal buy.");
      }
      const tile = TILES[player.position];
      if (!tile || !tile.price || (next.properties[tile.index] && next.properties[tile.index].ownerId)) {
        throw new Error("Tile not buyable.");
      }
      if (player.cash < tile.price) throw new Error("Insufficient cash to buy.");
      playerToBank(next, player, tile.price);
      next.properties[tile.index] = { ownerId: player.id, houses: 0, mortgaged: false };
      addLog(next, `${player.name} mua ${tile.name} giá ${tile.price} xu.`);
      next.phase = "post_roll";
      return next;
    }

    if (type === "decline_buy") {
      if (next.currentPlayerId !== player.id || next.phase !== "buy") {
        throw new Error("Illegal decline_buy.");
      }
      const tile = TILES[player.position];
      if (next.config && next.config.enableAuction) {
        startAuction(next, tile.index);
      } else {
        addLog(next, `${player.name} bỏ qua ${tile.name}.`);
        next.phase = "post_roll";
      }
      return next;
    }

    if (type === "bid") {
      if (next.phase !== "auction" || !next.auction || next.auction.currentBidderId !== player.id) {
        throw new Error("Illegal bid.");
      }
      const amount = Math.round(Number(action.amount));
      if (!Number.isFinite(amount) || amount <= next.auction.currentBid || amount > player.cash) {
        throw new Error("Invalid bid amount.");
      }
      next.auction.currentBid = amount;
      next.auction.highestBidderId = player.id;
      const idx = next.auction.activeBidderIds.indexOf(player.id);
      const nextIdx = (idx + 1) % next.auction.activeBidderIds.length;
      next.auction.currentBidderId = next.auction.activeBidderIds[nextIdx];
      addLog(next, `${player.name} trả giá ${amount} xu cho ${TILES[next.auction.tileIndex].name}.`);
      return next;
    }

    if (type === "pass_bid") {
      if (next.phase !== "auction" || !next.auction || next.auction.currentBidderId !== player.id) {
        throw new Error("Illegal pass_bid.");
      }
      const auc = next.auction;
      auc.activeBidderIds = auc.activeBidderIds.filter((id) => id !== player.id);
      if (auc.activeBidderIds.length === 0) {
        addLog(next, `Đấu giá ${TILES[auc.tileIndex].name} kết thúc không ai mua.`);
        next.auction = null;
        next.phase = "post_roll";
      } else if (auc.activeBidderIds.length === 1 && auc.highestBidderId === auc.activeBidderIds[0]) {
        const winner = getPlayer(next, auc.highestBidderId);
        playerToBank(next, winner, auc.currentBid);
        next.properties[auc.tileIndex] = { ownerId: winner.id, houses: 0, mortgaged: false };
        addLog(next, `${winner.name} thắng đấu giá ${TILES[auc.tileIndex].name} với ${auc.currentBid} xu!`);
        next.auction = null;
        next.phase = "post_roll";
      } else {
        auc.currentBidderId = auc.activeBidderIds[0];
      }
      return next;
    }

    if (type === "build_house") {
      const tile = TILES[action.tileIndex];
      const prop = next.properties[action.tileIndex];
      if (!tile || tile.type !== "property" || !prop || prop.ownerId !== player.id) {
        throw new Error("Illegal build_house.");
      }
      if (!ownsFullGroup(next, player.id, tile.group) || anyMortgagedInGroup(next, tile.group)) {
        throw new Error("Must own unmortgaged full group to build.");
      }
      const groupCounts = GROUPS[tile.group].map((gi) => next.properties[gi].houses || 0);
      if (prop.houses >= 5 || prop.houses !== Math.min(...groupCounts)) {
        throw new Error("Must build evenly.");
      }
      const counts = countHousesAndStorefronts(next);
      if (prop.houses === 4 && counts.storefronts >= MAX_STOREFRONTS) {
        throw new Error("Bank out of storefronts.");
      }
      if (prop.houses < 4 && counts.houses >= MAX_HOUSES) {
        throw new Error("Bank out of houses.");
      }
      if (player.cash < tile.houseCost) throw new Error("Insufficient cash to build.");
      playerToBank(next, player, tile.houseCost);
      prop.houses += 1;
      addLog(next, `${player.name} xây ${prop.houses === 5 ? "Mặt Tiền" : "nhà #" + prop.houses} tại ${tile.name}.`);
      return next;
    }

    if (type === "sell_house") {
      const tile = TILES[action.tileIndex];
      const prop = next.properties[action.tileIndex];
      if (!tile || tile.type !== "property" || !prop || prop.ownerId !== player.id || prop.houses <= 0) {
        throw new Error("Illegal sell_house.");
      }
      const groupCounts = GROUPS[tile.group].map((gi) => next.properties[gi].houses || 0);
      if (prop.houses !== Math.max(...groupCounts)) {
        throw new Error("Must sell evenly.");
      }
      const refund = Math.floor(tile.houseCost / 2);
      prop.houses -= 1;
      bankToPlayer(next, player, refund);
      addLog(next, `${player.name} bán 1 nhà tại ${tile.name}, thu ${refund} xu.`);
      return next;
    }

    if (type === "mortgage") {
      const tile = TILES[action.tileIndex];
      const prop = next.properties[action.tileIndex];
      if (!tile || !prop || prop.ownerId !== player.id || prop.mortgaged) {
        throw new Error("Illegal mortgage.");
      }
      if (
        tile.type === "property" &&
        GROUPS[tile.group].some((gi) => next.properties[gi] && (next.properties[gi].houses || 0) > 0)
      ) {
        throw new Error("Must sell houses before mortgaging.");
      }
      prop.mortgaged = true;
      bankToPlayer(next, player, tile.mortgage);
      addLog(next, `${player.name} thế chấp ${tile.name} lấy ${tile.mortgage} xu.`);
      return next;
    }

    if (type === "unmortgage") {
      const tile = TILES[action.tileIndex];
      const prop = next.properties[action.tileIndex];
      if (!tile || !prop || prop.ownerId !== player.id || !prop.mortgaged) {
        throw new Error("Illegal unmortgage.");
      }
      const cost = Math.ceil(tile.mortgage * 1.1);
      if (player.cash < cost) throw new Error("Insufficient cash to unmortgage.");
      playerToBank(next, player, cost);
      prop.mortgaged = false;
      addLog(next, `${player.name} chuộc lại ${tile.name} với ${cost} xu.`);
      return next;
    }

    if (type === "propose_trade") {
      if (next.phase === "trade" || next.phase === "auction" || next.phase === "debt") {
        throw new Error("Cannot propose trade in current phase.");
      }
      const to = getPlayer(next, action.toPlayerId);
      if (!to || to.bankrupt || to.id === player.id) throw new Error("Invalid trade target.");
      const giveCash = Math.max(0, Math.round(action.giveCash || 0));
      const wantCash = Math.max(0, Math.round(action.wantCash || 0));
      const giveTiles = Array.isArray(action.giveTiles) ? action.giveTiles.slice() : [];
      const wantTiles = Array.isArray(action.wantTiles) ? action.wantTiles.slice() : [];
      const giveJailCards = Math.max(0, Math.round(action.giveJailCards || 0));
      const wantJailCards = Math.max(0, Math.round(action.wantJailCards || 0));
      if (player.cash < giveCash || to.cash < wantCash) throw new Error("Insufficient cash for trade.");
      if (giveTiles.some((i) => !next.properties[i] || next.properties[i].ownerId !== player.id || next.properties[i].houses > 0)) {
        throw new Error("Invalid offered tiles.");
      }
      if (wantTiles.some((i) => !next.properties[i] || next.properties[i].ownerId !== to.id || next.properties[i].houses > 0)) {
        throw new Error("Invalid requested tiles.");
      }
      if ((player.jailFreeCards || 0) < giveJailCards || (to.jailFreeCards || 0) < wantJailCards) {
        throw new Error("Insufficient jail free cards for trade.");
      }
      next.pendingTrade = {
        fromPlayerId: player.id,
        toPlayerId: to.id,
        giveTiles,
        giveCash,
        giveJailCards,
        wantTiles,
        wantCash,
        wantJailCards,
        returnPhase: next.phase
      };
      next.tradesThisTurn = (next.tradesThisTurn || 0) + 1;
      next.phase = "trade";
      addLog(next, `${player.name} gửi đề nghị giao dịch tới ${to.name}.`);
      return next;
    }

    if (type === "accept_trade") {
      if (next.phase !== "trade" || !next.pendingTrade || next.pendingTrade.toPlayerId !== player.id) {
        throw new Error("Illegal accept_trade.");
      }
      const tr = next.pendingTrade;
      const from = getPlayer(next, tr.fromPlayerId);
      const to = player;
      if (!from || from.bankrupt || from.cash < tr.giveCash || to.cash < tr.wantCash) {
        next.phase = tr.returnPhase || "post_roll";
        next.pendingTrade = null;
        return next;
      }
      playerToPlayer(from, to, tr.giveCash);
      playerToPlayer(to, from, tr.wantCash);
      for (const ti of tr.giveTiles) if (next.properties[ti]) next.properties[ti].ownerId = to.id;
      for (const ti of tr.wantTiles) if (next.properties[ti]) next.properties[ti].ownerId = from.id;
      from.jailFreeCards = (from.jailFreeCards || 0) - tr.giveJailCards + tr.wantJailCards;
      to.jailFreeCards = (to.jailFreeCards || 0) - tr.wantJailCards + tr.giveJailCards;
      addLog(next, `${to.name} đồng ý giao dịch với ${from.name}.`);
      next.phase = tr.returnPhase || "post_roll";
      next.pendingTrade = null;
      return next;
    }

    if (type === "decline_trade") {
      if (next.phase !== "trade" || !next.pendingTrade || next.pendingTrade.toPlayerId !== player.id) {
        throw new Error("Illegal decline_trade.");
      }
      const tr = next.pendingTrade;
      addLog(next, `${player.name} từ chối giao dịch.`);
      next.phase = tr.returnPhase || "post_roll";
      next.pendingTrade = null;
      return next;
    }

    if (type === "pay_debt") {
      if (next.phase !== "debt" || !next.debt || next.debt.playerId !== player.id) {
        throw new Error("Illegal pay_debt.");
      }
      if (player.cash < next.debt.amount) throw new Error("Still not enough cash to pay debt.");
      if (next.debt.creditorId) {
        const cred = getPlayer(next, next.debt.creditorId);
        if (cred && !cred.bankrupt) playerToPlayer(player, cred, next.debt.amount);
        else playerToBank(next, player, next.debt.amount);
      } else {
        playerToBank(next, player, next.debt.amount);
      }
      addLog(next, `${player.name} đã trả đủ nợ ${next.debt.amount} xu.`);
      next.debt = null;
      next.phase = "post_roll";
      return next;
    }

    if (type === "declare_bankruptcy") {
      if (next.phase !== "debt" || !next.debt || next.debt.playerId !== player.id) {
        throw new Error("Illegal declare_bankruptcy.");
      }
      const creditorId = next.debt.creditorId;
      const cred = creditorId ? getPlayer(next, creditorId) : null;
      const remainingCash = Math.max(0, player.cash);

      if (cred && !cred.bankrupt) {
        playerToPlayer(player, cred, remainingCash);
        for (const k of Object.keys(next.properties)) {
          const prop = next.properties[k];
          if (prop && prop.ownerId === player.id) {
            prop.ownerId = cred.id;
            prop.houses = 0;
          }
        }
        cred.jailFreeCards = (cred.jailFreeCards || 0) + (player.jailFreeCards || 0);
        addLog(next, `${player.name} phá sản! Toàn bộ tài sản chuyển cho ${cred.name}.`);
      } else {
        playerToBank(next, player, remainingCash);
        for (const k of Object.keys(next.properties)) {
          const prop = next.properties[k];
          if (prop && prop.ownerId === player.id) {
            delete next.properties[k];
          }
        }
        addLog(next, `${player.name} phá sản trước Ngân hàng!`);
      }
      player.jailFreeCards = 0;
      player.bankrupt = true;
      next.debt = null;
      next.extraTurn = false;
      advanceTurn(next);
      return next;
    }

    if (type === "end_turn") {
      if (next.currentPlayerId !== player.id || next.phase !== "post_roll") {
        throw new Error("Illegal end_turn.");
      }
      advanceTurn(next);
      return next;
    }

    throw new Error(`Unknown action type: ${type}`);
  }

  function getResult(state) {
    if (!isGameOver(state)) return null;
    const winners = Array.isArray(state.winnerIds) && state.winnerIds.length > 0
      ? state.winnerIds.slice()
      : (state.winnerId ? [state.winnerId] : []);
    const rankings = state.players
      .map((p) => ({
        playerId: p.id,
        name: p.name,
        worth: getNetWorth(state, p.id),
        cash: p.cash,
        bankrupt: p.bankrupt,
        isWinner: winners.includes(p.id)
      }))
      .sort((a, b) => {
        if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
        if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
        return b.worth - a.worth;
      })
      .map((r, i) => ({
        playerId: r.playerId,
        name: r.name,
        rank: r.isWinner ? 1 : i + 1,
        score: r.worth
      }));

    return {
      winnerId: state.isDraw ? null : (winners[0] || null),
      winners: state.isDraw ? [] : winners,
      isDraw: Boolean(state.isDraw),
      reason: state.reason || "last-standing",
      rankings
    };
  }

  function getPlayerView(state, playerId) {
    const clean = stripPrivate(clone(state));
    clean.viewerId = playerId === undefined || playerId === null ? null : playerId;
    return clean;
  }

  return {
    DATA,
    BOARD_SIZE,
    TILES,
    GROUPS,
    MAX_HOUSES,
    MAX_STOREFRONTS,
    createState,
    getLegalActions,
    applyAction,
    isGameOver,
    getResult,
    getPlayerView,
    getNetWorth,
    calculateRent,
    ownsFullGroup
  };
});
