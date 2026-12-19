(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["o-an-quan"] = root.KOC.GameModules["o-an-quan"] || {};
    root.KOC.GameModules["o-an-quan"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "o-an-quan",
    name: "Ô Ăn Quan",
    tagline: "Rải sỏi, tính nước, hốt trọn hai ô quan to.",
    description:
      "Trò chơi dân gian Việt Nam gợi nhớ tuổi thơ. Gồm 10 ô dân (5 sỏi mỗi ô) và 2 ô quan (10 điểm mỗi quan), hỗ trợ ăn dây chuyền, vay dân và chọn chiều rải trái/phải.",
    rules: [
      "Mỗi người sở hữu 5 ô dân bên mình (5 sỏi/ô) và có chung 2 ô quan hai đầu (1 quan = 10 điểm).",
      "Đến lượt, chọn 1 ô dân còn sỏi bên mình và rải đều từng viên theo chiều trái hoặc phải.",
      "Viên cuối rơi trước ô còn sỏi (không phải ô quan) sẽ bốc tiếp ô đó để rải liên hoàn.",
      "Viên cuối rơi trước ô trống ngay cạnh ô có sỏi/quan thì được ăn ô đó (có thể ăn dây chuyền nhiều ô liên tiếp).",
      "Đầu lượt nếu cả 5 ô dân đều trống, hệ thống tự động lấy 5 sỏi (hoặc vay dân ghi nợ nếu không đủ) để rải lại.",
      "Mặc định cho phép ăn quan bất kỳ lúc nào (tùy chọn có thể bật luật chỉ ăn quan khi kèm ≥5 dân).",
      "Ván kết thúc khi cả 2 ô quan đều trống; sỏi còn lại bên nào thuộc về bên đó. Ai có tổng điểm (dân + quan×10 − nợ) cao hơn sẽ thắng."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "5–15 phút",
    tags: ["2 người", "Có bot", "Dân gian", "5–15 phút"],
    hot: true,
    playingNow: 18,
    accent: "#E8743B",
    defaultConfig: {
      eatQuanAnytime: true,
      clockPreset: "unlimited"
    },
    configOptions: [
      {
        key: "eatQuanAnytime",
        label: "Cho phép ăn quan bất kỳ lúc nào",
        type: "boolean",
        default: true
      },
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
