(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["tien-len"] = root.KOC.GameModules["tien-len"] || {};
    root.KOC.GameModules["tien-len"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "tien-len",
    name: "Tiến Lên Miền Nam",
    tagline: "Chặt heo, tới trắng, hốt trọn bàn trà đá cuối hẻm.",
    description:
      "Game bài dân gian miền Nam 52 lá dành cho 2–4 người. Đủ luật chặt heo, chặt chồng, cóng vòng, thối heo/hàng và tới trắng. Chip ảo, chỉ để giải trí.",
    rules: [
      "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.",
      "Thứ tự lá: 3 < 4 < 5 < 6 < 7 < 8 < 9 < 10 < J < Q < K < A < 2 (Heo). Thứ tự chất: ♠ Bích < ♣ Chuồn < ♦ Rô < ♥ Cơ.",
      "Bộ hợp lệ: Rác (1 lá), Đôi (2 lá cùng số), Ba (3 lá cùng số), Tứ quý (4 lá cùng số), Sảnh (≥3 lá liên tiếp, không có 2), Đôi thông (≥3 đôi liên tiếp, không có 2).",
      "Chặt heo & chặt chồng: 3 đôi thông chặt 1 heo hoặc 3 đôi thông nhỏ hơn; Tứ quý chặt 1 hoặc đôi heo, 3 đôi thông, tứ quý nhỏ hơn; 4 đôi thông chặt đôi heo, tứ quý, 3 đôi thông hoặc 4 đôi thông nhỏ hơn.",
      "Cóng vòng: ai bỏ lượt (Pass) sẽ không được đánh tiếp cho tới khi vòng mới bắt đầu.",
      "Thối heo/hàng: hết ván, người còn bài bị phạt nếu giữ heo đen (1 cược), heo đỏ (2 cược), 3 đôi thông (3 cược), tứ quý (4 cược), 4 đôi thông (5 cược).",
      "Tới trắng (khi bật): Sảnh rồng (3→A), Tứ quý 2, Tứ quý 3 (ván đầu), 5 đôi thông, hoặc 6 đôi bất kỳ sẽ thắng ngay sau khi chia bài.",
      "Tính chip đối xứng zero-sum: tổng chip trước và sau ván luôn bảo toàn tuyệt đối, không âm chip."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 4,
    playersLabel: "2–4 người",
    hasBot: true,
    usesCustomChips: true,
    playable: true,
    duration: "5–12 phút",
    tags: ["2–4 người", "Có bot", "5–12 phút", "Chip ảo"],
    hot: true,
    playingNow: 52,
    accent: "#F5C542",
    defaultConfig: {
      baseBet: 50,
      allowInstantWin: true,
      enableThoiPenalty: true,
      turnSeconds: 20,
      isFirstRound: true
    },
    configOptions: [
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
        label: "Thời gian mỗi lượt",
        type: "select",
        default: 20,
        options: [
          { value: 15, label: "15 giây" },
          { value: 20, label: "20 giây" },
          { value: 30, label: "30 giây" }
        ]
      },
      {
        key: "allowInstantWin",
        label: "Cho phép Tới trắng",
        type: "boolean",
        default: true
      },
      {
        key: "enableThoiPenalty",
        label: "Tính phạt thối heo / hàng",
        type: "boolean",
        default: true
      }
    ]
  };
});
