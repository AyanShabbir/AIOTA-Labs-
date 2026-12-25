// Hero scene: five US landmarks on a map of the country, wired together.
// All geometry and textures are generated here, so nothing else is downloaded.
// Used by index.html: AiotaHero.create(THREE, renderer, { still }) -> { render(frame) }
(() => {
  'use strict';

  function create(T, renderer, opts) {
    const still = !!opts.still;
    const LIME = '#d7f75b';
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(24, 1, 1, 200);
    const C = (hex) => new T.Color(hex).convertSRGBToLinear();
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const TAU = Math.PI * 2;
    let seed = 7;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    // ── Light ────────────────────────────────────────────────────────────
    const env = new T.Scene();
    env.add(new T.Mesh(new T.SphereGeometry(40, 24, 16), new T.MeshBasicMaterial({ color: C('#1b2230'), side: T.BackSide })));
    const panel = (w, h, x, y, z, hex, k) => {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(hex).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    panel(26, 12, -16, 20, 14, '#fff1dc', 5);
    panel(12, 26, 24, 8, 4, '#9db8ff', 2.4);
    panel(30, 8, 0, 10, -26, '#d7f75b', 0.9);
    panel(10, 30, -26, 4, 4, '#ffd9ae', 2.2);
    panel(16, 10, 6, 6, 30, '#c9d6ff', 1.6);
    panel(40, 40, 0, -24, 0, '#0a0c0f', 1);
    const pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(env, 0.03).texture;
    pmrem.dispose();

    const key = new T.DirectionalLight(C('#ffe3bf'), 1.55);
    key.position.set(-11, 17, 13);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -13, right: 13, top: 12, bottom: -10, near: 2, far: 50 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    scene.add(key);
    const rim = new T.DirectionalLight(C('#7f9dff'), 0.9);
    rim.position.set(12, 8, -12);
    scene.add(rim);

    // ── Textures and materials ───────────────────────────────────────────
    const canvas = (w, h, draw) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw(c.getContext('2d'), w, h);
      const t = new T.CanvasTexture(c);
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
    const grain = canvas(256, 256, (g, w, h) => {
      g.fillStyle = '#909090'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const v = 90 + rnd() * 110 | 0;
        g.fillStyle = `rgba(${v},${v},${v},0.35)`;
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
      }
    });
    const patina = canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#7fb09a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) {   // streaks run downward, like weathered copper
        g.fillStyle = ['rgba(70,112,98,0.16)', 'rgba(164,205,186,0.16)', 'rgba(58,84,72,0.12)'][i % 3];
        g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 7, 30 + rnd() * 150);
      }
    });
    patina.encoding = T.sRGBEncoding;
    const std = (hex, roughness, metalness, more) => new T.MeshStandardMaterial(Object.assign({ color: C(hex), roughness, metalness, envMapIntensity: 1 }, more));
    const M = {
      marble: std('#b8b2a4', 0.7, 0, { bumpMap: grain, bumpScale: 0.004 }),
      granite: std('#a3957d', 0.85, 0, { bumpMap: grain, bumpScale: 0.01 }),
      concrete: std('#8d8f8e', 0.9, 0, { bumpMap: grain, bumpScale: 0.01 }),
      orange: std('#c8412b', 0.48, 0.15),
      steel: std('#e4e8ec', 0.3, 1, { flatShading: true, envMapIntensity: 1.7 }),
      white: std('#d6d5cf', 0.42, 0.1),
      copper: std('#ffffff', 0.62, 0.25, { map: patina, side: T.DoubleSide }),
      dark: std('#22262c', 0.5, 0.4),
      road: std('#2b2d30', 0.85, 0),
      glass: std('#1b2630', 0.12, 0.6, { emissive: C('#ffb45e'), emissiveIntensity: 0.4 }),
      gold: std('#ffc24a', 0.25, 1, { emissive: C('#ff9a2e'), emissiveIntensity: 0.9 }),
      lamp: new T.MeshBasicMaterial({ color: C('#ffd79a') }),
      red: new T.MeshBasicMaterial({ color: C('#ff4a3a') }),
      lime: new T.MeshBasicMaterial({ color: C(LIME), toneMapped: false }),
    };

    // ── Building blocks ──────────────────────────────────────────────────
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    // y is the underside of the block throughout.
    const box = (p, mat, w, h, d, x = 0, y = 0, z = 0) => add(p, new T.BoxGeometry(w, h, d), mat, x, y + h / 2, z);
    const cyl = (p, mat, rt, rb, h, x = 0, y = 0, z = 0, seg = 40) => add(p, new T.CylinderGeometry(rt, rb, h, seg), mat, x, y + h / 2, z);
    const lathe = (p, mat, pts, x = 0, y = 0, z = 0, seg = 64) => add(p, new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), seg), mat, x, y, z);
    const dummy = new T.Object3D();
    const many = (p, geo, mat, list) => {   // list of [x, y, z, rotY, sx, sy, sz]
      const m = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((q, i) => {
        dummy.position.set(q[0], q[1], q[2]);
        dummy.rotation.set(0, q[3] || 0, 0);
        dummy.scale.set(q[4] || 1, q[5] || 1, q[6] || 1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      });
      m.castShadow = m.receiveShadow = true;
      p.add(m);
      return m;
    };
    const beam = (p, mat, a, b, r, seg = 8) => {
      const d = b.clone().sub(a);
      const m = add(p, new T.CylinderGeometry(r, r, d.length(), seg), mat);
      m.position.copy(a).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
      return m;
    };
    const mix = (keys, t) => {   // piecewise-smooth lookup in [[t, value], ...]
      for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
        const [t0, a] = keys[i - 1], [t1, b] = keys[i], k = (t - t0) / (t1 - t0);
        return a + (b - a) * k * k * (3 - 2 * k);
      }
      return keys[keys.length - 1][1];
    };
    // Grid surface from f(u, v) -> Vector3, closed around u.
    const surface = (p, mat, nu, nv, f) => {
      const pos = [], uv = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = f(i / nu, j / nv);
        pos.push(q.x, q.y, q.z); uv.push(i / nu * 2, j / nv * 2);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return add(p, g, mat);
    };
    const taper = (p, mat, pts, radii, fold = 0, nu = 40, nv = 40) => {
      const curve = new T.CatmullRomCurve3(pts), fr = curve.computeFrenetFrames(nv, false);
      return surface(p, mat, nu, nv, (u, v) => {
        const j = Math.round(v * nv), a = -u * TAU;
        const r = mix(radii, v) * (1 + fold * (1 - v) * Math.sin(a * 9 + v * 5));
        return curve.getPointAt(v).addScaledVector(fr.normals[j], Math.cos(a) * r).addScaledVector(fr.binormals[j], Math.sin(a) * r);
      });
    };
    const frustum = (p, mat, wb, wt, h, y) => {   // square, tapering
      const g = new T.CylinderGeometry(wt * Math.SQRT1_2, wb * Math.SQRT1_2, h, 4).toNonIndexed();
      g.rotateY(Math.PI / 4); g.computeVertexNormals();
      return add(p, g, mat, 0, y + h / 2, 0);
    };
    const pediment = (p, mat, w, h, d, x, y, z) => {
      const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]);
      add(p, new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), mat, x, y, z);
    };
    const ring = (n, r, y) => Array.from({ length: n }, (_, i) => [Math.sin(i / n * TAU) * r, y, Math.cos(i / n * TAU) * r, i / n * TAU]);
    const span = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));

    const marks = [];
    const landmark = (x, z, scale, delay, build) => {
      const g = new T.Group();
      g.position.set(x, 0, z);
      g.scale.setScalar(scale);
      build(g);
      scene.add(g);
      marks.push({ g, scale, delay });
    };

    // ── Map ──────────────────────────────────────────────────────────────
    const us = [-124.7,48.4,-123,48.3,-122.8,49,-95.2,49,-94.6,48.7,-93,48.6,-91.4,48.1,-89.6,48,-92,46.7,-90.4,46.6,-88.4,47.3,-87.5,46.5,-84.8,46.5,-84.7,45.8,-87,45.7,-88,44.6,-87.5,43.5,-87.8,42.3,-87.3,41.6,-86.5,42.2,-86.3,43.6,-85.5,45,-84.7,45.7,-83.4,45.2,-83.4,44,-82.5,43.9,-82.5,43,-83.2,42,-81.5,41.6,-79,42.7,-79,43.3,-76.5,43.5,-76.2,44.1,-75,45,-71.5,45,-70.3,46.2,-69.2,47.4,-68,47.3,-67.8,45.7,-67,44.8,-70,43.8,-70.7,42.7,-70,41.7,-71.2,41.5,-73.9,40.7,-74.1,39.6,-75.3,38.5,-76,37,-75.6,35.3,-77.8,34,-79.3,33.1,-81.2,31.7,-81.3,30,-80.1,27,-80.3,25.3,-81.2,25.2,-82.7,27.7,-82.8,29.1,-84.2,30,-85.4,29.7,-88,30.3,-89.3,30.2,-89.4,29.1,-91.5,29.5,-94,29.7,-97.2,27.8,-97.2,25.9,-99.2,26.5,-100.6,28.7,-102.4,29.8,-103.2,29,-104.6,29.7,-106.5,31.8,-108.2,31.7,-108.2,31.3,-111,31.3,-114.8,32.5,-117.1,32.5,-118.4,33.9,-120.6,34.5,-121.9,36.6,-122.5,37.8,-123.8,39.3,-124.3,40.4,-124.1,43,-123.9,46.2];
    const mapX = (lon) => (lon + 96) * 0.33, mapZ = (lat) => (38 - lat) * 0.42;
    const outline = [];
    for (let i = 0; i < us.length; i += 2) outline.push(new T.Vector2(mapX(us[i]), -mapZ(us[i + 1])));
    const X0 = -10, Z0 = -6, SPAN = 20;   // area the ground texture covers
    const ground = canvas(2048, 2048, (g, w) => {
      const k = w / SPAN, px = (lon) => (mapX(lon) - X0) * k, py = (lat) => (mapZ(lat) - Z0) * k;
      g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
      g.fillStyle = 'rgba(215,247,91,0.30)';
      for (let x = 0; x < w; x += 22) for (let y = 0; y < w; y += 22) g.fillRect(x, y, 3, 3);
      // Night lights: clusters where the big metros are.
      [[-122.4,37.7,9],[-118.2,34,12],[-117.1,32.9,5],[-122.3,47.5,7],[-122.6,45.5,5],[-112,33.4,7],[-115.1,36.2,5],[-111.9,40.7,5],[-104.9,39.7,7],[-96.8,32.8,10],[-95.4,29.8,10],[-97.7,30.3,6],[-98.5,29.5,5],[-90.2,38.6,6],[-94.6,39.1,5],[-93.2,45,7],[-87.8,41.8,12],[-83.1,42.4,8],[-84.4,33.8,9],[-86.8,36.2,5],[-80.8,35.2,6],[-81.4,28.5,7],[-80.3,26,8],[-77,38.9,9],[-75.2,40,9],[-74.1,40.8,13],[-71.2,42.3,8],[-81.7,41.4,6],[-80,40.4,5],[-90.1,30,5],[-86.2,39.8,5],[-83,40,5]].forEach(([lon, lat, n]) => {
        const x = px(lon), y = py(lat), r = n * 5;
        const h = g.createRadialGradient(x, y, 0, x, y, r);
        h.addColorStop(0, 'rgba(255,196,110,0.75)'); h.addColorStop(1, 'rgba(255,170,80,0)');
        g.fillStyle = h; g.fillRect(x - r, y - r, r * 2, r * 2);
        for (let i = 0; i < n * 14; i++) {
          const a = rnd() * TAU, d = Math.pow(rnd(), 1.6) * r * 1.7;
          g.fillStyle = `rgba(255,${190 + rnd() * 50 | 0},140,${0.35 + rnd() * 0.6})`;
          g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 2.4, 2.4);
        }
      });
      for (let i = 0; i < 2600; i++) {   // small towns, denser in the east
        const x = Math.pow(rnd(), 0.6) * w;
        g.fillStyle = `rgba(255,205,150,${rnd() * 0.5})`;
        g.fillRect(x, rnd() * w, 2, 2);
      }
    });
    ground.encoding = T.sRGBEncoding;
    ground.wrapS = ground.wrapT = T.ClampToEdgeWrapping;
    // Extruded caps use shape x,y as uv, so fold them into the texture square.
    ground.repeat.set(1 / SPAN, 1 / SPAN);
    ground.offset.set(-X0 / SPAN, 1 + Z0 / SPAN);
    const slab = new T.ExtrudeGeometry(new T.Shape(outline), { depth: 0.42, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
    slab.rotateX(-Math.PI / 2);
    const mapMesh = add(scene, slab, [
      std('#1a1f25', 0.5, 0.45, { emissive: new T.Color(1, 1, 1), emissiveMap: ground, emissiveIntensity: 0.9 }),
      std('#2a3138', 0.35, 0.8),
    ], 0, -0.52, 0);
    const edge = new T.CatmullRomCurve3(outline.map(p => V(p.x, -0.03, -p.y)), true, 'catmullrom', 0.02);
    const edgeMesh = new T.Mesh(new T.TubeGeometry(edge, 900, 0.022, 6, true), M.lime);
    scene.add(edgeMesh);

    // ── Golden Gate Bridge ───────────────────────────────────────────────
    landmark(-5.9, 1.7, 0.5, 0.5, (g) => {
      const TX = 4.3, END = 8.2, DECK = 2.3, TOP = 9.4, HALF = 0.62;
      [-TX, TX].forEach(tx => {
        box(g, M.concrete, 1.5, 0.55, 2.5, tx, 0, 0);
        const tiers = [[0.55, 3.6, 0.66], [3.6, 5.6, 0.58], [5.6, 7.4, 0.5], [7.4, TOP, 0.42]];
        [-HALF, HALF].forEach(z => tiers.forEach(([y0, y1, w]) => {
          box(g, M.orange, w, y1 - y0, w * 0.72, tx, y0, z);
          box(g, M.orange, w * 0.55, y1 - y0, w * 0.92, tx, y0, z);      // fluted corners
          box(g, M.orange, w * 1.12, 0.09, w * 1.02, tx, y1 - 0.09, z);
        }));
        [[3.6, 0.42, 0.5], [5.6, 0.4, 0.42], [7.4, 0.36, 0.36], [TOP - 0.3, 0.34, 0.32]].forEach(([y, h, d]) => {
          box(g, M.orange, d, h, HALF * 2, tx, y - h / 2, 0);
          box(g, M.orange, d * 0.6, h * 1.5, HALF * 2, tx, y - h * 0.75, 0);
        });
        [[0.6, 2.05]].forEach(([y0, y1]) => {   // cross bracing under the deck
          beam(g, M.orange, V(tx, y0, -HALF), V(tx, y1, HALF), 0.07);
          beam(g, M.orange, V(tx, y0, HALF), V(tx, y1, -HALF), 0.07);
        });
        add(g, new T.SphereGeometry(0.09, 12, 8), M.red, tx, TOP + 0.16, 0);
      });
      box(g, M.orange, END * 2, 0.07, 1.3, 0, DECK, 0);
      box(g, M.road, END * 2, 0.03, 0.96, 0, DECK + 0.07, 0);
      const web = [], posts = [], lamps = [];
      [-0.6, 0.6].forEach(z => {
        box(g, M.orange, END * 2, 0.06, 0.06, 0, DECK - 0.42, z);
        box(g, M.orange, END * 2, 0.03, 0.03, 0, DECK + 0.2, z);
        for (let x = -END; x < END - 0.1; x += 0.41) {
          posts.push([x, DECK - 0.18, z]);
          beamAt(web, x, x + 0.41, z, DECK - 0.4, DECK);
        }
        for (let x = -END + 0.4; x < END; x += 0.82) lamps.push([x, DECK + 0.42, z * 0.82]);
      });
      function beamAt(list, x0, x1, z, y0, y1) { list.push([x0, x1, z, y0, y1]); }
      many(g, new T.BoxGeometry(0.035, 0.44, 0.035), M.orange, posts);
      const diag = new T.InstancedMesh(new T.BoxGeometry(1, 0.035, 0.035), M.orange, web.length);
      web.forEach(([x0, x1, z, y0, y1], i) => {
        dummy.position.set((x0 + x1) / 2, (y0 + y1) / 2, z);
        dummy.rotation.set(0, 0, Math.atan2(y1 - y0, x1 - x0) * (i % 2 ? 1 : -1));
        dummy.scale.set(Math.hypot(x1 - x0, y1 - y0), 1, 1);
        dummy.updateMatrix(); diag.setMatrixAt(i, dummy.matrix);
      });
      diag.castShadow = true; g.add(diag);
      many(g, new T.SphereGeometry(0.045, 8, 6), M.lamp, lamps).castShadow = false;
      const sag = (x) => {
        const a = Math.abs(x);
        if (a <= TX) return DECK + 0.45 + (TOP - DECK - 0.45) * (a / TX) * (a / TX);
        const k = (a - TX) / (END - TX);
        return TOP + (DECK + 0.1 - TOP) * k - 0.75 * Math.sin(k * Math.PI);
      };
      const hang = [];
      [-HALF, HALF].forEach(z => {
        [[-END, -TX], [-TX, TX], [TX, END]].forEach(([a, b]) => {
          add(g, new T.TubeGeometry(new T.CatmullRomCurve3(span(a, b, 25).map(x => V(x, sag(x), z))), 60, 0.055, 8), M.orange);
        });
        for (let x = -END + 0.3; x < END; x += 0.27) {
          const h = sag(x) - DECK;
          if (h > 0.15 && Math.abs(Math.abs(x) - TX) > 0.25) hang.push([x, DECK + h / 2, z, 0, 1, h, 1]);
        }
      });
      many(g, new T.CylinderGeometry(0.012, 0.012, 1, 5), M.orange, hang);
      [-END, END].forEach(x => box(g, M.concrete, 0.7, DECK + 0.05, 1.6, x, 0, 0));
    });

    // ── Space Needle ─────────────────────────────────────────────────────
    landmark(-6.9, -2.7, 0.5, 0.8, (g) => {
      cyl(g, M.concrete, 2.1, 2.2, 0.18, 0, 0, 0, 64);
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3 + 0.3;
        [-0.13, 0.13].forEach(o => {
          const at = (r, y) => V(Math.sin(a) * r + Math.cos(a) * o, y, Math.cos(a) * r - Math.sin(a) * o);
          taper(g, M.white, [at(1.75, 0.1), at(1.05, 2.6), at(0.58, 5.4), at(0.5, 7.4), at(0.78, 9.4), at(1.25, 10.7)], [[0, 0.15], [0.6, 0.1], [1, 0.1]], 0, 12, 50);
        });
        [1.6, 3, 4.4, 5.8, 7.2, 8.6].forEach(y => {
          const r = mix([[0, 1.75], [2.6, 1.05], [5.4, 0.58], [7.4, 0.5], [9.4, 0.78], [10.7, 1.25]], y);
          beam(g, M.white, V(0, y, 0), V(Math.sin(a) * r, y, Math.cos(a) * r), 0.045);
        });
      }
      cyl(g, M.dark, 0.26, 0.3, 10.6, 0, 0.1, 0, 6);
      many(g, new T.BoxGeometry(0.05, 10.2, 0.05), M.white, ring(6, 0.3, 5.3));
      lathe(g, M.white, [[0, 2.7], [1.35, 2.75], [1.4, 2.85], [1.4, 2.95], [0, 3]]);
      lathe(g, M.glass, [[1.22, 2.98], [1.22, 3.2]]); cyl(g, M.white, 1.1, 1.36, 0.1, 0, 3.2);
      // Saucer: soffit, glazed restaurant, halo, observation deck, roof.
      lathe(g, M.white, [[0.3, 10.2], [0.9, 10.45], [1.9, 10.85], [2.05, 10.95], [2.05, 11.02], [1.7, 11.04]]);
      lathe(g, M.glass, [[1.72, 11.02], [1.95, 11.42]]);
      many(g, new T.BoxGeometry(0.03, 0.42, 0.05), M.white, ring(48, 1.85, 11.22));
      lathe(g, M.white, [[1.6, 11.42], [2.75, 11.44], [2.82, 11.5], [2.75, 11.56], [1.6, 11.6]], 0, 0, 0, 96);
      many(g, new T.BoxGeometry(0.03, 0.05, 0.62), M.white, ring(48, 2.4, 11.4));
      lathe(g, M.glass, [[1.62, 11.58], [1.5, 11.92]]);
      many(g, new T.BoxGeometry(0.025, 0.3, 0.025), M.white, ring(40, 2.25, 11.72));
      add(g, new T.TorusGeometry(2.25, 0.02, 6, 80), M.white, 0, 11.88, 0).rotation.x = Math.PI / 2;
      lathe(g, M.white, [[1.95, 11.92], [1.98, 11.98], [1.3, 12.2], [0.6, 12.42], [0.5, 12.8], [0.3, 12.86], [0, 12.88]]);
      lathe(g, M.white, [[0.24, 12.8], [0.13, 13.4], [0.07, 14.2], [0.025, 15.4], [0, 15.42]], 0, 0, 0, 16);
      add(g, new T.SphereGeometry(0.09, 12, 8), M.red, 0, 15.48, 0);
    });

    // ── Gateway Arch: weighted catenary with a tapering triangular section
    landmark(0.35, -1.7, 1, 1.1, (g) => {
      const H = 5.5, W = 2.65, K = 3.0022, N = 140, pos = [], idx = [];
      const at = (s) => V(s * W, H * (1 - (Math.cosh(K * s) - 1) / (Math.cosh(K) - 1)), 0);
      let s = -1;
      const samples = [];
      for (let i = 0; i <= 4000; i++) samples.push(at(-1 + i / 2000));
      const len = [0];
      for (let i = 1; i <= 4000; i++) len.push(len[i - 1] + samples[i].distanceTo(samples[i - 1]));
      for (let i = 0, j = 0; i <= N; i++) {
        while (j < 4000 && len[j] < len[4000] * i / N) j++;
        s = -1 + j / 2000;
        const c = at(s), t = at(Math.min(1, s + 0.001)).sub(at(Math.max(-1, s - 0.001))).normalize();
        const n = V(-t.y, t.x, 0);   // outward
        const e = 0.17 + 0.3 * (1 - c.y / H);   // side length
        [[e * 0.29, e / 2], [e * 0.29, -e / 2], [-e * 0.58, 0]].forEach(([o, z]) => pos.push(c.x + n.x * o, c.y + n.y * o, z));
      }
      for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) {
        const a = i * 3 + k, b = i * 3 + (k + 1) % 3, c = a + 3, d = b + 3;
        idx.push(a, b, c, b, d, c);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = add(g, geo, M.steel); m.material.side = T.DoubleSide;
      [-W, W].forEach(x => box(g, M.concrete, 0.8, 0.08, 0.8, x, 0, 0));
    });

    // ── US Capitol ───────────────────────────────────────────────────────
    landmark(4.7, 1.75, 0.46, 1.4, (g) => {
      const colGeo = (r, h) => new T.CylinderGeometry(r * 0.86, r, h, 14);
      const win = [];
      const block = (x, w, d, zc, h) => {
        box(g, M.marble, w + 0.12, 0.42, d + 0.12, x, 0.3, zc);           // rusticated base
        box(g, M.marble, w, h - 0.42, d, x, 0.72, zc);
        box(g, M.marble, w + 0.16, 0.1, d + 0.16, x, 0.3 + h, zc);        // cornice
        box(g, M.marble, w + 0.02, 0.14, d + 0.02, x, 0.4 + h, zc);       // parapet
        const n = Math.round(w / 0.36), f = zc + d / 2 + 0.005;
        span(x - w / 2 + 0.2, x + w / 2 - 0.2, n).forEach(wx => win.push([wx, 0.5, f, 0, 0.8, 0.6, 1], [wx, 1.05, f], [wx, 1.55, f, 0, 1, 0.7, 1]));
        const ns = Math.round(d / 0.4);
        span(zc - d / 2 + 0.25, zc + d / 2 - 0.25, ns).forEach(wz => win.push([x + w / 2 + 0.005, 1.05, wz, Math.PI / 2], [x + w / 2 + 0.005, 1.55, wz, Math.PI / 2, 1, 0.7, 1]));
      };
      const portico = (x, w, z, n, h, peak) => {
        box(g, M.marble, w + 0.1, 0.42, 0.62, x, 0.3, z);
        many(g, colGeo(0.062, h - 0.56), M.marble, span(x - w / 2 + 0.09, x + w / 2 - 0.09, n).map(cx => [cx, 0.72 + (h - 0.56) / 2, z + 0.2]));
        box(g, M.marble, w + 0.1, 0.18, 0.62, x, 0.16 + h, z);
        if (peak) pediment(g, M.marble, w + 0.2, peak, 0.66, x, 0.34 + h, z - 0.33);
      };
      box(g, M.granite, 13.4, 0.3, 5.2, 0, 0, 0);
      block(-5, 3, 3.6, 0, 1.6); block(5, 3, 3.6, 0, 1.6);
      block(-2.85, 1.5, 2, -0.1, 1.45); block(2.85, 1.5, 2, -0.1, 1.45);
      block(0, 4.4, 3.2, 0, 1.7);
      portico(-5, 2.3, 2.1, 9, 1.6, 0.42); portico(5, 2.3, 2.1, 9, 1.6, 0.42);
      portico(-2.85, 1.4, 1.1, 7, 1.45, 0); portico(2.85, 1.4, 1.1, 7, 1.45, 0);
      portico(0, 3.9, 1.9, 13, 1.7, 0); portico(0, 1.9, 2.3, 8, 1.7, 0.46);
      [[0, 1.9, 2.6], [-5, 2, 2.4], [5, 2, 2.4]].forEach(([x, w, z]) => {
        for (let i = 0; i < 9; i++) box(g, M.granite, w, 0.08, 0.13 * (9 - i), x, i * 0.08, z + 0.13 * (9 - i) / 2);
      });
      many(g, new T.BoxGeometry(0.13, 0.3, 0.02), M.glass, win);
      // Dome
      box(g, M.marble, 3.3, 0.4, 3, 0, 2, 0);
      lathe(g, M.marble, [[0, 2.4], [1.72, 2.4], [1.72, 2.62], [1.62, 2.66], [1.62, 2.86], [0, 2.86]]);
      cyl(g, M.marble, 1.2, 1.2, 1.25, 0, 2.86);
      many(g, new T.BoxGeometry(0.13, 0.62, 0.03), M.glass, ring(36, 1.2, 3.42));
      many(g, colGeo(0.052, 1.1), M.marble, ring(36, 1.5, 3.41));
      lathe(g, M.marble, [[1.1, 3.96], [1.6, 3.96], [1.6, 4.08], [1.7, 4.12], [1.7, 4.2], [1.55, 4.22], [1.55, 4.36], [1.5, 4.36], [1.5, 4.24], [1.2, 4.24]]);
      cyl(g, M.marble, 1.2, 1.24, 0.82, 0, 4.24);
      many(g, new T.BoxGeometry(0.12, 0.42, 0.03), M.glass, ring(36, 1.225, 4.62));
      many(g, new T.BoxGeometry(0.06, 0.78, 0.07), M.marble, ring(36, 1.24, 4.63).map(q => { const a = q[3] + TAU / 72; return [Math.sin(a) * 1.24, q[1], Math.cos(a) * 1.24, a]; }));
      lathe(g, M.marble, [[1.2, 5.02], [1.34, 5.04], [1.38, 5.12], [1.28, 5.16], [1.26, 5.3], [1.2, 5.32]]);
      const shell = (k) => [Math.cos(k * 1.32) * 1.2, 5.3 + Math.sin(k * 1.32) * 1.62];
      lathe(g, M.marble, span(0, 1, 28).map(shell));
      for (let i = 0; i < 36; i++) {
        const a = i / 36 * TAU;
        const pts = span(0, 0.97, 9).map(k => { const [r, y] = shell(k); return V(Math.sin(a) * (r + 0.008), y, Math.cos(a) * (r + 0.008)); });
        add(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 18, 0.022, 5), M.marble);
      }
      many(g, new T.SphereGeometry(0.04, 8, 6), M.glass, [...ring(18, shell(0.3)[0] + 0.005, shell(0.3)[1]), ...ring(18, shell(0.55)[0] + 0.005, shell(0.55)[1])]);
      lathe(g, M.marble, [[0, 6.84], [0.44, 6.84], [0.46, 6.9], [0.4, 6.94], [0, 6.94]]);
      cyl(g, M.glass, 0.2, 0.2, 0.46, 0, 6.94);
      many(g, colGeo(0.03, 0.46), M.marble, ring(12, 0.31, 7.17));
      lathe(g, M.marble, [[0, 7.4], [0.38, 7.4], [0.38, 7.47], [0.28, 7.52], [0.2, 7.66], [0.12, 7.76], [0.12, 7.86], [0, 7.86]]);
      lathe(g, M.dark, [[0.1, 7.86], [0.13, 7.95], [0.08, 8.15], [0.1, 8.28], [0.05, 8.36], [0.065, 8.43], [0, 8.52]], 0, 0, 0, 16);
    });

    // ── Statue of Liberty ────────────────────────────────────────────────
    landmark(9.1, -0.9, 0.68, 1.7, (g) => {
      lathe(g, M.dark, [[0, -0.8], [2.1, -0.75], [2.35, -0.3], [2.3, -0.05], [0, 0]], 0, 0, 0, 48);
      const star = new T.Shape();
      for (let i = 0; i < 22; i++) {
        const a = i / 22 * TAU, r = i % 2 ? 1.55 : 2.1;
        star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
      }
      const fort = new T.ExtrudeGeometry(star, { depth: 0.42, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
      fort.rotateX(-Math.PI / 2);
      add(g, fort, M.granite);
      frustum(g, M.granite, 2.3, 2.15, 0.35, 0.44);
      frustum(g, M.granite, 1.95, 1.75, 0.9, 0.79);
      frustum(g, M.granite, 1.95, 1.95, 0.1, 1.69);
      frustum(g, M.granite, 1.6, 1.5, 1.25, 1.79);
      for (let f = 0; f < 4; f++) {   // loggia on each face
        const face = new T.Group(); face.rotation.y = f * Math.PI / 2; g.add(face);
        box(face, M.dark, 0.95, 0.72, 0.04, 0, 2.05, 0.765);
        many(face, new T.CylinderGeometry(0.045, 0.05, 0.72, 12), M.granite, span(-0.42, 0.42, 4).map(x => [x, 2.41, 0.8]));
        box(face, M.granite, 1.08, 0.08, 0.14, 0, 2.77, 0.78);
        [-0.5, 0, 0.5].forEach(x => box(face, M.dark, 0.13, 0.26, 0.03, x, 1.1, 0.915));
      }
      frustum(g, M.granite, 1.72, 1.8, 0.14, 3.04);
      frustum(g, M.granite, 1.55, 1.5, 0.3, 3.18);
      frustum(g, M.granite, 1.62, 1.62, 0.08, 3.48);

      const s = new T.Group(); s.position.y = 3.56; g.add(s);
      const RX = [[0, 0.74], [0.08, 0.7], [0.35, 0.64], [0.58, 0.58], [0.72, 0.53], [0.86, 0.6], [0.93, 0.46], [1, 0.17]];
      const RZ = [[0, 0.66], [0.08, 0.62], [0.35, 0.55], [0.58, 0.48], [0.72, 0.44], [0.86, 0.4], [0.93, 0.31], [1, 0.16]];
      const crease = (x) => 1 - Math.pow(Math.abs(Math.sin(x)), 0.6) * 2;   // soft ridge, sharp valley
      const lean = (v) => 0.05 * Math.sin(v * Math.PI);
      surface(s, M.copper, 260, 160, (u, v) => {   // stola: long vertical folds
        const a = -u * TAU, amp = mix([[0, 0.085], [0.4, 0.06], [0.7, 0.03], [0.9, 0.012], [1, 0]], v);
        const knee = 0.1 * Math.exp(-Math.pow((a + TAU * 0.68), 2) * 5 - Math.pow((v - 0.36) * 5, 2));
        const k = 1 + amp * (-crease(a * 8 + Math.sin(v * 4) * 0.7) + 0.4 * Math.sin(a * 21 + v * 6)) + knee;
        return V(Math.cos(a) * mix(RX, v) * k + lean(v), v * 3.15, Math.sin(a) * mix(RZ, v) * k);
      });
      surface(s, M.copper, 260, 110, (u, w) => {   // palla: draped across, hem falling to one side
        const a = -u * TAU, hem = 0.42 - 0.13 * Math.cos(a) + 0.012 * Math.sin(a * 16);
        const v = hem + (0.93 - hem) * w;
        const sweep = Math.sin(v * 34 + Math.cos(a) * 5.2 + Math.sin(a) * 1.2);
        const k = 1.075 + 0.035 * sweep * (1 - w * 0.6) + 0.02 * crease(a * 7 + v * 7) * (1 - w) - 0.05 * w;
        return V(Math.cos(a) * mix(RX, v) * k + lean(v), v * 3.15, Math.sin(a) * mix(RZ, v) * k);
      });
      // Raised right arm: loose sleeve, then bare forearm and torch.
      taper(s, M.copper, [V(-0.36, 2.62, 0), V(-0.56, 2.98, 0.02), V(-0.68, 3.4, 0.04), V(-0.72, 3.66, 0.04)], [[0, 0.27], [0.5, 0.23], [0.85, 0.2], [1, 0.12]], 0.12, 60, 40);
      taper(s, M.copper, [V(-0.68, 3.4, 0.04), V(-0.75, 3.95, 0.05), V(-0.78, 4.4, 0.06)], [[0, 0.125], [0.35, 0.115], [1, 0.075]], 0, 24, 20);
      const hand = add(s, new T.SphereGeometry(0.105, 20, 14), M.copper, -0.785, 4.46, 0.07); hand.scale.set(0.9, 1.15, 1);
      lathe(s, M.copper, [[0, 4.2], [0.045, 4.22], [0.05, 4.5], [0.09, 4.75], [0.12, 4.78], [0.24, 4.84], [0.25, 4.9], [0.25, 5], [0.235, 5], [0.235, 4.92], [0.1, 4.92], [0.12, 5.02], [0, 5.02]], -0.785, 0, 0.07, 32);
      surface(s, M.gold, 40, 30, (u, v) => {
        const a = -u * TAU + v * 2.4, r = mix([[0, 0.09], [0.3, 0.155], [0.7, 0.09], [1, 0.002]], v) * (1 + 0.14 * Math.sin(a * 5 + v * 5));
        return V(-0.785 + Math.cos(a) * r + 0.03 * v, 5 + v * 0.52, 0.07 + Math.sin(a) * r);
      });
      // Left arm cradling the tablet.
      taper(s, M.copper, [V(0.44, 2.62, 0), V(0.66, 2.25, 0.08), V(0.7, 1.92, 0.26), V(0.56, 1.86, 0.52)], [[0, 0.24], [0.5, 0.21], [0.8, 0.17], [1, 0.09]], 0.1, 60, 40);
      const tablet = new T.Group(); tablet.position.set(0.66, 2.22, 0.5); tablet.rotation.set(-0.14, 0.32, -0.14); s.add(tablet);
      box(tablet, M.copper, 0.5, 0.84, 0.09, 0, -0.42, 0);
      box(tablet, M.copper, 0.42, 0.76, 0.02, 0, -0.38, 0.05);
      // Head, hair, diadem and seven rays.
      cyl(s, M.copper, 0.135, 0.17, 0.32, 0, 3.05, 0, 24);
      surface(s, M.copper, 60, 40, (u, v) => {
        const a = -u * TAU, t = v * Math.PI, y = -Math.cos(t);
        const jaw = y < 0 ? 1 + y * 0.2 : 1, f = Math.max(0, Math.sin(a));
        const nose = 0.05 * Math.exp(-Math.pow((a + TAU * 0.75) * 9, 2) - Math.pow((y + 0.08) * 5, 2));
        const eyes = -0.02 * f * Math.exp(-Math.pow((Math.abs(a + TAU * 0.75) - 0.4) * 6, 2) - Math.pow((y - 0.12) * 8, 2));
        const r = Math.sin(t) * jaw;
        return V(Math.cos(a) * r * 0.215, 3.53 + y * 0.29, Math.sin(a) * (r * 0.235 + eyes) + nose * (Math.sin(a) > 0 ? 1 : 0) + 0.02);
      });
      surface(s, M.copper, 90, 30, (u, v) => {   // waved hair, open around the face
        const a = Math.PI * (0.2 - 1.4 * u), t = Math.PI * (0.3 + 0.7 * v), w = 1 + 0.035 * Math.sin(t * 22 + a * 3);
        return V(Math.cos(a) * Math.sin(t) * 0.25 * w, 3.56 - Math.cos(t) * 0.3 * w, Math.sin(a) * Math.sin(t) * 0.27 * w - 0.02);
      });
      add(s, new T.SphereGeometry(0.13, 20, 14), M.copper, 0, 3.45, -0.27);
      lathe(s, M.copper, [[0.235, 3.64], [0.27, 3.66], [0.285, 3.78], [0.26, 3.8], [0.235, 3.8]], 0, 0, 0.01, 48);
      many(s, new T.BoxGeometry(0.034, 0.06, 0.02), M.glass, span(-1.1, 1.1, 11).map(a => [Math.sin(a) * 0.278, 3.725, Math.cos(a) * 0.278 + 0.01, a]));
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.07 + 0.86 * i / 6), d = V(Math.cos(a), Math.sin(a) * 0.95, 0.12).normalize();
        const ray = add(s, new T.ConeGeometry(0.034, 0.56, 4), M.copper);
        ray.position.set(0, 3.7, 0.02).addScaledVector(d, 0.5);
        ray.quaternion.setFromUnitVectors(V(0, 1, 0), d);
      }
    });

    // Warm floodlights at the foot of each landmark.
    [[-6, 0.8, 4.2, 9], [-6.2, 1, -0.6, 7], [4.7, 0.8, 4.4, 8], [8.6, 2, 1.8, 8], [0.4, 0.6, 0.6, 6]].forEach(([x, y, z, d]) => {
      const l = new T.PointLight(C('#ffbf78'), 0.6, d, 1.6);
      l.position.set(x, y, z);
      scene.add(l);
    });

    // ── Links ────────────────────────────────────────────────────────────
    const glowMap = canvas(128, 128, (g) => {
      const h = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      h.addColorStop(0, 'rgba(255,255,255,1)'); h.addColorStop(0.18, 'rgba(235,255,170,0.75)');
      h.addColorStop(0.5, 'rgba(200,240,90,0.16)'); h.addColorStop(1, 'rgba(180,230,60,0)');
      g.fillStyle = h; g.fillRect(0, 0, 128, 128);
    });
    const halo = (p, size, opacity) => {
      const h = new T.Sprite(new T.SpriteMaterial({ map: glowMap, color: C('#ffffff'), opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
      h.position.copy(p); h.scale.setScalar(size); links.add(h);
      return h;
    };
    const links = new T.Group();
    scene.add(links);
    const wire = (o) => new T.MeshBasicMaterial({ color: C(LIME), transparent: true, opacity: o, depthWrite: false, toneMapped: false });
    const top = {
      gate: V(-3.75, 4.8, 1.7), needle: V(-6.9, 7.75, -2.7), arch: V(0.35, 5.62, -1.7),
      dome: V(4.7, 3.92, 1.75), torch: V(8.57, 6.2, -0.85),
    };
    const foot = { gate: V(-3.75, 0, 1.7), needle: V(-6.9, 0, -2.7), arch: V(0.35, 0, -1.7), dome: V(4.7, 0, 1.75), torch: V(7.3, 0, -0.9) };
    const paths = [];
    [['needle', 'arch', 1.5], ['gate', 'arch', 1.3], ['arch', 'dome', 1], ['arch', 'torch', 1.7], ['gate', 'dome', 1.6], ['dome', 'torch', 0.8]].forEach(([a, b, lift]) => {
      const A = top[a], B = top[b], mid = A.clone().add(B).multiplyScalar(0.5);
      mid.y = Math.max(A.y, B.y) + lift;
      const arc = new T.QuadraticBezierCurve3(A, mid, B);
      links.add(new T.Mesh(new T.TubeGeometry(arc, 80, 0.016, 6), wire(0.75)));
      links.add(new T.Mesh(new T.TubeGeometry(arc, 80, 0.055, 6), wire(0.09)));
      paths.push(arc);

      const P = foot[a], Q = foot[b], dx = Q.x - P.x, dz = Q.z - P.z, diag = Math.min(Math.abs(dx), Math.abs(dz));
      const run = (Math.abs(dx) - diag) / 2 * Math.sign(dx), rise = (Math.abs(dz) - diag) / 2 * Math.sign(dz);
      const pts = [P, V(P.x + run, 0, P.z + rise), V(Q.x - run, 0, Q.z - rise), Q];
      const trace = new T.CurvePath();
      for (let i = 0; i < 3; i++) if (pts[i].distanceTo(pts[i + 1]) > 0.01) {
        const seg = new T.LineCurve3(pts[i], pts[i + 1]);
        trace.add(seg);
        links.add(new T.Mesh(new T.TubeGeometry(seg, 1, 0.022, 6), wire(0.8)));
      }
      paths.push(trace);
    });
    Object.values(top).forEach(p => halo(p, 0.75, 0.9));
    const packets = [];
    paths.forEach((path, i) => { for (let j = 0; j < 2; j++) packets.push({ path, at: j / 2 + i * 0.137, h: halo(V(0, 0, 0), 0.42, 1) }); });

    // ── Frame ────────────────────────────────────────────────────────────
    const start = performance.now();
    let settled = false;
    const target = V(0.1, 2.5, 0);

    // area: { left, right, cy } in CSS px, the box the scene is fitted to.
    function render(w, h, area) {
      const sec = still ? 99 : (performance.now() - start) / 1000;
      if (!settled) {
        settled = true;
        marks.forEach(m => {
          const k = Math.min(1, Math.max(0, (sec - m.delay) / 1.1));
          if (k < 1) settled = false;
          m.g.visible = k > 0;
          m.g.scale.set(m.scale, Math.max(0.001, m.scale * (1 - Math.pow(1 - k, 4))), m.scale);
        });
        renderer.shadowMap.needsUpdate = true;
        links.visible = settled;
      }
      if (links.visible) packets.forEach(p => {
        const u = ((still ? 0 : sec * 0.13) + p.at) % 1;
        p.path.getPointAt(u, p.h.position);
        p.h.material.opacity = Math.min(1, Math.sin(u * Math.PI) * 4);
      });

      // Distance that makes the 20.8 unit wide scene fill the area exactly.
      const wide = area.right - area.left;
      const dist = 20.8 * h / (wide * 2 * Math.tan(cam.fov * Math.PI / 360));
      const yaw = still ? 0 : Math.sin(sec * 0.22) * 0.1, pitch = 0.4;
      cam.aspect = w / h;
      cam.far = dist + 60;
      cam.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(target);
      cam.setViewOffset(w, h, w / 2 - (area.left + area.right) / 2, h / 2 - area.cy, w, h);

      const tm = renderer.toneMapping, oe = renderer.outputEncoding, ex = renderer.toneMappingExposure;
      renderer.toneMapping = T.ACESFilmicToneMapping;
      renderer.outputEncoding = T.sRGBEncoding;
      renderer.toneMappingExposure = 1.05;
      renderer.render(scene, cam);
      renderer.toneMapping = tm; renderer.outputEncoding = oe; renderer.toneMappingExposure = ex;
    }

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;   // nothing moves once built
    return { render };
  }

  window.AiotaHero = { create };
})();
