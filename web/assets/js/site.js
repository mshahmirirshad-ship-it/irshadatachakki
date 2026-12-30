/* Irshad Ata Chakki — small, dependency-free behaviour layer. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ----------------------------------------------------------- preloader */

  /* The cover holds for two seconds on a fresh visit, then lifts. It is
     skipped when the visitor moves between pages of the site, so the site
     does not repeat the wait on every click. */

  var preloader = document.getElementById("preloader");

  if (preloader) {
    var dropCover = function () {
      document.documentElement.classList.remove("is-preloading");
      if (preloader.parentNode) preloader.parentNode.removeChild(preloader);
    };

    var navEntry =
      window.performance && window.performance.getEntriesByType
        ? window.performance.getEntriesByType("navigation")[0]
        : null;
    var navType = navEntry && navEntry.type ? navEntry.type : "navigate";
    var here = location.href.split("#")[0];
    var referred = document.referrer.split("#")[0];
    /* A click from another page of this site, or a back step, skips the wait.
       A reload and a fresh visit always show the cover. */
    var fromSite =
      referred.indexOf(location.origin + "/") === 0 && referred !== here;
    var skip = navType === "back_forward" || (navType === "navigate" && fromSite);

    if (skip) {
      dropCover();
    } else {
      (function () {
        var count = preloader.querySelector("[data-preloader-count]");
        var holdFor = reduceMotion.matches ? 500 : 2000;
        var started = null;

        document.documentElement.classList.add("is-preloading");

        if (count && reduceMotion.matches) count.textContent = "100";

        var tick = function (now) {
          if (started === null) started = now;
          var t = Math.min(1, (now - started) / holdFor);
          if (count) count.textContent = String(Math.round((1 - Math.pow(1 - t, 3)) * 100));
          if (t < 1) window.requestAnimationFrame(tick);
        };

        window.requestAnimationFrame(tick);

        window.setTimeout(function () {
          preloader.classList.add("is-done");
          document.documentElement.classList.remove("is-preloading");
          window.setTimeout(dropCover, 650);
        }, holdFor);
      })();
    }
  }

  /* ------------------------------------------------------- header halo */

  /* The page softens as it passes under the bar. The halo only shows once
     the page has left the top, so a fresh page starts clean. */

  var pageRoot = document.documentElement;

  var setScrolled = function () {
    pageRoot.classList.toggle("is-scrolled", window.scrollY > 24);
  };

  window.addEventListener("scroll", setScrolled, { passive: true });
  window.addEventListener("resize", setScrolled);
  setScrolled();

  /* ----------------------------------------------------------------- bar */

  var bar = document.getElementById("site-bar");

  if (bar) {
    var clusters = Array.prototype.slice.call(bar.querySelectorAll(".bar__cluster"));
    var pills = Array.prototype.slice.call(bar.querySelectorAll(".bar__pill"));
    var bridges = Array.prototype.slice.call(bar.querySelectorAll(".bar__bridge"));
    var barNav = bar.querySelector(".bar__nav");
    var barLinks = Array.prototype.slice.call(bar.querySelectorAll(".bar__link"));
    var indicator = bar.querySelector(".bar__indicator");
    var toggle = bar.querySelector(".bar__toggle");
    var drawer = document.getElementById("bar-drawer");

    var placeIndicator = function (animate) {
      var current = barNav.querySelector('.bar__link[aria-current="page"]');
      if (!current || !current.offsetWidth) return;
      if (!animate) indicator.style.transition = "none";
      indicator.style.width = current.offsetWidth + "px";
      indicator.style.transform = "translateX(" + current.offsetLeft + "px)";
      if (!animate) {
        /* Force a style read so the first position is not animated. */
        void indicator.offsetWidth;
        indicator.style.transition = "";
      }
    };

    /* The merged pill shapes follow the real clusters. */
    var sync = function () {
      var boxes = clusters.map(function (el) {
        return {
          left: el.offsetLeft,
          top: el.offsetTop,
          width: el.offsetWidth,
          height: el.offsetHeight,
          visible: el.offsetWidth > 0
        };
      });

      pills.forEach(function (pill, i) {
        var box = boxes[i];
        pill.style.display = box.visible ? "block" : "none";
        if (!box.visible) return;
        pill.style.left = box.left + "px";
        pill.style.top = box.top + "px";
        pill.style.width = box.width + "px";
        pill.style.height = box.height + "px";
      });

      var visible = boxes.filter(function (box) {
        return box.visible;
      });

      bridges.forEach(function (bridge, i) {
        var a = visible[i];
        var b = visible[i + 1];
        if (!a || !b) {
          bridge.style.display = "none";
          return;
        }
        var start = a.left + a.width - 6;
        var end = b.left + 6;
        bridge.style.display = "block";
        bridge.style.left = start + "px";
        bridge.style.top = a.top + (a.height - 20) / 2 + "px";
        bridge.style.width = Math.max(0, end - start) + "px";
      });

      placeIndicator(false);
    };

    barLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        barLinks.forEach(function (other) {
          if (other === link) other.setAttribute("aria-current", "page");
          else other.removeAttribute("aria-current");
        });
        placeIndicator(true);
      });
    });

    /* A dim, blurred layer under the header. It holds the page still while
       the menu is open, and a tap on it closes the menu. */
    var scrim = document.createElement("div");
    scrim.className = "bar__scrim";
    document.body.appendChild(scrim);

    /* The page must not move while the menu is open. The body is pinned at its
       current scroll offset, which also works on phones. */
    var lockedY = 0;

    var lockScroll = function () {
      lockedY = window.scrollY || window.pageYOffset || 0;
      var style = document.body.style;
      style.position = "fixed";
      style.top = -lockedY + "px";
      style.left = "0";
      style.right = "0";
      style.width = "100%";
    };

    var unlockScroll = function () {
      var style = document.body.style;
      style.position = "";
      style.top = "";
      style.left = "";
      style.right = "";
      style.width = "";
      window.scrollTo(0, lockedY);
    };

    var openDrawer = function () {
      drawer.hidden = false;
      scrim.classList.add("is-on");
      document.documentElement.classList.add("is-drawer-open");
      lockScroll();
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Close menu");
      var first = drawer.querySelector("a");
      if (first) first.focus({ preventScroll: true });
    };

    var closeDrawer = function (back) {
      if (drawer.hidden) return;
      drawer.hidden = true;
      scrim.classList.remove("is-on");
      document.documentElement.classList.remove("is-drawer-open");
      unlockScroll();
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
      if (back) toggle.focus({ preventScroll: true });
    };

    scrim.addEventListener("click", function () {
      closeDrawer(false);
    });

    if (toggle && drawer) {
      toggle.addEventListener("click", function () {
        if (drawer.hidden) openDrawer();
        else closeDrawer(false);
      });

      drawer.addEventListener("click", function (event) {
        if (event.target.closest("a")) closeDrawer(false);
      });

      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeDrawer(true);
      });

      document.addEventListener("click", function (event) {
        if (drawer.hidden) return;
        if (event.target.closest(".bar")) return;
        closeDrawer(false);
      });

      var wide = window.matchMedia("(min-width: 900px)");
      var onWide = function (event) {
        if (event.matches) closeDrawer(false);
      };
      if (wide.addEventListener) wide.addEventListener("change", onWide);
    }

    sync();
    window.requestAnimationFrame(function () {
      bar.classList.add("is-ready");
      sync();
    });

    window.addEventListener("resize", sync);

    /* The bar tightens once the page passes 75% of the hero, and widens again
       on the way back up. The goo shapes follow the width while it moves. */
    var hero = document.querySelector(".hero");

    if (hero) {
      var isTight = false;

      var followWidth = function () {
        var until = Date.now() + 520;
        var step = function () {
          sync();
          if (Date.now() < until) window.requestAnimationFrame(step);
        };
        window.requestAnimationFrame(step);
      };

      var updateTight = function () {
        var next = window.scrollY >= hero.offsetHeight * 0.75;
        if (next === isTight) return;
        isTight = next;
        bar.classList.toggle("is-tight", next);
        followWidth();
      };

      window.addEventListener("scroll", updateTight, { passive: true });
      window.addEventListener("resize", updateTight);
      updateTight();
    }

    if ("ResizeObserver" in window) {
      new ResizeObserver(sync).observe(bar);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(sync);
    }
  }

  /* ------------------------------------------------------------- reveal */

  var revealItems = Array.prototype.slice.call(
    document.querySelectorAll("[data-reveal]")
  );

  if (revealItems.length && "IntersectionObserver" in window && !reduceMotion.matches) {
    revealItems.forEach(function (el) {
      el.classList.add("reveal--armed");
    });

    var show = function (el) {
      el.classList.remove("reveal--armed");
      el.classList.add("reveal--in");
    };

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            show(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );

    revealItems.forEach(function (el) {
      observer.observe(el);
    });

    /* Safety: never leave content hidden if the observer misses. */
    window.setTimeout(function () {
      revealItems.forEach(function (el) {
        if (el.classList.contains("reveal--armed")) show(el);
      });
    }, 2200);
  }

  /* --------------------------------------------------------------- form */

  var form = document.getElementById("order-form");

  if (form) {
    var status = document.getElementById("form-status");
    var fields = {
      name: form.querySelector("#name"),
      phone: form.querySelector("#phone"),
      message: form.querySelector("#message")
    };

    var setError = function (field, message) {
      var error = document.getElementById(field.id + "-error");
      field.setAttribute("aria-invalid", message ? "true" : "false");
      if (error) error.textContent = message || "";
      return !message;
    };

    var rules = {
      name: function (value) {
        return value.trim().length >= 2 ? "" : "Please enter your name.";
      },
      phone: function (value) {
        var digits = value.replace(/\D/g, "");
        return digits.length >= 7 ? "" : "Please enter a phone number we can call.";
      },
      message: function (value) {
        return value.trim().length >= 10
          ? ""
          : "Please tell us what you need, in a few words.";
      }
    };

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var firstInvalid = null;

      Object.keys(fields).forEach(function (key) {
        var field = fields[key];
        if (!field) return;
        var message = rules[key](field.value);
        setError(field, message);
        if (message && !firstInvalid) firstInvalid = field;
      });

      if (firstInvalid) {
        status.textContent = "Some details are missing. Please check the fields above.";
        firstInvalid.focus();
        return;
      }

      var subject = "Order enquiry from " + fields.name.value.trim();
      var body = [
        "Name: " + fields.name.value.trim(),
        "Phone: " + fields.phone.value.trim(),
        "",
        fields.message.value.trim()
      ].join("\n");

      status.textContent =
        "Opening WhatsApp with your message ready. Press send in WhatsApp to send it. If it does not open, call us on +92 308 3375611.";

      var url =
        "https://wa.me/923083375611?text=" +
        encodeURIComponent(subject + "\n\n" + body);
      var win = window.open(url, "_blank");
      if (win) {
        win.opener = null;
      } else {
        window.location.href = url;
      }
    });

    Object.keys(fields).forEach(function (key) {
      var field = fields[key];
      if (!field) return;
      field.addEventListener("input", function () {
        if (field.getAttribute("aria-invalid") === "true") setError(field, "");
      });
    });
  }

  /* --------------------------------------------------------- hero dust */

  var dustCanvases = Array.prototype.slice.call(
    document.querySelectorAll("[data-sparkles]")
  );

  dustCanvases.forEach(function (canvas) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var DUST = {
      color: "255, 228, 166",
      per10k: 5,
      rMin: 0.5,
      rMax: 1.5,
      drift: 0.18,
      flicker: 0.004,
      aMin: 0.14,
      aMax: 0.72
    };

    var dots = [];
    var boxW = 1;
    var boxH = 1;
    var raf = null;
    var prev = 0;
    var live = false;

    var seed = function () {
      var count = Math.round(((boxW * boxH) / 10000) * DUST.per10k);
      count = Math.max(30, Math.min(900, count));
      dots = [];
      for (var i = 0; i < count; i++) {
        dots.push({
          x: Math.random() * boxW,
          y: Math.random() * boxH,
          vx: (Math.random() - 0.5) * 0.05,
          vy: (Math.random() - 0.5) * 0.05,
          r: DUST.rMin + Math.random() * (DUST.rMax - DUST.rMin),
          a: DUST.aMin + Math.random() * (DUST.aMax - DUST.aMin),
          av: (Math.random() - 0.5) * DUST.flicker
        });
      }
    };

    var paint = function () {
      ctx.clearRect(0, 0, boxW, boxH);
      ctx.fillStyle = "rgb(" + DUST.color + ")";
      for (var i = 0; i < dots.length; i++) {
        ctx.globalAlpha = dots[i].a;
        ctx.beginPath();
        ctx.arc(dots[i].x, dots[i].y, dots[i].r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    var measure = function () {
      var rect = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      boxW = Math.max(1, Math.round(rect.width));
      boxH = Math.max(1, Math.round(rect.height));
      canvas.width = Math.round(boxW * dpr);
      canvas.height = Math.round(boxH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      paint();
    };

    var tick = function (now) {
      var step = prev ? Math.min(48, now - prev) / 16.67 : 1;
      prev = now;

      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        d.x += d.vx * step;
        d.y += (d.vy + DUST.drift) * step;

        if (d.y > boxH + 2) {
          d.y = -2;
          d.x = Math.random() * boxW;
        }
        if (d.x < -2) d.x = boxW + 2;
        if (d.x > boxW + 2) d.x = -2;

        d.a += d.av * step;
        if (d.a <= DUST.aMin || d.a >= DUST.aMax) {
          d.av *= -1;
          d.a = Math.min(DUST.aMax, Math.max(DUST.aMin, d.a));
        }
      }

      paint();
      raf = window.requestAnimationFrame(tick);
    };

    var start = function () {
      if (live || reduceMotion.matches || !("requestAnimationFrame" in window)) return;
      live = true;
      prev = 0;
      raf = window.requestAnimationFrame(tick);
    };

    var stop = function () {
      live = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = null;
    };

    measure();

    if ("ResizeObserver" in window) {
      new ResizeObserver(function () {
        measure();
      }).observe(canvas);
    } else {
      window.addEventListener("resize", measure);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) start();
        else stop();
      }).observe(canvas);
    } else {
      start();
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });

    var onMotion = function () {
      if (reduceMotion.matches) {
        stop();
        paint();
      } else {
        start();
      }
    };
    if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", onMotion);
  });

  /* --------------------------------------------------------- line ripple */
  /* Port of the Originkit "Line Ripple Background" React component, without
     React: a noise-driven field of short lines that bends near the pointer. */

  var makeNoise2D = function (seed) {
    var F2 = 0.5 * (Math.sqrt(3) - 1);
    var G2 = (3 - Math.sqrt(3)) / 6;
    var G22 = (3 - Math.sqrt(3)) / 3;
    var p = new Uint8Array(256);
    var i;
    for (i = 0; i < 256; i++) p[i] = i;

    var seededRandom = function (index) {
      var x = Math.sin(index * 12.9898 + seed * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    for (i = 255; i > 0; i--) {
      var pick = Math.floor((i + 1) * seededRandom(i));
      var swap = p[i];
      p[i] = p[pick];
      p[pick] = swap;
    }

    var perm = new Uint8Array(512);
    var permMod12 = new Uint8Array(512);
    for (i = 0; i < 512; i++) {
      perm[i] = p[i & 255];
      permMod12[i] = perm[i] % 12;
    }
    var grad2 = new Float64Array([
      1, 1, -1, 1, 1, -1, -1, -1, 1, 0, -1, 0, 1, 0, -1, 0, 0, 1, 0, -1, 0, 1,
      0, -1
    ]);

    return function (x, y) {
      var s = (x + y) * F2;
      var ix = Math.floor(x + s) | 0;
      var iy = Math.floor(y + s) | 0;
      var t = (ix + iy) * G2;
      var x0 = x - (ix - t);
      var y0 = y - (iy - t);
      var i1 = 0;
      var j1 = 0;
      if (x0 > y0) {
        i1 = 1;
        j1 = 0;
      } else {
        i1 = 0;
        j1 = 1;
      }
      var x1 = x0 - i1 + G2;
      var y1 = y0 - j1 + G2;
      var x2 = x0 - 1 + G22;
      var y2 = y0 - 1 + G22;
      var ii = ix & 255;
      var jj = iy & 255;
      var gi0 = permMod12[ii + perm[jj]];
      var gi1 = permMod12[ii + i1 + perm[jj + j1]];
      var gi2 = permMod12[ii + 1 + perm[jj + 1]];
      var n0 = 0;
      var n1 = 0;
      var n2 = 0;
      var t0 = 0.5 - x0 * x0 - y0 * y0;
      if (t0 >= 0) {
        t0 *= t0;
        n0 = t0 * t0 * (grad2[gi0 * 2] * x0 + grad2[gi0 * 2 + 1] * y0);
      }
      var t1 = 0.5 - x1 * x1 - y1 * y1;
      if (t1 >= 0) {
        t1 *= t1;
        n1 = t1 * t1 * (grad2[gi1 * 2] * x1 + grad2[gi1 * 2 + 1] * y1);
      }
      var t2 = 0.5 - x2 * x2 - y2 * y2;
      if (t2 >= 0) {
        t2 *= t2;
        n2 = t2 * t2 * (grad2[gi2 * 2] * x2 + grad2[gi2 * 2 + 1] * y2);
      }
      return 70 * (n0 + n1 + n2);
    };
  };

  var SVG_NS = "http://www.w3.org/2000/svg";

  var rippleHosts = Array.prototype.slice.call(
    document.querySelectorAll("[data-line-ripple]")
  );

  rippleHosts.forEach(function (host) {
    if (!("requestAnimationFrame" in window)) return;

    var TUNE = {
      count: 78,
      movement: 50,
      hover: true,
      force: 6,
      resolution: 1,
      curl: 3,
      base: 0,
      seed: 0.5,
      maxPoints: 1200
    };

    var stroke =
      (window.getComputedStyle(host).getPropertyValue("--ripple-stroke") ||
        "").trim() || "rgba(245, 241, 232, 0.22)";

    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");

    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", stroke);
    path.setAttribute("stroke-width", "1.5");
    path.setAttribute("stroke-linecap", "round");

    svg.appendChild(path);
    host.appendChild(svg);

    var noise = makeNoise2D(TUNE.seed);
    var points = [];
    var half = (6 + (TUNE.resolution / 10) * 20) / 2;
    var mouse = {
      x: -10000,
      y: -10000,
      lx: 0,
      ly: 0,
      sx: -10000,
      sy: -10000,
      v: 0,
      vs: 0,
      set: false
    };
    var raf = null;
    var live = false;
    var inView = false;

    var layout = function () {
      var width = Math.max(1, host.clientWidth);
      var height = Math.max(1, host.clientHeight);
      var gap = 90 - ((Math.min(100, Math.max(1, TUNE.count)) - 1) / 99) * 82;
      var cols = Math.ceil((width + gap) / gap);
      var rows = Math.ceil((height + gap) / gap);

      /* Keep the frame cheap on wide screens. */
      if (cols * rows > TUNE.maxPoints) {
        gap *= Math.sqrt((cols * rows) / TUNE.maxPoints);
        cols = Math.ceil((width + gap) / gap);
        rows = Math.ceil((height + gap) / gap);
      }

      var xStart = (width - gap * (cols - 1)) / 2;
      var yStart = (height - gap * (rows - 1)) / 2;

      points = [];
      for (var i = 0; i < cols; i++) {
        for (var j = 0; j < rows; j++) {
          points.push({
            x: xStart + gap * i,
            y: yStart + gap * j,
            angle: 0,
            cx: 0,
            cy: 0,
            vx: 0,
            vy: 0
          });
        }
      }
    };

    var move = function (time) {
      var drift = time * TUNE.movement * 8e-6;
      var dirX = Math.cos(TUNE.base) * drift;
      var dirY = Math.sin(TUNE.base) * drift;
      var limit = Math.max(175, mouse.vs);
      var influence = (TUNE.force / 10) * 0.02;
      var push = (TUNE.force / 10) * 7e-4;

      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        var n = noise(p.x * 0.004 - dirX, p.y * 0.004 - dirY);
        var target = TUNE.base + n * Math.PI * TUNE.curl;
        var dx = p.x - mouse.sx;
        var dy = p.y - mouse.sy;
        var d = Math.sqrt(dx * dx + dy * dy);

        if (TUNE.hover && d < limit) {
          var s = 1 - d / limit;
          var tangent = Math.atan2(dy, dx) + Math.PI / 2;
          var bend = (tangent - target) * s * (0.4 + mouse.vs * influence);
          var f = Math.cos(d * 0.001) * s;
          p.vx += Math.cos(Math.atan2(dy, dx)) * f * limit * mouse.vs * push;
          p.vy += Math.sin(Math.atan2(dy, dx)) * f * limit * mouse.vs * push;
          target += bend;
        }

        var diff = target - p.angle;
        while (diff > Math.PI) diff -= 2 * Math.PI;
        while (diff < -Math.PI) diff += 2 * Math.PI;
        p.angle += diff * 0.12;

        p.vx += -p.cx * 0.01;
        p.vy += -p.cy * 0.01;
        p.vx *= 0.95;
        p.vy *= 0.95;
        p.cx = Math.min(50, Math.max(-50, p.cx + p.vx));
        p.cy = Math.min(50, Math.max(-50, p.cy + p.vy));
      }
    };

    var draw = function () {
      var d = "";
      for (var i = 0; i < points.length; i++) {
        var p = points[i];
        var cx = p.x + p.cx;
        var cy = p.y + p.cy;
        var ux = Math.cos(p.angle) * half;
        var uy = Math.sin(p.angle) * half;
        d +=
          "M" +
          Math.round(cx - ux) +
          " " +
          Math.round(cy - uy) +
          "L" +
          Math.round(cx + ux) +
          " " +
          Math.round(cy + uy);
      }
      path.setAttribute("d", d);
    };

    var onMove = function (event) {
      var rect = host.getBoundingClientRect();
      mouse.x = event.clientX - rect.left;
      mouse.y = event.clientY - rect.top;
      if (!mouse.set) {
        mouse.set = true;
        mouse.sx = mouse.x;
        mouse.sy = mouse.y;
        mouse.lx = mouse.x;
        mouse.ly = mouse.y;
      }
    };

    var tick = function (time) {
      if (!live) return;

      var dx = mouse.x - mouse.lx;
      var dy = mouse.y - mouse.ly;
      var step = Math.sqrt(dx * dx + dy * dy);
      mouse.v = step;
      mouse.vs = Math.min(100, mouse.vs + (step - mouse.vs) * 0.1);
      mouse.lx = mouse.x;
      mouse.ly = mouse.y;
      mouse.sx += (mouse.x - mouse.sx) * 0.1;
      mouse.sy += (mouse.y - mouse.sy) * 0.1;

      move(time);
      draw();
      raf = window.requestAnimationFrame(tick);
    };

    var start = function () {
      if (live || !inView || document.hidden || reduceMotion.matches) return;
      live = true;
      raf = window.requestAnimationFrame(tick);
    };

    var stop = function () {
      live = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = null;
    };

    var paintStill = function () {
      stop();
      mouse.x = -10000;
      mouse.y = -10000;
      mouse.sx = -10000;
      mouse.sy = -10000;
      mouse.vs = 0;
      move(0);
      draw();
    };

    var rebuild = function () {
      layout();
      if (reduceMotion.matches) paintStill();
      else draw();
    };

    host.addEventListener("pointermove", onMove, { passive: true });

    rebuild();

    if ("ResizeObserver" in window) {
      new ResizeObserver(rebuild).observe(host);
    } else {
      window.addEventListener("resize", rebuild);
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        function (entries) {
          inView = entries[0].isIntersecting;
          if (inView) start();
          else stop();
        },
        { rootMargin: "120px 0px", threshold: 0 }
      ).observe(host);
    } else {
      inView = true;
      start();
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });

    var onMotion = function () {
      if (reduceMotion.matches) paintStill();
      else start();
    };
    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener("change", onMotion);
    }
  });

  /* The hero title used to change letter weight near the cursor. That
     effect is removed: the title now holds one weight. The two media
     queries stay here, because the click crosshair below uses them. */
  var proxMouse = window.matchMedia("(hover: hover) and (pointer: fine)");
  var proxWide = window.matchMedia("(min-width: 901px)");

  /* ---------------------------------------- click crosshair */
  /* Port of the Originkit "Click Effects" crosshair preset, without React or
     GSAP. Four gold ticks flash out of the click point. It is off on phones,
     on small windows and with reduce motion. */

  /* The listener stays on so a window that grows wide starts working, but the
     check below rejects every click on a phone or a small window. */
  if ("requestAnimationFrame" in window) {
    (function () {
      var COLOR = "#ECA836";
      var STROKE = 1.5;
      var SIZE = 65;
      var DURATION = 0.3; /* seconds */
      var HALF = SIZE / 2;
      var INNER = 20;
      var LENGTH = SIZE * 0.3;
      var SVG_NS = "http://www.w3.org/2000/svg";
      /* 0, 90, 180 and 270 degrees, as unit vectors. */
      var DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

      var active = [];
      var raf = 0;

      var outQuad = function (t) {
        return 1 - (1 - t) * (1 - t);
      };

      var frame = function (now) {
        var busy = false;

        for (var i = active.length - 1; i >= 0; i--) {
          var fx = active[i];
          var p = Math.min(1, (now - fx.start) / 1000 / DURATION);
          var e = outQuad(p);
          var w = p <= 0.4 ? STROKE : STROKE * (1 - (p - 0.4) / 0.6);

          for (var j = 0; j < fx.ticks.length; j++) {
            var k = fx.ticks[j];
            k.el.setAttribute("x1", k.sx + (k.ex - k.sx) * e);
            k.el.setAttribute("y1", k.sy + (k.ey - k.sy) * e);
            k.el.setAttribute("x2", HALF + (k.ex - HALF) * e);
            k.el.setAttribute("y2", HALF + (k.ey - HALF) * e);
            k.el.setAttribute("stroke-width", w.toFixed(2));
          }

          if (p >= 1) {
            if (fx.svg.parentNode) fx.svg.parentNode.removeChild(fx.svg);
            active.splice(i, 1);
          } else {
            busy = true;
          }
        }

        if (busy) {
          raf = window.requestAnimationFrame(frame);
        } else {
          raf = 0;
        }
      };

      var onClick = function (e) {
        if (e.button || e.defaultPrevented) return;
        if (!proxWide.matches || !proxMouse.matches || reduceMotion.matches) return;

        var svg = document.createElementNS(SVG_NS, "svg");
        svg.setAttribute("aria-hidden", "true");
        svg.style.cssText =
          "position:fixed;left:" +
          (e.clientX - HALF) +
          "px;top:" +
          (e.clientY - HALF) +
          "px;width:" +
          SIZE +
          "px;height:" +
          SIZE +
          "px;pointer-events:none;overflow:visible;z-index:9997";

        var fx = {
          svg: svg,
          start: window.performance ? performance.now() : Date.now(),
          ticks: []
        };

        for (var i = 0; i < DIRS.length; i++) {
          var sx = HALF + INNER * DIRS[i][0];
          var sy = HALF - INNER * DIRS[i][1];
          var ex = HALF + (INNER + LENGTH) * DIRS[i][0];
          var ey = HALF - (INNER + LENGTH) * DIRS[i][1];

          var line = document.createElementNS(SVG_NS, "line");
          line.setAttribute("x1", sx);
          line.setAttribute("y1", sy);
          line.setAttribute("x2", HALF);
          line.setAttribute("y2", HALF);
          line.setAttribute("stroke", COLOR);
          line.setAttribute("stroke-width", STROKE);
          line.setAttribute("stroke-linecap", "square");
          svg.appendChild(line);

          fx.ticks.push({ el: line, sx: sx, sy: sy, ex: ex, ey: ey });
        }

        document.body.appendChild(svg);
        active.push(fx);

        /* Safety net: a hidden tab pauses frames, so the mark is cleared
           even when no frame ever runs. */
        window.setTimeout(function () {
          var at = active.indexOf(fx);
          if (at === -1) return;
          active.splice(at, 1);
          if (svg.parentNode) svg.parentNode.removeChild(svg);
        }, DURATION * 1000 + 700);

        if (!raf) raf = window.requestAnimationFrame(frame);
      };

      document.addEventListener("click", onClick, { passive: true });
    })();
  }
})();
/* ------------------------------------------------------------ auth panel */
/* A sign-in panel that opens from the header button. It is a front-end
   panel only: accounts are not connected yet. */

(function () {
  "use strict";

  var openers = Array.prototype.slice.call(
    document.querySelectorAll("[data-auth-open]")
  );
  if (!openers.length) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Base path to the site root, taken from this script's own URL. */
  var base = "";
  var self = document.currentScript;
  if (self && self.src) {
    var at = self.src.indexOf("/assets/js/site.js");
    if (at > -1) base = self.src.slice(0, at);
  }
  if (!base) base = /\/product\//.test(location.pathname) ? "../" : "";

  var modal = null;
  var opener = null;
  var currentUser = null;

  /* ---- Supabase settings ------------------------------------------------
     Put the Project URL and the anon (publishable) key of the Supabase
     project here. Both are safe to show in the browser. Leave them empty
     to keep the panel as plain design. */
  var SUPABASE_URL = "https://dnrmpdqlxvtibfzvdsfp.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_Eflzy6M9s0qfdyczx5Dovw_4ijPDR2O";
  var SUPABASE_CDN = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  var sb = null;
  var sbLoading = null;

  function siteUrl() {
    return window.location.origin + window.location.pathname;
  }

  function loadSupabase() {
    if (sb) return Promise.resolve(sb);
    if (sbLoading) return sbLoading;
    sbLoading = new Promise(function (resolve, reject) {
      if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
        sbLoading = null;
        reject(new Error("missing-config"));
        return;
      }
      var start = function () {
        try {
          sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
          resolve(sb);
        } catch (err) {
          sbLoading = null;
          reject(err);
        }
      };
      if (window.supabase && window.supabase.createClient) {
        start();
        return;
      }
      var script = document.createElement("script");
      script.src = SUPABASE_CDN;
      script.async = true;
      script.onload = start;
      script.onerror = function () {
        sbLoading = null;
        reject(new Error("cdn"));
      };
      document.head.appendChild(script);
    });
    return sbLoading;
  }

  function authMessage(err) {
    var msg = (err && err.message) || "";
    if (/invalid login credentials/i.test(msg)) return "Email or password is wrong.";
    if (/email not confirmed/i.test(msg)) return "Confirm your email first. Check your inbox.";
    if (/already registered|already been registered/i.test(msg)) return "This email already has an account. Log in instead.";
    if (/password should be at least/i.test(msg)) return "Use at least 6 characters for the password.";
    if (/only request this after/i.test(msg)) return "Wait a moment, then try again.";
    if (/signups not allowed/i.test(msg)) return "New accounts are closed right now.";
    if (/provider is not enabled|unsupported provider/i.test(msg)) return "This sign-in method is not turned on yet.";
    if (/invalid format|unable to validate email/i.test(msg)) return "Add a valid email address.";
    if (/missing-config/i.test(msg)) return "Sign in is not set up yet.";
    if (/failed to fetch|network|cdn/i.test(msg)) return "Could not reach the sign-in service. Check your internet.";
    return "Something went wrong. Try again.";
  }

  function setBusy(btn, on) {
    if (!btn) return;
    if (on) {
      btn.setAttribute("aria-busy", "true");
      btn.disabled = true;
      btn.classList.add("is-busy");
    } else {
      btn.removeAttribute("aria-busy");
      btn.disabled = false;
      btn.classList.remove("is-busy");
    }
  }

  function paintOpeners(user) {
    var label = "";
    if (user) {
      var meta = user.user_metadata || {};
      var name = meta.full_name || meta.name || (user.email ? user.email.split("@")[0] : "");
      label = name ? String(name).split(" ")[0] : "Account";
    }
    openers.forEach(function (btn) {
      var l = btn.querySelector(".bar__label");
      if (l) {
        if (!l.hasAttribute("data-auth-default")) {
          l.setAttribute("data-auth-default", l.textContent.trim() || "Sign In");
        }
        l.textContent = label || l.getAttribute("data-auth-default");
      }
      if (user) {
        btn.classList.add("is-signed");
        btn.setAttribute("aria-label", "Account: " + (user.email || label));
      } else {
        btn.classList.remove("is-signed");
        btn.setAttribute("aria-label", "Sign in");
      }
    });
  }

  function setSignedIn(user) {
    currentUser = user || null;
    paintOpeners(currentUser);
    if (!modal) return;
    var done = modal.querySelector("[data-auth-done]");
    var tabs = modal.querySelector(".authx__tabs");
    var oauth = modal.querySelector(".authx__oauth");
    var panes = modal.querySelectorAll("[data-auth-pane]");
    if (currentUser) {
      Array.prototype.forEach.call(panes, function (p) {
        p.hidden = true;
      });
      if (tabs) tabs.hidden = true;
      if (oauth) oauth.hidden = true;
      if (done) {
        done.hidden = false;
        var txt = done.querySelector("[data-auth-done-text]");
        var meta = currentUser.user_metadata || {};
        var name = meta.full_name || meta.name || "";
        var email = currentUser.email || "";
        if (txt) {
          txt.textContent =
            "You are signed in" +
            (email ? " as " + email : "") +
            (name && email ? " (" + name + ")" : name ? " as " + name : "") +
            ".";
        }
      }
    } else {
      if (tabs) tabs.hidden = false;
      if (oauth) oauth.hidden = false;
      if (done) done.hidden = true;
      setTab("login", null);
    }
  }

  function oauth(provider, status) {
    if (status) {
      status.textContent = "Opening " + (provider === "google" ? "Google" : "Facebook") + "…";
      status.removeAttribute("data-tone");
    }
    loadSupabase()
      .then(function (client) {
        return client.auth.signInWithOAuth({
          provider: provider,
          options: { redirectTo: siteUrl() }
        });
      })
      .then(function (res) {
        if (res && res.error) throw res.error;
      })
      .catch(function (err) {
        if (status) {
          status.textContent = authMessage(err);
          status.setAttribute("data-tone", "bad");
        }
      });
  }

  function markup() {
    return (
      '<div class="authx" id="auth-panel" role="dialog" aria-modal="true" aria-label="Sign in" hidden>' +
        '<div class="authx__scrim" data-auth-close></div>' +
        '<div class="authx__panel" role="document">' +
          '<aside class="authx__aside" aria-hidden="true">' +
            '<div class="authx__brand">' +
              '<img class="authx__mark" src="' + base + '/assets/img/logo-mark.png" alt="" width="574" height="640">' +
              '<span class="authx__brand-text">' +
                '<span class="authx__brand-name">Irshad Ata Chakki</span>' +
                '<span class="authx__brand-sub">Shop register</span>' +
              '</span>' +
            '</div>' +
            '<ul class="authx__list">' +
              '<li>Atta &amp; flour</li><li>Whole masala</li><li>Masala</li><li>Rice</li><li>Oil</li><li>Supply</li>' +
            '</ul>' +
          '</aside>' +
          '<div class="authx__main">' +
            '<section class="authx__sec authx__sec--head">' +
              '<div class="authx__mobile-brand">' +
                '<img class="authx__mark" src="' + base + '/assets/img/logo-mark.png" alt="" width="574" height="640">' +
                '<span class="authx__brand-text">' +
                  '<span class="authx__brand-name">Irshad Ata Chakki</span>' +
                  '<span class="authx__brand-sub">Shop register</span>' +
                '</span>' +
              '</div>' +
              '<header class="authx__head">' +
                '<div class="authx__tabs" role="tablist" aria-label="Account access">' +
                  '<button class="authx__tab is-on" type="button" role="tab" id="authx-tab-login" aria-selected="true" aria-controls="authx-form-login" data-auth-tab="login">Log in</button>' +
                  '<button class="authx__tab" type="button" role="tab" id="authx-tab-signup" aria-selected="false" aria-controls="authx-form-signup" data-auth-tab="signup" tabindex="-1">Create account</button>' +
                '</div>' +
                '<div class="authx__oauth">' +
                  '<button class="authx__oauth-btn" type="button" data-auth-oauth="google" aria-label="Continue with Google" title="Continue with Google">' +
                    '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
                      '<path fill="#4285F4" d="M23.5 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.58-5.17 3.58-8.87z"></path>' +
                      '<path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3a7.19 7.19 0 0 1-10.7-3.77H1.39v3.1A12 12 0 0 0 12 24z"></path>' +
                      '<path fill="#FBBC05" d="M5.37 14.33a7.2 7.2 0 0 1 0-4.6V6.63H1.39a12 12 0 0 0 0 10.75l3.98-3.05z"></path>' +
                      '<path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.39 6.63l3.98 3.1A7.15 7.15 0 0 1 12 4.75z"></path>' +
                    '</svg>' +
                  '</button>' +
                '</div>' +
              '</header>' +
            '</section>' +
            '<form class="authx__form" id="authx-form-login" role="tabpanel" aria-labelledby="authx-tab-login" data-auth-pane="login" novalidate>' +
              '<section class="authx__sec authx__sec--fields">' +
                '<p class="authx__lede">Use your email and password to open your account.</p>' +
                '<div class="authx__field">' +
                  '<label for="authx-login-email">Email</label>' +
                  '<input id="authx-login-email" name="email" type="email" autocomplete="email" inputmode="email" data-auth-kind="email" required>' +
                '</div>' +
                '<div class="authx__field">' +
                  '<label for="authx-login-password">Password</label>' +
                  '<div class="authx__pass">' +
                    '<input id="authx-login-password" name="password" type="password" autocomplete="current-password" data-auth-kind="current" required>' +
                    '<button class="authx__eye" type="button" data-auth-eye aria-label="Show password">' +
                      '<svg class="authx__eye-icon authx__eye-icon--open" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>' +
                      '<svg class="authx__eye-icon authx__eye-icon--off" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4l16 16"></path><path d="M9.9 5.8A10.5 10.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.3 17.3 0 0 1-3.6 4.4"></path><path d="M6.7 7.9A17.4 17.4 0 0 0 2.5 12S6 18.5 12 18.5c1.3 0 2.5-.3 3.6-.7"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>' +
                    '</button>' +
                  '</div>' +
                '</div>' +
              '</section>' +
              '<section class="authx__sec authx__sec--action">' +
                '<div class="authx__captcha" data-auth-captcha>' +
                  '<label class="authx__captcha-box">' +
                    '<input type="checkbox" data-auth-captcha-check>' +
                    '<span class="authx__captcha-tick" aria-hidden="true"></span>' +
                    '<span>I\'m not a robot</span>' +
                  '</label>' +
                  '<span class="authx__captcha-q"><span data-auth-captcha-q>3 + 4</span> =' +
                    '<input class="authx__captcha-in" type="text" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="Answer the sum" data-auth-captcha-answer>' +
                  '</span>' +
                '</div>' +
                '<p class="authx__status" data-auth-status role="status" aria-live="polite"></p>' +
                '<button class="btn btn--solid authx__submit" type="submit">Log in <span class="btn__arrow" aria-hidden="true">&rarr;</span></button>' +
              '</section>' +
            '</form>' +
            '<form class="authx__form" id="authx-form-signup" role="tabpanel" aria-labelledby="authx-tab-signup" data-auth-pane="signup" hidden novalidate>' +
              '<section class="authx__sec authx__sec--fields">' +
                '<h2 class="authx__title" id="authx-title-signup">Create your account.</h2>' +
                '<p class="authx__lede">Add your name, date of birth, email and a password.</p>' +
                '<div class="authx__field">' +
                  '<label for="authx-signup-name">Name</label>' +
                  '<input id="authx-signup-name" name="name" type="text" autocomplete="name" data-auth-kind="name" required>' +
                '</div>' +
                '<div class="authx__field">' +
                  '<label for="authx-signup-dob">Date of birth</label>' +
                  '<input id="authx-signup-dob" name="dob" type="date" autocomplete="bday" data-auth-kind="dob" required>' +
                '</div>' +
                '<div class="authx__field">' +
                  '<label for="authx-signup-email">Email</label>' +
                  '<input id="authx-signup-email" name="email" type="email" autocomplete="email" inputmode="email" data-auth-kind="email" required>' +
                '</div>' +
                '<div class="authx__field">' +
                  '<label for="authx-signup-password">Password</label>' +
                  '<div class="authx__pass">' +
                    '<input id="authx-signup-password" name="password" type="password" autocomplete="new-password" data-auth-kind="password" required>' +
                    '<button class="authx__eye" type="button" data-auth-eye aria-label="Show password">' +
                      '<svg class="authx__eye-icon authx__eye-icon--open" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"></path><circle cx="12" cy="12" r="3"></circle></svg>' +
                      '<svg class="authx__eye-icon authx__eye-icon--off" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 4l16 16"></path><path d="M9.9 5.8A10.5 10.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17.3 17.3 0 0 1-3.6 4.4"></path><path d="M6.7 7.9A17.4 17.4 0 0 0 2.5 12S6 18.5 12 18.5c1.3 0 2.5-.3 3.6-.7"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path></svg>' +
                    '</button>' +
                  '</div>' +
                '</div>' +
              '</section>' +
              '<section class="authx__sec authx__sec--action">' +
                '<div class="authx__captcha" data-auth-captcha>' +
                  '<label class="authx__captcha-box">' +
                    '<input type="checkbox" data-auth-captcha-check>' +
                    '<span class="authx__captcha-tick" aria-hidden="true"></span>' +
                    '<span>I\'m not a robot</span>' +
                  '</label>' +
                  '<span class="authx__captcha-q"><span data-auth-captcha-q>3 + 4</span> =' +
                    '<input class="authx__captcha-in" type="text" inputmode="numeric" autocomplete="off" maxlength="2" aria-label="Answer the sum" data-auth-captcha-answer>' +
                  '</span>' +
                '</div>' +
                '<p class="authx__status" data-auth-status role="status" aria-live="polite"></p>' +
                '<button class="btn btn--solid authx__submit" type="submit">Create account <span class="btn__arrow" aria-hidden="true">&rarr;</span></button>' +
              '</section>' +
            '</form>' +
            '<div class="authx__done" data-auth-done hidden>' +
              '<p class="authx__done-text" data-auth-done-text></p>' +
              '<button class="btn btn--solid authx__submit" type="button" data-auth-signout>Sign out <span class="btn__arrow" aria-hidden="true">&rarr;</span></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function setTab(name, moveFocus) {
    if (!modal) return;

    var tabs = modal.querySelectorAll("[data-auth-tab]");
    var panes = modal.querySelectorAll("[data-auth-pane]");

    Array.prototype.forEach.call(tabs, function (t) {
      var on = t.getAttribute("data-auth-tab") === name;
      t.classList.toggle("is-on", on);
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.setAttribute("tabindex", on ? "0" : "-1");
      if (on && moveFocus === "tab") t.focus();
    });

    Array.prototype.forEach.call(panes, function (p) {
      var on = p.getAttribute("data-auth-pane") === name;
      p.hidden = !on;
      var status = p.querySelector("[data-auth-status]");
      if (status) {
        status.textContent = "";
        status.removeAttribute("data-tone");
      }
      Array.prototype.forEach.call(p.querySelectorAll("input"), function (i) {
        i.removeAttribute("aria-invalid");
      });
      newCaptcha(p);
    });

    if (moveFocus === "field") {
      var pane = modal.querySelector('[data-auth-pane="' + name + '"]');
      var first = pane && pane.querySelector("input");
      if (first) first.focus({ preventScroll: true });
    }
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;

    var nodes = modal.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    var list = [];

    Array.prototype.forEach.call(nodes, function (node) {
      if (node.offsetParent !== null) list.push(node);
    });

    if (!list.length) return;

    var first = list[0];
    var last = list[list.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function close() {
    if (!modal || !modal.classList.contains("is-open")) return;

    modal.classList.remove("is-open");
    document.documentElement.classList.remove("auth-open");

    var finish = function () {
      if (modal && !modal.classList.contains("is-open")) modal.hidden = true;
    };

    if (reduceMotion.matches) finish();
    else window.setTimeout(finish, 240);

    if (opener) opener.focus({ preventScroll: true });
  }

  function newCaptcha(scope) {
    var box = scope.querySelector("[data-auth-captcha]");
    if (!box) return;
    var a = 2 + Math.floor(Math.random() * 8);
    var b = 1 + Math.floor(Math.random() * 9);
    box.setAttribute("data-a", String(a));
    box.setAttribute("data-b", String(b));
    box.removeAttribute("data-invalid");
    var q = box.querySelector("[data-auth-captcha-q]");
    var check = box.querySelector("[data-auth-captcha-check]");
    var ans = box.querySelector("[data-auth-captcha-answer]");
    if (q) q.textContent = a + " + " + b;
    if (check) check.checked = false;
    if (ans) {
      ans.value = "";
      ans.removeAttribute("aria-invalid");
    }
  }

  function captchaOk(form) {
    var box = form.querySelector("[data-auth-captcha]");
    if (!box) return true;
    var check = box.querySelector("[data-auth-captcha-check]");
    var ans = box.querySelector("[data-auth-captcha-answer]");
    var sum = Number(box.getAttribute("data-a")) + Number(box.getAttribute("data-b"));
    var val = ans ? ans.value.trim() : "";
    var ok = !!(check && check.checked) && val !== "" && Number(val) === sum;
    if (ok) box.removeAttribute("data-invalid");
    else box.setAttribute("data-invalid", "true");
    return ok;
  }

  function validate(input) {
    var value = input.value.trim();
    var kind = input.getAttribute("data-auth-kind");

    if (kind === "name") {
      return value.length >= 2 ? "" : "Add your name.";
    }
    if (kind === "dob") {
      if (!value) return "Add your date of birth.";
      if (value > new Date().toISOString().slice(0, 10)) return "Add a valid date of birth.";
      return "";
    }
    if (kind === "email") {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
        ? ""
        : "Add a valid email address.";
    }
    if (kind === "password") {
      return input.value.length >= 6 ? "" : "Use at least 6 characters.";
    }
    return value ? "" : "Add your password.";
  }

  function wire() {
    modal.addEventListener("click", function (event) {
      if (event.target.closest("[data-auth-close]")) close();
    });

    document.addEventListener("keydown", function (event) {
      if (!modal || modal.hidden) return;
      if (event.key === "Escape") {
        close();
        return;
      }
      trapFocus(event);
    });

    Array.prototype.forEach.call(
      modal.querySelectorAll("[data-auth-tab]"),
      function (t, index, all) {
        t.addEventListener("click", function () {
          setTab(t.getAttribute("data-auth-tab"), null);
        });

        t.addEventListener("keydown", function (event) {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          var next =
            event.key === "ArrowRight"
              ? all[(index + 1) % all.length]
              : all[(index - 1 + all.length) % all.length];
          setTab(next.getAttribute("data-auth-tab"), "tab");
        });
      }
    );

    Array.prototype.forEach.call(
      modal.querySelectorAll("[data-auth-eye]"),
      function (btn) {
        btn.addEventListener("click", function () {
          var input = btn.parentNode.querySelector("input");
          if (!input) return;
          var show = input.type === "password";
          input.type = show ? "text" : "password";
          btn.classList.toggle("is-shown", show);
          btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
          input.focus({ preventScroll: true });
        });
      }
    );

    Array.prototype.forEach.call(modal.querySelectorAll("[data-auth-oauth]"), function (btn) {
      btn.addEventListener("click", function () {
        var pane = modal.querySelector(".authx__form:not([hidden])");
        oauth(btn.getAttribute("data-auth-oauth"), pane ? pane.querySelector("[data-auth-status]") : null);
      });
    });

    var out = modal.querySelector("[data-auth-signout]");
    if (out) {
      out.addEventListener("click", function () {
        if (!sb) return;
        out.disabled = true;
        sb.auth.signOut().then(
          function () {
            out.disabled = false;
            setSignedIn(null);
          },
          function () {
            out.disabled = false;
          }
        );
      });
    }

    Array.prototype.forEach.call(modal.querySelectorAll("form"), function (f) {
      f.addEventListener("input", function (event) {
        if (event.target.hasAttribute("aria-invalid")) {
          event.target.removeAttribute("aria-invalid");
        }
        var cap = event.target.closest("[data-auth-captcha]");
        if (cap) cap.removeAttribute("data-invalid");
      });

      f.addEventListener("change", function (event) {
        var cap = event.target.closest("[data-auth-captcha]");
        if (cap) cap.removeAttribute("data-invalid");
      });

      f.addEventListener("submit", function (event) {
        event.preventDefault();

        var inputs = f.querySelectorAll("input");
        var firstBad = null;

        Array.prototype.forEach.call(inputs, function (input) {
          var message = validate(input);
          if (message) {
            input.setAttribute("aria-invalid", "true");
            if (!firstBad) firstBad = input;
          } else {
            input.removeAttribute("aria-invalid");
          }
        });

        var status = f.querySelector("[data-auth-status]");

        if (firstBad) {
          if (status) {
            status.textContent = "Check the fields above.";
            status.setAttribute("data-tone", "bad");
          }
          firstBad.focus();
          return;
        }

        if (!captchaOk(f)) {
          if (status) {
            status.textContent = "Complete the security check.";
            status.setAttribute("data-tone", "bad");
          }
          var chk = f.querySelector("[data-auth-captcha-check]");
          var ans = f.querySelector("[data-auth-captcha-answer]");
          if (chk && !chk.checked) chk.focus();
          else if (ans) ans.focus();
          return;
        }

        var kind = f.getAttribute("data-auth-pane");
        var submit = f.querySelector(".authx__submit");

        if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
          if (status) {
            status.textContent = "Sign in is not set up yet.";
            status.setAttribute("data-tone", "bad");
          }
          return;
        }

        if (submit && submit.disabled) return;
        setBusy(submit, true);
        if (status) {
          status.textContent = kind === "signup" ? "Creating your account…" : "Opening your account…";
          status.removeAttribute("data-tone");
        }

        loadSupabase()
          .then(function (client) {
            if (kind === "signup") {
              return client.auth
                .signUp({
                  email: f.querySelector("#authx-signup-email").value.trim(),
                  password: f.querySelector("#authx-signup-password").value,
                  options: {
                    data: {
                      full_name: f.querySelector("#authx-signup-name").value.trim(),
                      birth_date: f.querySelector("#authx-signup-dob").value
                    },
                    emailRedirectTo: siteUrl()
                  }
                })
                .then(function (res) {
                  if (res.error) throw res.error;
                  if (res.data && res.data.session) {
                    setSignedIn(res.data.session.user);
                    close();
                  } else if (status) {
                    status.textContent = "Check your email to confirm your account.";
                    status.removeAttribute("data-tone");
                  }
                });
            }
            return client.auth
              .signInWithPassword({
                email: f.querySelector("#authx-login-email").value.trim(),
                password: f.querySelector("#authx-login-password").value
              })
              .then(function (res) {
                if (res.error) throw res.error;
                setSignedIn(res.data.user);
                close();
              });
          })
          .catch(function (err) {
            if (status) {
              status.textContent = authMessage(err);
              status.setAttribute("data-tone", "bad");
            }
          })
          .then(function () {
            setBusy(submit, false);
          });
      });
    });
  }

  function initAuth() {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
    loadSupabase()
      .then(function (client) {
        client.auth.getSession().then(function (res) {
          setSignedIn(res && res.data && res.data.session ? res.data.session.user : null);
        });
        client.auth.onAuthStateChange(function (_event, session) {
          setSignedIn(session ? session.user : null);
        });
      })
      .catch(function () {});
  }

  function build() {
    var wrap = document.createElement("div");
    wrap.innerHTML = markup();
    modal = wrap.firstElementChild;
    document.body.appendChild(modal);
    wire();
  }

  function open(from) {
    if (!modal) build();
    opener = from || null;
    document.documentElement.classList.add("auth-open");
    modal.hidden = false;
    void modal.offsetWidth;
    modal.classList.add("is-open");
    if (currentUser) setSignedIn(currentUser);
    else setTab("login", "field");
  }

  initAuth();

  openers.forEach(function (btn) {
    btn.addEventListener("click", function (event) {
      event.preventDefault();
      open(btn);
    });
  });
})();

/* --------------------------------------------- live catalogue counts */

/* Product counts come from Supabase, so the number on the page changes as
   soon as a product is added or removed in the products table. Browse page
   chips and the item count are handled by browse.js. */
(function () {
  "use strict";

  var url = "https://dnrmpdqlxvtibfzvdsfp.supabase.co";
  var key = "sb_publishable_Eflzy6M9s0qfdyczx5Dovw_4ijPDR2O";
  var totalEls = document.querySelectorAll("[data-catalog-total]");
  var links = document.querySelectorAll('a.section__link[href*="/browse?sections="]');
  if (!totalEls.length && !links.length) return;

  function fetchCount(select, filter) {
    var base =
      url +
      "/rest/v1/products?select=" + select +
      (filter ? "&" + filter : "");
    var headers = {
      apikey: key,
      Authorization: "Bearer " + key,
    };
    return fetch(base + "&limit=1", {
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        Prefer: "count=exact",
      },
    })
      .then(function (res) {
        if (!res.ok) throw new Error("bad status");
        var range = res.headers.get("content-range") || "";
        var total = range.split("/").pop();
        if (total && total !== "*" && isFinite(Number(total))) return Number(total);
        /* No count header: read the rows and count them. */
        return fetch(base, { headers: headers }).then(function (r2) {
          if (!r2.ok) throw new Error("bad status");
          return r2.json().then(function (rows) {
            return Array.isArray(rows) ? rows.length : null;
          });
        });
      });
  }

  if (totalEls.length) {
    fetchCount("slug", "")
      .then(function (n) {
        if (n === null || !isFinite(n)) return;
        totalEls.forEach(function (el) {
          el.textContent = n + (n === 1 ? " item" : " items");
        });
      })
      .catch(function () {});
  }

  if (links.length) {
    links.forEach(function (link) {
      var href = link.getAttribute("href") || "";
      var match = href.match(/[?&]sections=([^&#]+)/);
      if (!match) return;
      var list = decodeURIComponent(match[1])
        .split(",")
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      if (!list.length) return;
      var filter =
        list.length === 1
          ? "section=eq." + encodeURIComponent(list[0])
          : "section=in.(" + list.map(encodeURIComponent).join(",") + ")";
      fetchCount("slug", filter)
        .then(function (n) {
          if (n === null || !isFinite(n)) return;
          link.innerHTML =
            "All " + n + (n === 1 ? " item " : " items ") +
            '<span aria-hidden="true">&rarr;</span>';
        })
        .catch(function () {});
    });
  }
})();
