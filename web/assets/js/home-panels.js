/* Home page category panels. The panel list comes from the Supabase table
   "home_panels" (see supabase/04_home_panels.sql). If the table cannot be
   read, the panels already in the HTML stay as they are. */
(function () {
  "use strict";

  /* Both values below are public and safe in the browser. */
  var SUPABASE_URL = "https://dnrmpdqlxvtibfzvdsfp.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_Eflzy6M9s0qfdyczx5Dovw_4ijPDR2O";
  var PANELS_URL =
    SUPABASE_URL +
    "/rest/v1/home_panels?select=id,title,body,image,image_alt,sections,sort_order,is_active&is_active=eq.true&order=sort_order.asc,id.asc";
  var IMAGE_BASE = SUPABASE_URL + "/storage/v1/object/public/product-images/";

  var grid = document.querySelector("[data-category-panels]");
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

  function browseHref(sections) {
    var slugs = String(sections || "")
      .split(",")
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
    if (!slugs.length) return "/browse";
    return "/browse?sections=" + slugs.map(encodeURIComponent).join(",");
  }

  function buildCard(p) {
    var title = String(p.title || "").trim();
    if (!title) return "";
    var img = imageUrl(p.image);
    var alt = String(p.image_alt || "").trim();
    var body = String(p.body || "").trim();
    return (
      '<a class="card card--link" href="' + esc(browseHref(p.sections)) + '" data-panel="' + esc(p.id) + '">' +
      (img ? '<img class="card__img" src="' + esc(img) + '" alt="' + esc(alt) + '" width="1200" height="648" loading="lazy" decoding="async">' : "") +
      "<h3>" + esc(title) + "</h3>" +
      (body ? "<p>" + esc(body) + "</p>" : "") +
      '<p class="card__foot"><span class="card__go">Browse <span aria-hidden="true">&rarr;</span></span></p>' +
      "</a>"
    );
  }

  fetch(PANELS_URL, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: "Bearer " + SUPABASE_ANON_KEY },
  })
    .then(function (res) {
      if (!res.ok) throw new Error("bad status");
      return res.json();
    })
    .then(function (list) {
      if (!Array.isArray(list)) return;
      if (Array.isArray(list) && list.length) {
        grid.innerHTML = list.map(buildCard).join("");
      } else {
        /* No active panels: hide the whole section. */
        var section = grid.closest(".section");
        if (section) section.hidden = true;
      }
    })
    .catch(function () {
      /* keep the static panels */
    });
})();
