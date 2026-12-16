/* Snowfall — падающий снег как на globalcommunity.ru (canvas поверх контента) */
(function () {
  'use strict';

  var canvas = null;
  var ctx = null;
  var raf = 0;
  var running = false;
  var reduced = false;

  var MAX_PILE = 9;        // maxPileHeight
  var ACC_SPEED = 1;       // accumulationSpeed
  var SCRAPE = 1;          // scrapeParticleIntensity

  var width = 1, height = 1, dpr = 1;
  var last = 0;
  var piles = [];   // карточки, на которых скапливается снег
  var rects = [];
  var flakes = [];
  var sparks = [];
  var color = {};
  var pointer = null;
  var observer = null;
  var pending = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function isDark() {
    return document.documentElement.getAttribute('data-scheme') !== 'light';
  }

  function applyColors() {
    if (isDark()) {
      color.flake = 'rgb(255,255,255)';
      color.pile = 'rgba(255,255,255,0.95)';
      color.sparkA = 'rgba(255,255,255,0.98)';
      color.sparkB = 'rgba(224,235,248,0.92)';
      color.sparkC = 'rgba(190,211,235,0.9)';
    } else {
      color.flake = 'rgb(96,124,158)';
      color.pile = 'rgba(206,222,241,0.95)';
      color.sparkA = 'rgba(226,238,251,0.98)';
      color.sparkB = 'rgba(183,204,229,0.95)';
      color.sparkC = 'rgba(151,179,211,0.95)';
    }
  }

  function newFlake(seedAnywhere) {
    return {
      x: rand(-20, width + 20),
      y: seedAnywhere ? rand(-0.2 * height, height) : rand(-60, -8),
      r: rand(0.8, 2.4),
      vy: rand(14, 40),
      sway: rand(8, 26),
      phase: rand(0, Math.PI * 2),
      speed: rand(0.3, 1),
      alpha: rand(0.35, 0.85)
    };
  }

  function resize() {
    if (!canvas) return;
    width = Math.max(1, canvas.clientWidth || window.innerWidth);
    height = Math.max(1, canvas.clientHeight || window.innerHeight);
    dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    var w = Math.max(1, Math.round(width * dpr));
    var h = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var count = Math.round(Math.min(140, Math.max(32, (width * height) / 12000)));
    while (flakes.length < count) flakes.push(newFlake(true));
    if (flakes.length > count) flakes.length = count;
    for (var i = 0; i < flakes.length; i++) {
      if (flakes[i].x < -20 || flakes[i].x > width + 20) flakes[i].x = rand(-20, width + 20);
    }
  }

  function collectPiles() {
    var seen = new Map();
    for (var i = 0; i < piles.length; i++) seen.set(piles[i].el, piles[i]);
    var nodes = document.querySelectorAll('main .season-card, main .note-card, main .principle, main .season-row, main .social-row, main .acc-item, main .article__figure, main .article__gallery, main [data-snow]');
    var next = [];
    for (var j = 0; j < nodes.length; j++) {
      var el = nodes[j];
      var prev = seen.get(el);
      if (prev) { next.push(prev); continue; }
      var radius = parseFloat(window.getComputedStyle(el).borderTopLeftRadius) || 0;
      next.push({ el: el, inset: Math.min(radius, 16), width: 0, heights: new Float32Array(0) });
    }
    piles = next;
  }

  function grow(pile, x, amount) {
    if (ACC_SPEED <= 0 || !pile.heights.length) return;
    var col = Math.floor(x / 3);
    var add = amount * ACC_SPEED;
    for (var t = col - 1; t <= col + 1; t++) {
      if (t < 0 || t >= pile.heights.length) continue;
      var k = t === col ? 1 : 0.45;
      pile.heights[t] = Math.min(MAX_PILE, pile.heights[t] + add * k);
    }
  }

  function syncRects() {
    width = Math.max(1, canvas.clientWidth || width);
    height = Math.max(1, canvas.clientHeight || height);
    var rect = canvas.getBoundingClientRect();
    rects = [];
    for (var i = 0; i < piles.length; i++) {
      var el = piles[i].el;
      var box = el.getBoundingClientRect();
      var item = {
        left: box.left - rect.left,
        right: box.right - rect.left,
        top: box.top - rect.top,
        bottom: box.bottom - rect.top,
        width: box.width
      };
      var cols = Math.max(1, Math.ceil(box.width / 3));
      if (piles[i].heights.length !== cols) {
        var old = piles[i].heights;
        var next = new Float32Array(cols);
        if (old.length > 0) {
          for (var c = 0; c < cols; c++) {
            var pos = clamp(((c + 0.5) / cols) * old.length - 0.5, 0, old.length - 1);
            var lo = Math.floor(pos);
            var hi = Math.min(lo + 1, old.length - 1);
            var mix = pos - lo;
            next[c] = old[lo] * (1 - mix) + old[hi] * mix;
          }
        }
        piles[i].heights = next;
      }
      piles[i].width = box.width;
      rects.push(item);
    }
  }

  function edgeFade(a, b, c) {
    var m = Math.min(a - b, c - a);
    if (m === 0) return 0.25;
    if (m === 1) return 0.7;
    return 1;
  }

  function scrape(px, py, radius, vx, vy) {
    var moved = 0, cx = 0, cy = 0, weight = 0;
    for (var i = 0; i < piles.length; i++) {
      var pile = piles[i];
      var r = rects[i];
      if (!r || !pile.heights.length) continue;
      if (px < r.left - radius - 4 || px > r.right + radius + 4) continue;
      if (py < r.top - MAX_PILE - 12 || py > r.top + 10) continue;

      var from = Math.max(0, Math.floor((px - radius - pile.left) / 3));
      var to = Math.min(pile.heights.length - 1, Math.ceil((px + radius - pile.left) / 3));
      for (var c = from; c <= to; c++) {
        var falloff = 1 - Math.abs(pile.left + 3 * c + 1.5 - px) / radius;
        if (falloff <= 0) continue;
        var h = pile.heights[c];
        if (h <= 0) continue;
        var left = h * (1 - Math.min(1, 1.6 * falloff));
        var kept = left < 0.18 ? 0 : left;
        var moved2 = h - kept;
        if (moved2 <= 0) continue;
        pile.heights[c] = kept;
        var x = pile.left + 3 * c + 1.5;
        var y = pile.top - 0.7 * h;
        moved += moved2;
        cx += x * moved2;
        cy += y * moved2;
        weight += moved2;
      }
    }
    if (moved > 0) spawnSparks(cx / moved, cy / moved, weight, vx, vy);
  }

  function spawnSparks(x, y, amount, vx, vy) {
    if (SCRAPE <= 0 || amount <= 0.2) return;
    var count = Math.min(16, Math.ceil(0.65 * amount * SCRAPE));
    var len = Math.hypot(vx, vy);
    var dx = len > 0.5 ? vx / len : 0;
    var dy = len > 0.5 ? vy / len : 0;
    for (var i = 0; i < count; i++) {
      if (sparks.length >= 220) sparks.shift();
      var angle = rand(-Math.PI, Math.PI);
      var speed = rand(28, 105) * (0.65 + 0.035 * Math.min(amount, 10));
      var life = rand(0.28, 0.68);
      sparks.push({
        x: x + rand(-5, 5),
        y: y + rand(-3, 3),
        vx: Math.cos(angle) * speed + dx * rand(12, 42),
        vy: Math.sin(angle) * speed - rand(18, 68) - dy * rand(8, 20),
        size: rand(1.7, 3.8) * (0.8 + 0.12 * amount),
        rotation: rand(0, Math.PI * 2),
        spin: rand(-8, 8),
        life: life,
        maxLife: life
      });
    }
  }

  function drawSpark(s) {
    var size = s.size;
    var alpha = clamp(s.life / s.maxLife, 0, 1);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rotation);
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size, -0.42 * size);
    ctx.lineTo(0, 0.16 * size);
    ctx.lineTo(-size, -0.42 * size);
    ctx.closePath();
    ctx.fillStyle = color.sparkA;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-size, -0.42 * size);
    ctx.lineTo(0, 0.16 * size);
    ctx.lineTo(0, 1.12 * size);
    ctx.lineTo(-size, 0.52 * size);
    ctx.closePath();
    ctx.fillStyle = color.sparkB;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 0.16 * size);
    ctx.lineTo(size, -0.42 * size);
    ctx.lineTo(size, 0.52 * size);
    ctx.lineTo(0, 1.12 * size);
    ctx.closePath();
    ctx.fillStyle = color.sparkC;
    ctx.fill();
    ctx.restore();
  }

  function step(dt) {
    syncRects();

    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var prevY = f.y;
      f.phase += f.speed * dt;
      f.x += Math.cos(f.phase) * f.sway * dt;
      f.y += f.vy * dt;
      if (f.x < -16) f.x = width + 16;
      if (f.x > width + 16) f.x = -16;

      var landed = false;
      if (f.y > prevY) {
        for (var j = 0; j < piles.length; j++) {
          var r = rects[j];
          if (!r || r.top < 4 || r.top > height) continue;
          if (prevY < r.top && f.y >= r.top && f.x > r.left + 4 && f.x < r.right - 4 && Math.random() > 0.85) {
            grow(piles[j], f.x - r.left, 0.4 + 0.35 * f.r);
            landed = true;
            break;
          }
        }
      }
      if (landed || f.y > height + 16) flakes[i] = newFlake(false);
    }

    for (var k = sparks.length - 1; k >= 0; k--) {
      var s = sparks[k];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(k, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 190 * dt;
      s.vx *= Math.pow(0.985, 60 * dt);
      s.vy *= Math.pow(0.99, 60 * dt);
      s.rotation += s.spin * dt;
    }
  }

  function drawPiles() {
    ctx.fillStyle = color.pile;
    for (var i = 0; i < piles.length; i++) {
      var pile = piles[i];
      var r = rects[i];
      if (!r || r.width < 8 || r.bottom < 0 || r.top > height + 6 || r.right < 0 || r.left > width) continue;

      var inset = Math.min(pile.inset, r.width / 4);
      var left = r.left + inset;
      var right = r.right - inset;
      var from = Math.max(0, Math.floor((left - r.left) / 3));
      var to = Math.min(pile.heights.length - 1, Math.ceil((right - r.left) / 3));
      if (to - from < 2) continue;

      var max = 0;
      for (var c = from; c <= to; c++) if (pile.heights[c] > max) max = pile.heights[c];
      if (max < 0.18) continue;

      var points = [];
      for (var t = from; t <= to; t++) {
        points.push([r.left + 3 * t, r.top - pile.heights[t] * edgeFade(t, from, to)]);
      }

      ctx.beginPath();
      ctx.moveTo(left, r.top);
      ctx.lineTo(points[0][0], points[0][1]);
      for (var p = 1; p < points.length; p++) {
        var a = points[p - 1];
        var b = points[p];
        ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      }
      ctx.lineTo(points[points.length - 1][0], points[points.length - 1][1]);
      ctx.lineTo(right, r.top);
      ctx.closePath();
      ctx.fill();
    }
  }

  function frame(now) {
    var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    applyColors();
    step(dt);

    ctx.clearRect(0, 0, width, height);
    drawPiles();

    ctx.fillStyle = color.flake;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      if (f.y < -20 || f.y > height + 20) continue;
      ctx.globalAlpha = f.alpha;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    for (var j = 0; j < sparks.length; j++) drawSpark(sparks[j]);

    raf = window.requestAnimationFrame(frame);
  }

  function onPointer(e) {
    if (!running || !canvas) return;
    syncRects();
    var rect = canvas.getBoundingClientRect();
    var x = e.clientX - rect.left;
    var y = e.clientY - rect.top;
    var now = performance.now();
    var dt = pointer ? Math.max(1, now - pointer.time) : 1;
    var vx = pointer ? (x - pointer.x) / dt * 16 : 0;
    var vy = pointer ? (y - pointer.y) / dt * 16 : 0;
    scrape(x, y, e.pointerType === 'touch' ? 38 : 26, clamp(vx, -90, 90), clamp(vy, -90, 90));
    pointer = { x: x, y: y, time: now };
  }

  function onPointerCancel() { pointer = null; }

  function onDomChange() {
    if (pending) return;
    pending = window.requestAnimationFrame(function () {
      pending = 0;
      collectPiles();
    });
  }

  function bind() {
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', resize);
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', resize);
      window.visualViewport.addEventListener('scroll', resize);
    }
    if (window.MutationObserver) {
      observer = new MutationObserver(onDomChange);
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-snow', 'class'] });
    }
  }

  function unbind() {
    if (pending) window.cancelAnimationFrame(pending);
    pending = 0;
    window.removeEventListener('resize', resize);
    window.removeEventListener('orientationchange', resize);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('pointercancel', onPointerCancel);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener('resize', resize);
      window.visualViewport.removeEventListener('scroll', resize);
    }
    if (observer) { observer.disconnect(); observer = null; }
  }

  function start() {
    if (running) return;
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'snow-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      document.body.appendChild(canvas);
      ctx = canvas.getContext('2d', { alpha: true });
      if (!ctx) { canvas.remove(); canvas = null; return; }
      bind();
    }
    applyColors();
    resize();
    collectPiles();
    running = true;
    last = performance.now();
    raf = window.requestAnimationFrame(frame);
  }

  function stop() {
    if (!running) return;
    running = false;
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    if (canvas) { canvas.remove(); canvas = null; ctx = null; }
    flakes = [];
    sparks = [];
    piles = [];
    rects = [];
    pointer = null;
    unbind();
  }

  function setReducedMotion(value) {
    reduced = !!value;
  }

  window.GCSnow = {
    start: start,
    stop: stop,
    setReducedMotion: setReducedMotion,
    isRunning: function () { return running; },
    isReduced: function () { return reduced; }
  };
})();
