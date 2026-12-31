/* Scroll divider: draws the gold line as the page scrolls. */
(function () {
  var items = [].slice.call(document.querySelectorAll("[data-scroll-divider]"));
  if (!items.length) return;

  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce && reduce.matches) {
    items.forEach(function (el) { el.style.setProperty("--p", "1"); });
    return;
  }

  var ticking = false;
  function update() {
    ticking = false;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    for (var i = 0; i < items.length; i += 1) {
      var r = items[i].getBoundingClientRect();
      var p = (vh - r.top) / (vh * 0.5);
      p = Math.max(0, Math.min(1, p));
      items[i].style.setProperty("--p", p.toFixed(3));
    }
  }
  function request() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  update();
})();
