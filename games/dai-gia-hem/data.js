(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["dai-gia-hem"] = root.KOC.GameModules["dai-gia-hem"] || {};
    root.KOC.GameModules["dai-gia-hem"]["data"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const BOARD_SIZE = 36;
  const GO_SALARY = 200;
  const JAIL_TILE = 9;
  const JAIL_FINE = 50;
  const MAX_HOUSES = 32;
  const MAX_STOREFRONTS = 12;
  const STATION_RENTS = [0, 25, 50, 100, 200];
  const UTILITY_MULTIPLIERS = [0, 4, 10];
  const INITIAL_BANK_CASH = 20000;

  const TOKENS = [
    { id: "ba-gac", name: "Xe Ba Gác", color: "#E8743B" },
    { id: "non-la", name: "Nón Lá", color: "#F5C542" },
    { id: "tra-da", name: "Bình Trà Đá", color: "#5FAF7A" },
    { id: "meo-hoang", name: "Mèo Hoang", color: "#C9895B" },
    { id: "dep-to-ong", name: "Dép Tổ Ong", color: "#88B6D8" },
    { id: "chuot-tien", name: "Chuột Tiền", color: "#D47FA6" }
  ];

  const GROUP_COLORS = {
    brown: "#8B5A3C",
    sky: "#62A8C9",
    pink: "#C96A9B",
    orange: "#E8743B",
    red: "#C84B31",
    yellow: "#E6B93D",
    green: "#4E9A68",
    purple: "#7B5EA7"
  };

  const TILES = [
    { index: 0, name: "Cổng Hẻm", type: "go", salary: 200 },
    { index: 1, name: "Ngõ Mèo Mướp", type: "property", group: "brown", price: 60, houseCost: 50, rent: [4, 20, 60, 160, 300, 450], mortgage: 30 },
    { index: 2, name: "Bà Tám Đầu Hẻm", type: "card", deck: "ba-tam" },
    { index: 3, name: "Thuế Mái Tôn", type: "tax", amount: 150 },
    { index: 4, name: "Bến Xe Đò Chiều", type: "station", price: 200, mortgage: 100 },
    { index: 5, name: "Hẻm Chậu Kiểng", type: "property", group: "brown", price: 80, houseCost: 50, rent: [6, 30, 80, 200, 340, 500], mortgage: 40 },
    { index: 6, name: "Xóm Dây Phơi", type: "property", group: "sky", price: 100, houseCost: 50, rent: [8, 35, 95, 240, 380, 550], mortgage: 50 },
    { index: 7, name: "Hộp Thư Xóm", type: "card", deck: "hop-thu" },
    { index: 8, name: "Góc Xe Đẩy Bột Chiên", type: "property", group: "sky", price: 120, houseCost: 50, rent: [10, 45, 110, 280, 430, 600], mortgage: 60 },
    { index: 9, name: "Đồn Phạt", type: "jail", fine: 50 },
    { index: 10, name: "Sạp Rau Mười Tám", type: "property", group: "pink", price: 140, houseCost: 100, rent: [12, 55, 150, 360, 550, 720], mortgage: 70 },
    { index: 11, name: "Trạm Điện Hẻm", type: "utility", price: 150, mortgage: 75 },
    { index: 12, name: "Tiệm Băng Đĩa Cũ", type: "property", group: "pink", price: 160, houseCost: 100, rent: [14, 65, 170, 400, 600, 780], mortgage: 80 },
    { index: 13, name: "Bến Xe Ba Gác", type: "station", price: 200, mortgage: 100 },
    { index: 14, name: "Xóm Bún Riêu Gánh", type: "property", group: "orange", price: 180, houseCost: 100, rent: [16, 75, 200, 460, 680, 850], mortgage: 90 },
    { index: 15, name: "Bà Tám Đầu Hẻm", type: "card", deck: "ba-tam" },
    { index: 16, name: "Ngã Ba Chè Thái", type: "property", group: "orange", price: 180, houseCost: 100, rent: [16, 75, 200, 460, 680, 850], mortgage: 90 },
    { index: 17, name: "Lò Bánh Mì Nóng", type: "property", group: "orange", price: 200, houseCost: 100, rent: [18, 85, 220, 500, 720, 920], mortgage: 100 },
    { index: 18, name: "Quán Cà Phê Vỉa Hè", type: "parking" },
    { index: 19, name: "Khu Tiệm Net Cỏ", type: "property", group: "red", price: 220, houseCost: 150, rent: [20, 95, 250, 560, 800, 1000], mortgage: 110 },
    { index: 20, name: "Hộp Thư Xóm", type: "card", deck: "hop-thu" },
    { index: 21, name: "Dãy Trọ Sân Thượng", type: "property", group: "red", price: 220, houseCost: 150, rent: [20, 95, 250, 560, 800, 1000], mortgage: 110 },
    { index: 22, name: "Bến Xe Ôm Công Nghệ", type: "station", price: 200, mortgage: 100 },
    { index: 23, name: "Sân Banh Mười Mét", type: "property", group: "red", price: 240, houseCost: 150, rent: [22, 105, 280, 600, 850, 1050], mortgage: 120 },
    { index: 24, name: "Hẻm Ốc Đêm", type: "property", group: "yellow", price: 260, houseCost: 150, rent: [24, 115, 310, 650, 900, 1120], mortgage: 130 },
    { index: 25, name: "Tháp Nước Xóm", type: "utility", price: 150, mortgage: 75 },
    { index: 26, name: "Quán Nướng Ngói", type: "property", group: "yellow", price: 280, houseCost: 150, rent: [26, 125, 330, 680, 950, 1180], mortgage: 140 },
    { index: 27, name: "Giải Tỏa", type: "go_to_jail", target: 9 },
    { index: 28, name: "Phố Đèn Lồng Tôn", type: "property", group: "green", price: 300, houseCost: 200, rent: [28, 135, 360, 740, 1020, 1250], mortgage: 150 },
    { index: 29, name: "Bà Tám Đầu Hẻm", type: "card", deck: "ba-tam" },
    { index: 30, name: "Chung Cư Cũ Bốn Tầng", type: "property", group: "green", price: 320, houseCost: 200, rent: [32, 150, 400, 800, 1100, 1320], mortgage: 160 },
    { index: 31, name: "Bến Xe Buýt Đầu Ngõ", type: "station", price: 200, mortgage: 100 },
    { index: 32, name: "Hẻm Biệt Thự Góc", type: "property", group: "purple", price: 360, houseCost: 200, rent: [38, 175, 460, 920, 1250, 1500], mortgage: 180 },
    { index: 33, name: "Hộp Thư Xóm", type: "card", deck: "hop-thu" },
    { index: 34, name: "Thuế Mặt Tiền", type: "tax", amount: 200 },
    { index: 35, name: "Mặt Tiền Ngã Tư Vàng", type: "property", group: "purple", price: 400, houseCost: 200, rent: [50, 210, 550, 1100, 1450, 1800], mortgage: 200 }
  ];

  // Build group -> tile indices map
  const GROUPS = {};
  for (let i = 0; i < TILES.length; i++) {
    const t = TILES[i];
    if (t.group) {
      if (!GROUPS[t.group]) GROUPS[t.group] = [];
      GROUPS[t.group].push(t.index);
    }
  }

  // 16 Bà Tám Đầu Hẻm cards
  const BA_TAM_CARDS = [
    { id: "bt-01", deck: "ba-tam", title: "Về Cổng Hẻm lĩnh lương", text: "Đi thẳng về Cổng Hẻm (ô 0), nhận +200 xu.", effect: "move_to", target: 0, collectGo: true },
    { id: "bt-02", deck: "ba-tam", title: "Bà Tám rủ đi ăn bún riêu", text: "Di chuyển tới Xóm Bún Riêu Gánh (ô 14), qua Cổng Hẻm +200 xu.", effect: "move_to", target: 14, collectGo: true },
    { id: "bt-03", deck: "ba-tam", title: "Ra Mặt Tiền hóng gió", text: "Di chuyển tới Mặt Tiền Ngã Tư Vàng (ô 35), qua Cổng Hẻm +200 xu.", effect: "move_to", target: 35, collectGo: true },
    { id: "bt-04", deck: "ba-tam", title: "Bắt chuyến xe gần nhất", text: "Tiến tới Bến Xe gần nhất phía trước.", effect: "move_nearest_station", collectGo: true },
    { id: "bt-05", deck: "ba-tam", title: "Đi nhờ trạm tiện ích", text: "Tiến tới Trạm Điện / Tháp Nước gần nhất.", effect: "move_nearest_utility", collectGo: true },
    { id: "bt-06", deck: "ba-tam", title: "Bị kẹt xe giờ tan tầm", text: "Lùi lại 3 ô.", effect: "move_rel", delta: -3 },
    { id: "bt-07", deck: "ba-tam", title: "Bị nhắc nhở lấn vỉa hè", text: "Vào thẳng Đồn Phạt (ô 9), không qua Cổng Hẻm.", effect: "go_to_jail" },
    { id: "bt-08", deck: "ba-tam", title: "Giấy bảo lãnh của tổ trưởng", text: "Giữ thẻ miễn phạt Đồn Phạt (có thể dùng hoặc giao dịch).", effect: "jail_free", keepable: true },
    { id: "bt-09", deck: "ba-tam", title: "Trúng lô tô hội chợ", text: "Nhận +150 xu từ Ngân hàng.", effect: "gain", amount: 150 },
    { id: "bt-10", deck: "ba-tam", title: "Tiền lời bán trà đá", text: "Nhận +100 xu từ Ngân hàng.", effect: "gain", amount: 100 },
    { id: "bt-11", deck: "ba-tam", title: "Bà Tám bo tiền giữ xe", text: "Nhận +50 xu từ Ngân hàng.", effect: "gain", amount: 50 },
    { id: "bt-12", deck: "ba-tam", title: "Sửa lại mái tôn dột", text: "Trả 25 xu mỗi căn nhà, 100 xu mỗi mặt tiền.", effect: "repairs", perHouse: 25, perStorefront: 100 },
    { id: "bt-13", deck: "ba-tam", title: "Phạt đậu xe sai chỗ", text: "Nộp phạt 100 xu cho Ngân hàng.", effect: "pay", amount: 100 },
    { id: "bt-14", deck: "ba-tam", title: "Rớt ví đầu ngõ", text: "Mất 50 xu vào Ngân hàng.", effect: "pay", amount: 50 },
    { id: "bt-15", deck: "ba-tam", title: "Khao cả xóm trà sữa", text: "Trả mỗi người chơi khác 40 xu.", effect: "pay_each", amount: 40 },
    { id: "bt-16", deck: "ba-tam", title: "Quên tắt đèn sân thượng", text: "Nộp tiền điện 75 xu cho Ngân hàng.", effect: "pay", amount: 75 }
  ];

  // 16 Hộp Thư Xóm cards
  const HOP_THU_CARDS = [
    { id: "ht-01", deck: "hop-thu", title: "Lĩnh lương tháng mới", text: "Đi về Cổng Hẻm (ô 0), nhận +200 xu.", effect: "move_to", target: 0, collectGo: true },
    { id: "ht-02", deck: "hop-thu", title: "Trợ cấp điện nước xóm", text: "Nhận +200 xu từ Ngân hàng.", effect: "gain", amount: 200 },
    { id: "ht-03", deck: "hop-thu", title: "Tiền bán ve chai tháng", text: "Nhận +100 xu từ Ngân hàng.", effect: "gain", amount: 100 },
    { id: "ht-04", deck: "hop-thu", title: "Lì xì đầu năm", text: "Nhận +150 xu từ Ngân hàng.", effect: "gain", amount: 150 },
    { id: "ht-05", deck: "hop-thu", title: "Khách trả tiền trọ sớm", text: "Nhận +75 xu từ Ngân hàng.", effect: "gain", amount: 75 },
    { id: "ht-06", deck: "hop-thu", title: "Hoàn tiền bảo hiểm", text: "Nhận +50 xu từ Ngân hàng.", effect: "gain", amount: 50 },
    { id: "ht-07", deck: "hop-thu", title: "Thưởng giữ gìn hẻm sạch", text: "Nhận +25 xu từ Ngân hàng.", effect: "gain", amount: 25 },
    { id: "ht-08", deck: "hop-thu", title: "Đóng góp quỹ liên hoan", text: "Mỗi người chơi khác mừng bạn 50 xu.", effect: "collect_each", amount: 50 },
    { id: "ht-09", deck: "hop-thu", title: "Phiếu miễn phạt tổ dân phố", text: "Giữ thẻ miễn phạt Đồn Phạt.", effect: "jail_free", keepable: true },
    { id: "ht-10", deck: "hop-thu", title: "Mời lên Đồn viết tường trình", text: "Vào thẳng Đồn Phạt (ô 9), không qua Cổng Hẻm.", effect: "go_to_jail" },
    { id: "ht-11", deck: "hop-thu", title: "Tổng vệ sinh & nâng cấp đường", text: "Trả 40 xu mỗi căn nhà, 115 xu mỗi mặt tiền.", effect: "repairs", perHouse: 40, perStorefront: 115 },
    { id: "ht-12", deck: "hop-thu", title: "Hóa đơn nước rò rỉ", text: "Nộp 100 xu cho Ngân hàng.", effect: "pay", amount: 100 },
    { id: "ht-13", deck: "hop-thu", title: "Quỹ sửa cống thoát nước", text: "Nộp 150 xu cho Ngân hàng.", effect: "pay", amount: 150 },
    { id: "ht-14", deck: "hop-thu", title: "Đóng tiền rác quý này", text: "Nộp 50 xu cho Ngân hàng.", effect: "pay", amount: 50 },
    { id: "ht-15", deck: "hop-thu", title: "Ghé Quán Cà Phê Vỉa Hè", text: "Di chuyển tới Quán Cà Phê Vỉa Hè (ô 18), qua Cổng Hẻm +200 xu.", effect: "move_to", target: 18, collectGo: true },
    { id: "ht-16", deck: "hop-thu", title: "Hàng xóm gửi quà quê", text: "Nhận +60 xu từ Ngân hàng.", effect: "gain", amount: 60 }
  ];

  return {
    BOARD_SIZE,
    GO_SALARY,
    JAIL_TILE,
    JAIL_FINE,
    MAX_HOUSES,
    MAX_STOREFRONTS,
    STATION_RENTS,
    UTILITY_MULTIPLIERS,
    INITIAL_BANK_CASH,
    TOKENS,
    GROUP_COLORS,
    GROUPS,
    TILES,
    BA_TAM_CARDS,
    HOP_THU_CARDS
  };
});
