(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-ca-ngua"] = root.KOC.GameModules["co-ca-ngua"] || {};
    root.KOC.GameModules["co-ca-ngua"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "co-ca-ngua",
    name: "Cờ Cá Ngựa",
    tagline: "Xuất chuồng đá bay đối thủ, leo trọn cầu thang về đích.",
    description:
      "Bàn cờ cá ngựa chuẩn luật Việt Nam 56 ô cho 2–4 người, mỗi người 4 quân ngựa. Có tùy chọn ra quân bằng 1 hoặc 6, hoặc chỉ 6.",
    rules: [
      "Mỗi người có 4 quân ngựa trong chuồng và phải đi hết 56 ô vòng ngoài để vào cửa chuồng nhà (ô 55).",
      "Mặc định ra quân khi đổ được 1 hoặc 6 (có thể đổi sang chỉ ra bằng 6).",
      "Không được nhảy vượt qua quân khác (kể cả quân mình hay địch) trên đường chạy.",
      "Đáp đúng ô có quân địch sẽ đá quân đó về chuồng. Đổ ra 6 được thêm lượt (tối đa 2 lượt thêm liên tiếp).",
      "Khi đứng ngay cửa chuồng (ô 55), đổ số nào leo thẳng lên bậc thang số đó (1–6) nếu đường trống.",
      "Trên cầu thang nhà chỉ được leo lên bậc cao hơn đúng bằng mặt xúc xắc và không có quân chặn.",
      "Ai xếp đủ 4 ngựa ở các bậc cao nhất (3, 4, 5, 6) trước sẽ thắng. Hết 800 lượt tính điểm tiến độ."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 4,
    playersLabel: "2–4 người",
    hasBot: true,
    playable: true,
    duration: "10–20 phút",
    tags: ["2–4 người", "Có bot", "10–20 phút"],
    hot: true,
    playingNow: 28,
    accent: "#F5C542",
    defaultConfig: {
      exitDice: "1or6",
      maxTurns: 800
    },
    configOptions: [
      {
        key: "exitDice",
        label: "Luật xuất chuồng",
        type: "select",
        default: "1or6",
        options: [
          { value: "1or6", label: "Đổ 1 hoặc 6 (luật VN)" },
          { value: "6only", label: "Chỉ đổ 6" }
        ]
      }
    ]
  };
});
