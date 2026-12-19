(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-tuong"] = root.KOC.GameModules["co-tuong"] || {};
    root.KOC.GameModules["co-tuong"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "co-tuong",
    name: "Cờ Tướng",
    tagline: "Bàn gỗ cũ, trà đá vỉa hè — đấu trí đỉnh cao.",
    description:
      "Cờ Tướng truyền thống bàn 9×10 đầy đủ luật: chiếu tướng, không đối mặt tướng, cản chân mã, cản mắt tượng, pháo cần ngòi, hết nước bị xử thua, chiếu dai thua, hòa 120 nước không ăn quân. Hỗ trợ 12 thế cờ luyện chiếu bí.",
    rules: [
      "Bàn 9×10 có sông giữa hàng 4–5 và cung 3×3 mỗi bên. Đỏ đi trước, Đen đi sau.",
      "Đầy đủ luật Việt Nam: hai Tướng không đối mặt, Tượng không qua sông & bị cản mắt, Mã bị cản chân, Pháo bắt buộc có 1 ngòi khi ăn quân, Tốt qua sông đi ngang.",
      "Chiếu bí hoặc làm đối phương hết nước đi (tắc nước) đều THẮNG.",
      "Lặp lại hình cờ 3 lần: bên chiếu dai (chiếu liên tục) bị xử THUA; nếu không chiếu dai thì HÒA.",
      "120 nửa nước (60 lượt mỗi bên) liên tiếp không ăn quân thì xử HÒA."
    ],
    category: "board",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "10–30 phút",
    tags: ["Cờ bàn", "Dân gian", "Chiến thuật", "2 người"],
    hot: true,
    playingNow: 54,
    accent: "#E8743B",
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
        ],
        description: "Thời gian suy nghĩ cho mỗi bên."
      }
    ]
  };
});
