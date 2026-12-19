(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-vua"] = root.KOC.GameModules["co-vua"] || {};
    root.KOC.GameModules["co-vua"]["puzzles"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function mb(pieces) {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let i = 0; i < pieces.length; i++) {
      const [r, c, p] = pieces[i];
      b[r][c] = p;
    }
    return b;
  }

  // 10 original hand-crafted chess puzzles (White to move)
  const PUZZLES = [
    {
      id: "cv-01",
      title: "Chiếu Bí Hàng Đáy",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Đưa Xe lên hàng 8 khi Vua Đen bị Tốt của chính mình chắn lối.",
      turn: "w",
      board: mb([[0,6,"k"],[1,5,"p"],[1,6,"p"],[1,7,"p"],[3,0,"R"],[7,6,"K"]]),
      solution: [{ fromRow: 3, fromCol: 0, toRow: 0, toCol: 0 }]
    },
    {
      id: "cv-02",
      title: "Nụ Hôn Tử Thần",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Hậu áp sát Vua Đen có sự bảo vệ của Vua Trắng.",
      turn: "w",
      board: mb([[0,4,"k"],[2,4,"K"],[2,3,"Q"]]),
      solution: [{ fromRow: 2, fromCol: 3, toRow: 1, toCol: 4 }]
    },
    {
      id: "cv-03",
      title: "Song Xe Vây Thành",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Hai Xe phối hợp khép hàng 7 và hàng 8.",
      turn: "w",
      board: mb([[0,4,"k"],[1,0,"R"],[2,7,"R"],[7,4,"K"]]),
      solution: [{ fromRow: 2, fromCol: 7, toRow: 0, toCol: 7 }]
    },
    {
      id: "cv-04",
      title: "Chiếu Bí Góc H8",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Đưa Hậu ăn vào g7 có Tượng đường chéo dài bảo vệ.",
      turn: "w",
      board: mb([[0,7,"k"],[1,7,"p"],[1,6,"p"],[2,5,"Q"],[5,2,"B"],[7,6,"K"]]),
      solution: [{ fromRow: 2, fromCol: 5, toRow: 1, toCol: 6 }]
    },
    {
      id: "cv-05",
      title: "Chiếu Bí Thắt Cổ",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Mã nhảy chiếu khi Vua Đen bị Xe và Tốt tự kẹt trong góc.",
      turn: "w",
      board: mb([[0,7,"k"],[0,6,"r"],[1,6,"p"],[1,7,"p"],[3,6,"N"],[7,0,"K"]]),
      solution: [{ fromRow: 3, fromCol: 6, toRow: 1, toCol: 5 }]
    },
    {
      id: "cv-06",
      title: "Mã Tượng Hợp Bích",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Hậu chiếu thẳng hàng 8 được Xe giữ hoặc ăn ô f7.",
      turn: "w",
      board: mb([[0,4,"k"],[1,5,"p"],[1,3,"p"],[0,3,"r"],[0,5,"r"],[3,6,"Q"],[3,2,"B"],[7,4,"K"]]),
      solution: [{ fromRow: 3, fromCol: 6, toRow: 1, toCol: 4 }]
    },
    {
      id: "cv-07",
      title: "Phong Cấp Chiếu Bí",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Đẩy Tốt phong Hậu ngay trên hàng 8 để chiếu bí.",
      turn: "w",
      board: mb([[0,4,"k"],[1,0,"R"],[1,7,"P"],[7,4,"K"]]),
      solution: [{ fromRow: 1, fromCol: 7, toRow: 0, toCol: 7, promotion: "Q" }]
    },
    {
      id: "cv-08",
      title: "Đường Chéo Chết Chóc",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Hậu lao vào h7 được Tượng d3 bảo vệ.",
      turn: "w",
      board: mb([[0,6,"k"],[0,5,"r"],[1,5,"p"],[1,6,"p"],[5,3,"B"],[3,7,"Q"],[7,6,"K"]]),
      solution: [{ fromRow: 3, fromCol: 7, toRow: 1, toCol: 7 }]
    },
    {
      id: "cv-09",
      title: "Song Xe Đẩy Vua",
      difficulty: "Trung bình",
      mateIn: 2,
      hint: "Dùng Xe chiếu hàng 7 ép Vua lùi về hàng 8 rồi dứt điểm.",
      turn: "w",
      board: mb([[1,4,"k"],[2,0,"R"],[2,7,"R"],[7,4,"K"]]),
      solution: [{ fromRow: 2, fromCol: 0, toRow: 1, toCol: 0 }]
    },
    {
      id: "cv-10",
      title: "Hậu Khóa Cung Đen",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Chiếu bằng Xe xuống hàng 8 để chiếu bí ngay.",
      turn: "w",
      board: mb([[0,7,"k"],[2,6,"K"],[2,0,"R"],[3,5,"Q"]]),
      solution: [{ fromRow: 2, fromCol: 0, toRow: 0, toCol: 0 }]
    }
  ];

  function getPuzzleById(id) {
    return PUZZLES.find((p) => p.id === id) || null;
  }

  return { PUZZLES, getPuzzleById };
});
