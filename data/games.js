window.KOC = window.KOC || {};

window.KOC.CATEGORIES = [
  { id: "all", label: "Tất cả" },
  { id: "co-ban", label: "Cờ bàn" },
  { id: "game-bai", label: "Game bài" },
  { id: "tu-tap", label: "Tụ tập" },
  { id: "khac", label: "Kiểu khác" }
];

window.KOC.PLAYER_BUCKETS = [
  { id: "all", label: "Mọi số người" },
  { id: "1", label: "1 người" },
  { id: "2", label: "2 người" },
  { id: "4-7", label: "4–7 người" },
  { id: "8+", label: "8+ người" }
];

window.KOC.GAMES = [
  {
    slug: "co-caro",
    name: "Cờ Caro",
    tagline: "Xếp 5 quân thẳng hàng, chặn đầu đối thủ trước khi bị úp sọt.",
    description: "Phiên bản cờ caro tốc độ cao trên bàn 30×30 kiểu sổ ô ly hẻm phố. Hỗ trợ chơi 2 người hoặc luyện tay với bot.",
    rules: [
      "Hai người luân phiên đánh X và O lên ô trống.",
      "Ai tạo được chuỗi 5 quân liên tiếp (ngang, dọc, chéo) trước sẽ thắng.",
      "Luật chặn hai đầu: chuỗi 5 bị chặn cả hai đầu vẫn cần xem trước khi mở phòng."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "5–10 phút",
    tags: ["2 người", "Có bot", "5–10 phút"],
    hot: true,
    playingNow: 34,
    accent: "#E8743B",
    playable: true
  },
  {
    slug: "tic-tac-toe",
    name: "Cờ XO (Tic-Tac-Toe)",
    tagline: "Bàn 3×3 gọn lẹ, 30 giây một ván, đánh là ghiền.",
    description: "Phiên bản cờ X/O cổ điển nhanh gọn trên bàn 3×3, rất hợp mở kèo chớp nhoáng hoặc thử tay với bot khó.",
    rules: [
      "Hai người luân phiên đánh X và O vào ô trống trên bàn 3×3.",
      "Ai tạo được 3 quân thẳng hàng (ngang, dọc hoặc chéo) trước sẽ thắng.",
      "Nếu lấp đầy 9 ô mà không ai thắng thì ván cờ hòa."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "1–3 phút",
    tags: ["2 người", "Có bot", "1–3 phút"],
    hot: true,
    playingNow: 38,
    accent: "#F5C542",
    playable: true
  },
  {
    slug: "co-ca-ngua",
    name: "Cờ Cá Ngựa",
    tagline: "Đổ xúc xắc xuất chuồng, đá ngựa bạn thân về vạch xuất phát.",
    description: "Trò chơi bàn tuổi thơ Việt Nam cho 2–4 người. Ra 1 hoặc 6 để xuất chuồng, chạy một vòng về đích và đá bay ngựa đối thủ.",
    rules: [
      "Mỗi người có 4 quân ngựa; đổ được 1 hoặc 6 để xuất chuồng (tùy luật bàn).",
      "Đổ được 6 (hoặc 1/6) có thể được thêm lượt lắc xúc xắc.",
      "Đáp đúng ô có ngựa đối thủ sẽ đá ngựa đó về chuồng. Về đủ 4 ô đích trước để thắng."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 4,
    playersLabel: "2–4 người",
    hasBot: true,
    duration: "10–20 phút",
    tags: ["2–4 người", "Có bot", "10–20 phút"],
    hot: true,
    playingNow: 31,
    accent: "#D64E4E",
    playable: true
  },
  {
    slug: "tien-len",
    name: "Tiến Lên Miền Nam",
    tagline: "Chặt heo, tới trắng, hốt trọn bàn trà đá cuối hẻm.",
    description: "Game bài dân gian quen thuộc 52 lá, nhịp nhanh, dễ vào kèo cùng đám bạn thân hoặc bot lầy lội.",
    rules: [
      "Mỗi người được chia 13 lá; ván đầu ai có 3 bích đánh trước.",
      "Đánh bài lẻ, đôi, sám, sảnh lớn hơn để giành lượt.",
      "Tứ quý hoặc 3–4 đôi thông có thể chặt heo theo luật bàn."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 4,
    playersLabel: "2–4 người",
    hasBot: true,
    duration: "10–15 phút",
    tags: ["2–4 người", "Có bot", "10–15 phút"],
    hot: true,
    playingNow: 52,
    accent: "#F5C542",
    playable: true,
    hidden: false
  },
  {
    slug: "bau-cua",
    name: "Bầu Cua Tôm Cá",
    tagline: "Lắc tô sứ, đặt cửa hên xui, cười rần rần cả xóm.",
    description: "Trò chơi dân gian ngày Tết phiên bản giải trí dùng xu ảo miễn phí. Cả bàn cùng đặt cửa và chờ mở bát.",
    rules: [
      "Người chơi chọn linh vật: Bầu, Cua, Tôm, Cá, Gà, Nai bằng xu ảo.",
      "Nhà cái lắc 3 viên xúc xắc trong tô rồi mở bát.",
      "Linh vật ra bao nhiêu mặt sẽ nhận thưởng bấy nhiêu lần xu ảo."
    ],
    category: "tu-tap",
    categoryLabel: "Tụ tập",
    minPlayers: 2,
    maxPlayers: 12,
    playersLabel: "2–12 người",
    hasBot: true,
    duration: "3–8 phút",
    tags: ["2–12 người", "Có bot", "3–8 phút"],
    hot: true,
    playingNow: 41,
    accent: "#D64E4E",
    playable: false
  },
  {
    slug: "noi-tu",
    name: "Nối Từ Hẻm Phố",
    tagline: "Tiếng cuối người trước là tiếng đầu của bạn — bí từ là rớt.",
    description: "Đấu phản xạ tiếng Việt từ 2 đến 10 người. Ai đưa ra từ ghép hai tiếng hợp lệ nhanh nhất sẽ sống sót.",
    rules: [
      "Hệ thống ra từ mở đầu gồm 2 tiếng (ví dụ: \"xe đạp\").",
      "Người kế tiếp phải nối bằng từ bắt đầu bằng tiếng cuối (\"đạp xe\" hoặc \"đạp vịt\").",
      "Không lặp từ đã dùng, hết giờ hoặc bí từ sẽ bị loại."
    ],
    category: "tu-tap",
    categoryLabel: "Tụ tập",
    minPlayers: 2,
    maxPlayers: 10,
    playersLabel: "2–10 người",
    hasBot: true,
    duration: "5–12 phút",
    tags: ["2–10 người", "Có bot", "5–12 phút"],
    hot: true,
    playingNow: 29,
    accent: "#5FAF7A",
    playable: false
  },
  {
    slug: "o-an-quan",
    name: "Ô Ăn Quan",
    tagline: "Rải sỏi, tính nước, hốt trọn hai ô quan to.",
    description: "Trò chơi dân gian Việt Nam gợi nhớ tuổi thơ. Tính toán từng nước rải để ăn thật nhiều quân dân và quan.",
    rules: [
      "Bàn có 10 ô dân và 2 ô quan hai đầu.",
      "Đến lượt, chọn 1 ô dân bên mình và rải đều từng viên theo chiều tùy chọn.",
      "Rải xong gặp ô trống ngay trước ô có quân thì được ăn ô đó."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "10–15 phút",
    tags: ["2 người", "Có bot", "10–15 phút"],
    hot: true,
    playingNow: 18,
    accent: "#E8743B",
    playable: true,
    hidden: false
  },
  {
    slug: "ve-doan-chu",
    name: "Vẽ Bậy Đoán Chữ",
    tagline: "Vẽ xấu cũng được, miễn đồng đội đoán ra trước khi hết giờ.",
    description: "Trò tụ tập vui nhộn: một người nhận từ khóa tiếng Việt rồi vẽ nhanh, cả phòng gõ đáp án giành điểm.",
    rules: [
      "Mỗi lượt một người làm họa sĩ và chọn 1 trong 3 từ khóa.",
      "Không được viết chữ hoặc số lên bảng vẽ.",
      "Người đoán đúng sớm nhất được cộng điểm cao nhất."
    ],
    category: "tu-tap",
    categoryLabel: "Tụ tập",
    minPlayers: 3,
    maxPlayers: 12,
    playersLabel: "3–12 người",
    hasBot: false,
    duration: "10–20 phút",
    tags: ["3–12 người", "10–20 phút"],
    hot: true,
    playingNow: 47,
    accent: "#7A9BB0",
    playable: false
  },
  {
    slug: "co-tuong",
    name: "Cờ Tướng",
    tagline: "Đấu trí bên bàn gỗ đầu hẻm, chiếu tướng gọn lẹ.",
    description: "Bàn cờ tướng chuẩn truyền thống, hiển thị rõ nước đi hợp lệ và hỗ trợ chơi với bot hoặc bạn bè.",
    rules: [
      "Bên Đỏ đi trước, hai bên luân phiên di chuyển một quân.",
      "Tướng không được ra khỏi cung và hai Tướng không đối mặt trực tiếp.",
      "Chiếu bí hoặc khiến đối phương hết nước đi hợp lệ để thắng."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "15–30 phút",
    tags: ["2 người", "Có bot", "15–30 phút"],
    hot: false,
    playingNow: 21,
    accent: "#D64E4E",
    playable: true,
    hidden: false
  },
  {
    slug: "co-vua",
    name: "Cờ Vua",
    tagline: "Khai cuộc chắc tay, gài bẫy hậu, lật kèo phút chót.",
    description: "Cờ vua tối giản dễ nhìn trên điện thoại lẫn máy tính, có gợi ý nước đi cơ bản cho người mới.",
    rules: [
      "Quân Trắng đi trước, mục tiêu là chiếu hết Vua đối phương.",
      "Hỗ trợ đầy đủ nhập thành, bắt tốt qua đường và phong cấp.",
      "Hòa cờ khi hết nước đi hợp lệ mà không bị chiếu (pat)."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "10–25 phút",
    tags: ["2 người", "Có bot", "10–25 phút"],
    hot: false,
    playingNow: 27,
    accent: "#7A9BB0",
    playable: true,
    hidden: false
  },
  {
    slug: "co-dam",
    name: "Cờ Đam",
    tagline: "Ăn bắt buộc, nhảy chuỗi liên hoàn, phong Vua càn quét bàn 8×8.",
    description: "Cờ Đam cổ điển 8×8 cho 2 người: đi chéo, ăn bắt buộc, nhảy liên hoàn nhiều quân và phong Vua lùi tiến tự do.",
    rules: [
      "Mỗi bên có 12 quân xếp trên ô tối. Quân thường đi chéo lên trước 1 ô.",
      "Nếu có nước ăn quân thì bắt buộc phải ăn; có thể ăn chuỗi nhiều quân liên tiếp.",
      "Chạm hàng cuối được phong Vua (đi và ăn chéo cả tiến lẫn lùi). 40 nước không ăn/phong Vua sẽ hòa."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "10–20 phút",
    tags: ["2 người", "Có bot", "10–20 phút"],
    hot: false,
    playingNow: 16,
    accent: "#D64E4E",
    playable: true,
    hidden: false
  },
  {
    slug: "co-lat",
    name: "Cờ Lật (Othello)",
    tagline: "Kẹp quân lật màu ngoạn mục, giành góc vàng xoay chuyển cục diện.",
    description: "Trò đấu trí Reversi/Othello 8×8 cực cuốn: kẹp quân đối thủ theo 8 hướng để lật màu, ai nhiều quân hơn khi bàn kín sẽ thắng.",
    rules: [
      "Mỗi nước phải đặt quân sao cho kẹp ít nhất 1 quân đối thủ theo ngang, dọc hoặc chéo.",
      "Tất cả quân bị kẹp sẽ lật sang màu của bạn. Không có nước hợp lệ sẽ tự bỏ lượt.",
      "Ván kết thúc khi cả hai bên không còn nước đi. Bên nhiều quân hơn giành chiến thắng."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 2,
    playersLabel: "2 người",
    hasBot: true,
    duration: "8–15 phút",
    tags: ["2 người", "Có bot", "8–15 phút"],
    hot: false,
    playingNow: 22,
    accent: "#5FAF7A",
    playable: true,
    hidden: false
  },
  {
    slug: "ran-va-thang",
    name: "Rắn và Thang",
    tagline: "Đổ xúc xắc leo thang vèo vèo, cẩn thận trượt đầu rắn.",
    description: "Bàn 100 ô vui nhộn cho hội bạn 2–6 người. Trò nhẹ nhàng, hợp ngồi tám chuyện buổi tối.",
    rules: [
      "Luân phiên đổ 1 viên xúc xắc và tiến đúng số ô.",
      "Đáp đúng chân thang thì leo lên, trúng đầu rắn thì tụt xuống.",
      "Ai chạm đích ô 100 đầu tiên sẽ giành chiến thắng."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 6,
    playersLabel: "2–6 người",
    hasBot: true,
    duration: "8–15 phút",
    tags: ["2–6 người", "Có bot", "8–15 phút"],
    hot: false,
    playingNow: 15,
    accent: "#5FAF7A",
    playable: true
  },
  {
    slug: "phom-ta-la",
    name: "Phỏm Tá Lả",
    tagline: "Câu bài khéo, gửi rác gọn, ù tròn cả bàn ngơ ngác.",
    description: "Game bài chiến thuật kinh điển miền Bắc với giao diện gọn, rõ lá bài trên màn hình nhỏ.",
    rules: [
      "Mỗi người cầm 9 lá (người chia cầm 10 lá và đánh trước).",
      "Ăn bài rác của người trước hoặc bốc nọc để tạo phỏm.",
      "Sau 4 vòng hạ phỏm, ai có điểm rác thấp nhất hoặc ù sẽ thắng."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 4,
    playersLabel: "2–4 người",
    hasBot: true,
    duration: "12–20 phút",
    tags: ["2–4 người", "Có bot", "12–20 phút"],
    hot: false,
    playingNow: 19,
    accent: "#F5C542",
    playable: true,
    hidden: false
  },
  {
    slug: "xi-dach",
    name: "Xì Dách",
    tagline: "Kéo bài cân não đến 21 điểm, săn Xì bàn, Xì dách và Ngũ linh.",
    description: "Game bài tụ tập 2–8 người dùng xu ảo miễn phí. Đọ điểm trực tiếp với nhà cái: rút, dằn hoặc xét bài đầy kịch tính.",
    rules: [
      "2–10 tính theo số, J/Q/K = 10, Át (A) = 1/10/11 tối ưu không quá 21.",
      "Dưới 16 điểm là bài non (chưa được dằn). Quá 21 điểm là quắc.",
      "Bài đặc biệt: Xì bàn (2 lá A), Xì dách (A + 10/J/Q/K), Ngũ linh (5 lá ≤ 21)."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 8,
    playersLabel: "2–8 người",
    hasBot: true,
    supportsPassAndPlay: false,
    duration: "5–10 phút",
    tags: ["2–8 người", "Có bot", "5–10 phút"],
    hot: true,
    playingNow: 44,
    accent: "#5FAF7A",
    playable: true,
    hidden: false
  },
  {
    slug: "ba-cao",
    name: "Ba Cào",
    tagline: "Nặn 3 lá hồi hộp, săn Sáp và Ba tây, hốt trọn xu ảo cả bàn.",
    description: "Trò bài 3 lá dân gian siêu nhanh cho 2–8 người. Tự tay nặn từng lá bài và so điểm: Sáp > Ba tây > 9..0 nút.",
    rules: [
      "Mỗi người nhận 3 lá bài. Điểm thường tính tổng nút lấy hàng đơn vị (A=1, 10/J/Q/K=0).",
      "Thứ tự: Sáp (3 lá đồng số, 3×) > Ba tây (3 lá J/Q/K, 2×) > điểm thường 9..0.",
      "Hòa điểm xét lá lớn nhất rồi đến chất (Cơ > Rô > Chuồn > Bích). Có thể chọn chế độ có cái hoặc chơi gà."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 8,
    playersLabel: "2–8 người",
    hasBot: true,
    duration: "3–6 phút",
    tags: ["2–8 người", "Có bot", "3–6 phút"],
    hot: true,
    playingNow: 36,
    accent: "#E8743B",
    playable: true,
    hidden: false
  },
  {
    slug: "cat-te",
    name: "Cát Tê",
    tagline: "6 vòng đấu trí cân não: đè bài giữ quyền, úp lá né chết tùng.",
    description: "Game bài 6 lá hấp dẫn cho 2–6 người. Sống sót qua 4 vòng đầu để vào vòng chưng và giành ngôi tới ở vòng 6.",
    rules: [
      "Vòng 1–4: người dẫn đánh 1 lá; người sau phải đánh lá cùng chất lớn hơn (đè) hoặc úp 1 lá bỏ lượt.",
      "Ai không thắng vòng nào trong 4 vòng đầu sẽ bị chết (tùng) và dừng chơi.",
      "Người sống sót tranh vòng 5 (chưng) và vòng 6 (tới) để ăn thưởng xu ảo từ người thua."
    ],
    category: "game-bai",
    categoryLabel: "Game bài",
    minPlayers: 2,
    maxPlayers: 6,
    playersLabel: "2–6 người",
    hasBot: true,
    duration: "8–15 phút",
    tags: ["2–6 người", "Có bot", "8–15 phút"],
    hot: false,
    playingNow: 23,
    accent: "#7A9BB0",
    playable: true,
    hidden: false
  },
  {
    slug: "sudoku",
    name: "Sudoku Đèn Đường",
    tagline: "Điền số từ 1 đến 9, xả stress nhẹ nhàng một mình.",
    description: "Lưới Sudoku 9×9 tông tối ấm dịu mắt khi chơi đêm. Có 3 mức độ: Dễ, Vừa và Khó.",
    rules: [
      "Điền số 1–9 vào các ô trống trên lưới 9×9.",
      "Mỗi hàng, mỗi cột và mỗi ô vuông 3×3 không được trùng số.",
      "Có ghi chú nháp và giới hạn 3 lần nhầm mỗi ván."
    ],
    category: "khac",
    categoryLabel: "Kiểu khác",
    minPlayers: 1,
    maxPlayers: 1,
    playersLabel: "1 người",
    hasBot: false,
    duration: "8–20 phút",
    tags: ["1 người", "Chơi lẻ", "8–20 phút"],
    hot: false,
    playingNow: 12,
    accent: "#5FAF7A",
    playable: false
  },
  {
    slug: "2048-hem",
    name: "2048 Xếp Gạch",
    tagline: "Vuốt gọn 4 hướng, gộp gạch số lên tận 2048.",
    description: "Trò giải đố 1 người cực cuốn với hiệu ứng gạch nảy nhẹ, chơi tốt bằng ngón tay trên điện thoại.",
    rules: [
      "Vuốt hoặc nhấn phím mũi tên để dồn toàn bộ ô gạch về một hướng.",
      "Hai ô giống số va nhau sẽ gộp thành ô gấp đôi.",
      "Trò chơi kết thúc khi bàn đầy và không còn nước gộp."
    ],
    category: "khac",
    categoryLabel: "Kiểu khác",
    minPlayers: 1,
    maxPlayers: 1,
    playersLabel: "1 người",
    hasBot: false,
    duration: "5–15 phút",
    tags: ["1 người", "Chơi lẻ", "5–15 phút"],
    hot: false,
    playingNow: 24,
    accent: "#E8743B",
    playable: false
  },
  {
    slug: "dai-gia-hem",
    name: "Đại Gia Hẻm",
    tagline: "Đổ xúc xắc mua đất, xây mặt tiền, đấu giá căng thẳng giữa hẻm Sài Gòn.",
    description: "Phiên bản Cờ Tỷ Phú 36 ô đậm chất hẻm Sài Gòn cho 2–6 người. Mua lô đất, gom đủ màu xây nhà/mặt tiền, đấu giá, giao dịch và tránh Đồn Phạt!",
    rules: [
      "Mỗi lượt đổ 2 xúc xắc di chuyển quanh 36 ô hẻm Sài Gòn; qua Cổng Hẻm nhận +200 xu.",
      "Đáp ô trống có thể mua hoặc mở đấu giá. Gom đủ màu sẽ nhân đôi tiền thuê đất trống và được xây nhà đều nhau.",
      "Hết tiền phải bán nhà/thế chấp/giao dịch để trả nợ, nếu không sẽ phá sản. Hỗ trợ chế độ tổ đội 2v2 và giới hạn thời gian."
    ],
    category: "co-ban",
    categoryLabel: "Cờ bàn",
    minPlayers: 2,
    maxPlayers: 6,
    playersLabel: "2–6 người",
    hasBot: true,
    duration: "20–45 phút",
    tags: ["2–6 người", "Có bot", "20–45 phút"],
    hot: true,
    playingNow: 58,
    accent: "#F5C542",
    playable: true,
    hidden: false
  }
];

window.KOC.matchesPlayerBucket = function matchesPlayerBucket(game, bucket) {
  if (!bucket || bucket === "all") return true;
  if (bucket === "1") return game.minPlayers <= 1 && game.maxPlayers >= 1;
  if (bucket === "2") return game.minPlayers <= 2 && game.maxPlayers >= 2;
  if (bucket === "4-7") return game.minPlayers <= 7 && game.maxPlayers >= 4;
  if (bucket === "8+") return game.maxPlayers >= 8;
  return true;
};

window.KOC.getGameBySlug = function getGameBySlug(slug) {
  return window.KOC.GAMES.find((g) => g.slug === slug) || null;
};
