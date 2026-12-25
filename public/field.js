// Background visuals: one set of fine dots that forms a connected globe, a
// stack of system layers, or a calm wave, depending on the section in view.
// Used by index.html and careers.html:
//   AiotaField.create(THREE, renderer, { still }) -> { render(w, h, { form, dim }) }
(() => {
  'use strict';

  function create(T, renderer, opts) {
    const still = !!opts.still;
    const LIME = 0xd7f75b, CREAM = 0xf2efe6, BG = 0x0d0f12;
    const FORMS = ['globe', 'stack', 'wave'];
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(30, 1, 1, 200);
    cam.position.set(0, 0, 46);
    const V = (x, y, z) => new T.Vector3(x, y, z);

    // ── Dots: three target positions each, blended on the GPU ─────────────
    const SIDE = 30, LAYERS = 4, N = SIDE * SIDE * LAYERS, R = 8.6, GAP = 3.8, PLATE = 10.8;
    const globe = new Float32Array(N * 3), stack = new Float32Array(N * 3), wave = new Float32Array(N * 3), accent = new Float32Array(N);
    const layerY = (k) => (k - (LAYERS - 1) / 2) * GAP;
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
      globe.set([Math.cos(a) * r * R, y * R, Math.sin(a) * r * R], i * 3);
      const k = Math.floor(i / (SIDE * SIDE)), c = i % (SIDE * SIDE), u = c % SIDE, v = Math.floor(c / SIDE);
      stack.set([(u / (SIDE - 1) - 0.5) * (PLATE - 0.8), layerY(k) + 0.08, (v / (SIDE - 1) - 0.5) * (PLATE - 0.8)], i * 3);
      wave.set([((i % 90) / 89 - 0.5) * 62, -6, 14 - Math.floor(i / 90) * 1.15], i * 3);
      // A small square of lit cells on each layer reads as active parts of a system.
      const lit = [[24, 11, 4, 6], [9, 24, 7, 4], [23, 19, 5, 5], [9, 9, 8, 6]][k];
      accent[i] = u >= lit[0] && u < lit[0] + lit[2] && v >= lit[1] && v < lit[1] + lit[3] ? 1 : 0;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(globe, 3));
    geo.setAttribute('aStack', new T.BufferAttribute(stack, 3));
    geo.setAttribute('aWave', new T.BufferAttribute(wave, 3));
    geo.setAttribute('aAccent', new T.BufferAttribute(accent, 1));
    const dots = new T.Points(geo, new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uW: { value: V(1, 0, 0) }, uSpin: { value: 0 }, uYaw: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 }, uDim: { value: 1 } },
      vertexShader: `
        attribute vec3 aStack, aWave; attribute float aAccent;
        uniform vec3 uW; uniform float uSpin, uYaw, uTime, uSize;
        varying float vA, vL;
        vec3 ry(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
        vec3 rx(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); }
        void main() {
          vec3 g = rx(ry(position, uSpin), 0.36);
          vec3 s = rx(ry(aStack, uYaw), 0.52);
          vec3 w = aWave;
          float h = sin(w.x * 0.22 + uTime * 0.6) * 1.1 + sin(w.z * 0.3 + w.x * 0.1 - uTime * 0.45) * 1.0;
          w.y += h;
          vec4 mv = modelViewMatrix * vec4(g * uW.x + s * uW.y + w * uW.z, 1.0);
          gl_Position = projectionMatrix * mv;
          float edge = smoothstep(-1.0, 7.0, g.z);
          float far = smoothstep(-24.0, 8.0, w.z);
          vA = uW.x * mix(0.22, 0.85, edge) + uW.y * mix(0.34, 1.0, aAccent) + uW.z * far * 0.8;
          vL = uW.y * aAccent + uW.z * smoothstep(1.0, 2.0, h);
          gl_PointSize = uSize * (1.0 + uW.y * aAccent * 0.5) * 46.0 / -mv.z;
        }`,
      fragmentShader: `
        uniform float uDim; varying float vA, vL;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.36, d) * vA * uDim;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(vec3(0.949, 0.937, 0.902), vec3(0.843, 0.969, 0.357), clamp(vL, 0.0, 1.0)), a);
        }`,
    }));
    dots.frustumCulled = false;
    dots.renderOrder = 2;
    scene.add(dots);

    // Everything that is not a dot fades with its formation.
    const fades = [];
    const mat = (form, color, opacity, more) => {
      const m = new T.MeshBasicMaterial(Object.assign({ color, transparent: true, opacity, depthWrite: false }, more));
      fades.push({ m, form, opacity });
      return m;
    };
    const lineMat = (form, color, opacity) => {
      const m = new T.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
      fades.push({ m, form, opacity });
      return m;
    };
    const pulses = [];
    const pulse = (parent, form, path, at, speed, size) => {
      const p = new T.Mesh(new T.SphereGeometry(size, 12, 8), mat(form, CREAM, 1));
      p.renderOrder = 4;
      parent.add(p);
      pulses.push({ p, path, at, speed });
    };

    // ── Globe: hidden far side, linked nodes ──────────────────────────────
    const tilt = new T.Group(), spin = new T.Group();
    tilt.rotation.x = 0.36;
    tilt.add(spin);
    scene.add(tilt);
    // Writes depth only, so nothing on the far side shows through.
    const core = new T.Mesh(new T.SphereGeometry(R * 0.985, 48, 32), new T.MeshBasicMaterial({ colorWrite: false }));
    core.renderOrder = 0;
    tilt.add(core);
    const rim = new T.Mesh(new T.SphereGeometry(R * 1.0, 64, 48), new T.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uO: { value: 1 } },
      vertexShader: 'varying float f; void main() { vec3 n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.0); f = pow(1.0 - max(dot(n, normalize(-p.xyz)), 0.0), 3.5); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uO; varying float f; void main() { gl_FragColor = vec4(0.843, 0.969, 0.357, f * 0.32 * uO); }',
    }));
    rim.renderOrder = 1;
    tilt.add(rim);
    const at = (lat, lon) => V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
    const nodes = [[0.62, 0.2], [0.2, 0.95], [-0.35, 0.35], [0.75, 1.75], [-0.1, 2.05], [0.42, 2.85], [-0.55, 2.6], [0.05, 3.7], [0.68, 4.1], [-0.4, 4.45], [0.3, 5.0], [-0.12, 5.75]].map(([a, b]) => at(a, b));
    const dotGeo = new T.SphereGeometry(0.15, 16, 12), ringGeo = new T.RingGeometry(0.27, 0.31, 40);
    nodes.forEach(n => {
      const d = new T.Mesh(dotGeo, mat('globe', LIME, 1));
      d.position.copy(n).multiplyScalar(R * 1.004); d.renderOrder = 3;
      const o = new T.Mesh(ringGeo, mat('globe', LIME, 0.7, { side: T.DoubleSide }));
      o.position.copy(n).multiplyScalar(R * 1.008); o.lookAt(n.clone().multiplyScalar(R * 2)); o.renderOrder = 3;
      spin.add(d, o);
    });
    [[0, 1], [1, 2], [0, 3], [1, 4], [3, 5], [4, 6], [5, 7], [6, 7], [5, 8], [7, 9], [8, 10], [9, 11], [10, 0], [11, 2]].forEach(([a, b], i) => {
      const A = nodes[a], B = nodes[b], ang = A.angleTo(B), pts = [];
      for (let j = 0; j <= 40; j++) {   // great-circle path, lifted in the middle
        const t = j / 40;
        const q = A.clone().multiplyScalar(Math.sin((1 - t) * ang)).addScaledVector(B, Math.sin(t * ang)).divideScalar(Math.sin(ang));
        pts.push(q.multiplyScalar(R * (1.004 + Math.sin(t * Math.PI) * ang * 0.13)));
      }
      const path = new T.CatmullRomCurve3(pts);
      const arc = new T.Mesh(new T.TubeGeometry(path, 60, 0.028, 6), mat('globe', LIME, 0.75));
      arc.renderOrder = 3;
      spin.add(arc);
      pulse(spin, 'globe', path, i * 0.37 % 1, 0.16, 0.1);
    });

    // ── Stack: glass layers joined by data lines ──────────────────────────
    const lean = new T.Group(), yaw = new T.Group();
    lean.rotation.x = 0.52;
    lean.add(yaw);
    scene.add(lean);
    const half = PLATE / 2;
    for (let k = 0; k < LAYERS; k++) {
      const y = layerY(k), topLayer = k === LAYERS - 1;
      const face = new T.Mesh(new T.PlaneGeometry(PLATE, PLATE), mat('stack', topLayer ? 0x1b2016 : 0x14181d, 0.96, { side: T.DoubleSide, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      face.rotation.x = -Math.PI / 2; face.position.y = y; face.renderOrder = -10 + k * 2;
      yaw.add(face);
      const edge = new T.LineLoop(new T.BufferGeometry().setFromPoints([V(-half, y, -half), V(half, y, -half), V(half, y, half), V(-half, y, half)]), lineMat('stack', topLayer ? LIME : CREAM, topLayer ? 1 : 0.4));
      edge.renderOrder = -9 + k * 2;
      yaw.add(edge);
    }
    [[-half, half], [half, half], [half, -half], [-half, -half], [0, half], [half, 0]].forEach(([x, z], i) => {
      const a = V(x, layerY(0), z), b = V(x, layerY(LAYERS - 1), z);
      yaw.add(new T.Line(new T.BufferGeometry().setFromPoints([a, b]), lineMat('stack', LIME, i < 4 ? 0.3 : 0.55)));
      pulse(yaw, 'stack', new T.LineCurve3(a, b), i * 0.29 % 1, 0.2, 0.12);
    });

    const w = V(0, 0, 0);
    let dim = 0, first = true, last = performance.now(), time = 0, drawn = 'globe';

    function render(width, height, state) {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!still) time += dt;
      const form = state.form || drawn;
      drawn = form;
      const ease = first || still ? 1 : 1 - Math.exp(-dt * 4);
      first = false;
      FORMS.forEach((f, i) => { const c = 'xyz'[i]; w[c] += ((f === form ? 1 : 0) - w[c]) * ease; });
      const sum = w.x + w.y + w.z;
      w.multiplyScalar(1 / sum);
      const wide = width > 900;
      dim += ((wide ? state.dim : Math.min(state.dim, 0.42)) - dim) * ease;

      const u = dots.material.uniforms, turn = time * 0.09 + 0.5, sway = Math.PI / 4 + Math.sin(time * 0.25) * 0.12;
      u.uW.value.copy(w);
      u.uTime.value = time; u.uSpin.value = turn; u.uYaw.value = sway; u.uDim.value = dim;
      u.uSize.value = Math.max(2, height / 330) * renderer.getPixelRatio();
      spin.rotation.y = turn; yaw.rotation.y = sway;
      fades.forEach(({ m, form: f, opacity }) => { m.opacity = opacity * dim * Math.max(0, w['xyz'[FORMS.indexOf(f)]] * 2 - 1); });
      rim.material.uniforms.uO.value = dim * w.x;
      tilt.visible = w.x > 0.5; lean.visible = w.y > 0.5;
      pulses.forEach(q => {
        const k = (q.at + time * q.speed) % 1;
        q.path.getPointAt(k, q.p.position);
        q.p.material.opacity *= Math.min(1, Math.sin(k * Math.PI) * 5);
      });

      // Sit in the right half on wide screens so the text keeps a clear left side.
      cam.aspect = width / height;
      cam.position.z = wide ? 46 : 46 * Math.max(1, 0.62 / cam.aspect);
      const shift = wide ? 0.24 * w.x + 0.27 * w.y : 0.2 * (w.x + w.y);
      cam.setViewOffset(width, height, -shift * width, wide ? -height * 0.03 : 0, width, height);
      renderer.render(scene, cam);
    }

    return { render };
  }

  window.AiotaField = { create };
})();
