window.KOC = window.KOC || {};

window.KOC.Illustrations = {
  mascotMouse(className = "brand-mascot") {
    return `
      <svg class="${className}" viewBox="0 0 64 64" role="img" aria-hidden="true">
        <circle cx="19" cy="21" r="10.5" fill="#B8A99A" stroke="#120F0D" stroke-width="3"/>
        <circle cx="19" cy="21" r="5.5" fill="#E89A7B"/>
        <circle cx="45" cy="21" r="10.5" fill="#B8A99A" stroke="#120F0D" stroke-width="3"/>
        <circle cx="45" cy="21" r="5.5" fill="#E89A7B"/>
        <ellipse cx="32" cy="36" rx="17" ry="15" fill="#D5C6B6" stroke="#120F0D" stroke-width="3"/>
        <path d="M16 32 Q32 23 48 32 L46 37.5 Q32 29.5 18 37.5 Z" fill="#E8743B" stroke="#120F0D" stroke-width="2.5"/>
        <circle cx="25" cy="38" r="2.6" fill="#120F0D"/>
        <circle cx="39" cy="38" r="2.6" fill="#120F0D"/>
        <circle cx="26" cy="37" r="1" fill="#F3E9DC"/>
        <circle cx="40" cy="37" r="1" fill="#F3E9DC"/>
        <ellipse cx="32" cy="43.5" rx="3.4" ry="2.4" fill="#E8743B" stroke="#120F0D" stroke-width="2"/>
        <path d="M21 43 L11 41 M21 45.5 L11 47 M43 43 L53 41 M43 45.5 L53 47" stroke="#120F0D" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `;
  },

  heroScene() {
    return `
      <svg viewBox="0 0 220 220" role="img" aria-label="Chuột đội khăn rằn cầm xúc xắc dưới đèn đường hẻm">
        <defs>
          <radialGradient id="kocHeroGlow" cx="50%" cy="22%" r="55%">
            <stop offset="0%" stop-color="#F5C542" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#F5C542" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="110" cy="70" r="82" fill="url(#kocHeroGlow)"/>
        <!-- Roof -->
        <path d="M22 68 L110 24 L198 68" fill="none" stroke="#120F0D" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M22 68 L110 24 L198 68" fill="none" stroke="#7A9BB0" stroke-width="3" stroke-dasharray="10 6" stroke-linecap="round"/>
        <!-- Hanging bulb -->
        <line x1="110" y1="24" x2="110" y2="54" stroke="#120F0D" stroke-width="3"/>
        <circle cx="110" cy="60" r="9" fill="#F5C542" stroke="#120F0D" stroke-width="2.5"/>
        <!-- Ground shadow -->
        <ellipse cx="110" cy="184" rx="64" ry="12" fill="#120F0D" opacity="0.55"/>
        <!-- Body -->
        <ellipse cx="110" cy="150" rx="34" ry="30" fill="#B8A99A" stroke="#120F0D" stroke-width="4"/>
        <ellipse cx="110" cy="156" rx="19" ry="18" fill="#E6DACB"/>
        <!-- Tail -->
        <path d="M142 162 Q176 164 176 142 Q176 128 164 128" fill="none" stroke="#E89A7B" stroke-width="7" stroke-linecap="round"/>
        <path d="M142 162 Q176 164 176 142 Q176 128 164 128" fill="none" stroke="#120F0D" stroke-width="2" stroke-linecap="round" opacity="0.35"/>
        <!-- Ears -->
        <circle cx="78" cy="96" r="19" fill="#B8A99A" stroke="#120F0D" stroke-width="4"/>
        <circle cx="78" cy="96" r="10" fill="#E89A7B"/>
        <circle cx="142" cy="96" r="19" fill="#B8A99A" stroke="#120F0D" stroke-width="4"/>
        <circle cx="142" cy="96" r="10" fill="#E89A7B"/>
        <!-- Head -->
        <ellipse cx="110" cy="116" rx="33" ry="27" fill="#D5C6B6" stroke="#120F0D" stroke-width="4"/>
        <!-- Bandana -->
        <path d="M79 109 Q110 93 141 109 L138 119 Q110 105 82 119 Z" fill="#E8743B" stroke="#120F0D" stroke-width="3"/>
        <circle cx="143" cy="112" r="5" fill="#E8743B" stroke="#120F0D" stroke-width="2.5"/>
        <!-- Eyes -->
        <circle cx="98" cy="120" r="4.5" fill="#120F0D"/>
        <circle cx="122" cy="120" r="4.5" fill="#120F0D"/>
        <circle cx="100" cy="118.5" r="1.6" fill="#F3E9DC"/>
        <circle cx="124" cy="118.5" r="1.6" fill="#F3E9DC"/>
        <!-- Nose & smile -->
        <ellipse cx="110" cy="130" rx="5.5" ry="3.8" fill="#E8743B" stroke="#120F0D" stroke-width="2.5"/>
        <path d="M103 135 Q110 141 117 135" fill="none" stroke="#120F0D" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M88 128 L66 124 M88 133 L66 136 M132 128 L154 124 M132 133 L154 136" stroke="#120F0D" stroke-width="2.5" stroke-linecap="round"/>
        <!-- Dice in paw -->
        <g transform="translate(52 146) rotate(-14)">
          <rect width="34" height="34" rx="7" fill="#F3E9DC" stroke="#120F0D" stroke-width="3.5"/>
          <circle cx="10" cy="10" r="3" fill="#120F0D"/>
          <circle cx="24" cy="10" r="3" fill="#120F0D"/>
          <circle cx="17" cy="17" r="3" fill="#E8743B"/>
          <circle cx="10" cy="24" r="3" fill="#120F0D"/>
          <circle cx="24" cy="24" r="3" fill="#120F0D"/>
        </g>
        <!-- Tiny lantern -->
        <g transform="translate(154 166) rotate(10)">
          <rect width="26" height="22" rx="5" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="13" y="16" text-anchor="middle" fill="#120F0D" font-size="13" font-weight="900">K</text>
        </g>
      </svg>
    `;
  },

  alleyCat() {
    return `
      <svg class="feedback-cat" viewBox="0 0 64 64" role="img" aria-hidden="true">
        <path d="M14 28 L18 10 L30 22 Z" fill="#E8743B" stroke="#120F0D" stroke-width="3" stroke-linejoin="round"/>
        <path d="M50 28 L46 10 L34 22 Z" fill="#E8743B" stroke="#120F0D" stroke-width="3" stroke-linejoin="round"/>
        <ellipse cx="32" cy="37" rx="20" ry="17" fill="#E8743B" stroke="#120F0D" stroke-width="3"/>
        <path d="M24 22 L28 29 M32 20 L32 28 M40 22 L36 29" stroke="#120F0D" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="24" cy="36" r="3.4" fill="#F5C542" stroke="#120F0D" stroke-width="2"/>
        <circle cx="40" cy="36" r="3.4" fill="#F5C542" stroke="#120F0D" stroke-width="2"/>
        <circle cx="24" cy="36" r="1.4" fill="#120F0D"/>
        <circle cx="40" cy="36" r="1.4" fill="#120F0D"/>
        <path d="M29 42 L35 42 L32 45 Z" fill="#120F0D"/>
        <path d="M19 43 L9 41 M19 46 L10 48 M45 43 L55 41 M45 46 L54 48" stroke="#120F0D" stroke-width="2" stroke-linecap="round"/>
        <rect x="6" y="51" width="52" height="7" rx="3" fill="#433931" stroke="#120F0D" stroke-width="2.5"/>
      </svg>
    `;
  },

  emptyMouse() {
    return `
      <svg viewBox="0 0 96 96" role="img" aria-hidden="true">
        <circle cx="30" cy="34" r="14" fill="#B8A99A" stroke="#120F0D" stroke-width="3.5"/>
        <circle cx="30" cy="34" r="7" fill="#E89A7B"/>
        <circle cx="66" cy="34" r="14" fill="#B8A99A" stroke="#120F0D" stroke-width="3.5"/>
        <circle cx="66" cy="34" r="7" fill="#E89A7B"/>
        <ellipse cx="48" cy="54" rx="24" ry="20" fill="#D5C6B6" stroke="#120F0D" stroke-width="3.5"/>
        <circle cx="39" cy="52" r="3" fill="#120F0D"/>
        <circle cx="57" cy="52" r="3" fill="#120F0D"/>
        <path d="M41 64 Q48 59 55 64" fill="none" stroke="#120F0D" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="48" cy="58" rx="4" ry="2.8" fill="#E8743B" stroke="#120F0D" stroke-width="2"/>
        <text x="76" y="26" fill="#F5C542" font-size="24" font-weight="900">?</text>
      </svg>
    `;
  },

  stringLights() {
    return `
      <svg viewBox="0 0 1200 22" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 4 Q100 18 200 5 T400 5 T600 5 T800 5 T1000 5 T1200 4" fill="none" stroke="#433931" stroke-width="2"/>
        <g>
          <circle class="bulb bulb-1" cx="70" cy="12" r="4.5" fill="#F5C542"/>
          <circle class="bulb bulb-2" cx="155" cy="11" r="4.5" fill="#E8743B"/>
          <circle class="bulb bulb-3" cx="255" cy="12" r="4.5" fill="#5FAF7A"/>
          <circle class="bulb bulb-4" cx="345" cy="10" r="4.5" fill="#F5C542"/>
          <circle class="bulb bulb-1" cx="445" cy="12" r="4.5" fill="#E8743B"/>
          <circle class="bulb bulb-2" cx="545" cy="11" r="4.5" fill="#F5C542"/>
          <circle class="bulb bulb-3" cx="655" cy="12" r="4.5" fill="#5FAF7A"/>
          <circle class="bulb bulb-4" cx="755" cy="10" r="4.5" fill="#E8743B"/>
          <circle class="bulb bulb-1" cx="855" cy="12" r="4.5" fill="#F5C542"/>
          <circle class="bulb bulb-2" cx="945" cy="11" r="4.5" fill="#5FAF7A"/>
          <circle class="bulb bulb-3" cx="1045" cy="12" r="4.5" fill="#E8743B"/>
          <circle class="bulb bulb-4" cx="1135" cy="10" r="4.5" fill="#F5C542"/>
        </g>
      </svg>
    `;
  },

  searchIcon() {
    return `<svg class="header-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>`;
  },

  closeIcon() {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  },

  gameArt(slug) {
    const arts = {
      "co-caro": `
        <rect width="320" height="140" fill="#23201C"/>
        <path d="M40 0 V140 M80 0 V140 M120 0 V140 M160 0 V140 M200 0 V140 M240 0 V140 M280 0 V140 M0 35 H320 M0 70 H320 M0 105 H320" stroke="#433931" stroke-width="1.5"/>
        <g stroke-width="6" stroke-linecap="round">
          <path d="M90 45 L110 65 M110 45 L90 65" stroke="#E8743B"/>
          <path d="M130 45 L150 65 M150 45 L130 65" stroke="#E8743B"/>
          <path d="M170 45 L190 65 M190 45 L170 65" stroke="#E8743B"/>
          <circle cx="140" cy="88" r="11" fill="none" stroke="#5FAF7A"/>
          <circle cx="180" cy="88" r="11" fill="none" stroke="#5FAF7A"/>
          <circle cx="220" cy="55" r="11" fill="none" stroke="#5FAF7A"/>
        </g>
        <line x1="84" y1="55" x2="196" y2="55" stroke="#F5C542" stroke-width="4" stroke-dasharray="6 4"/>
      `,
      "tic-tac-toe": `
        <rect width="320" height="140" fill="#231E1A"/>
        <g transform="translate(100 10)">
          <rect width="120" height="120" rx="14" fill="#2D2620" stroke="#120F0D" stroke-width="4"/>
          <path d="M40 12 V108 M80 12 V108 M12 40 H108 M12 80 H108" stroke="#F3E9DC" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
          <g stroke="#E8743B" stroke-width="6" stroke-linecap="round">
            <path d="M18 18 L34 34 M34 18 L18 34"/>
            <path d="M52 52 L68 68 M68 52 L52 68"/>
            <path d="M86 86 L102 102 M102 86 L86 102"/>
          </g>
          <g fill="none" stroke="#5FAF7A" stroke-width="6">
            <circle cx="94" cy="26" r="10"/>
            <circle cx="26" cy="94" r="10"/>
          </g>
          <line x1="14" y1="14" x2="106" y2="106" stroke="#F5C542" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/>
        </g>
      `,
      "co-ca-ngua": `
        <rect width="320" height="140" fill="#261F1C"/>
        <g transform="translate(96 10)">
          <rect x="0" y="0" width="44" height="44" rx="8" fill="#D64E4E" stroke="#120F0D" stroke-width="3"/>
          <rect x="84" y="0" width="44" height="44" rx="8" fill="#5FAF7A" stroke="#120F0D" stroke-width="3"/>
          <rect x="0" y="76" width="44" height="44" rx="8" fill="#7A9BB0" stroke="#120F0D" stroke-width="3"/>
          <rect x="84" y="76" width="44" height="44" rx="8" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <rect x="44" y="0" width="40" height="120" fill="#3D3229" stroke="#120F0D" stroke-width="2"/>
          <rect x="0" y="44" width="128" height="32" fill="#3D3229" stroke="#120F0D" stroke-width="2"/>
          <circle cx="64" cy="60" r="15" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <circle cx="64" cy="60" r="6" fill="#E8743B"/>
          <!-- Dice -->
          <g transform="translate(-44 46) rotate(-12)">
            <rect width="34" height="34" rx="7" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
            <circle cx="10" cy="10" r="2.8" fill="#120F0D"/>
            <circle cx="24" cy="10" r="2.8" fill="#120F0D"/>
            <circle cx="10" cy="24" r="2.8" fill="#120F0D"/>
            <circle cx="24" cy="24" r="2.8" fill="#120F0D"/>
            <circle cx="17" cy="17" r="2.8" fill="#D64E4E"/>
          </g>
          <!-- Simple horse pawn -->
          <g transform="translate(142 36)">
            <path d="M12 46 L16 20 Q20 6 30 10 Q38 14 34 26 L26 24 L28 46 Z" fill="#F5C542" stroke="#120F0D" stroke-width="3" stroke-linejoin="round"/>
            <rect x="8" y="44" width="24" height="8" rx="4" fill="#E8743B" stroke="#120F0D" stroke-width="2.5"/>
          </g>
        </g>
      `,
      "tien-len": `
        <rect width="320" height="140" fill="#2C241B"/>
        <g transform="translate(88 22) rotate(-14)">
          <rect width="58" height="84" rx="8" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="14" y="24" fill="#120F0D" font-size="18" font-weight="900">2</text>
          <text x="29" y="56" text-anchor="middle" fill="#120F0D" font-size="28">♠</text>
        </g>
        <g transform="translate(132 18) rotate(-2)">
          <rect width="58" height="84" rx="8" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="14" y="24" fill="#D64E4E" font-size="18" font-weight="900">2</text>
          <text x="29" y="56" text-anchor="middle" fill="#D64E4E" font-size="28">♥</text>
        </g>
        <g transform="translate(174 26) rotate(13)">
          <rect width="58" height="84" rx="8" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="14" y="24" fill="#120F0D" font-size="18" font-weight="900">A</text>
          <text x="29" y="56" text-anchor="middle" fill="#D64E4E" font-size="28">♦</text>
        </g>
      `,
      "bau-cua": `
        <rect width="320" height="140" fill="#2B1E1B"/>
        <ellipse cx="160" cy="74" rx="108" ry="54" fill="#3B2722" stroke="#E8743B" stroke-width="3" stroke-dasharray="10 6"/>
        <g transform="translate(88 46) rotate(-10)">
          <rect width="46" height="46" rx="10" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <circle cx="23" cy="23" r="11" fill="#E8743B"/>
          <circle cx="23" cy="14" r="7" fill="#E8743B"/>
        </g>
        <g transform="translate(138 36) rotate(6)">
          <rect width="46" height="46" rx="10" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <circle cx="23" cy="26" r="10" fill="#D64E4E"/>
          <path d="M12 20 Q16 14 20 18 M34 20 Q30 14 26 18" stroke="#D64E4E" stroke-width="3" fill="none"/>
        </g>
        <g transform="translate(188 48) rotate(12)">
          <rect width="46" height="46" rx="10" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <ellipse cx="22" cy="23" rx="11" ry="7" fill="#5FAF7A"/>
          <path d="M31 23 L38 17 L38 29 Z" fill="#5FAF7A"/>
        </g>
      `,
      "noi-tu": `
        <rect width="320" height="140" fill="#1F2922"/>
        <g transform="translate(26 24)">
          <rect width="128" height="42" rx="12" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="64" y="27" text-anchor="middle" fill="#120F0D" font-size="16" font-weight="900">XE ĐẠP</text>
        </g>
        <path d="M158 46 Q182 46 182 68 T206 90" fill="none" stroke="#E8743B" stroke-width="4" stroke-dasharray="6 4"/>
        <g transform="translate(154 70)">
          <rect width="142" height="42" rx="12" fill="#5FAF7A" stroke="#120F0D" stroke-width="3"/>
          <text x="71" y="27" text-anchor="middle" fill="#120F0D" font-size="16" font-weight="900">ĐẠP VỊT</text>
        </g>
      `,
      "o-an-quan": `
        <rect width="320" height="140" fill="#2B231B"/>
        <path d="M72 34 H248 A36 36 0 0 1 248 106 H72 A36 36 0 0 1 72 34 Z" fill="#3D3126" stroke="#120F0D" stroke-width="4"/>
        <line x1="72" y1="34" x2="72" y2="106" stroke="#120F0D" stroke-width="3"/>
        <line x1="248" y1="34" x2="248" y2="106" stroke="#120F0D" stroke-width="3"/>
        <line x1="72" y1="70" x2="248" y2="70" stroke="#120F0D" stroke-width="3"/>
        <path d="M107 34 V106 M142 34 V106 M177 34 V106 M212 34 V106" stroke="#120F0D" stroke-width="2.5"/>
        <circle cx="56" cy="70" r="10" fill="#F5C542" stroke="#120F0D" stroke-width="2"/>
        <circle cx="264" cy="70" r="10" fill="#F5C542" stroke="#120F0D" stroke-width="2"/>
        <circle cx="90" cy="52" r="4" fill="#E8743B"/><circle cx="125" cy="52" r="4" fill="#F3E9DC"/>
        <circle cx="160" cy="88" r="4" fill="#5FAF7A"/><circle cx="195" cy="88" r="4" fill="#E8743B"/>
        <circle cx="230" cy="52" r="4" fill="#F3E9DC"/>
      `,
      "ve-doan-chu": `
        <rect width="320" height="140" fill="#1F252B"/>
        <rect x="44" y="18" width="232" height="104" rx="12" fill="#F3E9DC" stroke="#120F0D" stroke-width="4"/>
        <path d="M78 86 Q116 32 154 78 T232 58" fill="none" stroke="#E8743B" stroke-width="6" stroke-linecap="round"/>
        <circle cx="118" cy="64" r="10" fill="#F5C542" stroke="#120F0D" stroke-width="2"/>
        <g transform="translate(208 24) rotate(28)">
          <rect width="12" height="58" rx="3" fill="#5FAF7A" stroke="#120F0D" stroke-width="2"/>
          <polygon points="0,58 12,58 6,72" fill="#E89A7B" stroke="#120F0D" stroke-width="2"/>
        </g>
      `,
      "co-tuong": `
        <rect width="320" height="140" fill="#2B1F1B"/>
        <circle cx="102" cy="70" r="34" fill="#F3E9DC" stroke="#120F0D" stroke-width="4"/>
        <circle cx="102" cy="70" r="27" fill="none" stroke="#D64E4E" stroke-width="3"/>
        <text x="102" y="80" text-anchor="middle" fill="#D64E4E" font-size="30" font-weight="900">帥</text>
        <circle cx="218" cy="70" r="34" fill="#F3E9DC" stroke="#120F0D" stroke-width="4"/>
        <circle cx="218" cy="70" r="27" fill="none" stroke="#120F0D" stroke-width="3"/>
        <text x="218" y="80" text-anchor="middle" fill="#120F0D" font-size="30" font-weight="900">將</text>
      `,
      "co-vua": `
        <rect width="320" height="140" fill="#1E2429"/>
        <g>
          <rect x="64" y="14" width="48" height="48" fill="#433931"/>
          <rect x="112" y="14" width="48" height="48" fill="#D5C6B6"/>
          <rect x="160" y="14" width="48" height="48" fill="#433931"/>
          <rect x="208" y="14" width="48" height="48" fill="#D5C6B6"/>
          <rect x="64" y="62" width="48" height="48" fill="#D5C6B6"/>
          <rect x="112" y="62" width="48" height="48" fill="#433931"/>
          <rect x="160" y="62" width="48" height="48" fill="#D5C6B6"/>
          <rect x="208" y="62" width="48" height="48" fill="#433931"/>
        </g>
        <text x="136" y="79" text-anchor="middle" fill="#120F0D" font-size="44">♔</text>
        <text x="184" y="102" text-anchor="middle" fill="#F5C542" font-size="44">♞</text>
      `,
      "ran-va-thang": `
        <rect width="320" height="140" fill="#1F2921"/>
        <g transform="translate(86 16) rotate(-18)">
          <line x1="0" y1="0" x2="0" y2="110" stroke="#F5C542" stroke-width="6" stroke-linecap="round"/>
          <line x1="30" y1="0" x2="30" y2="110" stroke="#F5C542" stroke-width="6" stroke-linecap="round"/>
          <path d="M0 20 H30 M0 42 H30 M0 64 H30 M0 86 H30" stroke="#F5C542" stroke-width="5"/>
        </g>
        <path d="M236 26 C188 30 250 72 192 84 C156 92 220 118 184 126" fill="none" stroke="#5FAF7A" stroke-width="14" stroke-linecap="round"/>
        <circle cx="238" cy="26" r="10" fill="#5FAF7A" stroke="#120F0D" stroke-width="2.5"/>
        <circle cx="241" cy="23" r="2.2" fill="#120F0D"/>
      `,
      "phom-ta-la": `
        <rect width="320" height="140" fill="#2B241A"/>
        <g transform="translate(76 26) rotate(-10)">
          <rect width="54" height="78" rx="7" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="27" y="48" text-anchor="middle" fill="#D64E4E" font-size="24" font-weight="900">9♥</text>
        </g>
        <g transform="translate(132 22)">
          <rect width="54" height="78" rx="7" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="27" y="48" text-anchor="middle" fill="#120F0D" font-size="22" font-weight="900">10♥</text>
        </g>
        <g transform="translate(188 26) rotate(10)">
          <rect width="54" height="78" rx="7" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="27" y="48" text-anchor="middle" fill="#D64E4E" font-size="24" font-weight="900">J♥</text>
        </g>
      `,
      "sudoku": `
        <rect width="320" height="140" fill="#1D2420"/>
        <g transform="translate(104 14)">
          <rect width="112" height="112" rx="8" fill="#2A241F" stroke="#F5C542" stroke-width="3"/>
          <path d="M37 0 V112 M75 0 V112 M0 37 H112 M0 75 H112" stroke="#54473C" stroke-width="2"/>
          <text x="18" y="27" text-anchor="middle" fill="#F3E9DC" font-size="22" font-weight="800">5</text>
          <text x="56" y="27" text-anchor="middle" fill="#5FAF7A" font-size="22" font-weight="800">3</text>
          <text x="94" y="64" text-anchor="middle" fill="#F5C542" font-size="22" font-weight="800">9</text>
          <text x="18" y="101" text-anchor="middle" fill="#E8743B" font-size="22" font-weight="800">7</text>
          <text x="56" y="64" text-anchor="middle" fill="#F3E9DC" font-size="22" font-weight="800">4</text>
        </g>
      `,
      "2048-hem": `
        <rect width="320" height="140" fill="#2A211B"/>
        <g transform="translate(86 18)">
          <rect x="0" y="0" width="68" height="48" rx="8" fill="#433931" stroke="#120F0D" stroke-width="3"/>
          <text x="34" y="32" text-anchor="middle" fill="#F3E9DC" font-size="22" font-weight="900">128</text>
          <rect x="78" y="0" width="68" height="48" rx="8" fill="#E8743B" stroke="#120F0D" stroke-width="3"/>
          <text x="112" y="32" text-anchor="middle" fill="#120F0D" font-size="22" font-weight="900">512</text>
          <rect x="0" y="56" width="68" height="48" rx="8" fill="#5FAF7A" stroke="#120F0D" stroke-width="3"/>
          <text x="34" y="88" text-anchor="middle" fill="#120F0D" font-size="22" font-weight="900">256</text>
          <rect x="78" y="56" width="68" height="48" rx="8" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="112" y="88" text-anchor="middle" fill="#120F0D" font-size="20" font-weight="900">2048</text>
        </g>
      `,
      "co-dam": `
        <rect width="320" height="140" fill="#241D18"/>
        <g transform="translate(80 14)">
          <rect width="160" height="112" rx="8" fill="#3A2F26" stroke="#120F0D" stroke-width="4"/>
          <rect x="0" y="0" width="40" height="37" fill="#5B493A"/><rect x="80" y="0" width="40" height="37" fill="#5B493A"/>
          <rect x="40" y="37" width="40" height="38" fill="#5B493A"/><rect x="120" y="37" width="40" height="38" fill="#5B493A"/>
          <rect x="0" y="75" width="40" height="37" fill="#5B493A"/><rect x="80" y="75" width="40" height="37" fill="#5B493A"/>
          <circle cx="60" cy="56" r="14" fill="#D64E4E" stroke="#120F0D" stroke-width="3"/>
          <circle cx="60" cy="56" r="7" fill="none" stroke="#F5C542" stroke-width="2"/>
          <circle cx="100" cy="19" r="14" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="100" y="24" text-anchor="middle" fill="#E8743B" font-size="14" font-weight="900">♛</text>
          <path d="M72 44 L89 29" stroke="#F5C542" stroke-width="3" stroke-dasharray="5 3" stroke-linecap="round"/>
        </g>
      `,
      "co-lat": `
        <rect width="320" height="140" fill="#1C2920"/>
        <g transform="translate(80 14)">
          <rect width="160" height="112" rx="10" fill="#2A5B3E" stroke="#120F0D" stroke-width="4"/>
          <path d="M40 0 V112 M80 0 V112 M120 0 V112 M0 37 H160 M0 75 H160" stroke="#1B3C29" stroke-width="2"/>
          <circle cx="60" cy="56" r="14" fill="#1A1410" stroke="#F3E9DC" stroke-width="2"/>
          <circle cx="100" cy="56" r="14" fill="#F3E9DC" stroke="#120F0D" stroke-width="2.5"/>
          <circle cx="60" cy="93" r="14" fill="#F3E9DC" stroke="#120F0D" stroke-width="2.5"/>
          <circle cx="100" cy="93" r="14" fill="#1A1410" stroke="#F3E9DC" stroke-width="2"/>
          <circle cx="100" cy="19" r="8" fill="none" stroke="#F5C542" stroke-width="3" stroke-dasharray="4 3"/>
        </g>
      `,
      "xi-dach": `
        <rect width="320" height="140" fill="#1F2B23"/>
        <g transform="translate(96 20) rotate(-10)">
          <rect width="62" height="90" rx="9" fill="#F3E9DC" stroke="#120F0D" stroke-width="3.5"/>
          <text x="14" y="25" fill="#120F0D" font-size="20" font-weight="900">A</text>
          <text x="31" y="60" text-anchor="middle" fill="#120F0D" font-size="30">♠</text>
        </g>
        <g transform="translate(154 18) rotate(10)">
          <rect width="62" height="90" rx="9" fill="#F5C542" stroke="#120F0D" stroke-width="3.5"/>
          <text x="14" y="25" fill="#D64E4E" font-size="20" font-weight="900">J</text>
          <text x="31" y="60" text-anchor="middle" fill="#D64E4E" font-size="30">♥</text>
        </g>
        <rect x="122" y="100" width="76" height="24" rx="12" fill="#E8743B" stroke="#120F0D" stroke-width="2.5"/>
        <text x="160" y="116" text-anchor="middle" fill="#120F0D" font-size="13" font-weight="900">21 ĐIỂM</text>
      `,
      "ba-cao": `
        <rect width="320" height="140" fill="#2A201A"/>
        <g transform="translate(76 22) rotate(-12)">
          <rect width="56" height="82" rx="8" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="28" y="49" text-anchor="middle" fill="#D64E4E" font-size="26" font-weight="900">K♦</text>
        </g>
        <g transform="translate(132 18)">
          <rect width="56" height="82" rx="8" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="28" y="49" text-anchor="middle" fill="#120F0D" font-size="26" font-weight="900">Q♣</text>
        </g>
        <g transform="translate(188 22) rotate(12)">
          <rect width="56" height="82" rx="8" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <text x="28" y="49" text-anchor="middle" fill="#D64E4E" font-size="26" font-weight="900">J♥</text>
        </g>
        <rect x="116" y="104" width="88" height="22" rx="11" fill="#5FAF7A" stroke="#120F0D" stroke-width="2.5"/>
        <text x="160" y="119" text-anchor="middle" fill="#120F0D" font-size="12" font-weight="900">BA TÂY</text>
      `,
      "cat-te": `
        <rect width="320" height="140" fill="#212824"/>
        <g transform="translate(74 22) rotate(-10)">
          <rect width="56" height="82" rx="8" fill="#433931" stroke="#120F0D" stroke-width="3"/>
          <rect x="8" y="8" width="40" height="66" rx="4" fill="#E8743B" opacity="0.55"/>
          <text x="28" y="47" text-anchor="middle" fill="#F3E9DC" font-size="13" font-weight="900">ÚP</text>
        </g>
        <g transform="translate(132 16) rotate(4)">
          <rect width="58" height="84" rx="8" fill="#F3E9DC" stroke="#120F0D" stroke-width="3.5"/>
          <text x="14" y="24" fill="#D64E4E" font-size="18" font-weight="900">A</text>
          <text x="29" y="56" text-anchor="middle" fill="#D64E4E" font-size="28">♥</text>
        </g>
        <g transform="translate(192 26) rotate(14)">
          <rect width="54" height="80" rx="8" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="27" y="48" text-anchor="middle" fill="#120F0D" font-size="22" font-weight="900">9♣</text>
        </g>
      `,
      "dai-gia-hem": `
        <rect width="320" height="140" fill="#231D18"/>
        <defs>
          <radialGradient id="dghGlow" cx="50%" cy="24%" r="48%">
            <stop offset="0%" stop-color="#F5C542" stop-opacity="0.45"/>
            <stop offset="100%" stop-color="#F5C542" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <circle cx="160" cy="34" r="68" fill="url(#dghGlow)"/>
        <!-- Streetlamp wire & bulb -->
        <path d="M0 16 Q160 40 320 16" fill="none" stroke="#433931" stroke-width="2.5"/>
        <line x1="160" y1="28" x2="160" y2="38" stroke="#120F0D" stroke-width="2.5"/>
        <circle cx="160" cy="42" r="7" fill="#F5C542" stroke="#120F0D" stroke-width="2"/>
        <!-- Tiled alley house -->
        <g transform="translate(96 48)">
          <polygon points="-8,30 64,2 136,30" fill="#E8743B" stroke="#120F0D" stroke-width="3.5" stroke-linejoin="round"/>
          <rect x="8" y="30" width="112" height="58" rx="4" fill="#F3E9DC" stroke="#120F0D" stroke-width="3.5"/>
          <rect x="24" y="44" width="26" height="24" rx="3" fill="#7A9BB0" stroke="#120F0D" stroke-width="2.5"/>
          <rect x="66" y="42" width="34" height="46" rx="4" fill="#5FAF7A" stroke="#120F0D" stroke-width="2.5"/>
          <circle cx="92" cy="66" r="3" fill="#F5C542"/>
        </g>
        <!-- Dice & gold coins -->
        <g transform="translate(42 82) rotate(-14)">
          <rect width="34" height="34" rx="7" fill="#F3E9DC" stroke="#120F0D" stroke-width="3"/>
          <circle cx="10" cy="10" r="2.8" fill="#120F0D"/>
          <circle cx="24" cy="24" r="2.8" fill="#120F0D"/>
          <circle cx="17" cy="17" r="2.8" fill="#D64E4E"/>
        </g>
        <g transform="translate(242 84)">
          <circle cx="16" cy="20" r="14" fill="#F5C542" stroke="#120F0D" stroke-width="3"/>
          <text x="16" y="25" text-anchor="middle" fill="#120F0D" font-size="14" font-weight="900">$</text>
          <circle cx="32" cy="28" r="12" fill="#E8743B" stroke="#120F0D" stroke-width="2.5"/>
        </g>
      `
    };
    const inner = arts[slug] || `<rect width="320" height="140" fill="#2A241F"/>`;
    return `<svg viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${inner}</svg>`;
  }
};
