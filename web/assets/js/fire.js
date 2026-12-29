/* Footer flame: ASCII fire strip (static port of the Originkit Ascii Flame). */
(function () {
  "use strict";

  var FONT_SIZE = 10;
  var FPS = 30;
  var CHARSET = " \u2591\u2592\u2593\u2588";
  var COLOR_PALETTE = [
    "#411205",
    "#7c2105",
    "#b93608",
    "#e85b0c",
    "#ff8b18",
    "#ffc247",
    "#fff1aa"
  ];
  var SPARK_COLOR = COLOR_PALETTE[COLOR_PALETTE.length - 1];
  var FONT_FAMILY =
    "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  var CONFIG = {
    intensity: 32,
    wind: 25,
    decay: 1,
    turbulence: 30,
    thickness: 1,
    embers: true,
    sparks: true,
    pulse: false
  };

  function clamp(value, minimum, maximum) {
    return Math.min(Math.max(value, minimum), maximum);
  }

  function seedFuel(heat, columns, rows, config, elapsedSeconds) {
    var pulseMultiplier = config.pulse
      ? 0.88 + Math.sin(elapsedSeconds * 2.2) * 0.12
      : 1;
    var fuelRows = clamp(Math.round(config.thickness), 1, Math.max(1, rows - 1));
    var baseHeat = clamp(config.intensity / 100, 0.05, 1) * pulseMultiplier;

    for (var rowOffset = 0; rowOffset < fuelRows; rowOffset += 1) {
      var row = rows - 1 - rowOffset;
      var rowStrength = 1 - rowOffset / Math.max(fuelRows * 2, 1);

      for (var column = 0; column < columns; column += 1) {
        var index = row * columns + column;
        var flicker = 0.58 + Math.random() * 0.42;
        heat[index] = clamp(baseHeat * rowStrength * flicker, 0, 1);
      }
    }
  }

  function propagateFire(heat, nextHeat, columns, rows, config) {
    nextHeat.fill(0);
    var windOffset = config.wind / 50;
    var turbulence = config.turbulence / 100;
    var cooling = config.decay / 1000;

    for (var row = 0; row < rows - 1; row += 1) {
      for (var column = 0; column < columns; column += 1) {
        var randomDrift = (Math.random() - 0.5) * (1.5 + turbulence * 5);
        var sourceColumn = clamp(
          Math.round(column - windOffset + randomDrift),
          0,
          columns - 1
        );
        var rowBelow = (row + 1) * columns;
        var rowTwoBelow = Math.min(row + 2, rows - 1) * columns;
        var sideDirection = Math.random() < 0.5 ? -1 : 1;
        var side =
          rowBelow + clamp(sourceColumn + sideDirection, 0, columns - 1);
        var center = rowBelow + sourceColumn;
        var deep = rowTwoBelow + sourceColumn;
        var carriedHeat =
          heat[center] * 0.58 + heat[side] * 0.16 + heat[deep] * 0.26;
        var randomCooling =
          cooling * (0.2 + Math.random() * (1.3 + turbulence * 2));

        if (Math.random() < turbulence * 0.08) {
          carriedHeat *= 0.45 + Math.random() * 0.35;
        }

        nextHeat[row * columns + column] = clamp(carriedHeat - randomCooling, 0, 1);
      }
    }

    var fuelStart = Math.max(0, rows - Math.round(config.thickness));
    nextHeat.set(heat.subarray(fuelStart * columns), fuelStart * columns);
  }

  function updateParticles(particles, columns, rows, config) {
    var updatedParticles = particles
      .map(function (particle) {
        return {
          kind: particle.kind,
          glyph: particle.glyph,
          x: particle.x + particle.velocityX + config.wind / 500,
          y: particle.y + particle.velocityY,
          velocityX:
            particle.velocityX +
            (Math.random() - 0.5) * (config.turbulence / 300),
          heat: particle.heat * (particle.kind === "spark" ? 0.985 : 0.94),
          life: particle.life - 1,
          maxLife: particle.maxLife
        };
      })
      .filter(function (particle) {
        return (
          particle.life > 0 &&
          particle.y >= 0 &&
          particle.x >= 0 &&
          particle.x < columns
        );
      });

    function spawnParticle(isSpark) {
      var sourceColumn = Math.floor(Math.random() * columns) || 0;
      var life = isSpark ? 20 + Math.random() * 24 : 22 + Math.random() * 28;
      updatedParticles.push({
        kind: isSpark ? "spark" : "ember",
        glyph: isSpark ? (Math.random() < 0.5 ? "'" : "|") : ".",
        x: sourceColumn + (Math.random() - 0.5) * 2,
        y: rows - Math.max(2, config.thickness),
        velocityX: (Math.random() - 0.5) * (isSpark ? 0.45 : 0.16),
        velocityY: isSpark
          ? -(0.8 + Math.random() * 0.8)
          : -(0.16 + Math.random() * 0.24),
        heat: isSpark ? 1.2 : 0.76,
        life: life,
        maxLife: life
      });
    }

    if (config.embers && Math.random() < 0.2 * 2.4) spawnParticle(false);
    if (config.sparks && Math.random() < 0.07 * 2.4) spawnParticle(true);

    return updatedParticles.slice(-Math.max(40, Math.round(columns * 1.5)));
  }

  function escapeHtml(character) {
    if (character === "&") return "&amp;";
    if (character === "<") return "&lt;";
    if (character === ">") return "&gt;";
    return character;
  }

  function renderFire(output, heat, particles, columns, rows) {
    var displayHeat = new Float32Array(heat);
    var particleGlyphs = new Map();
    var palette = COLOR_PALETTE;

    for (var p = 0; p < particles.length; p += 1) {
      var particle = particles[p];
      var column = clamp(Math.round(particle.x), 0, columns - 1);
      var row = clamp(Math.round(particle.y), 0, rows - 1);
      var fade = particle.life / particle.maxLife;
      var index = row * columns + column;
      displayHeat[index] = Math.max(displayHeat[index], particle.heat * fade);
      if (particle.kind === "spark" || !particleGlyphs.has(index)) {
        particleGlyphs.set(index, {
          color:
            particle.kind === "spark"
              ? SPARK_COLOR
              : palette[Math.max(0, palette.length - 3)],
          glyph: particle.glyph
        });
      }
    }

    var lines = [];

    for (var r = 0; r < rows; r += 1) {
      var line = "";
      var activeColor = "";
      var run = "";

      for (var c = 0; c < columns; c += 1) {
        var cellIndex = r * columns + c;
        var value = displayHeat[cellIndex];
        var particleGlyph = particleGlyphs.get(cellIndex);
        var characterIndex = clamp(
          Math.floor(value * (CHARSET.length - 1)),
          0,
          CHARSET.length - 1
        );
        var paletteIndex = clamp(
          Math.floor(Math.pow(value, 0.72) * (palette.length - 1)),
          0,
          palette.length - 1
        );
        var color =
          particleGlyph && particleGlyph.color
            ? particleGlyph.color
            : value < 0.025
              ? ""
              : palette[paletteIndex];
        var character =
          particleGlyph && particleGlyph.glyph
            ? particleGlyph.glyph
            : value < 0.025
              ? " "
              : CHARSET[characterIndex];

        if (color !== activeColor) {
          if (run) {
            line += activeColor
              ? '<span style="color:' + activeColor + '">' + run + "</span>"
              : run;
            run = "";
          }
          activeColor = color;
        }
        run += escapeHtml(character);
      }

      if (run) {
        line += activeColor
          ? '<span style="color:' + activeColor + '">' + run + "</span>"
          : run;
      }
      lines.push(line);
    }

    output.innerHTML = lines.join("\n");
  }

  function initFire(container) {
    if (!container || container.getAttribute("data-fire-ready") === "true") return;
    container.setAttribute("data-fire-ready", "true");

    var output = document.createElement("pre");
    container.appendChild(output);

    var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    var measurementContext = document.createElement("canvas").getContext("2d");
    var animationFrameId = 0;
    var active = true;
    var visible = false;
    var columns = 1;
    var rows = 1;
    var heat = new Float32Array(1);
    var nextHeat = new Float32Array(1);
    var particles = [];
    var previousFrameTime = 0;
    var startTime = performance.now();

    function handleResize() {
      var bounds = container.getBoundingClientRect();
      var width = Math.max(bounds.width, container.clientWidth) || 600;
      var height = Math.max(bounds.height, container.clientHeight) || 120;
      var lineHeight = FONT_SIZE * 1.05;
      if (measurementContext) {
        measurementContext.font = FONT_SIZE + "px " + FONT_FAMILY;
      }
      var characterWidth =
        (measurementContext && measurementContext.measureText("M").width) ||
        FONT_SIZE * 0.6;
      var nextColumns = Math.max(1, Math.floor(width / characterWidth));
      var nextRows = Math.max(1, Math.floor(height / lineHeight));
      if (nextColumns === columns && nextRows === rows) return;

      columns = nextColumns;
      rows = nextRows;
      heat = new Float32Array(columns * rows);
      nextHeat = new Float32Array(columns * rows);
      particles = [];

      for (var step = 0; step < Math.min(rows, 48); step += 1) {
        seedFuel(heat, columns, rows, CONFIG, step / FPS);
        propagateFire(heat, nextHeat, columns, rows, CONFIG);
        var swap = heat;
        heat = nextHeat;
        nextHeat = swap;
      }

      renderFire(output, heat, particles, columns, rows);
    }

    function drawFrame(timestamp) {
      animationFrameId = 0;
      if (!active || !visible || motionQuery.matches) return;
      var frameInterval = 1000 / FPS;
      var elapsedSinceFrame = timestamp - previousFrameTime;

      if (elapsedSinceFrame >= frameInterval || previousFrameTime === 0) {
        var elapsedSeconds = (timestamp - startTime) / 1000;
        seedFuel(heat, columns, rows, CONFIG, elapsedSeconds);
        propagateFire(heat, nextHeat, columns, rows, CONFIG);
        var swap = heat;
        heat = nextHeat;
        nextHeat = swap;
        particles = updateParticles(particles, columns, rows, CONFIG);
        renderFire(output, heat, particles, columns, rows);
        previousFrameTime = timestamp - (elapsedSinceFrame % frameInterval);
      }

      animationFrameId = window.requestAnimationFrame(drawFrame);
    }

    function stop() {
      if (animationFrameId) {
        window.cancelAnimationFrame(animationFrameId);
        animationFrameId = 0;
      }
    }

    function schedule() {
      if (!animationFrameId && active && visible && !motionQuery.matches) {
        previousFrameTime = 0;
        startTime = performance.now();
        animationFrameId = window.requestAnimationFrame(drawFrame);
      }
    }

    if ("ResizeObserver" in window) {
      new ResizeObserver(handleResize).observe(container);
    } else {
      window.addEventListener("resize", handleResize);
    }
    handleResize();

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (active) handleResize();
      });
    }

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              visible = true;
              schedule();
            } else {
              visible = false;
              stop();
            }
          });
        },
        { rootMargin: "120px 0px" }
      );
      observer.observe(container);
    } else {
      visible = true;
      schedule();
    }

    function handleMotionChange() {
      stop();
      schedule();
    }

    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", handleMotionChange);
    } else if (motionQuery.addListener) {
      motionQuery.addListener(handleMotionChange);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else schedule();
    });
  }

  function start() {
    var nodes = document.querySelectorAll("[data-ascii-fire]");
    for (var i = 0; i < nodes.length; i += 1) initFire(nodes[i]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
