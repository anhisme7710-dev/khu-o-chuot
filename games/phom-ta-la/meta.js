(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["phom-ta-la"] = root.KOC.GameModules["phom-ta-la"] || {};
    root.KOC.GameModules["phom-ta-la"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "phom-ta-la",
    name: "Phỏm (Tá Lả)",
    tagline: "Xếp phỏm, gửi bài, ù tròn — tính từng lá rác.",
    description:
      "Game bài dân gian Phỏm Tá Lả 52 lá cho 2–4 người. Đủ luật Bốc/Ăn, Hạ phỏm vòng 4, Gửi bài, Ù, Ù khan, Cháy và Đền 3 cây. Chip ảo, chỉ để giải trí.",
    rules: [
      "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.",
      "Mỗi người nhận 9 lá bài; người đi đầu nhận 10 lá và đánh trước. Thứ tự tính điểm: A = 1, 2–10 = giá trị số, J = 11, Q = 12, K = 13.",
      "Phỏm hợp lệ: Sáp (3–4 lá cùng số) HOẶC Sảnh (≥3 lá liên tiếp cùng chất, A = 1 đến K = 13).",
      "Mỗi lượt: chọn 'Bốc' 1 lá từ nọc HOẶC 'Ăn' lá vừa đánh của người trước (chỉ ăn được nếu ghép thành phỏm hợp lệ với bài trên tay).",
      "Vòng 4 (khi đã đánh 3 lá): sau khi Bốc/Ăn, người chơi 'Hạ' phỏm xuống bàn, sau đó có thể 'Gửi' lá rác hợp lệ vào phỏm đã hạ của bất kỳ ai (nếu mình có ít nhất 1 phỏm).",
      "Ù: tất cả lá trên tay đều nằm trong phỏm (0 điểm rác) sẽ thắng ngay. Khi bật 'Ù khan', bài mới chia không có cạ nào cũng thắng ngay.",
      "Đền 3 cây (khi bật): ai đánh cho người kế tiếp ăn đủ 3 lá sẽ phải đền tiền thay cho cả bàn khi người đó thắng/Ù.",
      "Hết vòng 4: ai không có phỏm bị 'Cháy' và thua nặng nhất; những người còn lại xếp hạng theo tổng điểm rác thấp nhất. Tổng chip bảo toàn tuyệt đối zero-sum."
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
    playingNow: 29,
    accent: "#5EC47C",
    defaultConfig: {
      baseBet: 50,
      turnSeconds: 25,
      allowUKhan: true,
      enableDen3Cay: true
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
        default: 25,
        options: [
          { value: 20, label: "20 giây" },
          { value: 25, label: "25 giây" },
          { value: 35, label: "35 giây" }
        ]
      },
      {
        key: "allowUKhan",
        label: "Cho phép Ù khan",
        type: "boolean",
        default: true
      },
      {
        key: "enableDen3Cay",
        label: "Bật luật Đền 3 cây",
        type: "boolean",
        default: true
      }
    ]
  };
});
