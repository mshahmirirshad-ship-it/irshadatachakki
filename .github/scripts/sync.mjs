#!/usr/bin/env node
/**
 * Sync the shop catalogue from Supabase into this repository.
 *
 * Supabase is the place where products are added and changed:
 *   table  public.products      (slug, name, section, section_label, price, unit, unit_short, image, in_stock, sort_order)
 *   table  public.sections      (slug, label, sort_order)  categories shown on Browse
 *   bucket product-images       (files named in products.image)
 *
 * This script copies them into the repo, so GitHub always has the same data:
 *   products.json              all product details (name, price, unit, image, stock ...)
 *   images/<file>              product images
 *   web/product/<slug>.html    one page per product
 *   web/browse.html            static product list, chip counts and item count
 *
 * It runs on a schedule and on demand from .github/workflows/sync.yml.
 * The workflow then commits the changes and deploys them to Cloudflare Pages.
 */
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = process.env.SUPABASE_ANON_KEY || "";
if (!SUPABASE_URL || !KEY) {
  console.error("sync: SUPABASE_URL and SUPABASE_ANON_KEY are required");
  process.exit(1);
}

const ROOT = process.cwd();
const SITE = "https://irshad-ata-chakki-pk.pages.dev";
const BUCKET = "product-images";
const IMG_BASE = `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/`;

// Products the shop shows as "Out Of Stock" come from the Supabase in_stock field.

// One existing page is used as the layout (order form, delivery notes, qty steps)
// for each kind of product. total() gives the first total shown before any input.
const DONOR = {
  atta: { slug: "gandum-atta", total: (price) => price },
  chawal: { slug: "basmati-chawal-gulshan", total: (price, delivery) => price + delivery },
  "saboot-masala": { slug: "zeera-pak", total: (price, delivery) => (price * 250) / 1000 + delivery },
  masala: { slug: "zeera-pak", total: (price, delivery) => (price * 250) / 1000 + delivery },
  oil: { slug: "dalda-cooking-oil", total: (price) => price },
  supply: { slug: "ajino", total: (price) => price },
};

function donorFor(p) {
  if (DONOR[p.section]) return DONOR[p.section];
  if (p.unitShort === "tin") return DONOR.oil;
  if (p.unitShort === "g") return DONOR.masala;
  return DONOR.atta;
}

function isOff(p) {
  return !p.in_stock;
}

const escText = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escAttr = (s) => escText(s).replace(/"/g, "&quot;");
// Browsing cards keep "&" as it is (same as the existing page).
const escLight = (s) => String(s).replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function fmtPrice(n) {
  const [whole, frac] = String(n).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return frac ? `${grouped}.${frac}` : grouped;
}

async function fetchSections() {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/sections?select=slug,label,sort_order&order=sort_order.asc,slug.asc`,
      {
        headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
        signal: AbortSignal.timeout(30000),
      },
    );
    if (!res.ok) return null;
    const raw = await res.json();
    if (!Array.isArray(raw)) return null;
    const list = [];
    const seen = new Set();
    for (const r of raw) {
      const slug = String(r.slug || "").trim();
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      list.push({ slug, label: String(r.label || slug).trim() || slug });
    }
    return list;
  } catch {
    return null;
  }
}

async function fetchProducts(sections) {
  const sectionLabels = {};
  for (const s of sections || []) sectionLabels[s.slug] = s.label;
  const url =
    `${SUPABASE_URL}/rest/v1/products` +
    "?select=slug,name,section,section_label,price,unit,unit_short,image,in_stock,sort_order" +
    "&order=sort_order.asc,slug.asc";
  const res = await fetch(url, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    throw new Error(`cannot read products from Supabase: HTTP ${res.status} ${await res.text()}`);
  }
  const raw = await res.json();
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error("products table is empty or unreadable; repo files are left as they are");
  }
  const products = [];
  for (const r of raw) {
    const slug = String(r.slug || "").trim();
    const name = String(r.name || "").trim();
    const section = String(r.section || "").trim();
    const price = Number(r.price);
    const fname = String(r.image || "").trim().split("/").pop();
    if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
      console.warn(`skip product: bad slug "${slug}" (use lowercase letters, numbers and dashes)`);
      continue;
    }
    if (!name || !section || !Number.isFinite(price)) {
      console.warn(`skip product ${slug}: name, section and price are required`);
      continue;
    }
    products.push({
      slug,
      name,
      section,
      sectionLabel: sectionLabels[section] || String(r.section_label || section).trim(),
      price,
      unit: String(r.unit || "kilogram").trim(),
      unitShort: String(r.unit_short || "kg").trim(),
      image: fname,
      in_stock: r.in_stock !== false,
    });
  }
  if (!products.length) throw new Error("no valid products in Supabase; repo files are left as they are");
  return products;
}

async function writeIfChanged(relPath, content) {
  const file = path.join(ROOT, relPath);
  let old = null;
  try {
    old = await readFile(file, "utf8");
  } catch {}
  if (old === content) return false;
  if (!old) {
    console.log(`added: ${relPath}`);
    await mkdir(path.dirname(file), { recursive: true });
  } else {
    console.log(`updated: ${relPath}`);
  }
  await writeFile(file, content);
  return true;
}

async function syncOneImage(name) {
  const url = IMG_BASE + encodeURIComponent(name);
  const dest = path.join(ROOT, "images", name);
  let old = null;
  try {
    old = await readFile(dest);
  } catch {}

  // Ask Supabase for the file info first. If size and md5 match the local file,
  // the image did not change and there is no need to download it.
  let remoteEtag = "";
  let remoteSize = null;
  let headOk = false;
  try {
    const head = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(20000) });
    if (head.status === 405 || head.status === 501) {
      headOk = false;
    } else if (!head.ok) {
      console.warn(`image ${name}: not found in Supabase storage (HTTP ${head.status})`);
      return;
    } else {
      headOk = true;
      remoteEtag = (head.headers.get("etag") || "").replace(/"/g, "").toLowerCase();
      remoteSize = Number(head.headers.get("content-length"));
    }
  } catch (e) {
    console.warn(`image ${name}: info request failed (${e.message})`);
  }
  if (old && headOk) {
    const sameSize = Number.isFinite(remoteSize) && old.length === remoteSize;
    const sameMd5 = /^[0-9a-f]{32}$/.test(remoteEtag) && createHash("md5").update(old).digest("hex") === remoteEtag;
    if (sameMd5 || (!/^[0-9a-f]{32}$/.test(remoteEtag) && sameSize)) return;
  }

  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(60000) });
  } catch (e) {
    console.warn(`image ${name}: download failed (${e.message})`);
    return;
  }
  if (!res.ok) {
    console.warn(`image ${name}: download failed (HTTP ${res.status})`);
    return;
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (old && old.equals(buf)) return;
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, buf);
  console.log(`image ${old ? "updated" : "added"}: images/${name}`);
}

async function syncImages(products) {
  const names = [...new Set(products.map((p) => p.image).filter(Boolean))];
  const queue = names.slice();
  const workers = Array.from({ length: Math.min(8, queue.length) }, async () => {
    while (queue.length) await syncOneImage(queue.shift());
  });
  await Promise.all(workers);
}

function renderProductPage(p, all, donorHtml) {
  const donor = donorFor(p);
  let html = donorHtml;

  function sub(re, repl, label) {
    let hit = false;
    html = html.replace(re, (...args) => {
      hit = true;
      return typeof repl === "function" ? repl(...args) : repl;
    });
    if (!hit) throw new Error(`render ${p.slug}: pattern not found (${label})`);
  }

  const name = p.name;
  const nameT = escText(name);
  const nameA = escAttr(name);
  const secT = escText(p.sectionLabel);
  const price = fmtPrice(p.price);
  const priceRaw = String(p.price);
  const us = p.unitShort;
  const imgUrl = p.image ? IMG_BASE + p.image : "";
  const pageUrl = `${SITE}/product/${p.slug}`;
  const sectionUrl = `${SITE}/browse?sections=${p.section}`;
  const title = `${name} — Rs ${price} per ${us} — Irshad Ata Chakki`;
  const desc = `${name} at Irshad Ata Chakki. Rs ${price} per ${us}. Order by phone or WhatsApp with delivery in Karachi.`;
  const avail = isOff(p) ? "OutOfStock" : "InStock";

  sub(/<title>[\s\S]*?<\/title>/, () => `<title>${escText(title)}</title>`, "title");

  const meta = (attr, key, value) =>
    sub(
      new RegExp(`(<meta ${attr}="${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" content=")[^"]*(">)`),
      (m, a, b) => a + escAttr(value) + b,
      `meta ${key}`,
    );
  meta("name", "description", desc);
  sub(/(<link rel="canonical" href=")[^"]*(">)/, (m, a, b) => a + pageUrl + b, "canonical");
  meta("property", "og:title", title);
  meta("property", "og:description", desc);
  meta("property", "og:url", pageUrl);
  meta("property", "og:image:alt", `${name} from Irshad Ata Chakki`);
  meta("name", "twitter:title", title);
  meta("name", "twitter:description", desc);
  if (imgUrl) {
    meta("property", "og:image", imgUrl);
    meta("name", "twitter:image", imgUrl);
    sub(
      /(<figure><img src=")[^"]*(" alt=")[^"]*(")/,
      (m, a, b, c) => a + escAttr(imgUrl) + b + nameA + c,
      "gallery image",
    );
  }

  sub(
    /(<script type="application\/ld\+json">\s*\n)([\s\S]*?)(\n\s*<\/script>)/g,
    (m, open, json, close) => {
      let obj;
      try {
        obj = JSON.parse(json);
      } catch {
        return m;
      }
      if (obj && obj["@type"] === "Product") {
        obj.name = name;
        if (imgUrl) obj.image = [imgUrl];
        obj.description = desc;
        obj.sku = p.slug;
        obj.category = p.sectionLabel;
        if (obj.offers) {
          obj.offers.url = pageUrl;
          obj.offers.price = priceRaw;
          obj.offers.availability = `https://schema.org/${avail}`;
        }
      } else if (obj && obj["@type"] === "BreadcrumbList" && Array.isArray(obj.itemListElement)) {
        for (const it of obj.itemListElement) {
          const item = String(it.item || "");
          if (item.includes("/browse?sections=")) {
            it.name = p.sectionLabel;
            it.item = sectionUrl;
          } else if (item.includes("/product/")) {
            it.name = name;
            it.item = pageUrl;
          }
        }
      }
      return open + JSON.stringify(obj, null, 2) + close;
    },
    "json-ld",
  );

  sub(
    /(<nav class="crumbs"[\s\S]*?<a href=")[^"]*(">Browse<\/a>)/,
    (m, a, b) => a + `/browse?sections=${p.section}` + b,
    "crumb section",
  );
  sub(/(<span aria-current="page">)[^<]*(<\/span>)/, (m, a, b) => a + nameT + b, "crumb name");
  sub(/(<h1 id="product-title">)[^<]*(<\/h1>)/, (m, a, b) => a + nameT + b, "h1");
  sub(
    /(<p class="product__rate">Rs )[^<]*(<span>per )[^<]*(<\/span><\/p>)/,
    (m, a, b, c) => `${a}${price} ${b}${us}${c}`,
    "rate line",
  );
  sub(
    /(<dt>Rate<\/dt>\s*<dd>)Rs [^<]*(<\/dd>)/g,
    (m, a, b) => `${a}Rs ${price} per ${us}${b}`,
    "rate facts",
  );
  sub(
    /(<dt>Section<\/dt>\s*<dd><a href=")[^"]*(">)[^<]*(<\/a><\/dd>)/,
    (m, a, b, c) => `${a}/browse?sections=${p.section}${b}${secT}${c}`,
    "section facts",
  );
  sub(
    /<form class="order-card"[^>]*>/,
    (tag) =>
      tag
        .replace(/data-item="[^"]*"/, () => `data-item="${nameA}"`)
        .replace(/data-price="[^"]*"/, () => `data-price="${priceRaw}"`)
        .replace(/data-id="[^"]*"/, () => `data-id="${p.slug}"`),
    "order form",
  );

  const delivery = Number((html.match(/data-delivery="(\d+)"/) || [])[1] || 0);
  const totalStr = fmtPrice(donor.total(p.price, delivery));
  sub(/(<strong data-total>)Rs [^<]*(<\/strong>)/, (m, a, b) => `${a}Rs ${totalStr}${b}`, "total strong");
  sub(/(<dd data-total>)Rs [^<]*(<\/dd>)/g, (m, a, b) => `${a}Rs ${totalStr}${b}`, "total summary");
  sub(/(<dt>Item<\/dt>\s*<dd>)[^<]*(<\/dd>)/, (m, a, b) => a + nameT + b, "summary item");

  const related = all
    .filter((x) => x.section === p.section && x.slug !== p.slug)
    .sort((a, b) => Number(isOff(a)) - Number(isOff(b)))
    .slice(0, 6);
  const relHtml = related
    .map((x) => `          <a href="/product/${x.slug}">${escText(x.name)} <span>Rs ${fmtPrice(x.price)}</span></a>`)
    .join("\n");
  sub(
    /(<div class="product__more">\n)[\s\S]*?(\n\s*<\/div>)/,
    (m, a, b) => a + relHtml + b,
    "related items",
  );
  sub(/(<h2 id="more-title">More in )[^<]*(<\/h2>)/, (m, a, b) => a + secT + b, "more heading");
  const sectionCount = all.filter((x) => x.section === p.section).length;
  sub(
    /(<a class="section__link" href=")[^"]*(">All )\d+( items? <span)/,
    (m, a, b, c) => `${a}/browse?sections=${p.section}${b}${sectionCount}${c}`,
    "more link",
  );

  if (/undefined|NaN/.test(html)) throw new Error(`render ${p.slug}: broken value in page`);
  return html;
}

function renderBrowsePage(html, all, sections) {
  function sub(re, repl, label) {
    let hit = false;
    html = html.replace(re, (...args) => {
      hit = true;
      return typeof repl === "function" ? repl(...args) : repl;
    });
    if (!hit) throw new Error(`render browse.html: pattern not found (${label})`);
  }

  const cur = [];
  const filterBlock = html.match(/<div class="browse__filters"[^>]*>([\s\S]*?)<\/div>/);
  if (filterBlock) {
    for (const m of filterBlock[1].matchAll(/data-section="([^"]+)"/g)) {
      if (m[1] !== "all" && !cur.includes(m[1])) cur.push(m[1]);
    }
  }
  const labels = {};
  const counts = {};
  for (const s of sections || []) labels[s.slug] = s.label;
  for (const p of all) {
    if (!labels[p.section]) labels[p.section] = p.sectionLabel;
    counts[p.section] = (counts[p.section] || 0) + 1;
  }
  const known = [...new Set(all.map((p) => p.section))];
  let sectionOrder;
  if (Array.isArray(sections)) {
    // Sections come from the Supabase sections table, in its order and even when empty.
    sectionOrder = [...sections.map((s) => s.slug), ...known.filter((s) => !sections.some((x) => x.slug === s))];
  } else {
    sectionOrder = [...cur.filter((s) => known.includes(s)), ...known.filter((s) => !cur.includes(s))];
  }

  const chipLines = [
    `          <button class="browse__chip is-on" type="button" data-section="all">All <span>${all.length}</span></button>`,
  ];
  for (const s of sectionOrder) {
    chipLines.push(
      `          <button class="browse__chip" type="button" data-section="${escAttr(s)}">${escLight(labels[s])} <span>${counts[s]}</span></button>`,
    );
  }
  const chipsHtml = `<div class="browse__filters" role="group" aria-label="Filter by section">\n${chipLines.join("\n")}\n        </div>`;
  sub(
    /<div class="browse__filters" role="group" aria-label="Filter by section">[\s\S]*?<\/div>/,
    () => chipsHtml,
    "chips",
  );
  sub(
    /(<p class="browse__count" data-browse-count aria-live="polite">)\d+( items?<)/,
    (m, a, b) => a + all.length + b,
    "item count",
  );

  const unitWord = (p) => (p.unitShort === "tin" ? "tin" : "kg");
  const card = (p) => {
    const off = isOff(p);
    const img = p.image ? IMG_BASE + p.image : "";
    const nm = escLight(p.name);
    const nmLo = escAttr(p.name.toLowerCase());
    const foot = `<span class="browse-card__foot"><span class="browse-card__section">${escLight(p.sectionLabel)}</span><span class="browse-card__rate">Rs ${fmtPrice(p.price)} <span aria-hidden="true">/</span> ${unitWord(p)}</span></span>`;
    const media = `<span class="browse-card__media">${off ? '<span class="browse-card__badge">Out Of Stock</span>' : ""}${
      img ? `<img src="${escAttr(img)}" alt="" loading="lazy" decoding="async">` : ""
    }</span>`;
    const sec = escAttr(p.section);
    if (off) {
      return `          <div class="browse-card browse-card--out" data-name="${nmLo}" data-section="${sec}">\n            ${media}\n            <span class="browse-card__name">${nm}</span>\n            ${foot}\n          </div>`;
    }
    return `          <a class="browse-card" href="/product/${p.slug}" data-name="${nmLo}" data-section="${sec}">\n            ${media}\n            <span class="browse-card__name">${nm}</span>\n            ${foot}\n          </a>`;
  };
  sub(
    /(<div class="browse__grid" data-browse-grid>\n)[\s\S]*?(\n        <\/div>\n\n        <p class="browse__empty")/,
    (m, a, b) => a + all.map(card).join("\n") + b,
    "grid",
  );
  return html;
}

async function main() {
  const sections = await fetchSections();
  const products = await fetchProducts(sections);
  console.log(`Supabase: ${products.length} products`);

  // 1. products.json
  const list = products.map((p) => ({
    slug: p.slug,
    name: p.name,
    section: p.section,
    sectionLabel: p.sectionLabel,
    price: p.price,
    unit: p.unit,
    unitShort: p.unitShort,
    image: "images/" + p.image,
    in_stock: p.in_stock,
  }));
  await writeIfChanged("products.json", JSON.stringify(list, null, 2));

  // 2. images
  await syncImages(products);

  // 3. product pages. Read the pages that already exist first: they are used as
  // the layout for each kind of product, and as the list of pages to remove.
  const pageDir = path.join(ROOT, "web/product");
  const existingPages = {};
  for (const f of await readdir(pageDir)) {
    if (f.endsWith(".html")) existingPages[f.slice(0, -5)] = await readFile(path.join(pageDir, f), "utf8");
  }
  for (const p of products) {
    const def = donorFor(p);
    let donorHtml = existingPages[def.slug];
    if (!donorHtml) {
      // The layout page was removed from Supabase. Use any other page of the same kind.
      const other = products.find((x) => x.slug !== p.slug && donorFor(x) === def && existingPages[x.slug]);
      if (!other) {
        console.warn(`page ${p.slug}: skipped, no layout page for section "${p.section}"`);
        continue;
      }
      donorHtml = existingPages[other.slug];
    }
    const html = renderProductPage(p, products, donorHtml);
    await writeIfChanged(`web/product/${p.slug}.html`, html);
  }

  // 4. browse page (static list, chip counts, item count)
  let browse = await readFile(path.join(ROOT, "web/browse.html"), "utf8");
  browse = renderBrowsePage(browse, products, sections);
  await writeIfChanged("web/browse.html", browse);

  // 4b. home page item count (live value comes from Supabase too)
  const indexPath = path.join(ROOT, "web/index.html");
  let indexHtml = await readFile(indexPath, "utf8");
  const totalText = `${products.length} ${products.length === 1 ? "item" : "items"}`;
  indexHtml = indexHtml.replace(
    /(<dd data-catalog-total>)[^<]*(<\/dd>)/,
    (m, a, b) => a + totalText + b,
  );
  await writeIfChanged("web/index.html", indexHtml);

  // 5. remove what is gone from Supabase: off-list product pages and images
  const slugs = new Set(products.map((p) => p.slug));
  for (const slug of Object.keys(existingPages)) {
    if (!slugs.has(slug)) {
      await rm(path.join(pageDir, slug + ".html"));
      console.log(`removed: web/product/${slug}.html`);
    }
  }
  const imagesInUse = new Set(products.map((p) => p.image).filter(Boolean));
  const imageDir = path.join(ROOT, "images");
  let imageFiles = [];
  try {
    imageFiles = await readdir(imageDir);
  } catch {}
  for (const f of imageFiles) {
    if (!imagesInUse.has(f)) {
      await rm(path.join(imageDir, f));
      console.log(`removed: images/${f}`);
    }
  }

  console.log("sync done");
}

main().catch((err) => {
  console.error("sync failed:", err.message);
  process.exit(1);
});
