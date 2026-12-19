(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ran-va-thang"] = root.KOC.GameModules["ran-va-thang"] || {};
    root.KOC.GameModules["ran-va-thang"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "ran-va-thang",
    name: "Rắn và Thang",
    tagline: "Đổ xúc xắc leo thang vèo vèo, cẩn thận trượt đầu rắn.",
    description:
      "Bàn 100 ô kiểu hẻm Sài Gòn dành cho 2–4 người. Đổ xúc xắc, leo 8 chiếc thang, né 8 con rắn và về đích ô 100 đầu tiên.",
    rules: [
      "Mỗi người bắt đầu ở ô 1 và luân phiên đổ 1 viên xúc xắc 6 mặt.",
      "Đáp đúng chân thang sẽ leo thẳng lên đỉnh; trúng đầu rắn sẽ trượt xuống đuôi.",
      "Đổ ra 6 được thêm lượt (tối đa 2 lượt thêm liên tiếp để tránh kẹt vòng lặp).",
      "Chế độ Về đích chính xác (mặc định): vượt quá ô 100 sẽ dội ngược lại phần dư.",
      "Sau 400 lượt mà chưa ai về ô 100, người ở ô cao nhất thắng (bằng nhau thì hòa)."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 4,
    playersLabel: "2–4 người",
    hasBot: true,
    playable: true,
    duration: "5–12 phút",
    tags: ["2–4 người", "Có bot", "5–12 phút"],
    hot: false,
    playingNow: 15,
    accent: "#5FAF7A",
    defaultConfig: {
      exactFinish: true,
      maxTurns: 400
    },
    configOptions: [
      {
        key: "exactFinish",
        label: "Về đích chính xác ô 100 (dội ngược nếu lố)",
        type: "boolean",
        default: true
      }
    ]
  };
});
