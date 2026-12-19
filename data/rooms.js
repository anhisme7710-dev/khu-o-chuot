window.KOC = window.KOC || {};

window.KOC.INITIAL_ROOMS = [
  {
    code: "HEM42",
    gameSlug: "tien-len",
    host: "Tí Cận Hẻm 4",
    currentPlayers: 3,
    maxPlayers: 4,
    hasBot: true,
    locked: false,
    status: "Đang chờ"
  },
  {
    code: "BAU88",
    gameSlug: "bau-cua",
    host: "Út Trà Đá",
    currentPlayers: 5,
    maxPlayers: 8,
    hasBot: false,
    locked: false,
    status: "Đang chờ"
  },
  {
    code: "CARO7",
    gameSlug: "co-caro",
    host: "Mèo Mướp",
    currentPlayers: 1,
    maxPlayers: 2,
    hasBot: true,
    locked: false,
    status: "Đang chờ"
  },
  {
    code: "VEB99",
    gameSlug: "ve-doan-chu",
    host: "Bảy Mái Tôn",
    currentPlayers: 4,
    maxPlayers: 6,
    hasBot: false,
    locked: true,
    status: "Có mật khẩu"
  }
];

window.KOC.INITIAL_WISHLIST = [
  { id: "w1", name: "Cờ Cá Ngựa", category: "Cờ bàn", votes: 38, voted: false },
  { id: "w2", name: "Ô Chữ Tiếng Việt", category: "Tụ tập", votes: 29, voted: false },
  { id: "w3", name: "Bài Cào 3 Lá", category: "Game bài", votes: 22, voted: false }
];

window.KOC.generateRoomCode = function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};
