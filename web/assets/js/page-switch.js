/* Irshad Ata Chakki — page switch.

   A veil of merging dark blobs grows from the link you press, the page behind
   it blurs, and the next page lifts the veil away. The veil is in the markup
   but stays hidden until this script asks for it, so a page without scripts
   always shows at once. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var EXIT_MS = 700;
  var ENTER_MS = 700;
  var busy = false;

  function veil() {
    return document.querySelector("[data-veil]");
  }

  /* --------------------------------------------------------------- enter */

  /* A click from another page of this site brings the veil in from the last
     screen. A reload or a first visit never does. */

  var navEntry =
    window.performance && window.performance.getEntriesByType
      ? window.performance.getEntriesByType("navigation")[0]
      : null;
  var navType = navEntry && navEntry.type ? navEntry.type : "navigate";

  /* A reload starts the page from the top. The browser is told not to put the
     old scroll position back, and the intro plays from its first frame. */
  if (navType === "reload") {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    document.addEventListener("DOMContentLoaded", function () {
      window.scrollTo(0, 0);
    });
    window.addEventListener("load", function () {
      window.scrollTo(0, 0);
    });
  }

  var here = location.href.split("#")[0];
  var fromSite =
    document.referrer.indexOf(location.origin + "/") === 0 &&
    document.referrer.split("#")[0] !== here;

  if (fromSite && navType !== "reload" && !reduce.matches) {
    root.classList.add("veil-enter");
    /* Open the veil from the same spot the last page closed it. */
    try {
      var from = JSON.parse(window.sessionStorage.getItem("veilPoint") || "null");
      if (from && from.w && from.h) {
        root.style.setProperty("--veil-x", Math.round((from.x / from.w) * window.innerWidth) + "px");
        root.style.setProperty("--veil-y", Math.round((from.y / from.h) * window.innerHeight) + "px");
      }
      window.sessionStorage.removeItem("veilPoint");
    } catch (error) {}
  }

  function lift() {
    var el = veil();
    if (!root.classList.contains("veil-enter")) return;
    root.classList.remove("veil-enter");
    if (!el) return;
    el.classList.add("veil--out");
    window.setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, ENTER_MS + 160);
  }

  function startEnter() {
    if (!root.classList.contains("veil-enter")) return;
    window.setTimeout(lift, 90);
    /* If anything hangs, the page still shows. */
    window.setTimeout(lift, 3200);
  }

  /* ---------------------------------------------------------------- exit */

  var SKIP = /^(#|mailto:|tel:|sms:|javascript:)/i;

  function onClick(event) {
    if (busy || event.defaultPrevented) return;
    if (event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    var target = event.target;
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (!link) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;

    var raw = link.getAttribute("href");
    if (!raw || SKIP.test(raw)) return;

    var url;
    try {
      url = new URL(link.href, location.href);
    } catch (error) {
      return;
    }
    if (url.origin !== location.origin) return;
    if (!/\.html?$/i.test(url.pathname)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;

    var el = veil();
    if (!el || reduce.matches) return;

    event.preventDefault();
    busy = true;

    var x = event.clientX;
    var y = event.clientY;
    if (!x && !y) {
      x = Math.round(window.innerWidth / 2);
      y = Math.round(window.innerHeight / 2);
    }
    root.style.setProperty("--veil-x", x + "px");
    root.style.setProperty("--veil-y", y + "px");
    try {
      window.sessionStorage.setItem(
        "veilPoint",
        JSON.stringify({ x: x, y: y, w: window.innerWidth, h: window.innerHeight })
      );
    } catch (error) {}

    el.classList.remove("veil--out");
    root.classList.add("is-switching");
    /* Lay the empty veil out first, so the growth below can animate. */
    void el.offsetWidth;

    var go = function () {
      el.classList.add("veil--go");
    };
    window.requestAnimationFrame(go);
    window.setTimeout(go, 40);

    window.setTimeout(function () {
      location.href = url.href;
    }, EXIT_MS);

    window.setTimeout(function () {
      busy = false;
      root.classList.remove("is-switching");
      el.classList.remove("veil--go");
    }, EXIT_MS + 1800);
  }

  /* ---------------------------------------------------------------- boot */

  function boot() {
    startEnter();
    document.addEventListener("click", onClick, false);
  }

  /* A back step can bring this page out of the browser cache mid-move.
     Clear the veil, so the page never comes back covered. */
  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    busy = false;
    root.classList.remove("is-switching");
    root.classList.remove("veil-enter");
    var el = veil();
    if (el && el.parentNode) el.parentNode.removeChild(el);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
