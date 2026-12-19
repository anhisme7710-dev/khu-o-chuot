(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-dam"] = root.KOC.GameModules["co-dam"] || {};
    root.KOC.GameModules["co-dam"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "co-dam",
    name: "Cờ Đam",
    tagline: "Ăn bắt buộc, ăn liên hoàn, phong Vua đi cả hai chiều.",
    description:
      "Cờ Đam (Checkers) bàn 8×8 ô tối, mỗi bên 12 quân gỗ. Bắt buộc ăn quân nếu có thể, hỗ trợ ăn liên hoàn nhiều nhịp. Quân thường chạm hàng cuối được phong Vua (dừng chuỗi ăn ngay khi phong cấp), Vua đi và ăn cả tiến lẫn lùi.",
    rules: [
      "Mỗi bên 12 quân trên ô tối bàn 8×8. Đỏ đi trước hướng lên trên.",
      "Bắt buộc phải ăn quân đối phương nếu có nước ăn. Hỗ trợ nhảy ăn liên hoàn nhiều quân trong một lượt.",
      "Quân thường chạm hàng cuối sẽ được phong Vua và dừng chuỗi ăn ngay lúc phong cấp.",
      "Vua được phép đi chéo và ăn quân cả tiến lẫn lùi.",
      "Hết quân hoặc không còn nước đi hợp lệ sẽ thua. 40 nước mỗi bên (80 nửa nước) không ăn quân và không phong Vua sẽ hòa."
    ],
    category: "board",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    playable: true,
    duration: "5–15 phút",
    tags: ["Cờ bàn", "Cổ điển", "2 người", "Đấu trí"],
    hot: false,
    playingNow: 19,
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
        ]
      }
    ]
  };
});
