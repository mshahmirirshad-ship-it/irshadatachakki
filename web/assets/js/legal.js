/* Legal page: left-side policy selector and section list. */
(function () {
  "use strict";

  var layout = document.querySelector("[data-legal]");
  if (!layout) return;

  var docs = Array.prototype.slice.call(layout.querySelectorAll("[data-legal-doc]"));
  if (!docs.length) return;

  var links = Array.prototype.slice.call(layout.querySelectorAll("[data-legal-link]"));
  var subNav = layout.querySelector("[data-legal-sub]");
  var subList = layout.querySelector("[data-legal-sub-list]");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var activeDocId = "";
  var activeSecId = "";
  var ticking = false;

  function sublinks() {
    return Array.prototype.slice.call(subList.querySelectorAll(".legal__sublink"));
  }

  function buildSublist(doc) {
    subList.textContent = "";
    var secs = doc.querySelectorAll(".legal-sec[id]");
    Array.prototype.forEach.call(secs, function (sec) {
      var title = sec.querySelector("h3");
      if (!title) return;
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.className = "legal__sublink";
      a.href = "#" + sec.id;
      a.setAttribute("data-target", sec.id);
      a.textContent = title.textContent;
      li.appendChild(a);
      subList.appendChild(li);
    });
    if (subNav) subNav.hidden = false;
  }

  function applyActive(doc, secId) {
    if (doc.id !== activeDocId) {
      activeDocId = doc.id;
      links.forEach(function (link) {
        var on = link.getAttribute("data-legal-link") === doc.id;
        link.classList.toggle("is-active", on);
        if (on) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
      buildSublist(doc);
      activeSecId = "";
    }
    if (secId !== activeSecId) {
      activeSecId = secId;
      sublinks().forEach(function (link) {
        var on = link.getAttribute("data-target") === secId;
        link.classList.toggle("is-active", on);
        if (on) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    }
  }

  function update() {
    ticking = false;
    var probe = 150;
    var currentDoc = docs[0];
    docs.forEach(function (doc) {
      if (doc.getBoundingClientRect().top <= probe) currentDoc = doc;
    });
    var currentSec = "";
    var secs = currentDoc.querySelectorAll(".legal-sec[id]");
    Array.prototype.forEach.call(secs, function (sec) {
      if (sec.getBoundingClientRect().top <= probe + 30) currentSec = sec.id;
    });
    applyActive(currentDoc, currentSec);
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }

  if (subList) {
    subList.addEventListener("click", function (event) {
      var link = event.target.closest("a[data-target]");
      if (!link) return;
      var target = document.getElementById(link.getAttribute("data-target"));
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({
        behavior: reduceMotion.matches ? "auto" : "smooth",
        block: "start"
      });
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", "#" + target.id);
      }
      applyActive(currentDoc(), target.id);
    });
  }

  function currentDoc() {
    return docs.filter(function (doc) {
      return doc.id === activeDocId;
    })[0] || docs[0];
  }

  applyActive(docs[0], "");
  update();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  window.addEventListener("hashchange", onScroll);
})();
