window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.Hero = function Hero({ onlineCount = 128, openRoomCount = 4 } = {}) {
  const { heroScene } = window.KOC.Illustrations;
  return `
    <section class="hero" aria-labelledby="hero-title">
      <div class="container">
        <div class="hero-card">
          <div class="hero-layout">
            <div>
              <div class="hero-badge">
                <span class="live-dot" aria-hidden="true"></span>
                <span>${onlineCount} người đang tụ tập • ${openRoomCount} phòng chờ</span>
              </div>
              <h1 class="hero-title" id="hero-title">Vào hẻm <span>là chơi</span></h1>
              <p class="hero-subtitle">
                Sân chơi board game tiếng Việt miễn phí ngay trên trình duyệt. Rủ hội bạn vào bàn Cờ Caro, Tiến Lên, Bầu Cua, Nối Từ hay Ô Ăn Quan — không cần tải app.
              </p>

              <div class="hero-actions">
                <div class="hero-action-box">
                  <label class="hero-action-label" for="hero-room-code">Vào bằng mã phòng</label>
                  <form class="code-join-form" id="hero-join-form" novalidate>
                    <input
                      id="hero-room-code"
                      class="room-code-input"
                      type="text"
                      name="code"
                      maxlength="5"
                      placeholder="HEM42"
                      autocomplete="off"
                      aria-label="Nhập mã phòng 5 ký tự"
                    />
                    <button type="submit" class="btn btn-lamp">Vào</button>
                  </form>
                </div>

                <div class="hero-action-box">
                  <span class="hero-action-label">Mở bàn mới</span>
                  <div class="hero-cta-row">
                    <button type="button" class="btn btn-primary btn-block" data-open-modal="create-room">
                      + Tạo phòng
                    </button>
                  </div>
                </div>

                <div class="hero-action-box">
                  <span class="hero-action-label">Không muốn đợi?</span>
                  <div class="hero-cta-row">
                    <button type="button" class="btn btn-ghost btn-block" data-action="quick-match">
                      ⚡ Tìm trận nhanh
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="hero-art-panel">
              ${heroScene()}
              <span class="hero-art-caption">Kèo tối nay • mở cửa 24/7</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  `;
};
