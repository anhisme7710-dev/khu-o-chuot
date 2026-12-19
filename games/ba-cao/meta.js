(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["ba-cao"] = root.KOC.GameModules["ba-cao"] || {};
    root.KOC.GameModules["ba-cao"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "ba-cao",
    name: "Ba Cào",
    tagline: "Nặn từng lá bài, hồi hộp từng nút — sáp hay ba tây hốt trọn bàn.",
    description:
      "Game bài dân gian 3 lá nhanh gọn cho 2–8 người. Hỗ trợ chơi Có nhà cái hoặc Chơi gà (gom pot), nặn bài tương tác từng lá. Chip ảo, chỉ để giải trí.",
    rules: [
      "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.",
      "Mỗi người được chia 3 lá bài úp. Người chơi có thể Nặn bài (mở từng lá một) hoặc Lật bài (mở cả 3 lá) để so điểm.",
      "Cách tính điểm (nút): A = 1; 2–9 tính theo số; 10, J, Q, K = 0. Tổng điểm lấy hàng đơn vị (mod 10), từ 0 (Bù) đến 9 nút.",
      "Thứ tự mạnh yếu từ cao xuống thấp: Sáp (3 lá cùng số, x3 cược) > Ba tây (3 lá J/Q/K, x2 cược) > Điểm thường 9 → 0 (x1 cược).",
      "So bài khi bằng điểm: xét lá bài cao nhất (A > K > Q > J > 10 > … > 2). Nếu vẫn bằng số thì xét chất (♥ Cơ > ♦ Rô > ♣ Chuồn > ♠ Bích).",
      "Hai chế độ chơi: Có nhà cái (so từng nhà con với nhà cái) hoặc Chơi gà không cái (tất cả góp gà, bài lớn nhất ăn trọn pot).",
      "Tính chip đối xứng zero-sum: tổng chip trước và sau ván luôn bảo toàn tuyệt đối, không âm chip."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 8,
    playersLabel: "2–8 người",
    hasBot: true,
    usesCustomChips: true,
    supportsPassAndPlay: false,
    playable: true,
    duration: "1–3 phút",
    tags: ["2–8 người", "Có bot", "1–3 phút", "Chip ảo"],
    hot: true,
    playingNow: 44,
    accent: "#F5C542",
    defaultConfig: {
      mode: "dealer",
      baseBet: 50,
      roundNumber: 1,
      turnSeconds: 15
    },
    configOptions: [
      {
        key: "mode",
        label: "Chế độ chơi",
        type: "select",
        default: "dealer",
        options: [
          { value: "dealer", label: "Có nhà cái (Cái cân bàn)" },
          { value: "chicken", label: "Chơi gà không cái (Ăn pot)" }
        ]
      },
      {
        key: "baseBet",
        label: "Mức cược cơ bản (xu ảo)",
        type: "select",
        default: 50,
        options: [
          { value: 20, label: "20 xu" },
          { value: 50, label: "50 xu" },
          { value: 100, label: "100 xu" }
        ]
      },
      {
        key: "turnSeconds",
        label: "Thời gian nặn bài",
        type: "select",
        default: 15,
        options: [
          { value: 10, label: "10 giây" },
          { value: 15, label: "15 giây" },
          { value: 20, label: "20 giây" }
        ]
      }
    ]
  };
});
