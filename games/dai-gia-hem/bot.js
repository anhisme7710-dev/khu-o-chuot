(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["dai-gia-hem"] = root.KOC.GameModules["dai-gia-hem"] || {};
    root.KOC.GameModules["dai-gia-hem"]["bot"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const DATA =
    typeof require === "function"
      ? require("./data.js")
      : globalThis.KOC.GameModules["dai-gia-hem"].data;
  const RULES =
    typeof require === "function"
      ? require("./rules.js")
      : globalThis.KOC.GameModules["dai-gia-hem"].rules;

  // Higher landing-probability / high-ROI color groups for hard bot
  const GROUP_VALUE = {
    orange: 1.45,
    red: 1.38,
    yellow: 1.25,
    pink: 1.2,
    green: 1.15,
    purple: 1.18,
    sky: 1.05,
    brown: 0.95
  };

  function getBotDelayMs(level) {
    if (level === "easy") return 650;
    if (level === "hard") return 1300;
    return 950;
  }

  function getPlayer(view, playerId) {
    const players = (view && view.players) || [];
    return players.find((p) => p.id === playerId) || null;
  }

  function countOwnedInGroup(view, playerId, group) {
    const idxs = DATA.GROUPS[group] || [];
    let mine = 0;
    let enemy = 0;
    for (let i = 0; i < idxs.length; i += 1) {
      const prop = view.properties && view.properties[idxs[i]];
      if (prop && prop.ownerId) {
        if (prop.ownerId === playerId) mine += 1;
        else enemy += 1;
      }
    }
    return { mine, enemy, total: idxs.length };
  }

  function countUnownedProperties(view) {
    let n = 0;
    for (let i = 0; i < DATA.TILES.length; i += 1) {
      const t = DATA.TILES[i];
      if ((t.type === "property" || t.type === "station" || t.type === "utility") && !(view.properties && view.properties[i] && view.properties[i].ownerId)) {
        n += 1;
      }
    }
    return n;
  }

  function scoreTileForPlayer(view, playerId, tileIndex) {
    const tile = DATA.TILES[tileIndex];
    if (!tile || !tile.price) return 0;
    let score = tile.price;

    if (tile.type === "station") {
      let ownStations = 0;
      for (let i = 0; i < DATA.TILES.length; i += 1) {
        if (DATA.TILES[i].type === "station" && view.properties && view.properties[i] && view.properties[i].ownerId === playerId) {
          ownStations += 1;
        }
      }
      return tile.price * (1.0 + ownStations * 0.28);
    }

    if (tile.type === "utility") {
      return tile.price * 0.85;
    }

    if (tile.type === "property") {
      const gv = GROUP_VALUE[tile.group] || 1.0;
      const gInfo = countOwnedInGroup(view, playerId, tile.group);
      score = tile.price * gv;
      // Completing a monopoly is huge!
      if (gInfo.mine === gInfo.total - 1 && gInfo.enemy === 0) {
        score += tile.price * 0.85;
      } else if (gInfo.mine > 0 && gInfo.enemy === 0) {
        score += tile.price * 0.3;
      }
      // Blocking an opponent monopoly is also very valuable
      if (gInfo.enemy === gInfo.total - 1 && gInfo.mine === 0) {
        score += tile.price * 0.55;
      }
    }

    return score;
  }

  function estimateTileValue(tileIndex, playerId, view) {
    const tile = DATA.TILES[tileIndex];
    if (!tile || !tile.price) return 0;
    const prop = view.properties && view.properties[tileIndex];
    let val = tile.price;
    if (prop && prop.houses) {
      val += prop.houses * (tile.houseCost || 0) * 0.8;
    }
    if (prop && prop.mortgaged) {
      val *= 0.5;
    }
    if (tile.type === "property") {
      const g = countOwnedInGroup(view, playerId, tile.group);
      if (g.mine === g.total - 1 && g.enemy === 0) {
        val *= 1.5;
      }
    }
    return val;
  }

  function evaluateTrade(view, playerId, trade, level) {
    if (!trade) return false;
    const giveCash = trade.offerCash ? 0 : 0; // trade structure from rules.js
    const giveTiles = Array.isArray(trade.wantTiles) ? trade.wantTiles : [];
    const getTiles = Array.isArray(trade.offerTiles) ? trade.offerTiles : [];
    const cashGain = Number(trade.offerCash || 0) - Number(trade.wantCash || 0);
    const jailGain = (Number(trade.offerJailCards || 0) - Number(trade.wantJailCards || 0)) * 40;

    let giveVal = 0;
    for (let i = 0; i < giveTiles.length; i += 1) {
      giveVal += estimateTileValue(giveTiles[i], playerId, view);
    }
    let getVal = 0;
    for (let i = 0; i < getTiles.length; i += 1) {
      getVal += estimateTileValue(getTiles[i], playerId, view);
    }

    const net = getVal + cashGain + jailGain - giveVal - giveCash;
    if (level === "easy") return net >= -20;
    if (level === "hard") return net >= 40;
    return net >= 15;
  }

  function chooseBuyOrDecline(view, player, legal, level, rng) {
    const buy = legal.find((a) => a.type === "buy");
    const decline = legal.find((a) => a.type === "decline_buy");
    if (!buy) return decline || legal[0];
    const tile = DATA.TILES[buy.tileIndex];
    if (!tile) return decline || legal[0];

    if (level === "easy") {
      const fn = typeof rng === "function" ? rng : Math.random;
      if (player.cash >= tile.price && fn() < 0.65) return buy;
      return decline || legal[0];
    }

    const reserve = level === "hard" ? 120 : 180;
    if (tile.type === "property") {
      const g = countOwnedInGroup(view, player.id, tile.group);
      // Always buy to complete a monopoly or block opponent monopoly!
      if ((g.mine === g.total - 1 && g.enemy === 0) || (g.enemy === g.total - 1 && g.mine === 0)) {
        if (player.cash >= tile.price) return buy;
      }
    }

    if (player.cash - tile.price >= reserve) return buy;
    if (level === "hard" && tile.type === "station" && player.cash >= tile.price + 50) return buy;
    return decline || legal[0];
  }

  function chooseAuctionAction(view, player, legal, level) {
    const bids = legal.filter((a) => a.type === "bid").sort((a, b) => a.amount - b.amount);
    const pass = legal.find((a) => a.type === "pass_bid");
    if (bids.length === 0 || !view.auction) return pass || legal[0];

    const tileIdx = view.auction.tileIndex;
    const tile = DATA.TILES[tileIdx];
    if (!tile) return pass || legal[0];

    let maxBid = tile.price * 0.85;
    if (level === "easy") {
      maxBid = Math.min(tile.price * 0.75, player.cash * 0.5);
    } else if (level === "medium") {
      maxBid = Math.min(scoreTileForPlayer(view, player.id, tileIdx) * 0.95, player.cash - 120);
    } else {
      maxBid = Math.min(scoreTileForPlayer(view, player.id, tileIdx) * 1.15, player.cash - 80);
    }

    // Choose lowest valid bid that stays under maxBid
    if (bids[0].amount <= maxBid) {
      return bids[0];
    }
    return pass || legal[0];
  }

  function chooseDebtAction(view, player, legal) {
    const payDebt = legal.find((a) => a.type === "pay_debt");
    if (payDebt) return payDebt;

    // Sell houses first (cheapest/highest house first)
    const sells = legal.filter((a) => a.type === "sell_house");
    if (sells.length > 0) return sells[0];

    // Mortgage non-group properties first, lowest price first
    const mortgages = legal.filter((a) => a.type === "mortgage").sort((a, b) => {
      const ta = DATA.TILES[a.tileIndex];
      const tb = DATA.TILES[b.tileIndex];
      return (ta ? ta.price : 0) - (tb ? tb.price : 0);
    });
    if (mortgages.length > 0) return mortgages[0];

    return legal.find((a) => a.type === "declare_bankruptcy") || legal[0];
  }

  function chooseManagementAction(view, player, legal, level) {
    const reserve = level === "easy" ? 450 : level === "hard" ? 180 : 260;

    // Unmortgage if plenty of spare cash
    const unmortgages = legal.filter((a) => a.type === "unmortgage");
    if (unmortgages.length > 0 && level !== "easy") {
      for (let i = 0; i < unmortgages.length; i += 1) {
        const tile = DATA.TILES[unmortgages[i].tileIndex];
        const cost = tile ? Math.ceil(tile.mortgage * 1.1) : 9999;
        if (player.cash - cost >= reserve + 80) {
          return unmortgages[i];
        }
      }
    }

    // Build houses evenly up to 3-house sweet spot (hard) or whenever affordable
    const builds = legal.filter((a) => a.type === "build_house");
    if (builds.length > 0) {
      if (level === "easy" && player.cash < 700) return null;
      builds.sort((a, b) => {
        const ta = DATA.TILES[a.tileIndex];
        const tb = DATA.TILES[b.tileIndex];
        const ga = (ta && GROUP_VALUE[ta.group]) || 1;
        const gb = (tb && GROUP_VALUE[tb.group]) || 1;
        return gb - ga;
      });
      for (let i = 0; i < builds.length; i += 1) {
        const act = builds[i];
        const tile = DATA.TILES[act.tileIndex];
        const prop = view.properties && view.properties[act.tileIndex];
        const curH = (prop && prop.houses) || 0;
        const cost = tile ? tile.houseCost : 9999;
        if (level === "hard" && curH >= 3 && player.cash - cost < reserve + 200) continue;
        if (player.cash - cost >= reserve) {
          return act;
        }
      }
    }

    return null;
  }

  function chooseJailAction(view, player, legal, level) {
    const useCard = legal.find((a) => a.type === "use_jail_card");
    const pay = legal.find((a) => a.type === "pay_jail");
    const roll = legal.find((a) => a.type === "roll_jail");

    const unownedLeft = countUnownedProperties(view);
    if (level === "easy") {
      return roll || useCard || pay || legal[0];
    }
    if (level === "medium") {
      if (useCard && unownedLeft > 4) return useCard;
      if (pay && unownedLeft > 6 && player.cash >= 250) return pay;
      return roll || pay || legal[0];
    }
    // Hard: leave jail early while properties remain unowned; stay late when board is dangerous
    if (unownedLeft > 5) {
      if (useCard) return useCard;
      if (pay && player.cash >= 200) return pay;
    }
    return roll || pay || legal[0];
  }

  function chooseAction(stateOrView, playerId, level, rng) {
    if (!stateOrView) return null;
    // Zero-cheat: strip any private `_` keys immediately
    const view =
      stateOrView._baTamDeck || stateOrView._hopThuDeck
        ? RULES.getPlayerView(stateOrView, playerId)
        : stateOrView;

    const legal = RULES.getLegalActions(view, playerId);
    if (legal.length === 0) return null;
    if (legal.length === 1) return legal[0];

    const lv = level || "medium";
    const player = getPlayer(view, playerId);
    if (!player) return legal[0];

    if (view.phase === "auction") {
      return chooseAuctionAction(view, player, legal, lv);
    }

    if (view.phase === "trade") {
      const accept = legal.find((a) => a.type === "accept_trade");
      const decline = legal.find((a) => a.type === "decline_trade");
      if (accept && evaluateTrade(view, playerId, view.pendingTrade, lv)) {
        return accept;
      }
      return decline || legal[0];
    }

    if (view.phase === "debt") {
      return chooseDebtAction(view, player, legal);
    }

    if (view.phase === "buy") {
      return chooseBuyOrDecline(view, player, legal, lv, rng);
    }

    if (view.phase === "roll") {
      if (player.inJail) {
        return chooseJailAction(view, player, legal, lv);
      }
      const roll = legal.find((a) => a.type === "roll");
      return roll || legal[0];
    }

    if (view.phase === "post_roll") {
      const mgmt = chooseManagementAction(view, player, legal, lv);
      if (mgmt) return mgmt;
      const endTurn = legal.find((a) => a.type === "end_turn");
      return endTurn || legal[0];
    }

    return legal[0];
  }

  return {
    getBotDelayMs,
    chooseAction
  };
});
