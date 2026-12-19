(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["dai-gia-hem"] = root.KOC.GameModules["dai-gia-hem"] || {};
    root.KOC.GameModules["dai-gia-hem"]["meta"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  return {
    slug: "dai-gia-hem",
    name: "Đại Gia Hẻm",
    tagline: "Mua đất, xây mặt tiền, đấu giá và giao dịch giữa xóm hẻm Sài Gòn!",
    description:
      "Cờ tỷ phú phiên bản hẻm Sài Gòn 36 ô độc quyền: từ Ngõ Mèo Mướp tới Mặt Tiền Ngã Tư Vàng, 32 thẻ Bà Tám Đầu Hẻm & Hộp Thư Xóm, đấu giá đất, xây nhà/mặt tiền đều, thế chấp, giao dịch trực tiếp và chế độ tổ đội 2v2.",
    rules: [
      "Bàn 36 ô, 2–6 người (hoặc đội 2v2). Qua Cổng Hẻm nhận +200 xu.",
      "Đổ xúc xắc đôi được đi thêm lượt; đổ đôi 3 lần liên tiếp vào Đồn Phạt.",
      "Đất trống có thể mua ngay hoặc mở đấu giá (nếu bật). Sở hữu đủ nhóm màu tăng gấp đôi tiền thuê đất trống.",
      "Xây nhà & Mặt Tiền phải xây/bán đều trong cùng nhóm màu. Giới hạn ngân hàng: 32 nhà, 12 mặt tiền.",
      "Thế chấp nhận 50% giá đất; chuộc lại trả +10% (làm tròn lên). Hỗ trợ giao dịch đất, xu và thẻ miễn phạt.",
      "Không đủ tiền trả nợ mà không xoay xở được sẽ phá sản. Hết giờ hoặc đủ 400 lượt: ai giàu nhất (tổng tài sản) thắng."
    ],
    category: "board",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 6,
    playersLabel: "2–6 người",
    hasBot: true,
    playable: true,
    duration: "20–45 phút",
    tags: ["Cờ bàn", "Chiến thuật", "Sài Gòn", "2–6 người"],
    hot: true,
    playingNow: 68,
    accent: "#F5C542",
    defaultConfig: {
      startingCash: 1500,
      enableAuction: true,
      teamMode: false,
      timeLimitMinutes: 0,
      maxTurns: 400
    },
    configOptions: [
      {
        key: "startingCash",
        label: "Tiền khởi điểm",
        type: "select",
        default: 1500,
        options: [
          { value: 1000, label: "1.000 xu (nhanh)" },
          { value: 1500, label: "1.500 xu (chuẩn)" },
          { value: 2000, label: "2.000 xu (thoải mái)" }
        ]
      },
      {
        key: "enableAuction",
        label: "Bật đấu giá khi bỏ qua đất",
        type: "boolean",
        default: true
      },
      {
        key: "teamMode",
        label: "Chế độ đồng đội 2v2 (chỉ 4 người)",
        type: "boolean",
        default: false
      },
      {
        key: "timeLimitMinutes",
        label: "Giới hạn thời gian ván (phút)",
        type: "select",
        default: 0,
        options: [
          { value: 0, label: "Không giới hạn" },
          { value: 15, label: "15 phút" },
          { value: 30, label: "30 phút" },
          { value: 45, label: "45 phút" }
        ]
      }
    ]
  };
});
