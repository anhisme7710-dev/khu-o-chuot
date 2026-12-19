(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.KOC = root.KOC || {};
    root.KOC.GameModules = root.KOC.GameModules || {};
    root.KOC.GameModules["co-tuong"] = root.KOC.GameModules["co-tuong"] || {};
    root.KOC.GameModules["co-tuong"]["puzzles"] = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function emptyBoard() {
    const b = [];
    for (let r = 0; r < 10; r++) {
      b.push([null, null, null, null, null, null, null, null, null]);
    }
    return b;
  }

  function makeBoard(pieces) {
    const b = emptyBoard();
    for (let i = 0; i < pieces.length; i++) {
      const [r, c, p] = pieces[i];
      b[r][c] = p;
    }
    return b;
  }

  // 12 original hand-crafted Cờ thế luyện chiếu bí (Red to move, verified solvable by rules.js)
  const PUZZLES = [
    {
      id: "ct-01",
      title: "Song Xe Đâm Đáy",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Dùng Xe cánh trái đâm xuống hàng đáy để khóa chặt Tướng Đen.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [1, 4, "p"],
        [2, 0, "R"], [1, 8, "R"], [9, 3, "K"]
      ]),
      solution: [{ fromRow: 2, fromCol: 0, toRow: 0, toCol: 0 }]
    },
    {
      id: "ct-02",
      title: "Xe Chốt Kẹp Cung",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Chốt đã áp sát cung, đưa Xe chiếm hàng đáy chiếu bí.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [1, 4, "P"],
        [1, 8, "R"], [3, 0, "R"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 3, fromCol: 0, toRow: 0, toCol: 0 }]
    },
    {
      id: "ct-03",
      title: "Thiết Môn Thuyên",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Đưa Xe vào trung lộ đối diện mặt Tướng để khóa toàn bộ đường thoát.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [0, 3, "p"], [0, 5, "p"],
        [1, 8, "R"], [2, 3, "R"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 2, fromCol: 3, toRow: 2, toCol: 4 }]
    },
    {
      id: "ct-04",
      title: "Song Xe Khóa Góc",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Xe trên hàng đáy bình ngang vào sát Tướng, Xe còn lại chặn đường lên.",
      turn: "r",
      board: makeBoard([
        [0, 3, "k"],
        [1, 4, "R"], [0, 7, "R"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 0, fromCol: 7, toRow: 0, toCol: 4 }]
    },
    {
      id: "ct-05",
      title: "Pháo Đẩu Lộ Năm",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Pháo bình vào trung lộ mượn Chốt làm ngòi chiếu bí qua cung.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [0, 3, "p"], [0, 5, "p"],
        [2, 4, "P"], [1, 8, "R"], [4, 2, "C"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 4, fromCol: 2, toRow: 4, toCol: 4 }]
    },
    {
      id: "ct-06",
      title: "Mã Ngọa Tào",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Nhảy Mã vào vị trí ngọa tào kết hợp Xe khóa hàng 2.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [0, 3, "a"], [0, 5, "a"],
        [1, 8, "R"], [3, 3, "H"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 3, fromCol: 3, toRow: 1, toCol: 2 }]
    },
    {
      id: "ct-07",
      title: "Chốt Áp Mặt Tướng",
      difficulty: "Dễ",
      mateIn: 1,
      hint: "Tốt tiến thẳng sát mặt Tướng có Xe bảo vệ phía sau.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [0, 3, "p"], [0, 5, "p"],
        [2, 4, "P"], [1, 8, "R"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 2, fromCol: 4, toRow: 1, toCol: 4 }]
    },
    {
      id: "ct-08",
      title: "Xe Lộ Bốn Khóa Cửa",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Xe cánh phải đâm thẳng xuống hàng đáy, phối hợp mặt Tướng Đỏ.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [1, 4, "a"], [0, 3, "a"],
        [2, 5, "P"], [4, 8, "R"], [9, 4, "K"]
      ]),
      solution: [{ fromRow: 4, fromCol: 8, toRow: 0, toCol: 8 }]
    },
    {
      id: "ct-09",
      title: "Mã Đạp Cánh Hữu",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Nhảy Mã sang cánh phải chiếu bí Tướng Đen đã bị kẹt giữa hai Chốt.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [0, 3, "a"], [0, 5, "a"],
        [1, 0, "R"], [3, 5, "H"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 3, fromCol: 5, toRow: 1, toCol: 6 }]
    },
    {
      id: "ct-10",
      title: "Xe Ăn Sĩ Khóa Cung",
      difficulty: "Trung bình",
      mateIn: 1,
      hint: "Xe cánh phải bình sát mặt Tướng để khóa chết mọi lối thoát.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"], [1, 4, "a"], [0, 3, "a"],
        [1, 5, "P"], [0, 8, "R"], [9, 4, "K"]
      ]),
      solution: [{ fromRow: 0, fromCol: 8, toRow: 0, toCol: 5 }]
    },
    {
      id: "ct-11",
      title: "Song Xe Vây Hãm",
      difficulty: "Trung bình",
      mateIn: 2,
      hint: "Chiếu trước bằng Xe xuống hàng đáy để ép Tướng lên cao rồi dứt điểm bằng Xe kia.",
      turn: "r",
      board: makeBoard([
        [0, 4, "k"],
        [2, 0, "R"], [2, 8, "R"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 2, fromCol: 0, toRow: 0, toCol: 0 }]
    },
    {
      id: "ct-12",
      title: "Tuyệt Sát Đáy Cung",
      difficulty: "Trung bình",
      mateIn: 2,
      hint: "Dùng Xe chiếu ép Tướng về hàng đáy rồi đâm Xe còn lại kết thúc ván cờ.",
      turn: "r",
      board: makeBoard([
        [1, 4, "k"],
        [2, 0, "R"], [2, 8, "R"], [9, 5, "K"]
      ]),
      solution: [{ fromRow: 2, fromCol: 0, toRow: 1, toCol: 0 }]
    }
  ];

  function getPuzzleById(id) {
    return PUZZLES.find((p) => p.id === id) || null;
  }

  return {
    PUZZLES,
    getPuzzleById
  };
});
