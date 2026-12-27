(() => {
  const canvas = document.getElementById("gl");
  const fallback = document.getElementById("fallback");
  const loader = document.getElementById("loader");
  const bar = document.getElementById("bar");
  const pauseBtn = document.getElementById("pause");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const heroSrc = () => document.getElementById("hero-src").textContent.trim();
  function showFallback() {
    canvas.style.display = "none";
    if (!fallback.getAttribute("src")) fallback.src = heroSrc();
    fallback.hidden = false;
    loader.classList.add("done");
  }

  // ------------------------------------------------------------------ shaders
  const VERT = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FRAG = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_hero;
    uniform vec2 u_res;
    uniform vec2 u_mouse;     // smoothed, -1..1
    uniform vec2 u_pointer;   // smoothed, top-down 0..1
    uniform float u_time;
    uniform float u_energy;   // 0..1, fades effects in after load

    const float IA = 16.0 / 9.0;

    float hash(float n) { return fract(sin(n) * 43758.5453123); }
    float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

    void main() {
      vec2 q = vec2(v_uv.x, 1.0 - v_uv.y);          // top-down screen, 0..1
      float sa = u_res.x / u_res.y;

      // --- parallax: drift the window a little with the pointer -------------
      vec2 qp = q;
      qp += u_mouse * vec2(0.008, 0.005) * u_energy;
      qp = 0.5 + (qp - 0.5) / 1.035;

      // --- cover-fit the 16:9 hero into this viewport ------------------------
      float ratio = sa / IA;
      vec2 k = ratio > 1.0 ? vec2(1.0, 1.0 / ratio) : vec2(ratio, 1.0);
      vec2 iq = 0.5 + (qp - 0.5) * k;                // top-down image coords

      // --- animated water: ripple only in the reflection half ----------------
      float horizon = 0.500;
      float refMask = smoothstep(horizon, horizon + 0.028, iq.y);
      float depth = smoothstep(horizon, 1.0, iq.y);
      vec2 off = vec2(0.0);

      float w1 = sin(iq.y * 112.0 + u_time * 1.9 + sin(iq.x * 16.0 + u_time * 0.7) * 1.25);
      float w2 = sin(iq.x * 58.0 + u_time * 1.35 + sin(iq.y * 43.0 - u_time * 0.9) * 1.4);
      off += vec2(w1, w2) * vec2(0.00165, 0.00225) * refMask * (0.32 + 0.68 * depth) * u_energy;

      // pointer stirs the water nearby
      vec2 mp = vec2((q.x - u_pointer.x) * sa, q.y - u_pointer.y);
      float stir = exp(-dot(mp, mp) * 58.0) * refMask * u_energy;
      off += vec2(sin(iq.y * 175.0 - u_time * 6.5),
                  cos(iq.x * 140.0 + u_time * 5.2)) * 0.0038 * stir;

      // slight chromatic separation, stronger towards the corners
      vec2 ca = (q - 0.5) * vec2(sa, 1.0);
      float caK = dot(ca, ca) * 0.0011 * u_energy;

      vec2 uvR = vec2(iq.x + off.x + caK * (q.x - 0.5), 1.0 - (iq.y + off.y + caK * (q.y - 0.5)));
      vec2 uvG = vec2(iq.x + off.x, 1.0 - (iq.y + off.y));
      vec2 uvB = vec2(iq.x + off.x - caK * (q.x - 0.5), 1.0 - (iq.y + off.y - caK * (q.y - 0.5)));

      vec3 col = vec3(
        texture2D(u_hero, uvR).r,
        texture2D(u_hero, uvG).g,
        texture2D(u_hero, uvB).b
      );

      // --- living eclipse: breathing glow + faint corona shimmer -------------
      vec2 ec = vec2(0.510, 0.164);
      vec2 dp = vec2((iq.x - ec.x) * IA, iq.y - ec.y);
      float d = length(dp);
      float breath = 0.5 + 0.5 * sin(u_time * 0.95);
      float flick = 0.82 + 0.18 * sin(u_time * 2.7 + sin(u_time * 0.63) * 1.5);

      float halo = exp(-pow((d - 0.03) / 0.34, 2.0));
      float ring = exp(-pow((d - 0.142) / 0.017, 2.0));
      vec3 warm = vec3(1.0, 0.16, 0.075);
      vec3 ember = vec3(1.0, 0.58, 0.32);
      col += warm * halo * (0.035 + 0.030 * breath) * u_energy;
      col += ember * ring * (0.055 + 0.045 * breath) * flick * u_energy;

      // your reflection is alive too
      float rd = length(vec2(dp.x, iq.y - (0.92 - 0.10)));
      col += warm * exp(-rd * rd * 16.0) * (0.018 + 0.014 * breath) * refMask * u_energy;

      // --- drifting embers (procedural, additive) -----------------------------
      vec3 spark = vec3(0.0);
      for (int i = 0; i < 26; i++) {
        float fi = float(i);
        float speed = mix(0.020, 0.052, hash(fi * 1.73));
        float life = fract(u_time * speed + hash(fi * 3.17));
        float px = hash(fi * 7.31) * 1.12 - 0.06
                 + 0.03 * sin(u_time * 0.55 + fi * 2.1)
                 + 0.05 * (life - 0.5) * (hash(fi * 9.7) - 0.5);
        float py = 0.99 - life * 0.86;
        float fade = smoothstep(0.0, 0.14, life) * smoothstep(1.0, 0.78, life);
        float sz = mix(0.0016, 0.0042, hash(fi * 5.77));
        vec2 sd = vec2((q.x - px) * sa, q.y - py);
        float g = exp(-dot(sd, sd) / (sz * sz));
        float core = exp(-dot(sd, sd) / (sz * sz * 0.16));
        float tw = 0.55 + 0.45 * sin(u_time * (1.2 + 2.2 * hash(fi * 2.9)) + fi * 5.1);
        spark += (vec3(1.0, 0.20, 0.07) * g * 0.30 + vec3(1.0, 0.68, 0.38) * core * 0.75)
               * fade * tw * (0.35 + 0.65 * hash(fi * 8.3));
      }
      col += spark * (0.75 + 0.25 * u_energy) * u_energy;

      // --- finishing: mild S-curve, vignette, fine grain, red bias ------------
      col = max(col, vec3(0.0));
      col = pow(col, vec3(1.035));
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.12);

      vec2 vd = (q - 0.5) * vec2(sa * 0.62, 1.0);
      float vig = smoothstep(0.92, 0.32, length(vd));
      col *= mix(0.62, 1.0, vig);

      float gr = hash2(gl_FragCoord.xy + floor(u_time * 24.0) * 7.0) - 0.5;
      col += gr * 0.016 * (0.4 + 0.6 * (1.0 - dot(col, vec3(0.333))));

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // ------------------------------------------------------------------ WebGL
  let gl = null;
  try {
    gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "high-performance" })
      || canvas.getContext("experimental-webgl");
  } catch (_) { gl = null; }

  if (!gl) { showFallback(); return; }

  const img = new Image();
  img.decoding = "async";
  img.onload = boot;
  img.onerror = () => showFallback();
  img.src = heroSrc();

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || "shader compile failed");
    }
    return sh;
  }

  function boot() {
    let prog;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(prog) || "link failed");
      }
    } catch (err) {
      console.error("[blood-eclipse]", err);
      showFallback();
      return;
    }

    gl.useProgram(prog);

    // fullscreen triangle
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    // texture
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);

    const U = {
      hero: gl.getUniformLocation(prog, "u_hero"),
      res: gl.getUniformLocation(prog, "u_res"),
      mouse: gl.getUniformLocation(prog, "u_mouse"),
      pointer: gl.getUniformLocation(prog, "u_pointer"),
      time: gl.getUniformLocation(prog, "u_time"),
      energy: gl.getUniformLocation(prog, "u_energy"),
    };
    gl.uniform1i(U.hero, 0);

    // ---------------------------------------------------------------- state
    const state = {
      mx: 0, my: 0, tx: 0, ty: 0,             // parallax (-1..1)
      px: 0.5, py: 0.82, tpx: 0.5, tpy: 0.82, // pointer top-down (water)
      paused: false,
      visible: true,
      time: 0,
      last: performance.now(),
      reveal: 0,
      dpr: 1,
      w: 0, h: 0,
    };

    if (reduceMotion) state.paused = true;
    pauseBtn.setAttribute("aria-pressed", state.paused ? "true" : "false");
    pauseBtn.textContent = state.paused ? "PLAY MOTION" : "PAUSE MOTION";

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (w === state.w && h === state.h) return;
      state.w = w; state.h = h; state.dpr = dpr;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    resize();
    window.addEventListener("resize", resize, { passive: true });

    function setPointer(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      state.tx = Math.max(-1, Math.min(1, nx * 2 - 1));
      state.ty = Math.max(-1, Math.min(1, ny * 2 - 1));
      state.tpx = Math.max(0, Math.min(1, nx));
      state.tpy = Math.max(0, Math.min(1, ny));
    }
    window.addEventListener("pointermove", (e) => setPointer(e.clientX, e.clientY), { passive: true });
    window.addEventListener("pointerleave", () => { state.tx = 0; state.ty = 0; }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches[0]) setPointer(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    pauseBtn.addEventListener("click", () => {
      state.paused = !state.paused;
      pauseBtn.setAttribute("aria-pressed", state.paused ? "true" : "false");
      pauseBtn.textContent = state.paused ? "PLAY MOTION" : "PAUSE MOTION";
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Space" && e.target === document.body) {
        e.preventDefault();
        pauseBtn.click();
      }
    });

    document.addEventListener("visibilitychange", () => {
      state.visible = !document.hidden;
      state.last = performance.now();
    });

    function frame(now) {
      const dt = Math.min(0.05, (now - state.last) / 1000 || 0.016);
      state.last = now;

      if (!state.paused) state.time += dt;
      const k = 1 - Math.exp(-dt * 3.2);
      state.mx += (state.tx - state.mx) * k;
      state.my += (state.ty - state.my) * k;
      state.px += (state.tpx - state.px) * (1 - Math.exp(-dt * 4.5));
      state.py += (state.tpy - state.py) * (1 - Math.exp(-dt * 4.5));

      state.reveal = Math.min(1, state.reveal + dt * 0.9);
      const energy = state.reveal * state.reveal * (3 - 2 * state.reveal);

      if (state.visible) {
        resize();
        gl.useProgram(prog);
        gl.uniform2f(U.res, state.w, state.h);
        gl.uniform2f(U.mouse, state.mx, state.my);
        gl.uniform2f(U.pointer, state.px, state.py);
        gl.uniform1f(U.time, state.time);
        gl.uniform1f(U.energy, energy);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      requestAnimationFrame(frame);
    }

    // first frame, then unveil
    resize();
    gl.useProgram(prog);
    gl.clearColor(0.012, 0.002, 0.004, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.res, state.w, state.h);
    gl.uniform2f(U.mouse, 0, 0);
    gl.uniform2f(U.pointer, 0.5, 0.82);
    gl.uniform1f(U.time, 0);
    gl.uniform1f(U.energy, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    requestAnimationFrame((t) => { state.last = t; frame(t); });

    // unveil
    bar.style.transform = "scaleX(1)";
    requestAnimationFrame(() => {
      document.body.classList.add("ready");
      setTimeout(() => loader.classList.add("done"), 620);
    });
  }
})();
