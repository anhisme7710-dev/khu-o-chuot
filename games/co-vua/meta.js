(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-vua"] = root.KOC.GameModules["co-vua"] || {};
    root.KOC.GameModules["co-vua"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "co-vua",
    name: "Cờ Vua",
    tagline: "Nhập thành, bắt tốt qua đường, phong cấp & 10 thế chiếu bí.",
    description:
      "Cờ Vua chuẩn quốc tế trên bàn 8×8 phong cách hẻm Sài Gòn: đầy đủ nhập thành cánh vua/hậu, bắt tốt qua đường, phong cấp Hậu/Xe/Tượng/Mã, chiếu bí, hòa hết nước (stalemate), lặp hình 3 lần, luật 50 nước, không đủ lực lượng và xuất PGN.",
    rules: [
      "Trắng đi trước, Đen đi sau trên bàn 8×8. Mục tiêu là chiếu bí Vua đối phương.",
      "Hỗ trợ đầy đủ nhập thành hai cánh, bắt tốt qua đường (en passant) và phong cấp Tốt (Hậu/Xe/Tượng/Mã).",
      "Hòa khi: hết nước mà không bị chiếu (stalemate), lặp lại thế cờ 3 lần, 50 nước mỗi bên không ăn quân/đi Tốt, hoặc không đủ lực lượng chiếu bí."
    ],
    category: "board",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "10–30 phút",
    tags: ["Cờ bàn", "Chiến thuật", "2 người", "Quốc tế"],
    hot: true,
    playingNow: 36,
    accent: "#F5C542",
    defaultConfig: {
      clockPreset: "unlimited"
    },
    clockPresets: [
      { value: "unlimited", label: "Không giới hạn" },
      { value: "5+0", label: "5+0" },
      { value: "10+0", label: "10+0" },
      { value: "10+5", label: "10+5" }
    ],
    configOptions: [
      {
        key: "clockPreset",
        label: "Đồng hồ cờ",
        type: "select",
        default: "unlimited",
        options: [
          { value: "unlimited", label: "Không giới hạn" },
          { value: "5+0", label: "5 phút (5+0)" },
          { value: "10+0", label: "10 phút (10+0)" },
          { value: "10+5", label: "10 phút + 5 giây (10+5)" }
        ]
      }
    ]
  };
});
