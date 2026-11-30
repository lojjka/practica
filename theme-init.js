// Классический скрипт (не модуль) в <head>: работает даже если модули не загрузились.
// 1) тема применяется ДО построения DOM; 2) после загрузки DOM подключается переключатель.
(function () {
  var root = document.documentElement, KEY = "iam-theme", THEMES = ["light", "dark", "contrast"], timer;
  var media = window.matchMedia("(prefers-color-scheme: dark)");
  var read = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  var save = function (v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) { /* ignore */ } };
  var system = function () { return media.matches ? "dark" : "light"; };

  function apply(name) {
    root.classList.add("theme-transition"); // плавно меняются только цвета, границы и тени
    root.setAttribute("data-theme", name);
    clearTimeout(timer);
    timer = setTimeout(function () { root.classList.remove("theme-transition"); }, 400);
  }

  var saved = read();
  root.setAttribute("data-theme", THEMES.indexOf(saved) > -1 ? saved : system());

  document.addEventListener("DOMContentLoaded", function () {
    var select = document.getElementById("theme-select");
    if (select) {
      select.value = THEMES.indexOf(read()) > -1 ? read() : "auto";
      select.addEventListener("change", function () {
        if (select.value === "auto") { save(null); apply(system()); }
        else { save(select.value); apply(select.value); }
      });
    }
    var onSystem = function (e) { if (THEMES.indexOf(read()) === -1) apply(e.matches ? "dark" : "light"); };
    if (media.addEventListener) media.addEventListener("change", onSystem); else media.addListener(onSystem);
  });

  // подсказка, если страницу открыли через file:// (ES-модули при этом блокируются браузером)
  window.addEventListener("load", function () {
    var box = document.getElementById("users-content");
    if (box && !box.firstChild) {
      var p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Данные не загрузились. Откройте страницу через локальный сервер (например, python -m http.server), а не двойным кликом по файлу.";
      box.appendChild(p);
    }
  });
})();
