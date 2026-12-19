(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-lat"] = root.KOC.GameModules["co-lat"] || {};
    root.KOC.GameModules["co-lat"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "co-lat",
    name: "Cờ Lật",
    tagline: "Kẹp quân lật màu, giữ chắc 4 góc bàn để lật kèo.",
    description:
      "Cờ lật (Othello / Reversi) trên bàn 8×8 xanh rêu hẻm phố. Đặt quân kẹp quân đối thủ theo 8 hướng để lật thành màu mình.",
    rules: [
      "Quân Đen đi trước, hai bên luân phiên đặt 1 quân lên ô trống trên bàn 8×8.",
      "Nước đi hợp lệ phải kẹp được ít nhất 1 quân đối thủ giữa quân vừa đặt và một quân cùng màu theo hàng ngang, dọc hoặc chéo.",
      "Toàn bộ quân bị kẹp trên cả 8 hướng sẽ lập tức lật sang màu của bạn.",
      "Nếu không có nước đi hợp lệ, bạn bắt buộc bỏ lượt (Pass).",
      "Ván kết thúc khi bàn đầy hoặc cả hai bên đều không còn nước đi hợp lệ. Bên nhiều quân hơn thắng (bằng nhau thì hòa)."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "5–12 phút",
    tags: ["2 người", "Có bot", "Chiến thuật", "5–12 phút"],
    hot: false,
    playingNow: 16,
    accent: "#5FAF7A",
    defaultConfig: {
      clockPreset: "unlimited"
    },
    configOptions: [
      {
        key: "clockPreset",
        label: "Đồng hồ thi đấu",
        type: "select",
        default: "unlimited",
        options: [
          { value: "unlimited", label: "Không giới hạn" },
          { value: "5+0", label: "5 phút" },
          { value: "10+0", label: "10 phút" },
          { value: "10+5", label: "10 phút + 5s" }
        ]
      }
    ]
  };
});
