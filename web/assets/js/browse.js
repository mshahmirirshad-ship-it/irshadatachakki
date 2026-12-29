(function () {
  "use strict";

  /* Product list now comes from Supabase (table: products, images: Storage
     bucket "product-images"). Both values below are public and safe in the
     browser. */
  var SUPABASE_URL = "https://dnrmpdqlxvtibfzvdsfp.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_Eflzy6M9s0qfdyczx5Dovw_4ijPDR2O";
  var PRODUCTS_URL =
    SUPABASE_URL +
    "/rest/v1/products?select=slug,name,section,section_label,price,unit,unit_short,image,in_stock&order=sort_order.asc";
  var IMAGE_BASE = SUPABASE_URL + "/storage/v1/object/public/product-images/";

  var input = document.getElementById("browse-q");
  var grid = document.querySelector("[data-browse-grid]");
  if (!input || !grid) return;

  var chips = Array.prototype.slice.call(document.querySelectorAll(".browse__chip"));
  var countEl = document.querySelector("[data-browse-count]");
  var emptyEl = document.querySelector("[data-browse-empty]");
  var termEl = document.querySelector("[data-browse-term]");
  var clear = document.querySelector("[data-browse-clear]");
  var section = "all";
  var group = null;
  var params = new URLSearchParams(window.location.search);
  var startQ = params.get("q");
  var startSections = (params.get("sections") || "")
    .split(",")
    .map(function (s) { return s.trim(); })
    .filter(Boolean);

  if (startQ) input.value = startQ;
  if (startSections.length) group = startSections;

  var cards = Array.prototype.slice.call(grid.querySelectorAll(".browse-card"));

  function norm(s) {
    return String(s).toLowerCase().replace(/\s+/g, " ").trim();
  }

  var UNAVAILABLE = [
    "shangrila-chili-sauce-bari",
    "shangrila-chili-sauce-choti",
    "shangrila-soya-sauce-bari",
    "shangrila-soya-sauce-choti",
    "shangrila-sirkah-bari",
    "shangrila-sirkah-choti",
  ];

  function imageUrl(p) {
    var img = String(p.image || "");
    if (/^https?:\/\//i.test(img)) return img;
    return IMAGE_BASE + img.replace(/^images\//, "");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function buildCard(p) {
    var img = imageUrl(p);
    var sectionLabel = p.section_label || p.sectionLabel || "";
    var name = escapeHtml(p.name);
    var off = p.section === "oil" || p.section === "supply" || UNAVAILABLE.indexOf(p.slug) > -1;
    var open = off
      ? '<div class="browse-card browse-card--out" data-name="' + name.toLowerCase() + '" data-section="' + p.section + '">'
      : '<a class="browse-card" href="product/' + p.slug + '.html" data-name="' + name.toLowerCase() + '" data-section="' + p.section + '">';
    var close = off ? "</div>" : "</a>";
    var badge = off ? '<span class="browse-card__badge">Not Available</span>' : "";
    return (
      open +
      '<span class="browse-card__media">' + badge + '<img src="' + img + '" alt="" loading="lazy" decoding="async"></span>' +
      '<span class="browse-card__name">' + name + '</span>' +
      '<span class="browse-card__foot"><span class="browse-card__section">' + escapeHtml(sectionLabel) + '</span><span class="browse-card__rate">Rs ' + Number(p.price).toLocaleString("en-US") + ' <span aria-hidden="true">/</span> ' + (p.unit === "tin" ? "tin" : "kg") + '</span></span>' +
      close
    );
  }

  function apply() {
    var raw = input.value.trim();
    var words = norm(raw) ? norm(raw).split(" ") : [];
    var shown = 0;

    cards.forEach(function (card) {
      var label = norm(card.querySelector(".browse-card__section").textContent);
      var hay = card.getAttribute("data-name") + " " + label;
      var okWords = words.every(function (w) {
        return hay.indexOf(w) > -1;
      });
      var dataSection = card.getAttribute("data-section");
      var okSection;
      if (section !== "all") {
        okSection = dataSection === section;
      } else if (group) {
        okSection = group.indexOf(dataSection) > -1;
      } else {
        okSection = true;
      }
      var ok = okWords && okSection;
      card.hidden = !ok;
      if (ok) shown++;
    });

    if (countEl) countEl.textContent = shown + (shown === 1 ? " item" : " items");
    if (emptyEl) emptyEl.hidden = shown !== 0;
    if (termEl) termEl.textContent = raw ? "\u201c" + raw + "\u201d" : "";
    if (clear) clear.hidden = !raw;
  }

  input.addEventListener("input", apply);
  input.addEventListener("search", apply);

  if (clear) {
    clear.addEventListener("click", function () {
      input.value = "";
      input.focus();
      apply();
    });
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      section = chip.getAttribute("data-section");
      group = null;
      chips.forEach(function (c) {
        c.classList.toggle("is-on", c === chip);
      });
      apply();
    });
  });

  apply();

  var headers = { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY };

  fetch(PRODUCTS_URL, { headers: headers })
    .then(function (res) {
      if (!res.ok) throw new Error("bad status");
      return res.json();
    })
    .then(function (data) {
      if (!Array.isArray(data) || !data.length) return;
      grid.innerHTML = data.map(buildCard).join("");
      cards = Array.prototype.slice.call(grid.querySelectorAll(".browse-card"));
      apply();
    })
    .catch(function () {
      /* keep static cards */
    });
})();
