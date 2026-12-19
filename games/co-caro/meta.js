(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-caro"] = root.KOC.GameModules["co-caro"] || {};
    root.KOC.GameModules["co-caro"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "co-caro",
    name: "Cờ Ca-rô 30×30",
    tagline: "Năm quân một hàng — luật Việt Nam chặn hai đầu.",
    description:
      "Bàn cờ Ca-rô rộng 30×30 như trang vở học trò. Người chơi lần lượt đánh X và O để tạo chuỗi 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo. Hỗ trợ bật/tắt luật chặn 2 đầu kiểu Việt Nam.",
    rules: [
      "Hai người chơi lần lượt đặt quân X (đi trước) và O vào ô trống trên bàn 30×30.",
      "Ai tạo được chuỗi ít nhất 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo sẽ thắng.",
      "Khi bật luật Chặn 2 đầu (mặc định): chuỗi 5 quân bị quân đối phương chặn kín cả hai đầu sẽ KHÔNG được tính thắng.",
      "Ván đấu hòa khi toàn bộ 900 ô đều kín mà chưa ai thắng."
    ],
    category: "board",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "5–15 phút",
    tags: ["Cờ bàn", "Dân gian", "2 người", "Đấu trí"],
    hot: true,
    playingNow: 42,
    accent: "#F5C542",
    defaultConfig: {
      blockTwoEnds: true
    },
    configOptions: [
      {
        key: "blockTwoEnds",
        label: "Luật chặn 2 đầu (VN)",
        type: "boolean",
        default: true,
        description: "Chuỗi 5 quân bị chặn cả 2 đầu bởi đối thủ sẽ không thắng."
      }
    ]
  };
});
