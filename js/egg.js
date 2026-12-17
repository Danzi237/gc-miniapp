/* ============================================================
   Egg — интерактив «расколоть яйцо» как на globalcommunity.ru
   Модель + праздничная шапка на three.js, трещины по кликам,
   конфетти, звук и открытка с днём рождения.
   ============================================================ */
(function () {
  'use strict';

  var MAX_CRACKS = 12;
  var MODEL_URL = 'assets/egg/egg-face.glb';
  var CRACK_SOUND = 'assets/audio/egg-crack.mp3';
  var APPLAUSE_SOUND = 'assets/audio/applause.mp3';

  /* Палитры — как на сайте */
  var HAT_COLORS = ['#ff3b6b', '#ff9a1f', '#ffd23f', '#2fd47a', '#35b8ff', '#8b5cf6'];
  var RING_COLORS = ['#ffd23f', '#ff3b6b', '#35b8ff', '#2fd47a', '#ffffff', '#8b5cf6', '#ff9a1f', '#ff4fa3'];
  var STAR_COLORS = ['#ffffff', '#fff3a0', '#ffe066', '#ffd1e8', '#c9f2ff'];
  var CRACK_POINTS = [[512, 235.52], [0, 276.48], [256, 286.72], [768, 215.04]];
  var CONFETTI_COLORS = ['#2563eb', '#4f46e5', '#38bdf8', '#ffffff'];

  var stage = null;
  var renderer = null;
  var scene = null;
  var camera = null;
  var clock = null;
  var elapsed = 0;
  var egg = null;
  var eggGroup = null;
  var eggMesh = null;
  var lights = [];
  var strokes = [];
  var rnd = seeded(943639);
  var crackCount = 0;
  var flash = 0;
  var spin = 0;
  var raf = 0;
  var ready = false;
  var broken = false;
  var reduced = false;
  var crackAudio = null;
  var applauseAudio = null;
  var threePromise = null;
  var confettiRaf = 0;

  function seeded(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
    };
  }

  /* ---------- Звук и отклик ---------- */

  function playCrack() {
    try {
      if (!crackAudio) crackAudio = new Audio(CRACK_SOUND);
      crackAudio.volume = 0.25;
      crackAudio.currentTime = 0;
      crackAudio.play().catch(function () { /* noop */ });
    } catch (e) { /* noop */ }
  }

  function playApplause() {
    try {
      if (!applauseAudio) applauseAudio = new Audio(APPLAUSE_SOUND);
      applauseAudio.volume = 0.3;
      applauseAudio.currentTime = 0;
      applauseAudio.play().catch(function () { /* noop */ });
    } catch (e) { /* noop */ }
  }

  function haptic(style) {
    try {
      var tg = window.Telegram && window.Telegram.WebApp;
      if (tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred) {
        tg.HapticFeedback.impactOccurred(style || 'light');
      }
    } catch (e) { /* noop */ }
  }

  /* ---------- Процедурная графика ---------- */

  /* Звёздочка/цветок для текстуры шапки */
  function starPath(ctx, cx, cy, rOuter, rInner, points, rot) {
    ctx.beginPath();
    for (var i = 0; i < points * 2; i += 1) {
      var r = i % 2 === 0 ? rOuter : rInner;
      var a = rot + (i / (points * 2)) * Math.PI * 2;
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /* Трещина: 3 основных луча + ответвления */
  function makeCrack(origin, level) {
    var out = [];
    var baseAngle = rnd() * Math.PI * 2;
    var length = 85 + 75 * level;

    function walk(start, angle, steps, wobble) {
      var pts = [start];
      var x = start[0];
      var y = start[1];
      var a = angle;
      for (var i = 0; i < steps; i += 20) {
        a += (rnd() - 0.5) * wobble + (angle - a) * 0.16;
        x += 20 * Math.cos(a);
        y += 20 * Math.sin(a) * 0.9;
        if (y > 486.4) y = 486.4;
        if (y < 25.6) y = 25.6;
        pts.push([x, y]);
      }
      return pts;
    }

    for (var i = 0; i < 3; i += 1) {
      var main = walk(origin, baseAngle + (i / 3) * Math.PI * 2 + (rnd() - 0.5) * 0.8, length * (0.65 + 0.55 * rnd()), 1);
      out.push(main);
      if (main.length > 4) {
        var idx = 2 + Math.floor(rnd() * (main.length - 3));
        var p0 = main[Math.min(idx, main.length - 2)];
        var p1 = main[Math.min(idx + 1, main.length - 1)];
        var dir = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        var side = rnd() < 0.5 ? -1 : 1;
        out.push(walk(p0, dir + side * (0.55 + 0.45 * rnd()), 35 + 45 * rnd(), 1.15));
      }
    }
    return { strokes: out };
  }

  /* Трещины на текстуре скорлупы */
  function drawShellCracks(ctx, source, list, scale) {
    var w = ctx.canvas.width;
    var h = ctx.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.shadowBlur = 0;
    ctx.drawImage(source, 0, 0, w, h);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(40, 18, 4, 0.55)';
    var passes = [
      { color: 'rgba(64, 34, 8, 0.5)', width: 10, blur: 0 },
      { color: 'rgba(34, 16, 4, 0.95)', width: 4, blur: 0 }
    ];
    for (var i = 0; i < list.length; i += 1) {
      var lines = list[i].strokes;
      for (var j = 0; j < lines.length; j += 1) {
        for (var k = 0; k < 3; k += 1) {
          var off = [-1024, 0, 1024][k];
          for (var p = 0; p < passes.length; p += 1) {
            ctx.beginPath();
            ctx.moveTo(lines[j][0][0] + off, lines[j][0][1]);
            for (var s = 1; s < lines[j].length; s += 1) ctx.lineTo(lines[j][s][0] + off, lines[j][s][1]);
            ctx.strokeStyle = passes[p].color;
            ctx.lineWidth = passes[p].width;
            ctx.shadowBlur = passes[p].blur;
            ctx.stroke();
          }
        }
      }
    }
    ctx.shadowBlur = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* Свечение трещин (аддитивный слой поверх яйца) */
  function drawGlow(ctx, list, progress) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, 1024, 512);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = 'rgba(255, 168, 56, ' + (0.02 + 0.06 * progress) + ')';
    ctx.fillRect(0, 0, 1024, 512);

    if (progress > 0) {
      var radius = 80 + 140 * progress;
      var alpha = 0.2 * progress;
      for (var i = 0; i < CRACK_POINTS.length; i += 1) {
        for (var k = 0; k < 3; k += 1) {
          var off = [-1024, 0, 1024][k];
          var g = ctx.createRadialGradient(CRACK_POINTS[i][0] + off, CRACK_POINTS[i][1], 0, CRACK_POINTS[i][0] + off, CRACK_POINTS[i][1], radius);
          g.addColorStop(0, 'rgba(255, 226, 142, ' + alpha + ')');
          g.addColorStop(0.45, 'rgba(255, 164, 44, ' + (0.45 * alpha) + ')');
          g.addColorStop(1, 'rgba(255, 150, 0, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(CRACK_POINTS[i][0] + off - radius, CRACK_POINTS[i][1] - radius, radius * 2, radius * 2);
        }
      }
    }

    ctx.shadowColor = 'rgba(255, 170, 40, 0.9)';
    var passes = [
      { color: 'rgba(255, 140, 20, 0.3)', width: 9, blur: 12 },
      { color: 'rgba(255, 200, 72, 0.8)', width: 3.4, blur: 3 },
      { color: 'rgba(255, 248, 212, 0.95)', width: 1.4, blur: 0 }
    ];
    for (var a = 0; a < list.length; a += 1) {
      var lines = list[a].strokes;
      for (var b = 0; b < lines.length; b += 1) {
        for (var c = 0; c < 3; c += 1) {
          var shift = [-1024, 0, 1024][c];
          for (var d = 0; d < passes.length; d += 1) {
            ctx.beginPath();
            ctx.moveTo(lines[b][0][0] + shift, lines[b][0][1]);
            for (var e = 1; e < lines[b].length; e += 1) ctx.lineTo(lines[b][e][0] + shift, lines[b][e][1]);
            ctx.strokeStyle = passes[d].color;
            ctx.lineWidth = passes[d].width;
            ctx.shadowBlur = passes[d].blur;
            ctx.stroke();
          }
        }
      }
    }
    ctx.shadowBlur = 0;
  }

  /* ---------- Текстуры шапки ---------- */

  function makeHatTexture() {
    var cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 640;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;

    var stripe = 1024 / 12;
    for (var i = -3; i < 15; i += 1) {
      var color = HAT_COLORS[((i % HAT_COLORS.length) + HAT_COLORS.length) % HAT_COLORS.length];
      var x = i * stripe;
      for (var k = 0; k < 3; k += 1) {
        var off = [-1024, 0, 1024][k];
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + off, 640);
        ctx.lineTo(x + stripe + 1 + off, 640);
        ctx.lineTo(x + stripe + 1 + 352 + off, 0);
        ctx.lineTo(x + 352 + off, 0);
        ctx.closePath();
        ctx.fill();
      }
    }

    var shade = ctx.createLinearGradient(0, 0, 0, 640);
    shade.addColorStop(0, 'rgba(255,255,255,0.22)');
    shade.addColorStop(0.3, 'rgba(255,255,255,0)');
    shade.addColorStop(0.72, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(0,0,0,0.24)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1024, 640);

    var r = seeded(48807);
    ctx.lineJoin = 'round';
    for (var s = 0; s < 24; s += 1) {
      var sx = 1024 * r();
      var sy = 640 * (0.07 + 0.84 * r());
      var sr = 12 + 16 * r();
      var rot = r() * Math.PI * 2;
      for (var q = 0; q < 3; q += 1) {
        starPath(ctx, sx + [-1024, 0, 1024][q], sy, sr, 0.46 * sr, 5, rot);
        ctx.fillStyle = STAR_COLORS[s % STAR_COLORS.length];
        ctx.strokeStyle = 'rgba(46, 16, 74, 0.32)';
        ctx.lineWidth = 2;
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.shadowColor = 'rgba(255, 246, 190, 0.95)';
    for (var g = 0; g < 28; g += 1) {
      var gx = 1024 * r();
      var gy = 640 * (0.05 + 0.9 * r());
      var gr = 5 + 6 * r();
      var grot = r() * Math.PI;
      for (var w = 0; w < 3; w += 1) {
        ctx.shadowBlur = 6;
        ctx.fillStyle = g % 3 === 0 ? '#fffbe0' : '#ffffff';
        starPath(ctx, gx + [-1024, 0, 1024][w], gy, gr, 0.26 * gr, 4, grot);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;

    for (var d = 0; d < 34; d += 1) {
      var dx = 1024 * r();
      var dy = 640 * (0.05 + 0.9 * r());
      var dr = 2.5 + 3 * r();
      for (var e = 0; e < 3; e += 1) {
        ctx.fillStyle = d % 2 === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(255,240,160,0.85)';
        ctx.beginPath();
        ctx.arc(dx + [-1024, 0, 1024][e], dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  function makeRingTexture() {
    var cv = document.createElement('canvas');
    cv.width = 512;
    cv.height = 32;
    var ctx = cv.getContext('2d');
    if (!ctx) return null;

    var seg = cv.width / 16;
    for (var i = 0; i < 16; i += 1) {
      ctx.fillStyle = RING_COLORS[i % RING_COLORS.length];
      ctx.fillRect(i * seg, 0, seg + 1, cv.height);
    }

    var shade = ctx.createLinearGradient(0, 0, 0, cv.height);
    shade.addColorStop(0, 'rgba(40, 10, 60, 0.35)');
    shade.addColorStop(0.3, 'rgba(255, 255, 255, 0.25)');
    shade.addColorStop(0.55, 'rgba(255, 255, 255, 0.05)');
    shade.addColorStop(1, 'rgba(40, 10, 60, 0.4)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, cv.width, cv.height);

    var tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }

  /* ---------- Праздничная шапка ---------- */

  function buildHat() {
    var group = new THREE.Group();
    group.position.set(0, 0.74, 0);
    group.rotation.set(0.08, 0, -0.12);

    var cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.578, 0.9, 64, 1, true),
      new THREE.MeshBasicMaterial({ map: makeHatTexture(), toneMapped: false })
    );
    cone.position.y = 0.45;
    group.add(cone);

    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.578, 0.052, 14, 96),
      new THREE.MeshBasicMaterial({ map: makeRingTexture(), toneMapped: false })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    var ball = new THREE.SphereGeometry(1, 18, 14);
    var solid = function (color) { return new THREE.MeshBasicMaterial({ color: color, toneMapped: false }); };

    var pom = new THREE.Mesh(ball, solid('#ff5aa8'));
    pom.position.set(0, 0.9, 0);
    pom.scale.setScalar(0.085);
    group.add(pom);

    for (var i = 0; i < 6; i += 1) {
      var a = (i / 6) * Math.PI * 2;
      var petal = new THREE.Mesh(ball, solid(i % 2 === 0 ? '#ff4f9a' : '#ff7ab8'));
      petal.position.set(0.082 * Math.cos(a), 0.9 + (i % 2 === 0 ? 0.03 : -0.025), 0.082 * Math.sin(a));
      petal.scale.setScalar(0.062);
      group.add(petal);
    }

    var tip = new THREE.Mesh(ball, solid('#ffd3e8'));
    tip.position.set(-0.028, 0.945, 0.03);
    tip.scale.setScalar(0.026);
    group.add(tip);

    /* Лепестки у основания, мерцают как гирлянда */
    var shape = new THREE.Shape();
    for (var s = 0; s < 10; s += 1) {
      var rr = s % 2 === 0 ? 0.07 : 0.031;
      var ang = (s / 10) * Math.PI * 2 + Math.PI / 2;
      var px = Math.cos(ang) * rr;
      var py = Math.sin(ang) * rr;
      if (s === 0) shape.moveTo(px, py);
      else shape.lineTo(px, py);
    }
    shape.closePath();

    var petalGeo = new THREE.ShapeGeometry(shape);
    var tmp = new THREE.Vector3();
    var forward = new THREE.Vector3(0, 0, 1);
    var pr = seeded(358949);
    var sparkles = [];

    for (var t = 0; t < 8; t += 1) {
      var la = (t / 8) * Math.PI * 2 + 0.5 * pr();
      var ly = 0.9 * (0.18 + 0.44 * pr());
      var lr = 0.578 * (1 - ly / 0.9);
      tmp.set(Math.sin(la), 0.578 / 0.9, Math.cos(la)).normalize();

      var mat = new THREE.MeshBasicMaterial({ color: '#fff6c2', toneMapped: false, side: THREE.DoubleSide });
      var mesh = new THREE.Mesh(petalGeo, mat);
      mesh.position.set(lr * Math.sin(la), ly, lr * Math.cos(la)).addScaledVector(tmp, 0.014);
      mesh.quaternion.setFromUnitVectors(forward, tmp);
      var base = 0.72 + 0.36 * pr();
      mesh.scale.setScalar(base);
      group.add(mesh);
      sparkles.push({ mesh: mesh, material: mat, base: base, phase: pr() * Math.PI * 2, speed: 2.2 + 2.4 * pr() });
    }

    return {
      group: group,
      tick: function (time) {
        for (var i = 0; i < sparkles.length; i += 1) {
          var s = sparkles[i];
          var l = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
          s.material.color.setRGB(0.78 + 0.22 * l, 0.74 + 0.24 * l, 0.46 + 0.4 * l);
          s.mesh.scale.setScalar(s.base * (0.82 + 0.34 * l));
        }
      }
    };
  }

  /* ---------- Сборка яйца из GLB ---------- */

  function buildEgg(gltfScene) {
    var root = gltfScene.clone(true);
    var meshes = [];
    var materials = [];

    root.traverse(function (node) {
      if (!node.isMesh) return;
      meshes.push(node);
      node.material = Array.isArray(node.material)
        ? node.material.map(function (m) { return m.clone(); })
        : node.material.clone();
      var list = Array.isArray(node.material) ? node.material : [node.material];
      for (var i = 0; i < list.length; i += 1) {
        var m = list[i];
        if (m.map) {
          m.map.encoding = THREE.sRGBEncoding;
          m.map.anisotropy = 4;
          m.map.needsUpdate = true;
        }
        m.roughness = 0.55;
        m.metalness = 0;
        m.needsUpdate = true;
        materials.push(m);
      }
    });

    var box = new THREE.Box3().setFromObject(root);
    var size = new THREE.Vector3();
    var center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    var scale = 2.2 / (size.y || 1);
    root.scale.setScalar(scale);
    root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    /* Скорлупа: её текстура становится холстом для трещин */
    var shell = null;
    for (var i = 0; i < materials.length; i += 1) {
      if (materials[i].map) { shell = materials[i]; break; }
    }

    var shellCanvas = null;
    var shellTexture = null;
    var shellSource = null;
    var shellScale = 1;

    if (shell && shell.map && shell.map.image) {
      var img = shell.map.image;
      var iw = img.width || 0;
      var ih = img.height || 0;
      if (iw > 0 && ih > 0) {
        shellCanvas = document.createElement('canvas');
        shellCanvas.width = iw;
        shellCanvas.height = ih;
        var sctx = shellCanvas.getContext('2d');
        if (sctx) sctx.drawImage(img, 0, 0, iw, ih);
        shellTexture = new THREE.CanvasTexture(shellCanvas);
        shellTexture.flipY = false;
        shellTexture.encoding = THREE.sRGBEncoding;
        shellTexture.wrapS = THREE.RepeatWrapping;
        shellTexture.wrapT = THREE.ClampToEdgeWrapping;
        shellTexture.anisotropy = 4;
        shell.map = shellTexture;
        shell.needsUpdate = true;
        shellSource = img;
        shellScale = iw / 1024;
      }
    }

    /* Аддитивный слой свечения поверх скорлупы */
    var glowCanvas = document.createElement('canvas');
    glowCanvas.width = 1024;
    glowCanvas.height = 512;
    var glowTexture = new THREE.CanvasTexture(glowCanvas);
    glowTexture.flipY = false;
    glowTexture.encoding = THREE.sRGBEncoding;
    glowTexture.wrapS = THREE.RepeatWrapping;
    glowTexture.wrapT = THREE.ClampToEdgeWrapping;

    var glowMaterial = new THREE.MeshBasicMaterial({
      map: glowTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      toneMapped: false
    });

    var eggMesh = meshes[0] || null;
    if (eggMesh) {
      var glowMesh = new THREE.Mesh(eggMesh.geometry, glowMaterial);
      glowMesh.position.copy(eggMesh.position);
      glowMesh.quaternion.copy(eggMesh.quaternion);
      glowMesh.scale.copy(eggMesh.scale);
      glowMesh.renderOrder = 2;
      glowMesh.raycast = function () { /* не мешает клику по яйцу */ };
      if (eggMesh.parent) eggMesh.parent.add(glowMesh);
    }

    var hat = buildHat();

    var model = new THREE.Group();
    model.add(root);
    model.add(hat.group);

    return {
      model: model,
      hat: hat,
      eggMesh: eggMesh,
      glowMaterial: glowMaterial,
      glowTexture: glowTexture,
      glowCanvas: glowCanvas,
      shell: shell,
      shellCanvas: shellCanvas,
      shellTexture: shellTexture,
      shellSource: shellSource,
      shellScale: shellScale
    };
  }

  /* ---------- Сцена ---------- */

  function setup(gltfScene) {
    var THREE = window.THREE;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || 320;

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    renderer.setClearColor(0x000000, 0);
    if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
    /* Как на сайте (R3F): ACES сглаживает пересветы, скорлупа не выбелчивается */
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    /* На сайте три >=155: intensity точечных светов в канделах (70/24).
       В r128 legacy-режим они в ~pi раз ярче и выбеливают скорлупу */
    renderer.physicallyCorrectLights = true;

    var canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    stage.appendChild(canvas);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(22, w / h, 0.1, 50);
    camera.position.set(1, 0.86, 1).normalize().multiplyScalar(10);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.HemisphereLight(0xe8f1ff, 0x244a80, 1.4));

    var sun = new THREE.DirectionalLight(0xfff8ec, 2.4);
    sun.position.set(5, 8, 6);
    scene.add(sun);

    var fill = new THREE.PointLight(0x5aa8ff, 70, 20);
    fill.position.set(-5, 1, -4);
    scene.add(fill);

    var fill2 = new THREE.PointLight(0xa1adfb, 24, 18);
    fill2.position.set(3, -2, 5);
    scene.add(fill2);

    egg = buildEgg(gltfScene);
    eggMesh = egg.eggMesh;

    eggGroup = new THREE.Group();
    eggGroup.add(egg.model);
    scene.add(eggGroup);

    /* Тёплый свет из трещин */
    var crackLights = new THREE.Group();
    var specs = [[0.9, 0.5, 1.6, '#ffb428'], [-1, 0.2, -1.4, '#ffb428'], [1.4, -0.3, -0.2, '#ff9d1c']];
    for (var i = 0; i < specs.length; i += 1) {
      var pl = new THREE.PointLight(specs[i][3], 0, 9, 2);
      pl.position.set(specs[i][0], specs[i][1], specs[i][2]);
      crackLights.add(pl);
      lights.push(pl);
    }
    eggGroup.add(crackLights);

    clock = new THREE.Clock();
    ready = true;
    stage.classList.add('egg--ready');

    resize();
    loop();
  }

  function resize() {
    if (!renderer || !stage) return;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || 320;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    /* Как на сайте: fov подстраивается под узкий экран */
    var fov = Math.atan(1.9 / (10 * Math.min(1, w / Math.max(h, 1))));
    camera.fov = THREE.MathUtils.radToDeg(2 * fov);
    camera.updateProjectionMatrix();
  }

  function loop() {
    raf = window.requestAnimationFrame(loop);
    var dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;

    flash = Math.max(0, flash - 3.5 * dt);
    var progress = Math.min(1, crackCount / MAX_CRACKS);
    var t = elapsed;
    var pulse = 0.86 + 0.14 * Math.sin(2.4 * t + 1.3 * Math.sin(0.7 * t));
    var wave = 0.5 + 0.5 * Math.sin(1.9 * t + 0.6);

    egg.hat.tick(t);

    egg.glowMaterial.opacity = progress > 0 ? Math.min(1, (0.45 + 0.55 * progress) * pulse + 0.3 * flash) : 0;
    egg.glowMaterial.color.setRGB(1, 0.84 + 0.12 * wave, 0.56 + 0.26 * wave);

    if (egg.shell && egg.shell.emissive) {
      egg.shell.emissive.setRGB(1, 0.62 + 0.12 * wave, 0.24 + 0.1 * wave);
      egg.shell.emissiveIntensity = progress * (0.13 + 0.06 * pulse) + 0.08 * flash;
    }

    for (var i = 0; i < lights.length; i += 1) {
      lights[i].intensity = progress * (6.5 + 2.5 * pulse) + 4 * flash;
    }

    /* Вращение: докрутка от прогресса + свободное вращение после раскалывания */
    if (!reduced && progress >= 1) {
      spin += 0.14 * dt;
    } else if (spin !== 0) {
      var snap = Math.round(spin / (Math.PI * 2)) * (Math.PI * 2);
      spin = THREE.MathUtils.damp(spin, snap, 4, dt);
      if (Math.abs(spin - snap) < 0.002) spin = 0;
    }

    eggGroup.rotation.y = Math.PI / 4 + progress * (Math.PI * 2.5) + spin;
    eggGroup.rotation.x = 0.06 * Math.sin(progress * Math.PI * 1.6) + (reduced ? 0 : 0.035 * Math.sin(2 * spin));

    renderer.render(scene, camera);
  }

  /* ---------- Трещины ---------- */

  function repaintCracks() {
    if (!egg) return;
    var progress = Math.min(1, crackCount / MAX_CRACKS);

    if (egg.shellCanvas && egg.shellTexture && egg.shellSource) {
      var sctx = egg.shellCanvas.getContext('2d');
      if (sctx) {
        drawShellCracks(sctx, egg.shellSource, strokes, egg.shellScale);
        egg.shellTexture.needsUpdate = true;
      }
    }

    var gctx = egg.glowCanvas.getContext('2d');
    if (gctx) {
      drawGlow(gctx, strokes, progress);
      egg.glowTexture.needsUpdate = true;
    }
  }

  function crackEgg(hit) {
    if (crackCount >= MAX_CRACKS) {
      openCard();
      return;
    }


    playCrack();

    var level = crackCount / MAX_CRACKS;
    strokes.push(makeCrack(CRACK_POINTS[crackCount % CRACK_POINTS.length], level));

    /* Трещина ровно под пальцем, если попали по.mesh */
    if (hit && hit.object === eggMesh && hit.uv) {
      var u = ((hit.uv.x % 1) + 1) % 1;
      var v = Math.min(1, Math.max(0, hit.uv.y));
      strokes.push(makeCrack([1024 * u, 512 * v], level));
    }

    crackCount += 1;
    flash = 1;
    repaintCracks();
    haptic('light');

    if (crackCount >= MAX_CRACKS) {
      broken = true;
      window.setTimeout(openCard, 240);
    }
  }

  function onPointerUp(e) {
    if (!ready || !eggMesh) return;
    var rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    var ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    var ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    var hits = ray.intersectObject(eggMesh, false);
    if (!hits.length) return;
    crackEgg(hits[0]);
  }

  /* ---------- Конфетти ---------- */

  function fireConfetti() {
    if (reduced || !stage) return;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || 320;
    var dpr = Math.min(2, window.devicePixelRatio || 1);

    var cv = document.createElement('canvas');
    cv.className = 'egg__confetti';
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    stage.appendChild(cv);

    var ctx = cv.getContext('2d');
    if (!ctx) { cv.parentNode.removeChild(cv); return; }
    ctx.scale(dpr, dpr);

    var parts = [];
    for (var i = 0; i < 140; i += 1) {
      var angle = -Math.PI / 2 + (Math.random() - 0.5) * (90 * Math.PI / 180);
      var speed = 38 * (0.5 + Math.random() * 0.8);
      parts.push({
        x: w * 0.5,
        y: h * 0.55,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 5,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.4,
        color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
        life: 1
      });
    }

    var last = 0;
    function frame(now) {
      var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      ctx.clearRect(0, 0, w, h);
      var alive = 0;

      for (var i = 0; i < parts.length; i += 1) {
        var p = parts[i];
        p.vy += 55 * dt;
        p.vx *= 0.99;
        p.x += p.vx * dt * 9;
        p.y += p.vy * dt * 9;
        p.rot += p.vrot;
        p.life -= dt * 0.4;
        if (p.life <= 0 || p.y > h + 40) continue;
        alive += 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
        ctx.restore();
      }

      if (alive > 0) {
        confettiRaf = window.requestAnimationFrame(frame);
      } else {
        window.cancelAnimationFrame(confettiRaf);
        if (cv.parentNode) cv.parentNode.removeChild(cv);
      }
    }
    confettiRaf = window.requestAnimationFrame(frame);
  }

  /* ---------- Открытка ---------- */

  function openCard() {
    var modal = document.getElementById('egg-modal');
    if (!modal || modal.classList.contains('modal--open')) return;
    modal.classList.add('modal--open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    playApplause();
    fireConfetti();
    haptic('medium');
  }

  function closeCard() {
    var modal = document.getElementById('egg-modal');
    if (!modal) return;
    modal.classList.remove('modal--open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  /* ---------- Загрузка three.js ---------- */

  function loadScriptOnce(src, done) {
    var existing = document.querySelector('script[data-src="' + src + '"]');
    if (existing) {
      if (existing.getAttribute('data-loaded') === '1') done();
      else existing.addEventListener('load', function () { done(); });
      return;
    }
    var s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.setAttribute('data-src', src);
    s.addEventListener('load', function () { s.setAttribute('data-loaded', '1'); done(); });
    s.addEventListener('error', function () { done(); });
    document.head.appendChild(s);
  }

  function ensureThree(done) {
    if (window.THREE && window.THREE.GLTFLoader) { done(true); return; }
    if (threePromise) { threePromise.push(done); return; }
    threePromise = [done];
    loadScriptOnce('js/vendor/three.min.js', function () {
      if (!window.THREE) {
        var q = threePromise;
        threePromise = null;
        q.forEach(function (cb) { cb(false); });
        return;
      }
      loadScriptOnce('js/vendor/GLTFLoader.js', function () {
        var q = threePromise;
        threePromise = null;
        var ok = !!(window.THREE && window.THREE.GLTFLoader);
        q.forEach(function (cb) { cb(ok); });
      });
    });
  }

  /* ---------- Инициализация ---------- */

  function bootstrap() {
    ensureThree(function (ok) {
      if (!ok || ready) return;
      var loader = new window.THREE.GLTFLoader();
      loader.load(
        MODEL_URL,
        function (gltf) { setup(gltf.scene); },
        undefined,
        function () { /* модель не загрузилась — остаётся фон */ }
      );
    });
  }

  function init() {
    stage = document.getElementById('egg-stage');
    if (!stage) return;

    reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    /* Грузим 3D только когда блок появился на экране */
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i += 1) {
          if (entries[i].isIntersecting) {
            io.disconnect();
            bootstrap();
          }
        }
      }, { rootMargin: '240px' });
      io.observe(stage);
    } else {
      bootstrap();
    }

    stage.addEventListener('pointerup', onPointerUp);

    var crackBtn = document.getElementById('egg-crack');
    if (crackBtn) {
      crackBtn.addEventListener('click', function () {
        if (ready && eggMesh) crackEgg(null);
        else openCard();
      });
    }

    var modal = document.getElementById('egg-modal');
    if (modal) {
      modal.addEventListener('click', function (e) {
        var el = e.target;
        while (el && el !== modal) {
          if (el.hasAttribute && el.hasAttribute('data-egg-close')) { closeCard(); return; }
          el = el.parentNode;
        }
      });
    }

    window.addEventListener('resize', function () {
      if (ready) resize();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeCard();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();