(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["xi-dach"] = root.KOC.GameModules["xi-dach"] || {};
    root.KOC.GameModules["xi-dach"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "xi-dach",
    name: "Xì Dách",
    tagline: "Rút hay dằn, ngũ linh hay quắc — so bài với nhà cái.",
    description:
      "Game bài dân gian Việt Nam 52 lá dành cho 2–8 người (1 nhà cái). Đủ luật Xì bàn, Xì dách, Ngũ linh, Non và xét bài từng tay. Chip ảo, chỉ để giải trí.",
    rules: [
      "Chip ảo, chỉ để giải trí — không có tiền thật, không nạp/rút, không quy đổi.",
      "Giá trị lá bài: 2–10 tính theo số; J, Q, K tính 10; quân A tính linh hoạt 1, 10 hoặc 11 sao cho tổng điểm tối ưu ≤ 21.",
      "Bài đặc biệt (thắng x2 cược): Xì bàn (2 lá A) > Xì dách (A + 10/J/Q/K) > Ngũ linh (5 lá ≤ 21 điểm, cùng Ngũ linh thì ít điểm hơn thắng).",
      "Bài thường: 16–21 điểm so trực tiếp với nhà cái. Dưới 16 điểm là Non (nhà con chưa được phép Dằn bài). Quá 21 điểm là Quắc (cùng quắc thì hòa).",
      "Lượt nhà cái: từ 15 điểm trở lên được quyền Xét bài từng tay hoặc Xét tất cả; từ 16 điểm trở lên được quyền Dằn để mở hết bài.",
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
    duration: "3–8 phút",
    tags: ["2–8 người", "Có bot", "3–8 phút", "Chip ảo"],
    hot: true,
    playingNow: 38,
    accent: "#E8743B",
    defaultConfig: {
      dealerMode: "rotate",
      baseBet: 50,
      roundNumber: 1,
      turnSeconds: 20
    },
    configOptions: [
      {
        key: "dealerMode",
        label: "Chế độ làm cái",
        type: "select",
        default: "rotate",
        options: [
          { value: "rotate", label: "Xoay vòng làm cái" },
          { value: "fixed", label: "Cố định nhà cái" }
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
