(function () {
  "use strict";

  /* Product list and category list now come from Supabase (tables: products
     and sections, images: Storage bucket "product-images"). Both values below
     are public and safe in the browser. */
  var SUPABASE_URL = "https://dnrmpdqlxvtibfzvdsfp.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_Eflzy6M9s0qfdyczx5Dovw_4ijPDR2O";
  var PRODUCTS_URL =
    SUPABASE_URL +
    "/rest/v1/products?select=slug,name,section,section_label,price,unit,unit_short,image,in_stock&order=sort_order.asc";
  var SECTIONS_URL =
    SUPABASE_URL +
    "/rest/v1/sections?select=slug,label,sort_order&order=sort_order.asc,slug.asc";
  var IMAGE_BASE = SUPABASE_URL + "/storage/v1/object/public/product-images/";

  var input = document.getElementById("browse-q");
  var grid = document.querySelector("[data-browse-grid]");
  if (!input || !grid) return;

  var filters = document.querySelector(".browse__filters");
  var initialChips = Array.prototype.slice.call(document.querySelectorAll(".browse__chip"));
  var staticOrder = initialChips
    .map(function (c) { return c.getAttribute("data-section"); })
    .filter(function (s) { return s && s !== "all"; });
  var countEl = document.querySelector("[data-browse-count]");
  var emptyEl = document.querySelector("[data-browse-empty]");
  var termEl = document.querySelector("[data-browse-term]");
  var clear = document.querySelector("[data-browse-clear]");
  var section = "all";
  var group = null;
  var labels = {};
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
    var sectionLabel = labels[p.section] || p.section_label || p.sectionLabel || p.section || "";
    var name = escapeHtml(p.name);
    var sec = escapeHtml(p.section);
    var off = p.in_stock === false;
    var open = off
      ? '<div class="browse-card browse-card--out" data-name="' + name.toLowerCase() + '" data-section="' + sec + '">'
      : '<a class="browse-card" href="/product/' + p.slug + '" data-name="' + name.toLowerCase() + '" data-section="' + sec + '">';
    var close = off ? "</div>" : "</a>";
    var badge = off ? '<span class="browse-card__badge">Out Of Stock</span>' : "";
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

  /* A chip is lit when it is the chosen section. When the page opens with a
     group of sections (a home panel can open more than one), every chip in
     that group is lit. */
  function chipOn(slug) {
    if (section !== "all") return slug === section;
    if (group) return slug !== "all" && group.indexOf(slug) > -1;
    return slug === "all";
  }

  function markStaticChips() {
    if (!filters) return;
    Array.prototype.forEach.call(filters.querySelectorAll(".browse__chip"), function (c) {
      c.classList.toggle("is-on", chipOn(c.getAttribute("data-section")));
    });
  }

  /* Keep the URL in step with the chosen category, so a link can be shared
     and a reload opens the same category. */
  function syncUrl() {
    try {
      var url = new URL(window.location.href);
      if (section === "all") url.searchParams.delete("sections");
      else url.searchParams.set("sections", section);
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (e) {
      /* old browser: the filter still works */
    }
  }

  function renderChips(sectionsList, data) {
    if (!filters) return;
    var counts = {};
    data.forEach(function (p) {
      counts[p.section] = (counts[p.section] || 0) + 1;
    });
    var html =
      '<button class="browse__chip' + (chipOn("all") ? " is-on" : "") +
      '" type="button" data-section="all">All <span>' + data.length + "</span></button>";
    sectionsList.forEach(function (s) {
      html +=
        '<button class="browse__chip' + (chipOn(s.slug) ? " is-on" : "") +
        '" type="button" data-section="' + escapeHtml(s.slug) + '">' +
        escapeHtml(s.label) + " <span>" + (counts[s.slug] || 0) + "</span></button>";
    });
    filters.innerHTML = html;
  }

  /* Categories come from the Supabase "sections" table. If that table cannot be
     read, build the same list from the products so the page still works. */
  function resolveSections(tableRows, data) {
    var out = [];
    var seen = {};

    if (Array.isArray(tableRows)) {
      tableRows.forEach(function (r) {
        var slug = String(r.slug || "").trim();
        if (!slug || seen[slug]) return;
        seen[slug] = true;
        var label = String(r.label || slug).trim() || slug;
        labels[slug] = label;
        out.push({ slug: slug, label: label });
      });
    } else {
      var productOrder = [];
      data.forEach(function (p) {
        if (!p.section || labels[p.section]) return;
        labels[p.section] = String(p.section_label || p.sectionLabel || p.section);
        if (staticOrder.indexOf(p.section) === -1) productOrder.push(p.section);
      });
      staticOrder.concat(productOrder).forEach(function (slug) {
        if (seen[slug] || !labels[slug]) return;
        seen[slug] = true;
        out.push({ slug: slug, label: labels[slug] });
      });
    }

    data.forEach(function (p) {
      if (!p.section) return;
      if (!labels[p.section]) {
        labels[p.section] = String(p.section_label || p.sectionLabel || p.section);
      }
      /* A product always gets a chip, even if its section row is missing. */
      if (!seen[p.section]) {
        seen[p.section] = true;
        out.push({ slug: p.section, label: labels[p.section] });
      }
    });
    return out;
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

  if (filters) {
    filters.addEventListener("click", function (e) {
      var chip = e.target;
      while (chip && chip !== filters && !(chip.classList && chip.classList.contains("browse__chip"))) {
        chip = chip.parentNode;
      }
      if (!chip || !chip.classList || !chip.classList.contains("browse__chip")) return;
      section = chip.getAttribute("data-section");
      group = null;
      Array.prototype.forEach.call(filters.querySelectorAll(".browse__chip"), function (c) {
        c.classList.toggle("is-on", c === chip);
      });
      syncUrl();
      apply();
    });
  }

  markStaticChips();
  apply();

  var headers = { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY };

  function fetchJson(url) {
    return fetch(url, { headers: headers }).then(function (res) {
      if (!res.ok) throw new Error("bad status");
      return res.json();
    });
  }

  Promise.all([
    fetchJson(PRODUCTS_URL),
    fetchJson(SECTIONS_URL).catch(function () { return null; }),
  ])
    .then(function (res) {
      var data = res[0];
      if (!Array.isArray(data) || !data.length) return;
      var sectionRows = Array.isArray(res[1]) ? res[1] : null;
      labels = {};
      var list = resolveSections(sectionRows, data);
      renderChips(list, data);
      grid.innerHTML = data.map(buildCard).join("");
      cards = Array.prototype.slice.call(grid.querySelectorAll(".browse-card"));
      apply();
    })
    .catch(function () {
      /* keep static cards */
    });
})();
