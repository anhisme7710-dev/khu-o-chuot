(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tic-tac-toe"] = root.KOC.GameModules["tic-tac-toe"] || {};
    root.KOC.GameModules["tic-tac-toe"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "tic-tac-toe",
    name: "Cờ Ca-rô 3×3 (Tic-Tac-Toe)",
    tagline: "Ba ô một hàng — nhanh gọn mà cân não.",
    description:
      "Trò chơi kinh điển trên bàn cờ 3×3 giữa X và O. Chỉ cần 3 quân thẳng hàng ngang, dọc hoặc chéo là thắng. Hợp để khởi động nhanh hoặc đấu trí với bot không thể bị đánh bại.",
    rules: [
      "Hai người chơi lần lượt đặt quân X (đi trước) và O vào ô trống trên bàn 3×3.",
      "Ai tạo được 3 quân liên tiếp theo hàng ngang, hàng dọc hoặc đường chéo trước sẽ thắng.",
      "Nếu cả 9 ô đều kín mà không ai có 3 quân liên tiếp, ván đấu hòa và tiền cược được hoàn lại."
    ],
    category: "board",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "1–3 phút",
    tags: ["Cờ bàn", "Nhanh", "2 người", "Đấu trí"],
    hot: true,
    playingNow: 18,
    accent: "#E8743B",
    defaultConfig: {},
    configOptions: []
  };
});
