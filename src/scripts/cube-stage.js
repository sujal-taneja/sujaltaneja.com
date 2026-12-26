/* Cube stage (model from Autodesk Fusion, exported as OBJ and packed by convert.py): draws the Fusion cube with plain WebGL2, no libraries.
   Apart: its three layers float over each other, one in colour and the others as line drawings. Dragging looks around it, and it turns back.
   Together: drag spins it; a click turns the face you clicked (shift: anticlockwise); U D L R F B keys too. */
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
  var bodyColor = lin([17, 17, 27]), lineColor, paperColor;

  function resolveVar(cs, name, fb) {
    var raw = cs.getPropertyValue(name).trim();
    var m = raw.match(/^var\((--[^,)]+)\)/);
    if (m) raw = cs.getPropertyValue(m[1]).trim();
    return hexToRgb(raw, fb);
  }

  function refreshPalette() {
    var cs = getComputedStyle(document.documentElement);
    var dark = logic.state && logic.state.dark;
    var accentName = logic.state.blueprint ? 'yellow' : document.documentElement.dataset.accent || 'mauve';
    // The side you see next to the accent is a darker shade of it. The two behind stay away from orange and green,
    // which next to the white top make a flag
    var backColor = ['blue', 'sky', 'sapphire', 'lavender'].indexOf(accentName) < 0 ? '--sapphire' : '--pink';
    var downColor = ['mauve', 'pink', 'lavender'].indexOf(accentName) < 0 ? '--mauve' : '--yellow';

    // Only ONE neutral face (L = slate) so no two adjacent faces can ever look like the same gray
    var map = {
      U: dark ? '--text' : '--base',
      D: downColor,
      F: accentName === 'gray' ? '--accent' : '--' + accentName, // the palette's own colour, --accent can be darkened for text
      B: backColor,
      R: accentName === 'gray' ? '--accent' : '--' + accentName,
      L: dark ? '--surface1' : '--subtext1',
    };

    COLORS = [null].concat(ORDER.map(function (f) {
      if (!dark && f === 'U') return lin([252, 252, 254]);
      var c = resolveVar(cs, map[f], FALLBACK[f]);
      // the pale yellow turns into sand on blue
      if (map[f] === '--yellow' && document.documentElement.dataset.theme === 'blue') c = [255, 223, 138];
      return lin(f === 'R' ? c.map(function (v) { return v * 0.72; }) : c);
    }));
    bodyColor = lin(resolveVar(cs, '--cube-body', [17, 17, 27]));
    lineColor = resolveVar(cs, '--cube-line', [180, 190, 254]).map(function (v) { return v / 255; });
    paperColor = resolveVar(cs, '--base', [30, 30, 46]).map(function (v) { return v / 255; });
  }
  refreshPalette();
  var CUBIE = 1.9, FOV = 26 * Math.PI / 180;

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
  var SHOWN = qm(qa([1, 0, 0], 0.42), qa([0, 1, 0], -0.7));   // how it stands when it's apart
  var view = SHOWN;
  var GAP = 2.5;                                    // between two layers
  var apart = 0, open = false;                      // how far apart it is, and whether it should be
  var front = 1, ink = [1, 1, 1];                   // the layer in colour (1 is the top one), and how much colour each has
  var DIST = 31;                                    // from the eye to the middle of the cube, leaves room for the words around it
  var el, paint, buf, gl, prog, lines, ids, noVao, U = {}, raf = 0, last = 0, idle = false, spin = 0, broken = false;
  var SPIN = 12; // seconds
  var queue = [], turning = null, drag = null, inView = true;

  var VS = '#version 300 es\nin vec3 aPos; in vec3 aNrm; uniform mat3 uRot; uniform vec3 uOff; uniform vec2 uProj; uniform float uDist;' +
    'out vec3 vN; out vec3 vV; out vec3 vO;' +
    'void main(){ vec3 p = uRot * aPos + uOff; vN = uRot * aNrm; vO = aNrm; vec3 c = vec3(p.xy, p.z - uDist); vV = -c;' +
    ' gl_Position = vec4(c.x * uProj.x, c.y * uProj.y, (c.z + uDist) * -0.03, -c.z); }';
  var FS = '#version 300 es\nprecision highp float; in vec3 vN; in vec3 vV; in vec3 vO; uniform vec3 uCol; uniform float uGloss; uniform float uInk; uniform float uId; out vec4 o;' +
    // with an id it paints every side of every piece in a colour of its own, for the lines
    'void main(){ if (uId > 0.0) { vec3 a = abs(vO); float f = a.x > 0.9 ? 0.2 : a.y > 0.9 ? 0.5 : a.z > 0.9 ? 0.8 : 1.0; o = vec4(fract(uId * 0.137), fract(uId * 0.311), f, 1.0); return; }' +
    ' vec3 n = normalize(vN), v = normalize(vV);' +
    ' vec3 l1 = normalize(vec3(-0.45, 0.62, 0.65)), l2 = normalize(vec3(0.8, 0.15, 0.35));' +
    ' float hemi = 0.5 + 0.5 * n.y;' +
    ' vec3 c = uCol * (mix(vec3(0.05, 0.045, 0.04), vec3(0.42, 0.4, 0.37), hemi) + 0.9 * max(dot(n, l1), 0.0) + 0.35 * max(dot(n, l2), 0.0));' +
    ' c += uGloss * pow(max(dot(n, normalize(l1 + v)), 0.0), 48.0) * vec3(0.5, 0.48, 0.45);' +
    ' o = vec4(pow(c, vec3(1.0 / 2.2)), uInk); }';
  // The line drawing: a line wherever two of those colours meet, on paper that hides what is behind
  var LVS = '#version 300 es\nvoid main(){ gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }';
  var LFS = '#version 300 es\nprecision highp float; uniform sampler2D uIds; uniform vec3 uLine; uniform vec3 uPaper; uniform int uMore; uniform int uThick; out vec4 o;' +
    'vec4 at(ivec2 p){ return texelFetch(uIds, clamp(p, ivec2(0), textureSize(uIds, 0) - 1), 0); }' +
    'bool differ(vec4 a, vec4 b){ vec4 d = abs(a - b); return d.x + d.y + d.z + d.w > 0.14; }' +
    'void main(){ float line = 0.0, body = 0.0; ivec2 from = ivec2(gl_FragCoord.xy) * uMore;' +
    ' for (int y = 0; y < uMore; y++) for (int x = 0; x < uMore; x++) { ivec2 p = from + ivec2(x, y); vec4 a = at(p); bool hit = differ(a, at(p + ivec2(1, -1)));' +
    '  for (int n = 1; n <= uThick; n++) hit = hit || differ(a, at(p + ivec2(n, 0))) || differ(a, at(p + ivec2(0, -n)));' +
    '  body += a.a; line += hit ? 1.0 : 0.0; }' +
    ' float all = float(uMore * uMore); line = 0.92 * line / all; body /= all;' +
    ' o = vec4(mix(mix(uPaper, uLine, 0.07), uLine, line), max(line, body)); }';

  function wake() {
    if (gl && gl.isContextLost()) gl = null;
    if (gl || broken) return !!gl;
    buf = document.createElement('canvas');
    gl = buf.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!gl) { broken = true; return false; }
    function program(vs, fs, names) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (k) { var x = gl.createShader(k[0]); gl.shaderSource(x, k[1]); gl.compileShader(x); gl.attachShader(p, x); });
      gl.bindAttribLocation(p, 0, 'aPos'); gl.bindAttribLocation(p, 1, 'aNrm');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      names.forEach(function (n) { U[n] = gl.getUniformLocation(p, n); });
      return p;
    }
    prog = program(VS, FS, ['uRot', 'uOff', 'uProj', 'uDist', 'uCol', 'uGloss', 'uInk', 'uId']);
    lines = program(LVS, LFS, ['uIds', 'uLine', 'uPaper', 'uMore', 'uThick']);
    if (!prog || !lines) { broken = true; gl = null; return false; }
    ids = { frame: gl.createFramebuffer(), color: gl.createTexture(), depth: gl.createRenderbuffer(), w: 0, h: 0 };
    gl.bindTexture(gl.TEXTURE_2D, ids.color);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); });
    noVao = gl.createVertexArray();
    parts.forEach(function (p) {
      p.vao = gl.createVertexArray(); gl.bindVertexArray(p.vao);
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, p.pos, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      var n = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, n); gl.bufferData(gl.ARRAY_BUFFER, p.nrm, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 0, 0);
      var e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.idx, gl.STATIC_DRAW);
    });
    gl.bindVertexArray(null);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  var scrollVel = 0, lastScrollY = window.scrollY;
  function onScroll() {
    var y = window.scrollY;
    var dy = y - lastScrollY;
    lastScrollY = y;
    if (calm.matches || drag || !el || !inView || open || apart) return;
    scrollVel = Math.max(-0.08, Math.min(0.08, scrollVel + dy * 0.00045));
    if (Math.abs(scrollVel) > 0.0001) run();
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  function draw(now) {
    var real = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, real); last = now;
    settle(dt);
    // It turns by itself for a while, slows down and rests, or it would draw for as long as it's on the screen
    if (!idle) spin = 0;
    else if (!drag && !open) {
      spin += real;
      if (spin >= SPIN) idle = false;
      else view = qn(qm(qa([0, 1, 0], dt * 0.18 * Math.min(1, (SPIN - spin) / 2)), view));
    }
    if (!drag && Math.abs(scrollVel) > 0.00005) {
      view = qn(qm(qa([0.85, 0.52, 0], scrollVel * dt * 60), view));
      scrollVel *= Math.pow(0.88, dt * 60);
      if (Math.abs(scrollVel) <= 0.00005) scrollVel = 0;
    }
    if (!turning && queue.length && !apart) start();
    if (turning) step(now);
    var cw = el.clientWidth, ch = el.clientHeight, s = Math.min(devicePixelRatio || 1, 2);
    var w = Math.max(2, Math.round(cw * s)), h = Math.max(2, Math.round(ch * s));
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    if (buf.width !== w || buf.height !== h) { buf.width = w; buf.height = h; }
    var f = 1 / Math.tan(FOV / 2), vt = qm(view, TILT);
    // every piece, `each` says which and how
    var pieces = function (each) {
      gl.useProgram(prog);
      gl.uniform2f(U.uProj, f * h / w, f); gl.uniform1f(U.uDist, DIST);
      parts.forEach(function (p, i) {
        var layer = Math.round(p.at[2]);
        gl.uniform1f(U.uInk, ink[layer + 1]);
        if (each(p, layer, i) === false) return;
        gl.uniformMatrix3fv(U.uRot, false, m3(qm(vt, p.q)));
        gl.uniform3fv(U.uOff, qv(vt, [0, 0, layer * GAP * apart]));
        gl.bindVertexArray(p.vao);
        p.groups.forEach(function (g, j) {
          gl.uniform1f(U.uId, each === asIds ? i * 7 + j + 1 : 0);
          gl.uniform3fv(U.uCol, g[2] ? COLORS[g[2]] : bodyColor);
          gl.uniform1f(U.uGloss, g[2] ? 0.5 : 0.25);
          gl.drawElements(gl.TRIANGLES, g[1], gl.UNSIGNED_SHORT, g[0] * 2);
        });
      });
    };
    var asIds = function () {}, all = function () {};
    var drawn = ink.some(function (v) { return v < 0.995; });
    gl.clearColor(0, 0, 0, 0);
    if (drawn) {
      // twice the size where the screen is coarse, so the lines come out smooth
      var more = w * h * 4 < 7e6 ? 2 : 1;
      if (ids.w !== w * more || ids.h !== h * more) {
        ids.w = w * more; ids.h = h * more;
        gl.bindTexture(gl.TEXTURE_2D, ids.color); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ids.w, ids.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, ids.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ids.w, ids.h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, ids.frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ids.color, 0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ids.depth);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, ids.frame);
      gl.viewport(0, 0, ids.w, ids.h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      pieces(asIds);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(lines); gl.bindVertexArray(noVao);
      gl.uniform3fv(U.uLine, lineColor); gl.uniform3fv(U.uPaper, paperColor);
      gl.uniform1i(U.uIds, 0); gl.uniform1i(U.uMore, more); gl.uniform1i(U.uThick, Math.max(1, Math.round(s * more * 1.05)));
      gl.disable(gl.DEPTH_TEST); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST);
      // the depth of everything first, then the colour of what is in front
      gl.colorMask(false, false, false, false); pieces(all); gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND); pieces(function (_, layer) { return ink[layer + 1] > 0.005; }); gl.disable(gl.BLEND);
    } else {
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      pieces(all);
    }
    gl.bindVertexArray(null);
    paint.clearRect(0, 0, w, h);
    paint.drawImage(buf, 0, 0);
    if (logic.moved) logic.moved([1, 0, -1].map(function (layer) {
      // where its line starts: on the outermost tile of its right side, so it never crosses the cube
      var up = layer * (CUBIE + GAP * apart), side = CUBIE + 0.95;
      var at = function (p) {
        var c = qv(vt, p), z = DIST - c[2];
        return [(c[0] * f * ch / cw / z * 0.5 + 0.5) * cw, (0.5 - c[1] * f / z * 0.5) * ch];
      };
      var a = at([side, CUBIE, up]), b = at([side, -CUBIE, up]);
      return a[0] > b[0] ? a : b;
    }), apart);
  }

  // Goes a step closer to being apart or together. It only comes apart once it's solved
  function settle(dt) {
    var ready = open && !turning && !queue.length;
    var by = function (time) { return calm.matches ? 1 : 1 - Math.exp(-dt / time); };
    apart += ((ready ? 1 : 0) - apart) * by(0.17);
    if (Math.abs((ready ? 1 : 0) - apart) < 0.0015) apart = ready ? 1 : 0;
    for (var i = 0; i < 3; i++) {
      var to = open && (ready || apart) && i !== front + 1 ? 0 : 1;
      ink[i] += (to - ink[i]) * by(0.11);
      if (Math.abs(to - ink[i]) < 0.004) ink[i] = to;
    }
    if (open && !drag && view !== SHOWN) {
      var side = view[0] * SHOWN[0] + view[1] * SHOWN[1] + view[2] * SHOWN[2] + view[3] * SHOWN[3] < 0 ? -1 : 1, k = by(0.2);
      view = qn(view.map(function (v, n) { return v + (side * SHOWN[n] - v) * k; }));
      if (Math.abs(Math.abs(view[0] * SHOWN[0] + view[1] * SHOWN[1] + view[2] * SHOWN[2] + view[3] * SHOWN[3]) - 1) < 1e-7) view = SHOWN;
    }
  }
  function still() {
    return apart === (open ? 1 : 0) && (!open || view === SHOWN) && ink.every(function (v, i) { return v === (open && i !== front + 1 ? 0 : 1); });
  }
  function setOpen(to, atOnce) {
    if (to) { idle = false; scrollVel = 0; solve(Math.max(35, Math.min(125, 1400 / (history.length || 1)))); }
    else idle = !calm.matches;
    open = to;
    if (atOnce) {
      apart = to && !queue.length && !turning ? 1 : 0;
      if (apart) { view = SHOWN; ink = [0, 1, 2].map(function (i) { return i === front + 1 ? 1 : 0; }); }
    }
    if (logic.opened) logic.opened(to);
    run();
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

  // which layer is under the pointer while they float apart: 1, 0, -1 or null
  function layerAt(e) {
    var r = el.getBoundingClientRect(), f = Math.tan(FOV / 2);
    var x = ((e.clientX - r.left) / r.width) * 2 - 1, y = 1 - ((e.clientY - r.top) / r.height) * 2;
    var inv = qc(qm(view, TILT)), o = qv(inv, [0, 0, DIST]), d = qv(inv, [x * f * r.width / r.height, y * f, -1]);
    var best = null, near = 1e9;
    [1, 0, -1].forEach(function (layer) {
      var t0 = -1e9, t1 = 1e9;
      for (var k = 0; k < 3; k++) {
        // a layer is a flat box, three wide and one high
        var c = k === 2 ? layer * (CUBIE + GAP * apart) : 0, half = k === 2 ? 0.95 : CUBIE + 0.95;
        var a = (c - half - o[k]) / d[k], b = (c + half - o[k]) / d[k];
        t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      }
      if (t0 <= t1 && t0 < near) { near = t0; best = layer; }
    });
    return best;
  }
  var under = null;
  function over(layer) {
    if (layer === under) return;
    under = layer;
    if (logic.over) logic.over(layer);
  }

  var on = {
    pointerleave: function () { over(null); },
    pointerdown: function (e) { if (e.button) return; drag = { x: e.clientX, y: e.clientY, moved: 0 }; idle = false; try { el.setPointerCapture(e.pointerId); } catch (x) {} run(); },
    pointermove: function (e) {
      if (!drag) { if (e.pointerType === 'mouse') over(open && apart > 0.7 ? layerAt(e) : null); return; }
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY;
      view = qn(qm(qm(qa([1, 0, 0], dy * 0.01), qa([0, 1, 0], dx * 0.01)), view));
    },
    pointerup: function (e) {
      if (drag && drag.moved < 6) {
        if (open) setOpen(false);
        else { var f = pick(e); if (f) turn(f, e.shiftKey); }
      }
      drag = null; idle = !calm.matches && !open; run();
    },
    // the right button, or a long press, takes it apart and puts it together
    contextmenu: function (e) { e.preventDefault(); drag = null; if (!logic.waiting) setOpen(!open); },
    pointercancel: function () { drag = null; idle = !calm.matches && !open; run(); },
    dblclick: function () { if (history.length >= 4) solve(); else scramble(10); },
    keydown: function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!logic.waiting) setOpen(!open); return; }
      var f = e.key.toUpperCase();
      if (!AX[f]) return;
      e.preventDefault();
      if (open) setOpen(false);
      turn(f, e.shiftKey);
    }
  };

  function tick(now) {
    raf = gl && !gl.isContextLost() ? requestAnimationFrame(tick) : 0;
    if (!raf) return;
    try { draw(now); } catch (x) { broken = true; halt(); }
    if (!idle && !turning && !queue.length && !drag && Math.abs(scrollVel) <= 0.00005 && still()) halt();   // rest when nothing moves
  }
  function reset() { parts.forEach(function (p, i) { p.at = head.cubies[i].at.slice(); p.q = [0, 0, 0, 1]; }); }
  function run() { if (el && inView && !raf && wake()) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function halt() { cancelAnimationFrame(raf); raf = 0; }
  var seen = new IntersectionObserver(function (es) { 
    inView = es[es.length - 1].isIntersecting;
    // out of sight it goes back to being the index
    if (!inView && !open && el && el.isConnected && !logic.waiting) { history.length = 0; queue.length = 0; turning = null; reset(); setOpen(true, true); }
    if (inView) run(); else halt();
  });
  function hold(c) {
    if (el) { for (var k in on) el.removeEventListener(k, on[k]); seen.unobserve(el); }
    el = c;
    if (!c) { halt(); return; }
    for (var k2 in on) c.addEventListener(k2, on[k2]);
    c.tabIndex = 0;
    paint = c.getContext('2d'); seen.observe(c);
    if (wake()) {
      last = performance.now();
      try { draw(last); } catch (x) { gl = null; }   // a busy graphics card can lose it right at the start, the next frame asks again
      if (logic.cubeReady) logic.cubeReady();
    }
    run();
  }
  hold(logic.view.current);
  return {
    update: function () { refreshPalette(); if (logic.view.current !== el) hold(logic.view.current); else if (!raf && el && gl) draw(performance.now()); },
    turn: turn,
    scramble: scramble,
    solve: solve,
    /** apart or together, at once or on the way */
    open: setOpen,
    /** which layer is in colour: 1 is the top one, 0 the middle, -1 the bottom */
    front: function (layer) { if (front !== layer) { front = layer; run(); } },
    stop: function () { window.removeEventListener('scroll', onScroll); halt(); seen.disconnect(); hold(null); }
  };
}
