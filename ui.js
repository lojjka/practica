// Мобильное меню и модальное окно (focus trap, блокировка скролла)
const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function initNav() {
  const toggle = document.querySelector("#nav-toggle");
  const overlay = document.querySelector("#nav-overlay");
  const links = [...document.querySelectorAll("#app-nav a")];
  const setOpen = (open) => {
    document.body.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  };
  toggle.addEventListener("click", () => setOpen(!document.body.classList.contains("nav-open")));
  overlay.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  matchMedia("(min-width: 768px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });

  const markActive = () => {
    const hash = location.hash || "#users";
    links.forEach((a) => (a.getAttribute("href") === hash ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  };
  links.forEach((a) => a.addEventListener("click", () => setOpen(false)));
  window.addEventListener("hashchange", markActive);
  markActive();
}

export function createModal(backdrop) {
  const dialog = backdrop.querySelector('[role="dialog"]');
  const titleEl = backdrop.querySelector("#modal-title");
  const bodyEl = backdrop.querySelector("#modal-body");
  const copyBtn = backdrop.querySelector("#modal-copy");
  const saveBtn = backdrop.querySelector("#modal-save");
  let lastFocus = null, currentId = "", currentSave = null;

  const isOpen = () => !backdrop.hidden;
  const focusables = () => [...dialog.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.offsetParent !== null);

  function open({ id, title, body, trigger, onSave = null }) {
    currentSave = onSave;
    saveBtn.hidden = !onSave;
    saveBtn.disabled = true;
    lastFocus = trigger ?? document.activeElement;
    currentId = id;
    titleEl.textContent = title;
    bodyEl.replaceChildren(body);
    copyBtn.textContent = "Копировать ID";
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.paddingRight = scrollbar ? `${scrollbar}px` : "";
    document.body.classList.add("modal-open"); // блокировка скролла страницы
    backdrop.hidden = false;
    focusables()[0]?.focus();
  }

  function close() {
    if (!isOpen()) return;
    backdrop.hidden = true;
    document.body.classList.remove("modal-open");
    document.body.style.paddingRight = "";
    lastFocus?.focus();
  }

  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop || e.target.closest("[data-close]")) close();
  });

  saveBtn.addEventListener("click", () => currentSave?.());

  copyBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(currentId); copyBtn.textContent = "Скопировано"; }
    catch { copyBtn.textContent = "Не удалось"; }
  });

  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    // focus trap
    const items = focusables();
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });

  return { open, close, setSaveEnabled: (on) => { saveBtn.disabled = !on; } };
}
