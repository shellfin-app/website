// "Copy" buttons: <button data-copy="text">…<span data-copy-label>Copy</span></button>
async function writeClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  // Fallback for non-secure contexts (e.g. a LAN preview over plain HTTP).
  const ta = Object.assign(document.createElement("textarea"), { value: text });
  ta.setAttribute("readonly", "");
  ta.style.cssText = "position:fixed;opacity:0";
  document.body.append(ta);
  ta.select();
  const ok = document.execCommand("copy");
  ta.remove();
  if (!ok) throw new Error("copy failed");
}

export function initCopyButtons(root = document) {
  root.querySelectorAll("[data-copy]").forEach((btn) => {
    const label = btn.querySelector("[data-copy-label]");
    const idle = label ? label.textContent : "";
    let timer;
    btn.addEventListener("click", async () => {
      let text = "Copied";
      try {
        await writeClipboard(btn.dataset.copy);
        btn.classList.add("is-copied");
      } catch {
        text = "Press Ctrl+C";
        const code = btn.parentElement.querySelector("code");
        if (code) getSelection().selectAllChildren(code);
      }
      if (label) label.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(() => {
        btn.classList.remove("is-copied");
        if (label) label.textContent = idle;
      }, 1800);
    });
  });
}
