/* ==========================================================================
   Hero background — Particle Drift
   A live particle field behind the hero copy: drifting dots, thin lines
   between near neighbours. On wide screens with a mouse the dots light up
   and reach a line to the cursor. Small screens and touch screens get the
   drift alone, with no pointer effect.
   Port of an Originkit WebGL component to plain script.
   ========================================================================== */
(function () {
  'use strict';

  var MAX_DPR = 2;
  var MAX_LINES = 8000;
  var EDGE = 20;

  var LINE_VERT = [
    'precision highp float;',
    'attribute vec2  a_p0;',
    'attribute vec2  a_p1;',
    'attribute vec2  a_corner;',
    'attribute vec3  a_shade;',
    'uniform vec2  uSize;',
    'varying float v_alpha;',
    'varying float v_mix;',
    'varying float v_off;',
    'varying float v_half;',
    'void main(){',
    '  vec2 d = a_p1 - a_p0;',
    '  float len = max(length(d), 1e-5);',
    '  vec2 nrm = vec2(-d.y, d.x) / len;',
    '  float half_ = max(a_shade.z * 0.5, 0.35);',
    '  float ext = half_ + 0.75;',
    '  vec2 p = mix(a_p0, a_p1, a_corner.x);',
    '  p += nrm * a_corner.y * ext;',
    '  v_alpha = a_shade.x;',
    '  v_mix = a_shade.y;',
    '  v_off = a_corner.y * ext;',
    '  v_half = half_;',
    '  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);',
    '}'
  ].join('\n');

  var LINE_FRAG = [
    'precision mediump float;',
    'uniform vec3 uBase, uAccent;',
    'varying float v_alpha;',
    'varying float v_mix;',
    'varying float v_off;',
    'varying float v_half;',
    'void main(){',
    '  float cov = clamp((v_half - abs(v_off)) / 0.75 + 0.5, 0.0, 1.0);',
    '  float a = v_alpha * cov;',
    '  vec3 col = mix(uBase, uAccent, v_mix);',
    '  gl_FragColor = vec4(col * a, a);',
    '}'
  ].join('\n');

  var DOT_VERT = [
    'precision highp float;',
    'attribute vec2  a_pos;',
    'attribute float a_lit;',
    'uniform vec2  uSize;',
    'uniform float uDpr, uDot;',
    'varying float v_lit;',
    'void main(){',
    '  gl_PointSize = max(1.0, uDot * uDpr);',
    '  v_lit = a_lit;',
    '  gl_Position = vec4(a_pos.x / uSize.x * 2.0 - 1.0, 1.0 - a_pos.y / uSize.y * 2.0, 0.0, 1.0);',
    '}'
  ].join('\n');

  var DOT_FRAG = [
    'precision mediump float;',
    'uniform vec3  uBase, uAccent;',
    'uniform float uRestAlpha;',
    'varying float v_lit;',
    'void main(){',
    '  float d = length(gl_PointCoord - 0.5) * 2.0;',
    '  float disc = 1.0 - smoothstep(0.72, 1.0, d);',
    '  vec3 col = mix(uBase, uAccent, v_lit);',
    '  float a = disc * mix(uRestAlpha, 1.0, v_lit);',
    '  if (a <= 0.004) discard;',
    '  gl_FragColor = vec4(col * a, a);',
    '}'
  ].join('\n');

  var CORNERS = [
    [0, -1], [1, -1], [1, 1],
    [0, -1], [1, 1], [0, 1]
  ];

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('ParticleDrift shader:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function link(gl, vsSrc, fsSrc) {
    var vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    var fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var prog = gl.createProgram();
    if (!prog) return null;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('ParticleDrift link:', gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  function parseColor(input, fb) {
    if (!input) return fb;
    var str = String(input).trim();
    if (str.charAt(0) === '#') {
      var hex = str.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }
      if (hex.length >= 6) {
        var r = parseInt(hex.slice(0, 2), 16);
        var g = parseInt(hex.slice(2, 4), 16);
        var b = parseInt(hex.slice(4, 6), 16);
        if (!isNaN(r) && !isNaN(g) && !isNaN(b)) return [r / 255, g / 255, b / 255];
      }
      return fb;
    }
    var m = str.match(/[\d.]+/g);
    if (m && m.length >= 3) {
      return [
        Math.min(255, parseFloat(m[0])) / 255,
        Math.min(255, parseFloat(m[1])) / 255,
        Math.min(255, parseFloat(m[2])) / 255
      ];
    }
    return fb;
  }

  function clampN(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a += 0x6d2b79f5;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Settings. Colours follow the site tokens. */
  var CFG = {
    background: '#030509',
    baseColor: '#f5f1e8',
    accentColor: '#d9f12b',
    dotSize: 4.5,
    speed: 40,
    direction: 0,
    hover: 200,
    linkDistance: 140,
    linkThickness: 0.9
  };

  /* One dot per ~4200 px², capped so phones and big screens both look right.
     Kept light, so the hero text stays easy to read. */
  function densityFor(w, h) {
    return Math.round(clampN((w * h) / 4200, 60, 300));
  }

  /* Pointer effect runs only here: wide screen plus a fine pointer. */
  var HOVER_QUERY = window.matchMedia
    ? window.matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine)')
    : null;

  function init() {
    var hero = document.querySelector('.hero');
    if (!hero) return;

    var host = document.createElement('div');
    host.className = 'hero__drift';
    host.setAttribute('aria-hidden', 'true');

    var canvas = document.createElement('canvas');
    canvas.className = 'hero__drift-canvas';
    host.appendChild(canvas);
    hero.insertBefore(host, hero.firstChild);

    var gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true
    });
    if (!gl) {
      host.style.background = CFG.background;
      return;
    }

    var lineProg = link(gl, LINE_VERT, LINE_FRAG);
    var dotProg = link(gl, DOT_VERT, DOT_FRAG);
    if (!lineProg || !dotProg) return;

    var locs = {};
    function u(prog, name) {
      var key = (prog === lineProg ? 'L:' : 'D:') + name;
      if (!(key in locs)) locs[key] = gl.getUniformLocation(prog, name);
      return locs[key];
    }

    var lP0 = new Float32Array(MAX_LINES * 6 * 2);
    var lP1 = new Float32Array(MAX_LINES * 6 * 2);
    var lCorner = new Float32Array(MAX_LINES * 6 * 2);
    var lShade = new Float32Array(MAX_LINES * 6 * 3);
    for (var e = 0; e < MAX_LINES; e++) {
      for (var c = 0; c < 6; c++) {
        var k = (e * 6 + c) * 2;
        lCorner[k] = CORNERS[c][0];
        lCorner[k + 1] = CORNERS[c][1];
      }
    }

    var bP0 = gl.createBuffer();
    var bP1 = gl.createBuffer();
    var bCorner = gl.createBuffer();
    var bShade = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, bP0);
    gl.bufferData(gl.ARRAY_BUFFER, lP0.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bP1);
    gl.bufferData(gl.ARRAY_BUFFER, lP1.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bCorner);
    gl.bufferData(gl.ARRAY_BUFFER, lCorner, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bShade);
    gl.bufferData(gl.ARRAY_BUFFER, lShade.byteLength, gl.DYNAMIC_DRAW);

    var R = rng(20260824);

    var nCount = 0;
    var nx = new Float32Array(0);
    var ny = new Float32Array(0);
    var nSpd = new Float32Array(0);
    var gPos = new Float32Array(0);
    var gLit = new Float32Array(0);
    var bGPos = gl.createBuffer();
    var bGLit = gl.createBuffer();

    function buildNodes(n, w, h) {
      nCount = n;
      nx = new Float32Array(n);
      ny = new Float32Array(n);
      nSpd = new Float32Array(n);
      gPos = new Float32Array(n * 2);
      gLit = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        nx[i] = R() * w;
        ny[i] = R() * h;
        nSpd[i] = (R() * 0.4 + 0.1) * 60;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, bGPos);
      gl.bufferData(gl.ARRAY_BUFFER, gPos.byteLength, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, bGLit);
      gl.bufferData(gl.ARRAY_BUFFER, gLit.byteLength, gl.DYNAMIC_DRAW);
    }

    var ptr = { x: -10000, y: -10000 };
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    var raf = 0;
    var last = performance.now();
    var builtN = -1;
    var builtW = 0;
    var builtH = 0;

    var cb = parseColor(CFG.baseColor, [0.96, 0.95, 0.91]);
    var ca = parseColor(CFG.accentColor, [0.85, 0.95, 0.17]);
    var sp = clampN(CFG.speed, 0, 100) / 50;
    var hv = clampN(CFG.hover, 0, 200) / 100;
    var LINKD = clampN(CFG.linkDistance, 0, 400);
    var LINKW = clampN(CFG.linkThickness, 0.5, 8);
    var DOT = clampN(CFG.dotSize, 1, 24);
    var th = (clampN(CFG.direction, 0, 360) * Math.PI) / 180;
    var dirX = Math.sin(th);
    var dirY = Math.cos(th);

    function render(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      var dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      var cw = host.clientWidth || 1200;
      var ch = host.clientHeight || 800;
      var bw = Math.max(1, Math.round(cw * dpr));
      var bh = Math.max(1, Math.round(ch * dpr));
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      gl.viewport(0, 0, bw, bh);

      var want = densityFor(cw, ch);
      if (want !== builtN) {
        buildNodes(want, cw, ch);
        builtN = want;
        builtW = cw;
        builtH = ch;
      }
      if (cw !== builtW || ch !== builtH) {
        var sx = cw / Math.max(builtW || cw, 1);
        var sy = ch / Math.max(builtH || ch, 1);
        for (var i = 0; i < nCount; i++) {
          nx[i] *= sx;
          ny[i] *= sy;
        }
        builtW = cw;
        builtH = ch;
      }

      var hvOn = HOVER_QUERY && HOVER_QUERY.matches;
      var reach = hvOn ? 180 : 0;

      var lines = 0;
      function pushLine(x0, y0, x1, y1, a0, a1, mix, wpx) {
        if (lines >= MAX_LINES) return;
        for (var c2 = 0; c2 < 6; c2++) {
          var k2 = (lines * 6 + c2) * 2;
          var s3 = (lines * 6 + c2) * 3;
          lP0[k2] = x0;
          lP0[k2 + 1] = y0;
          lP1[k2] = x1;
          lP1[k2 + 1] = y1;
          lShade[s3] = CORNERS[c2][0] === 0 ? a0 : a1;
          lShade[s3 + 1] = mix;
          lShade[s3 + 2] = wpx;
        }
        lines++;
      }

      for (var j = 0; j < nCount; j++) {
        nx[j] += nSpd[j] * dirX * dt * sp;
        ny[j] += nSpd[j] * dirY * dt * sp;
        if (nx[j] < -EDGE) {
          nx[j] = cw + EDGE;
          ny[j] = R() * ch;
        } else if (nx[j] > cw + EDGE) {
          nx[j] = -EDGE;
          ny[j] = R() * ch;
        }
        if (ny[j] < -EDGE) {
          ny[j] = ch + EDGE;
          nx[j] = R() * cw;
        } else if (ny[j] > ch + EDGE) {
          ny[j] = -EDGE;
          nx[j] = R() * cw;
        }
        var lit = 0;
        if (reach > 0) {
          var dx = ptr.x - nx[j];
          var dy = ptr.y - ny[j];
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < reach) {
            lit = 1;
            var aq = 0.5 * (1 - d / reach) * hv;
            pushLine(nx[j], ny[j], ptr.x, ptr.y, aq, aq, 1, LINKW);
          }
        }
        gPos[j * 2] = nx[j];
        gPos[j * 2 + 1] = ny[j];
        gLit[j] = lit;
      }

      if (LINKD > 0) {
        var l2 = LINKD * LINKD;
        for (var a = 0; a < nCount && lines < MAX_LINES; a++) {
          for (var b = a + 1; b < nCount && lines < MAX_LINES; b++) {
            var ddx = nx[a] - nx[b];
            var ddy = ny[a] - ny[b];
            var dd = ddx * ddx + ddy * ddy;
            if (dd >= l2) continue;
            var al = 0.15 * (1 - Math.sqrt(dd) / LINKD);
            pushLine(nx[a], ny[a], nx[b], ny[b], al, al, 0, LINKW);
          }
        }
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      if (lines > 0) {
        gl.useProgram(lineProg);
        var verts = lines * 6;
        gl.bindBuffer(gl.ARRAY_BUFFER, bP0);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, lP0.subarray(0, verts * 2));
        var aP0 = gl.getAttribLocation(lineProg, 'a_p0');
        gl.enableVertexAttribArray(aP0);
        gl.vertexAttribPointer(aP0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bP1);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, lP1.subarray(0, verts * 2));
        var aP1 = gl.getAttribLocation(lineProg, 'a_p1');
        gl.enableVertexAttribArray(aP1);
        gl.vertexAttribPointer(aP1, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bCorner);
        var aCorner = gl.getAttribLocation(lineProg, 'a_corner');
        gl.enableVertexAttribArray(aCorner);
        gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bShade);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, lShade.subarray(0, verts * 3));
        var aShade = gl.getAttribLocation(lineProg, 'a_shade');
        gl.enableVertexAttribArray(aShade);
        gl.vertexAttribPointer(aShade, 3, gl.FLOAT, false, 0, 0);

        gl.uniform2f(u(lineProg, 'uSize'), cw, ch);
        gl.uniform3f(u(lineProg, 'uBase'), cb[0], cb[1], cb[2]);
        gl.uniform3f(u(lineProg, 'uAccent'), ca[0], ca[1], ca[2]);
        gl.drawArrays(gl.TRIANGLES, 0, verts);
        gl.disableVertexAttribArray(aP0);
        gl.disableVertexAttribArray(aP1);
        gl.disableVertexAttribArray(aCorner);
        gl.disableVertexAttribArray(aShade);
      }

      if (nCount > 0) {
        gl.useProgram(dotProg);
        gl.bindBuffer(gl.ARRAY_BUFFER, bGPos);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, gPos);
        var aPos = gl.getAttribLocation(dotProg, 'a_pos');
        gl.enableVertexAttribArray(aPos);
        gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bGLit);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, gLit);
        var aLit = gl.getAttribLocation(dotProg, 'a_lit');
        gl.enableVertexAttribArray(aLit);
        gl.vertexAttribPointer(aLit, 1, gl.FLOAT, false, 0, 0);

        gl.uniform2f(u(dotProg, 'uSize'), cw, ch);
        gl.uniform1f(u(dotProg, 'uDpr'), dpr);
        gl.uniform1f(u(dotProg, 'uDot'), DOT);
        gl.uniform1f(u(dotProg, 'uRestAlpha'), 0.4);
        gl.uniform3f(u(dotProg, 'uBase'), cb[0], cb[1], cb[2]);
        gl.uniform3f(u(dotProg, 'uAccent'), ca[0], ca[1], ca[2]);
        gl.drawArrays(gl.POINTS, 0, nCount);
        gl.disableVertexAttribArray(aPos);
        gl.disableVertexAttribArray(aLit);
      }

      if (!(reduce && reduce.matches)) raf = requestAnimationFrame(render);
    }

    /* Pointer listen sits on the window, so the copy over the canvas stays
       clickable. Only desktop widths with a mouse use it. */
    function track(e) {
      if (!(HOVER_QUERY && HOVER_QUERY.matches)) return;
      var r = host.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      var px = e.clientX - r.left;
      var py = e.clientY - r.top;
      if (px < -20 || py < -20 || px > r.width + 20 || py > r.height + 20) {
        ptr.x = -10000;
        ptr.y = -10000;
        return;
      }
      ptr.x = px;
      ptr.y = py;
    }
    function onLeave() {
      ptr.x = -10000;
      ptr.y = -10000;
    }

    window.addEventListener('pointermove', track, { passive: true });
    window.addEventListener('pointerdown', track, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onLeave, { passive: true });

    raf = requestAnimationFrame(render);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
