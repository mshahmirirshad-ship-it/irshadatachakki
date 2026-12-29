/* Irshad Ata Chakki — cookie consent.

   The site sets no advertising or tracking cookies. This bar records the
   visitor's choice in local storage and stays hidden on later visits. The
   banner lives in this script so every page gets it without extra markup. */
(function () {
  "use strict";

  var KEY = "iac-cookie-choice";
  var stored = null;
  try {
    stored = window.localStorage.getItem(KEY);
  } catch (e) {}
  if (stored === "accepted" || stored === "declined") return;

  var script = document.currentScript;
  var base = "";
  if (script && script.src) {
    base = script.src.replace(/assets\/js\/cookie-consent\.js.*$/, "");
  }

  function build() {
    var bar = document.createElement("div");
    bar.className = "cookie-bar";
    bar.id = "cookie-bar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "Cookie consent");
    bar.innerHTML =
      '<div class="cookie-bar__inner">' +
        '<p class="cookie-bar__text">We keep a small amount of storage in your browser so the site works. We do not use advertising or tracking cookies. <a href="' +
        base +
        'legal.html#cookies">Read the cookie policy</a>.</p>' +
        '<div class="cookie-bar__actions">' +
          '<button class="cookie-bar__btn" type="button" data-cookie-choice="declined">Decline</button>' +
          '<button class="cookie-bar__btn cookie-bar__btn--accept" type="button" data-cookie-choice="accepted">Accept</button>' +
        "</div>" +
      "</div>";
    document.body.appendChild(bar);
    requestAnimationFrame(function () {
      bar.classList.add("is-in");
    });
    bar.addEventListener("click", function (ev) {
      var btn = ev.target.closest("[data-cookie-choice]");
      if (!btn) return;
      var choice = btn.getAttribute("data-cookie-choice");
      try {
        window.localStorage.setItem(KEY, choice);
      } catch (e) {}
      bar.classList.remove("is-in");
      window.setTimeout(function () {
        if (bar.parentNode) bar.parentNode.removeChild(bar);
      }, 260);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
