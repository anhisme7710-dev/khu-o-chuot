(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["cat-te"] = root.KOC.GameModules["cat-te"] || {};
    root.KOC.GameModules["cat-te"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "cat-te",
    name: "Cát Tê",
    tagline: "6 vòng so bài, giữ lá chưng chuẩn xác để tới bàn.",
    description:
      "Game bài dân gian Cát Tê 52 lá cho 2–6 người. Đủ 6 vòng đè/úp, loại chết tùng sau vòng 4, chưng vòng 5 và chốt tới vòng 6. Chip ảo, chỉ để giải trí.",
    rules: [
      "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.",
      "Mỗi người được chia 6 lá bài từ bộ 52 lá. Thứ tự lớn nhỏ: A (cao nhất) > K > Q > J > 10 > 9 > 8 > 7 > 6 > 5 > 4 > 3 > 2.",
      "Cách chọn bài: chọn 1 lá trên tay rồi bấm 'Đè' (đánh ngửa) hoặc 'Úp' (bỏ bài úp).",
      "Vòng 1–4: người đi đầu đánh ngửa 1 lá bất kỳ để mở chất. Người đi sau phải đánh ngửa lá cùng chất lớn hơn lá cao nhất hiện tại ('đè'), hoặc 'úp' 1 lá bất kỳ.",
      "Ai có lá ngửa cùng chất cao nhất trong vòng sẽ thắng vòng đó và được quyền đi đầu vòng tiếp theo.",
      "Sau vòng 4: ai không thắng được vòng nào bị 'chết' (tùng) và bị loại khỏi vòng 5–6. Nếu chỉ còn duy nhất 1 người sống sót thì người đó thắng ngay.",
      "Vòng 5 (Chưng): người thắng vòng 4 (còn sống) đi đầu đánh ngửa 1 lá. Người sau đè cùng chất hoặc úp. Ai thắng vòng 5 được đi đầu vòng 6.",
      "Vòng 6 (Tới): người thắng vòng 5 đánh ngửa lá cuối. Ai có lá cùng chất lớn hơn sẽ đè; người giữ lá cao nhất cùng chất vòng 6 là người 'Tới' và thắng cả bàn.",
      "Tính chip đối xứng zero-sum: người thua còn sống mất 1 mức cược; người bị chết (tùng) phạt thêm 1 mức cược (tổng 2 mức cược). Tổng chip luôn bảo toàn tuyệt đối."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 6,
    playersLabel: "2–6 người",
    hasBot: true,
    usesCustomChips: true,
    playable: true,
    duration: "3–8 phút",
    tags: ["2–6 người", "Có bot", "3–8 phút", "Chip ảo"],
    hot: false,
    playingNow: 18,
    accent: "#5BB8E8",
    defaultConfig: {
      baseBet: 50,
      turnSeconds: 20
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
      }
    ]
  };
});
