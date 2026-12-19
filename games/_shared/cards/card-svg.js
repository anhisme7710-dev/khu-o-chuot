(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.KOC = root.KOC || {};
  root.KOC.CardSVG = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SUIT_SYMBOL = { S: "♠", C: "♣", D: "♦", H: "♥" };
  const RED_SUITS = new Set(["D", "H"]);

  function escapeAttr(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function courtArt(rank, color, suitSym) {
    if (rank === "J") {
      // Cậu thanh niên đội nón kết hẻm phố
      return `<g transform="translate(50 74)">
        <rect x="-20" y="10" width="40" height="24" rx="10" fill="${color}" opacity="0.16"/>
        <circle cx="0" cy="-6" r="14" fill="#F2D7B6" stroke="#2B2118" stroke-width="2"/>
        <path d="M-15 -11 Q0 -26 15 -11 Z" fill="${color}" stroke="#2B2118" stroke-width="2"/>
        <path d="M-16 -10 L18 -10 L22 -6 L-12 -6 Z" fill="#2B2118"/>
        <circle cx="-5" cy="-5" r="1.8" fill="#2B2118"/>
        <circle cx="5" cy="-5" r="1.8" fill="#2B2118"/>
        <path d="M-4 2 Q0 5 4 2" fill="none" stroke="#2B2118" stroke-width="1.8" stroke-linecap="round"/>
        <text x="0" y="28" text-anchor="middle" font-size="14" font-weight="800" fill="${color}">${suitSym}</text>
      </g>`;
    }
    if (rank === "Q") {
      // Cô bán trà đá đội nón lá
      return `<g transform="translate(50 74)">
        <rect x="-20" y="10" width="40" height="24" rx="10" fill="${color}" opacity="0.16"/>
        <circle cx="0" cy="-4" r="13" fill="#F2D7B6" stroke="#2B2118" stroke-width="2"/>
        <polygon points="0,-29 -24,-8 24,-8" fill="#E8C77B" stroke="#2B2118" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="-4.5" cy="-3" r="1.6" fill="#2B2118"/>
        <circle cx="4.5" cy="-3" r="1.6" fill="#2B2118"/>
        <path d="M-4 3 Q0 6 4 3" fill="none" stroke="#C84646" stroke-width="1.8" stroke-linecap="round"/>
        <text x="0" y="28" text-anchor="middle" font-size="14" font-weight="800" fill="${color}">${suitSym}</text>
      </g>`;
    }
    if (rank === "K") {
      // Chú tổ trưởng kính tròn & vương miện đèn dầu
      return `<g transform="translate(50 74)">
        <rect x="-22" y="10" width="44" height="24" rx="10" fill="${color}" opacity="0.16"/>
        <polygon points="-14,-16 -8,-28 0,-19 8,-28 14,-16" fill="#F5C542" stroke="#2B2118" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="0" cy="-5" r="14" fill="#F2D7B6" stroke="#2B2118" stroke-width="2"/>
        <circle cx="-5.5" cy="-6" r="3.6" fill="none" stroke="#2B2118" stroke-width="1.6"/>
        <circle cx="5.5" cy="-6" r="3.6" fill="none" stroke="#2B2118" stroke-width="1.6"/>
        <line x1="-2" y1="-6" x2="2" y2="-6" stroke="#2B2118" stroke-width="1.5"/>
        <path d="M-8 3 Q0 -1 8 3" fill="none" stroke="#2B2118" stroke-width="2.2" stroke-linecap="round"/>
        <text x="0" y="28" text-anchor="middle" font-size="14" font-weight="800" fill="${color}">${suitSym}</text>
      </g>`;
    }
    return "";
  }

  function renderCardFaceSVG(card, opts = {}) {
    const rank = (card && card.rank) || "3";
    const suit = (card && card.suit) || "S";
    const sym = SUIT_SYMBOL[suit] || suit;
    const isRed = RED_SUITS.has(suit);
    const ink = isRed ? "#C83E37" : "#211A14";
    const cornerBg = isRed ? "rgba(200,62,55,0.08)" : "rgba(33,26,20,0.06)";
    const label = escapeAttr(`${rank} ${sym}`);
    const cls = opts.className ? ` ${escapeAttr(opts.className)}` : "";

    let centerMarkup;
    if (rank === "J" || rank === "Q" || rank === "K") {
      centerMarkup = courtArt(rank, ink, sym);
    } else if (rank === "2") {
      centerMarkup = `<g>
        <circle cx="50" cy="70" r="24" fill="${cornerBg}" stroke="#D9B98B" stroke-width="1.5"/>
        <text x="50" y="79" text-anchor="middle" font-size="34" font-weight="900" fill="${ink}">${sym}</text>
        <text x="50" y="106" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}" letter-spacing="0.08em">HEO</text>
      </g>`;
    } else if (rank === "A") {
      centerMarkup = `<text x="50" y="84" text-anchor="middle" font-size="44" font-weight="900" fill="${ink}">${sym}</text>`;
    } else {
      centerMarkup = `<text x="50" y="80" text-anchor="middle" font-size="36" font-weight="800" fill="${ink}">${sym}</text>`;
    }

    return `<svg class="koc-card-svg${cls}" viewBox="0 0 100 140" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="96" height="136" rx="11" fill="#F6EBDA" stroke="#1E1610" stroke-width="3"/>
      <rect x="7" y="7" width="86" height="126" rx="7" fill="none" stroke="#CBB28D" stroke-width="1.6"/>
      <g font-family="Be Vietnam Pro, system-ui, sans-serif" font-weight="900" fill="${ink}">
        <text x="14" y="28" font-size="20">${escapeAttr(rank)}</text>
        <text x="14" y="45" font-size="17">${sym}</text>
      </g>
      ${centerMarkup}
      <g font-family="Be Vietnam Pro, system-ui, sans-serif" font-weight="900" fill="${ink}" transform="rotate(180 50 70)">
        <text x="14" y="28" font-size="20">${escapeAttr(rank)}</text>
        <text x="14" y="45" font-size="17">${sym}</text>
      </g>
    </svg>`;
  }

  function renderCardBackSVG(opts = {}) {
    const cls = opts.className ? ` ${escapeAttr(opts.className)}` : "";
    return `<svg class="koc-card-svg${cls}" viewBox="0 0 100 140" role="img" aria-label="Lá bài úp" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="96" height="136" rx="11" fill="#F3E6D0" stroke="#1E1610" stroke-width="3"/>
      <rect x="8" y="8" width="84" height="124" rx="7" fill="#E8743B" stroke="#1E1610" stroke-width="2"/>
      <rect x="14" y="14" width="72" height="112" rx="5" fill="none" stroke="#F5C542" stroke-width="1.8" stroke-dasharray="4 3"/>
      <g transform="translate(50 70)">
        <circle cx="-13" cy="-14" r="9" fill="#2A241F" stroke="#F5C542" stroke-width="2"/>
        <circle cx="13" cy="-14" r="9" fill="#2A241F" stroke="#F5C542" stroke-width="2"/>
        <circle cx="0" cy="0" r="17" fill="#2A241F" stroke="#F5C542" stroke-width="2.2"/>
        <circle cx="-6" cy="-2" r="2.3" fill="#F5C542"/>
        <circle cx="6" cy="-2" r="2.3" fill="#F5C542"/>
        <ellipse cx="0" cy="5" rx="4" ry="2.6" fill="#E8743B"/>
      </g>
      <text x="50" y="114" text-anchor="middle" font-family="Be Vietnam Pro, sans-serif" font-size="9" font-weight="800" fill="#F6EBDA" letter-spacing="0.1em">KHU Ổ CHUỘT</text>
    </svg>`;
  }

  return {
    SUIT_SYMBOL,
    renderCardFaceSVG,
    renderCardBackSVG
  };
});
