/* Home page product shelf. The shelf list comes from the Supabase table
   "home_shelf" (see supabase/05_home_shelf.sql) and the card data comes from
   the "products" table. If the table cannot be read, the cards already in the
   HTML stay as they are. */
(function () {
  "use strict";

  /* Both values below are public and safe in the browser. */
  var SUPABASE_URL = "https://dnrmpdqlxvtibfzvdsfp.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_Eflzy6M9s0qfdyczx5Dovw_4ijPDR2O";
  var SHELF_URL =
    SUPABASE_URL +
    "/rest/v1/home_shelf?select=slug,detail,sort_order&is_active=eq.true&order=sort_order.asc,slug.asc";
  var PRODUCTS_URL =
    SUPABASE_URL +
    "/rest/v1/products?select=slug,name,section,section_label,price,unit,unit_short,image,in_stock&order=sort_order.asc,slug.asc";
  var IMAGE_BASE = SUPABASE_URL + "/storage/v1/object/public/product-images/";

  var grid = document.querySelector("[data-home-shelf]");
  if (!grid) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function imageUrl(value) {
    var img = String(value || "").trim();
    if (!img) return "";
    if (/^https?:\/\//i.test(img) || img.charAt(0) === "/") return img;
    return IMAGE_BASE + img.replace(/^images\//, "");
  }

  function headers() {
    return { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY };
  }

  function get(url) {
    return fetch(url, { headers: headers() }).then(function (res) {
      if (!res.ok) throw new Error("bad status");
      return res.json();
    });
  }

  function buildCard(p, detail) {
    var slug = String(p.slug || "").trim();
    var name = String(p.name || "").trim();
    if (!slug || !name) return "";
    var tag = String(p.section_label || p.section || "").trim();
    var img = imageUrl(p.image);
    var price = Number(p.price || 0).toLocaleString("en-US");
    var unit = p.unit === "tin" ? "tin" : String(p.unit_short || "kg");
    var d = String(detail || "").trim();
    var href = "/product/" + encodeURIComponent(slug);
    return (
      '<article class="shelf__item">' +
      '<a class="shelf__media" href="' + esc(href) + '" aria-label="' + esc(name + ", Rs " + price + " per " + unit) + '">' +
      (img
        ? '<img src="' + esc(img) + '" alt="' + esc(name + ", packed in a clear bag.") + '" width="1000" height="1500" loading="lazy" decoding="async">'
        : "") +
      "</a>" +
      '<div class="shelf__body">' +
      (tag ? '<p class="shelf__tag">' + esc(tag) + "</p>" : "") +
      '<h3 class="shelf__name"><a href="' + esc(href) + '">' + esc(name) + "</a></h3>" +
      (d ? '<p class="shelf__detail">' + esc(d) + "</p>" : "") +
      '<p class="shelf__rate">Rs ' + price + ' <span aria-hidden="true">/</span> ' + esc(unit) + "</p>" +
      "</div>" +
      "</article>"
    );
  }

  Promise.all([get(SHELF_URL), get(PRODUCTS_URL)])
    .then(function (res) {
      var rows = res[0];
      var products = res[1];
      if (!Array.isArray(rows) || !Array.isArray(products)) return;
      if (!rows.length) {
        /* No active shelf rows: hide the whole shelf section. */
        var section = grid.closest(".shelf-section") || grid.closest(".section");
        if (section) section.hidden = true;
        return;
      }
      var bySlug = {};
      products.forEach(function (p) {
        if (p && p.slug) bySlug[p.slug] = p;
      });
      var cards = rows
        .map(function (r) {
          var p = bySlug[r.slug];
          return p ? buildCard(p, r.detail) : "";
        })
        .filter(Boolean);
      if (!cards.length) return;
      grid.innerHTML = cards.join("");
      /* One column per card, up to five per row. */
      grid.style.setProperty("--shelf-cols", String(Math.min(cards.length, 5)));
    })
    .catch(function () {
      /* keep the static cards */
    });
})();
