/* Cube stage (model from Autodesk Fusion, exported as OBJ and packed by convert.py): draws the Fusion cube with plain WebGL2, no libraries.
   Drag spins it; a click turns the face you clicked (shift: anticlockwise); U D L R F B keys too. */
export function cubeStage(logic, bin) {
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var ORDER = ['U', 'D', 'F', 'B', 'R', 'L'];
  var AX = { U: [0, 0, 1], D: [0, 0, -1], F: [0, -1, 0], B: [0, 1, 0], R: [1, 0, 0], L: [-1, 0, 0] };
  var lin = function (c) { return c.map(function (v) { v /= 255; return Math.pow(v, 2.2); }); };
  var hexToRgb = function (h, fb) {
    if (!h) return fb;
    var m = h.trim().match(/^#?([0-9a-f]{6})$/i);
    if (!m) return fb;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  var FALLBACK = {
    U: [239, 241, 245], // crisp ivory/white
    D: [69, 71, 90],    // deep slate
    F: [203, 166, 247], // live --accent
    B: [137, 180, 250], // complementary cool accent
    R: [147, 153, 178], // mid neutral
    L: [88, 91, 112],   // dark neutral
  };
  var COLORS = [null].concat(ORDER.map(function (f) { return lin(FALLBACK[f]); }));
  var bodyColor = lin([17, 17, 27]);

  function resolveVar(cs, name, fb) {
    var raw = cs.getPropertyValue(name).trim();
    var m = raw.match(/^var\((--[^,)]+)\)/);
    if (m) raw = cs.getPropertyValue(m[1]).trim();
    return hexToRgb(raw, fb);
  }

  function refreshPalette() {
    var cs = getComputedStyle(document.documentElement);
    var dark = logic.state && logic.state.dark;
    var accentName = document.documentElement.dataset.accent || 'mauve';
    var rightColor = (accentName === 'blue' || accentName === 'sapphire' || accentName === 'sky') ? '--peach' : '--blue';
    var backColor = (accentName === 'teal' || accentName === 'green') ? '--lavender' : '--teal';
    var downColor = (accentName === 'yellow' || accentName === 'peach') ? '--pink' : '--yellow';

    // Only ONE neutral face (L = slate) so no two adjacent faces can ever look like the same gray
    var map = {
      U: dark ? '--text' : '--base',
      D: downColor,
      F: accentName === 'gray' ? '--accent' : '--' + accentName, // the palette's own colour, --accent can be darkened for text
      B: backColor,
      R: rightColor,
      L: dark ? '--surface1' : '--subtext1',
    };

    COLORS = [null].concat(ORDER.map(function (f) {
      if (!dark && f === 'U') return lin([252, 252, 254]);
      return lin(resolveVar(cs, map[f], FALLBACK[f]));
    }));
    bodyColor = lin(dark ? resolveVar(cs, '--crust', [17, 17, 27]) : [118, 122, 142]);
  }
  refreshPalette();
  var CUBIE = 1.9, DIST = 25, FOV = 26 * Math.PI / 180;

  // quaternions [x, y, z, w]
  function qa(ax, a) { var s = Math.sin(a / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(a / 2)]; }
  function qm(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
            a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  }
  function qn(q) { var l = Math.hypot(q[0], q[1], q[2], q[3]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }
  function qc(q) { return [-q[0], -q[1], -q[2], q[3]]; }
  function qv(q, v) { var p = qm(qm(q, [v[0], v[1], v[2], 0]), qc(q)); return [p[0], p[1], p[2]]; }
  function m3(q) {
    var x = q[0], y = q[1], z = q[2], w = q[3];
    return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
            2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
            2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  }

  // model
  var dv = new DataView(bin), hlen = dv.getUint32(4, true);
  var head = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 8, hlen))), base = 8 + hlen;
  var parts = head.cubies.map(function (c) {
    var p16 = new Int16Array(bin, base + c.po, c.v * 3), pos = new Float32Array(c.v * 3);
    for (var i = 0; i < pos.length; i++) pos[i] = p16[i] * head.scale;
    return { pos: pos, nrm: new Int8Array(bin, base + c.no, c.v * 3), idx: new Uint16Array(bin, base + c.io, c.i), groups: c.g,
             at: c.at.slice(), q: [0, 0, 0, 1] };
  });

  var TILT = qa([1, 0, 0], -Math.PI / 2);          // Z-up model, Y-up screen
  var view = qm(qa([1, 0, 0], 0.5), qa([0, 1, 0], -0.62));
  var el, paint, buf, gl, prog, U = {}, raf = 0, last = 0, idle = !calm.matches, idleFrom = performance.now(), broken = false;
  var queue = [], turning = null, drag = null, inView = true;

  var VS = '#version 300 es\nin vec3 aPos; in vec3 aNrm; uniform mat3 uRot; uniform vec2 uProj; uniform float uDist;' +
    'out vec3 vN; out vec3 vV;' +
    'void main(){ vec3 p = uRot * aPos; vN = uRot * aNrm; vec3 c = vec3(p.xy, p.z - uDist); vV = -c;' +
    ' gl_Position = vec4(c.x * uProj.x, c.y * uProj.y, (c.z + uDist) * -0.05, -c.z); }';
  var FS = '#version 300 es\nprecision highp float; in vec3 vN; in vec3 vV; uniform vec3 uCol; uniform float uGloss; out vec4 o;' +
    'void main(){ vec3 n = normalize(vN), v = normalize(vV);' +
    ' vec3 l1 = normalize(vec3(-0.45, 0.62, 0.65)), l2 = normalize(vec3(0.8, 0.15, 0.35));' +
    ' float hemi = 0.5 + 0.5 * n.y;' +
    ' vec3 c = uCol * (mix(vec3(0.05, 0.045, 0.04), vec3(0.42, 0.4, 0.37), hemi) + 0.9 * max(dot(n, l1), 0.0) + 0.35 * max(dot(n, l2), 0.0));' +
    ' c += uGloss * pow(max(dot(n, normalize(l1 + v)), 0.0), 48.0) * vec3(0.5, 0.48, 0.45);' +
    ' o = vec4(pow(c, vec3(1.0 / 2.2)), 1.0); }';

  function wake() {
    if (gl && gl.isContextLost()) gl = null;
    if (gl || broken) return !!gl;
    buf = document.createElement('canvas');
    gl = buf.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) { broken = true; return false; }
    function sh(k, s) { var x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); return x; }
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'aPos'); gl.bindAttribLocation(prog, 1, 'aNrm');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { broken = true; gl = null; return false; }
    gl.useProgram(prog);
    ['uRot', 'uProj', 'uDist', 'uCol', 'uGloss'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    parts.forEach(function (p) {
      p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao);
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, p.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      var n = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferData(gl.ARRAY_BUFFER, p.nrm, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 0, 0);
      var e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx, gl.STATIC_DRAW);
    });
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    return true;
  }

  var scrollVel = 0, lastScrollY = window.scrollY;
  function onScroll() {
    var y = window.scrollY;
    var dy = y - lastScrollY;
    lastScrollY = y;
    if (calm.matches || drag || !el || !inView) return;
    scrollVel = Math.max(-0.08, Math.min(0.08, scrollVel + dy * 0.00045));
    if (Math.abs(scrollVel) > 0.0001) run();
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  function draw(now) {
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    if (idle && !drag) view = qn(qm(qa([0, 1, 0], dt * 0.18), view));
    if (!drag && Math.abs(scrollVel) > 0.00005) {
      view = qn(qm(qa([0.85, 0.52, 0], scrollVel * dt * 60), view));
      scrollVel *= Math.pow(0.88, dt * 60);
      if (Math.abs(scrollVel) <= 0.00005) scrollVel = 0;
    }
    if (!turning && queue.length) start();
    if (turning) step(now);
    var cw = el.clientWidth, ch = el.clientHeight, s = Math.min(devicePixelRatio || 1, 2);
    var w = Math.max(2, Math.round(cw * s)), h = Math.max(2, Math.round(ch * s));
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    if (buf.width !== w || buf.height !== h) { buf.width = w; buf.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    var f = 1 / Math.tan(FOV / 2);
    gl.uniform2f(U.uProj, f * h / w, f); gl.uniform1f(U.uDist, DIST);
    var body = bodyColor;
    var vt = qm(view, TILT);
    parts.forEach(function (p) {
      gl.uniformMatrix3fv(U.uRot, false, m3(qm(vt, p.q)));
      gl.bindVertexArray(p.vao);
      p.groups.forEach(function (g) {
        gl.uniform3fv(U.uCol, g[2] ? COLORS[g[2]] : body);
        gl.uniform1f(U.uGloss, g[2] ? 0.5 : 0.25);
        gl.drawElements(gl.TRIANGLES, g[1], gl.UNSIGNED_SHORT, g[0] * 2);
      });
    });
    gl.bindVertexArray(null);
    paint.clearRect(0, 0, w, h);
    paint.drawImage(buf, 0, 0);
  }

  var history = [];
  function recordMove(face, prime) {
    var lastMove = history[history.length - 1];
    if (lastMove && lastMove[0] === face && lastMove[1] === !prime) {
      history.pop();
    } else {
      history.push([face, Boolean(prime)]);
    }
  }
  function turn(face, prime, opts) {
    var dur = (opts && opts.duration) || 260;
    var maxQ = (opts && opts.maxQueue) || 6;
    if (queue.length < maxQ) {
      queue.push([face, Boolean(prime), dur]);
      if (!opts || !opts.solving) recordMove(face, Boolean(prime));
    }
    run();
  }
  function scramble(count, duration) {
    var n = count || 10;
    var lastFace = history.length ? history[history.length - 1][0] : '';
    for (var i = 0; i < n; i++) {
      var choices = ORDER.filter(function (f) { return f !== lastFace; });
      var f = choices[Math.floor(Math.random() * choices.length)];
      var prime = Math.random() < 0.5;
      lastFace = f;
      turn(f, prime, { duration: duration || 120, maxQueue: 64 });
    }
  }
  function solve(duration) {
    if (!history.length) return;
    var undo = history.slice().reverse();
    history.length = 0;
    for (var i = 0; i < undo.length; i++) {
      turn(undo[i][0], !undo[i][1], { duration: duration || 125, maxQueue: 128, solving: true });
    }
  }

  // Shows once what it can do: a few turns, and back again. Touching the cube ends it.
  var showing = null;
  function show(done) {
    if (calm.matches || showing || history.length) { done(); return; }
    showing = { done: done, solving: false, rest: 0 };
    scramble(7, 210);
  }
  function showOn() {   // after every frame
    if (!showing || showing.rest || turning || queue.length) return;
    if (showing.solving) { endShow(); return; }
    showing.rest = setTimeout(function () {
      if (!showing) return;
      showing.rest = 0; showing.solving = true;
      solve(190);
    }, 550);
  }
  function endShow() {
    if (!showing) return;
    var was = showing;
    showing = null;
    clearTimeout(was.rest);
    // the turns it didn't get to are dropped, and the rest can still be undone with a double click
    if (was.solving) history = queue.map(function (t) { return [t[0], !t[1]]; }).reverse();
    else history.length -= queue.length;
    queue.length = 0;
    was.done();
  }
  function start() {
    var t = queue.shift(), ax = AX[t[0]];
    var layer = parts.filter(function (p) { return p.at[0] * ax[0] + p.at[1] * ax[1] + p.at[2] * ax[2] > 0.5; });
    turning = { ax: ax, layer: layer, a: (t[1] ? 1 : -1) * Math.PI / 2, dur: t[2] || 260, t0: performance.now(), q0: layer.map(function (p) { return p.q; }) };
  }
  function step(now) {
    var d = calm.matches ? 1 : Math.min(1, (now - turning.t0) / (turning.dur || 260)), e = 1 - Math.pow(1 - d, 3);
    var q = qa(turning.ax, turning.a * e);
    turning.layer.forEach(function (p, i) { p.q = qn(qm(q, turning.q0[i])); });
    if (d === 1) {
      var qf = qa(turning.ax, turning.a);
      turning.layer.forEach(function (p) { p.at = qv(qf, p.at).map(Math.round); });
      turning = null;
    }
  }

  // which face is under the pointer: ray against each cubie's box, in the cube's own space
  function pick(e) {
    var r = el.getBoundingClientRect(), f = Math.tan(FOV / 2);
    var x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2;
    var inv = qc(qm(view, TILT));
    var o = qv(inv, [0, 0, DIST]), d = qv(inv, [x * f * r.width / r.height, y * f, -1]);
    var best = null;
    parts.forEach(function (p) {
      var c = p.at.map(function (v) { return v * CUBIE; }), t0 = -1e9, t1 = 1e9, ax = -1, sg = 0;
      for (var k = 0; k < 3; k++) {
        var a = (c[k] - 0.95 - o[k]) / d[k], b = (c[k] + 0.95 - o[k]) / d[k], sa = -1;
        if (a > b) { var tmp = a; a = b; b = tmp; sa = 1; }
        if (a > t0) { t0 = a; ax = k; sg = sa; }
        if (b < t1) t1 = b;
      }
      if (t0 <= t1 && t0 > 0 && (!best || t0 < best.t)) best = { t: t0, ax: ax, sg: sg };
    });
    if (!best) return null;
    var n = [0, 0, 0]; n[best.ax] = best.sg;
    for (var i = 0; i < 6; i++) { var a2 = AX[ORDER[i]]; if (a2[0] === n[0] && a2[1] === n[1] && a2[2] === n[2]) return ORDER[i]; }
    return null;
  }

  var on = {
    pointerenter: function () { if (!calm.matches && !drag && !turning) { idle = true; idleFrom = performance.now(); run(); } },
    pointerdown: function (e) { endShow(); drag = { x: e.clientX, y: e.clientY, moved: 0 }; idle = false; idleFrom = 0; try { el.setPointerCapture(e.pointerId); } catch (x) {} run(); },
    pointermove: function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      view = qn(qm(qm(qa([1, 0, 0], dy * 0.01), qa([0, 1, 0], dx * 0.01)), view));
    },
    pointerup: function (e) { if (drag && drag.moved < 6) { var f = pick(e); if (f) turn(f, e.shiftKey); if (e.pointerType === 'touch' && logic.cubeTapped) logic.cubeTapped(); } drag = null; if (!calm.matches) { idle = true; run(); } },
    pointercancel: function () { drag = null; if (!calm.matches) { idle = true; run(); } },
    dblclick: function () { if (history.length >= 4) solve(); else scramble(10); },
    keydown: function (e) { if (e.ctrlKey || e.metaKey || e.altKey) return; var f = e.key.toUpperCase(); if (AX[f]) { e.preventDefault(); endShow(); idle = false; turn(f, e.shiftKey); } }
  };

  function tick(now) {
    raf = gl && !gl.isContextLost() ? requestAnimationFrame(tick) : 0;
    if (!raf) return;
    try { draw(now); showOn(); } catch (x) { broken = true; halt(); }
    if (!idle && !turning && !queue.length && !drag && Math.abs(scrollVel) <= 0.00005) halt();   // rest when nothing moves
  }
  function run() { if (el && inView && !raf && wake()) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function halt() { cancelAnimationFrame(raf); raf = 0; }
  var seen = new IntersectionObserver(function (es) { inView = es[es.length - 1].isIntersecting; if (inView) run(); else halt(); });
  function hold(c) {
    if (el) { for (var k in on) el.removeEventListener(k, on[k]); seen.unobserve(el); }
    el = c;
    if (!c) { halt(); return; }
    for (var k2 in on) c.addEventListener(k2, on[k2]);
    c.tabIndex = 0;
    paint = c.getContext('2d'); seen.observe(c);
    if (wake()) { last = performance.now(); draw(last); if (logic.cubeReady) logic.cubeReady(); }
    run();
  }
  hold(logic.view.current);
  return {
    update: function () { refreshPalette(); if (logic.view.current !== el) hold(logic.view.current); else if (!raf && el && gl) draw(performance.now()); },
    turn: turn,
    scramble: scramble,
    solve: solve,
    show: show,
    endShow: endShow,
    stop: function () { endShow(); window.removeEventListener('scroll', onScroll); halt(); seen.disconnect(); hold(null); }
  };
}
