window.KOC = window.KOC || {};
window.KOC.Components = window.KOC.Components || {};

window.KOC.Components.Modal = function Modal() {
  const { closeIcon } = window.KOC.Illustrations;
  return {
    open({ title, subtitle = "", bodyHtml }) {
      const root = document.getElementById("modal-root");
      if (!root) return;
      root.innerHTML = `
        <div class="modal-backdrop" id="active-modal-backdrop">
          <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="modal-title-text">
            <div class="modal-head">
              <h2 class="modal-title" id="modal-title-text">${window.KOC.escapeHtml(title)}</h2>
              <button type="button" class="btn btn-ghost btn-icon" data-close-modal aria-label="Đóng cửa sổ">
                ${closeIcon()}
              </button>
            </div>
            ${subtitle ? `<p class="modal-subtitle">${window.KOC.escapeHtml(subtitle)}</p>` : ""}
            <div class="modal-body">${bodyHtml}</div>
          </div>
        </div>
      `;
      const firstInput = root.querySelector("input, select, button.btn-primary");
      if (firstInput) firstInput.focus();
    },

    close() {
      const root = document.getElementById("modal-root");
      if (root) root.innerHTML = "";
    }
  };
};
