window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.Footer = function Footer() {
  const { mascotMouse } = window.KOC.Illustrations;
  return `
    <footer class="site-footer">
      <div class="container footer-inner">
        <div>
          <a class="brand-logo" href="./" aria-label="khu ổ chuột">
            ${mascotMouse("brand-mascot")}
            <span class="brand-sign">
              <span class="brand-text">khu ổ chuột</span>
            </span>
          </a>
          <p class="footer-note" style="margin-top: 10px;">
            Bản dựng giao diện giai đoạn 1 (dữ liệu mẫu, chưa kết nối realtime). Không thu thập dữ liệu cá nhân thật.
          </p>
        </div>

        <nav class="footer-links" aria-label="Liên kết chân trang">
          <a href="#phong-dang-mo">Phòng đang mở</a>
          <a href="#dang-hot">Đang hot</a>
          <a href="#danh-sach-game">Tất cả game</a>
          <a href="#gop-y">Góp ý game</a>
        </nav>
      </div>
    </footer>
  `;
};
