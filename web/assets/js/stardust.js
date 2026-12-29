/* Stardust — drifting gold dust on a canvas, used as section backgrounds.
   Port of the Originkit Sparkles component. Preset: density 4, gold #8C6F25. */
(function () {
  "use strict";

  var CFG = {
    particleColor: "#8C6F25",
    particleDensity: 4,
    minSize: 1,
    maxSize: 1.5,
    speed: 10,
    particleSpeed: 2,
    movement: 10,
    angle: 204
  };

  function parseColorToRgba(input) {
    if (!input) return { r: 0, g: 0, b: 0, a: 1 };
    var str = String(input).trim();
    var m = str.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/i);
    if (m) {
      var a = m[4] !== undefined ? Math.max(0, Math.min(1, parseFloat(m[4]))) : 1;
      return {
        r: Math.max(0, Math.min(255, parseFloat(m[1]))) / 255,
        g: Math.max(0, Math.min(255, parseFloat(m[2]))) / 255,
        b: Math.max(0, Math.min(255, parseFloat(m[3]))) / 255,
        a: a
      };
    }
    var hex = str.replace(/^#/, "");
    if (hex.length === 8) {
      return {
        r: parseInt(hex.slice(0, 2), 16) / 255,
        g: parseInt(hex.slice(2, 4), 16) / 255,
        b: parseInt(hex.slice(4, 6), 16) / 255,
        a: parseInt(hex.slice(6, 8), 16) / 255
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16) / 255,
        g: parseInt(hex.slice(2, 4), 16) / 255,
        b: parseInt(hex.slice(4, 6), 16) / 255,
        a: 1
      };
    }
    if (hex.length === 4) {
      return {
        r: parseInt(hex[0] + hex[0], 16) / 255,
        g: parseInt(hex[1] + hex[1], 16) / 255,
        b: parseInt(hex[2] + hex[2], 16) / 255,
        a: parseInt(hex[3] + hex[3], 16) / 255
      };
    }
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16) / 255,
        g: parseInt(hex[1] + hex[1], 16) / 255,
        b: parseInt(hex[2] + hex[2], 16) / 255,
        a: 1
      };
    }
    return { r: 0, g: 0, b: 0, a: 1 };
  }

  function rgbaToCanvasColor(c) {
    var r = Math.round(c.r * 255);
    var g = Math.round(c.g * 255);
    var b = Math.round(c.b * 255);
    if (c.a === 1) return "rgb(" + r + ", " + g + ", " + b + ")";
    return "rgba(" + r + ", " + g + ", " + b + ", " + c.a + ")";
  }

  function mapFlickerUiToInternal(ui) {
    var t = (Math.max(1, Math.min(10, ui)) - 1) / 9;
    return 0.5 + t * 11.5;
  }

  function mapDensityUiToInternal(ui) {
    var t = (Math.max(1, Math.min(10, ui)) - 1) / 9;
    return 5 + t * 55;
  }

  function angleToDrift(deg) {
    var rad = ((deg - 90) * Math.PI) / 180;
    return { vx: Math.cos(rad), vy: Math.sin(rad) };
  }

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mount(host) {
    if (host.querySelector(":scope > .stardust-canvas")) return;

    var canvas = document.createElement("canvas");
    canvas.className = "stardust-canvas";
    canvas.setAttribute("aria-hidden", "true");
    host.insertBefore(canvas, host.firstChild);

    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var particles = [];
    var raf = null;
    var visible = true;

    var mappedDensity = mapDensityUiToInternal(CFG.particleDensity);
    var mappedSpeed = mapFlickerUiToInternal(CFG.speed);
    var velocityMultiplier = (CFG.particleSpeed / 10) * 0.5;
    var driftMag = CFG.movement * 0.1;
    var dir = angleToDrift(CFG.angle);
    var driftVx = dir.vx * driftMag;
    var driftVy = dir.vy * driftMag;
    var particleRgba = parseColorToRgba(CFG.particleColor);
    var particleBase = rgbaToCanvasColor({ r: particleRgba.r, g: particleRgba.g, b: particleRgba.b, a: 1 });
    var w = 0;
    var h = 0;

    function initParticles(width, height) {
      particles = [];
      var count = Math.floor((width * height / 1e4) * mappedDensity);
      if (count > 900) count = 900;
      for (var i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * velocityMultiplier,
          vy: (Math.random() - 0.5) * velocityMultiplier,
          size: CFG.minSize + Math.random() * (CFG.maxSize - CFG.minSize),
          opacity: Math.random(),
          opacityVel: (Math.random() - 0.5) * 0.04
        });
      }
    }

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = host.clientWidth || host.offsetWidth || 1;
      h = host.clientHeight || host.offsetHeight || 1;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles(w, h);
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = particleBase;
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        ctx.globalAlpha = particleRgba.a * p.opacity;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    function step() {
      for (var i = 0; i < particles.length; i++) {
        var p = particles[i];
        p.x += p.vx + driftVx;
        p.y += p.vy + driftVy;
        if (p.x < 0) p.x = w;
        if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h;
        if (p.y > h) p.y = 0;
        p.opacity += p.opacityVel * mappedSpeed * 0.5;
        if (p.opacity <= 0.1 || p.opacity >= 1) p.opacityVel *= -1;
        p.opacity = Math.max(0.1, Math.min(1, p.opacity));
      }
      draw();
    }

    function loop() {
      raf = null;
      if (!visible || document.hidden) return;
      step();
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (reduceMotion || raf !== null) return;
      raf = requestAnimationFrame(loop);
    }

    function stop() {
      if (raf !== null) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    }

    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) start();
        else stop();
      }, { rootMargin: "120px" }).observe(host);
    } else {
      start();
    }
  }

  function init() {
    var hosts = document.querySelectorAll(".product-head, .product-head ~ .section");
    for (var i = 0; i < hosts.length; i++) mount(hosts[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
