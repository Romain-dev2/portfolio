// Ciel façon Outer Wilds : soleil, Timber Hearth et Attlerock, comète, colline avec feu de camp et banjo
(function () {
  var root = document.documentElement, cv = document.getElementById("space"), g = cv.getContext("2d");
  var btn = document.getElementById("motion-btn");
  var on = true, stars = [], W, H, raf = 0, t0 = performance.now(), span, lively = false, TAU = 6.2832;
  root.classList.add("js");
  on = !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);   // respecte le réglage « réduire les animations » du système
  try { var sv = localStorage.getItem("motion"); if (sv) on = sv !== "off"; } catch (e) {}   // ton choix est mémorisé
  document.addEventListener("melody:state", function (e) { lively = e.detail; });   // le feu s'anime quand le piano joue

  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; span = H * 1.4;
    cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    var n = Math.min(150, Math.round(W * H / 9000)); stars = [];
    for (var i = 0; i < n; i++) stars.push({ x: Math.random() * W, y: Math.random() * span, r: Math.random() * 1.2 + 0.3, d: Math.random() * 0.25 + 0.05, p: Math.random() * 6.3, s: Math.random() * 1.2 + 0.4, w: Math.random() < 0.2 });
    draw(performance.now());
  }
  function ball(x, y, r, c1, c2) {
    var q = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function glow(x, y, r, rgb, al) {
    var q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, "rgba(" + rgb + "," + al + ")"); q.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  function gy(x) { return H * 0.95 - H * 0.03 * Math.sin(x / W * 3.2 + 0.6); }   // hauteur du sol
  function hill(dy, col) { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (var x = 0; x <= W + 20; x += 20) g.lineTo(x, gy(x) - dy); g.lineTo(W + 20, H); g.fill(); }
  function sit(x, y, k) {   // silhouette assise
    g.fillStyle = "#030807"; g.beginPath(); g.ellipse(x, y - 11 * k, 9 * k, 12 * k, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(x, y - 29 * k, 7 * k, 0, TAU); g.fill();
  }

  // soleil, orbite, Timber Hearth, Attlerock, comète
  function world(a, sy) {
    var sx = W * 0.1, su = H * 0.15 - sy * 0.04, r = Math.max(20, Math.min(W, H) * 0.045), p = 1 + 0.04 * Math.sin(a * 0.8);
    var R = Math.max(46, Math.min(W, H) * 0.12), cx = W * 0.84, cy = H * 0.24 - sy * 0.08, ma = a * 0.25, k, c;
    glow(sx, su, r * 8 * p, "255,180,80", 0.2); glow(sx, su, r * 3 * p, "255,215,130", 0.4); ball(sx, su, r, "#fff6c8", "#ffb340");
    g.strokeStyle = "rgba(170,200,255,.08)"; g.lineWidth = 1; g.beginPath(); g.ellipse(sx, cy, cx - sx, H * 0.07, 0, 0, TAU); g.stroke();

    var cp = (a % 55) / 55;   // l'Intrus : une comète glacée traverse le ciel toutes les 55 s
    if (cp < 0.3) {
      var u = cp / 0.3, kx = W * 1.1 - u * W * 1.3, ky = H * 0.58 - u * H * 0.3 - sy * 0.1, len = W * 0.14, tg = g.createLinearGradient(kx, ky, kx + len, ky + len * 0.25);
      tg.addColorStop(0, "rgba(170,225,255,.8)"); tg.addColorStop(1, "rgba(170,225,255,0)");
      g.globalAlpha = Math.sin(u * Math.PI); g.fillStyle = tg; g.beginPath(); g.moveTo(kx, ky - 4); g.lineTo(kx + len, ky + len * 0.25); g.lineTo(kx, ky + 4); g.fill();
      ball(kx, ky, 5, "#ffffff", "#9fd8ff"); g.globalAlpha = 1;
    }

    var mx = cx + Math.cos(ma) * R * 2.1, my = cy + Math.sin(ma) * R * 0.5 - R * 0.6, front = Math.sin(ma) > 0;
    if (!front) ball(mx, my, R * 0.2, "#b3a38c", "#2f2a24");
    glow(cx, cy, R * 1.5, "90,170,255", 0.22);
    ball(cx, cy, R, "#6fb4d6", "#12384c");
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
    for (k = 0; k < 5; k++) {   // continents qui défilent : la planète tourne
      var ph = a * 0.1 + k * 1.3, s = Math.sin(ph);
      if (s > -0.15) { g.fillStyle = k % 2 ? "rgba(120,150,70,.85)" : "rgba(150,110,60,.8)"; g.beginPath(); g.ellipse(cx + Math.cos(ph) * R * 0.85, cy + ((k * 37) % 9 - 4) / 9 * R * 1.1, R * 0.3 * (Math.abs(s) + 0.2), R * (0.14 + 0.03 * (k % 3)), 0, 0, TAU); g.fill(); }
    }
    for (c = 0; c < 4; c++) {   // nuages
      var pc = a * 0.2 + c * 1.7;
      if (Math.sin(pc) > 0) { g.fillStyle = "rgba(255,255,255,.2)"; g.beginPath(); g.ellipse(cx + Math.cos(pc) * R, cy + (c - 1.5) * R * 0.45, R * 0.4 * (Math.sin(pc) + 0.1), R * 0.05, 0, 0, TAU); g.fill(); }
    }
    var sh = g.createRadialGradient(cx - R * 0.5, cy - R * 0.4, R * 0.4, cx + R * 0.2, cy + R * 0.2, R * 1.2);
    sh.addColorStop(0, "rgba(7,13,24,0)"); sh.addColorStop(1, "rgba(7,13,24,.8)"); g.fillStyle = sh; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    g.restore();
    g.strokeStyle = "rgba(130,200,255,.35)"; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    if (front) ball(mx, my, R * 0.2, "#d2c3aa", "#2f2a24");
  }

  // colline, pins, tente, campeurs, feu de camp
  function land(a) {
    var k = Math.max(0.75, Math.min(1.3, H / 800)), fx = W * 0.18, fy = gy(fx) + 4 * k, i, q, x, y;
    var f = (lively || document.body.classList.contains("music-on")) ? 1.25 : 1;
    var fl = 0.9 + 0.1 * Math.sin(a * 13) + 0.05 * Math.sin(a * 29 + 1);
    hill(H * 0.035, "#0b1a22"); hill(0, "#060f0e");
    g.fillStyle = "#040a09"; g.beginPath();
    for (i = 0; i < 14; i++) {
      x = ((i * 0.137 + 0.04) % 1) * W; if (x > fx - 90 * k && x < fx + 210 * k) continue;
      var h = (0.05 + (i * 53 % 7) / 100) * H, w = h * 0.3; y = gy(x) + 2;
      for (q = 0; q < 3; q++) { var yb = y - q * h * 0.3, ww = w * (1 - q * 0.22); g.moveTo(x - ww, yb); g.lineTo(x, yb - h * 0.55); g.lineTo(x + ww, yb); }
    }
    g.fill();
    var tx = fx + 150 * k, ty = gy(tx);   // tente
    g.fillStyle = "#101c24"; g.beginPath(); g.moveTo(tx - 40 * k, ty + 2); g.lineTo(tx, ty - 46 * k); g.lineTo(tx + 40 * k, ty + 2); g.fill();
    g.fillStyle = "#050c0d"; g.beginPath(); g.moveTo(tx - 9 * k, ty + 2); g.lineTo(tx, ty - 24 * k); g.lineTo(tx + 9 * k, ty + 2); g.fill();
    var x1 = fx - 75 * k, y1 = gy(x1) + 2, x2 = fx + 70 * k, y2 = gy(x2) + 2;
    sit(x1, y1, k); sit(x2, y2, k);
    g.strokeStyle = "#4a2f1a"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x1 + 7 * k, y1 - 16 * k); g.lineTo(fx - 16 * k, fy - 28 * k); g.stroke();   // bâton
    ball(fx - 16 * k, fy - 28 * k, 2.6 * k, "#fff1d0", "#e8b878");   // chamallow
    var bx = x2 - 9 * k, by = y2 - 14 * k, sw = lively ? 0.07 * Math.sin(a * 9) : 0;   // banjo
    g.fillStyle = "#2a1b10"; g.strokeStyle = "#6b4a2a"; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, by, 6 * k, 0, TAU); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - 26 * k * Math.cos(0.5 + sw), by - 26 * k * Math.sin(0.5 + sw)); g.stroke();

    g.globalCompositeOperation = "lighter"; glow(fx, fy - 24 * k, 230 * k * f, "255,130,45", 0.32 * fl); g.globalCompositeOperation = "source-over";
    g.fillStyle = "#3a4448";
    for (i = 0; i < 9; i++) { g.beginPath(); g.ellipse(fx + Math.cos(i / 9 * TAU) * 26 * k, fy + Math.sin(i / 9 * TAU) * 6 * k, 6 * k, 3.5 * k, 0, 0, TAU); g.fill(); }
    [-0.35, 0.35].forEach(function (rt) { g.save(); g.translate(fx, fy - 3 * k); g.rotate(rt); g.fillStyle = "#3a2414"; g.fillRect(-26 * k, -3 * k, 52 * k, 6 * k); g.restore(); });
    [["#e2531f", 1], ["#ff9a35", 0.72], ["#ffe08a", 0.42]].forEach(function (L, li) {
      g.fillStyle = L[0];
      for (var j = 0; j < 3; j++) {
        var bxx = fx + (j - 1) * 10 * k * L[1], hh = (40 + 14 * Math.sin(a * 8 + j * 2.1 + li)) * k * L[1] * f * (j === 1 ? 1.25 : 0.85), ww = 11 * k * L[1], sx = Math.sin(a * 5 + j + li) * 4 * k;
        g.beginPath(); g.moveTo(bxx - ww, fy - 3 * k); g.quadraticCurveTo(bxx - ww * 0.9, fy - hh * 0.5, bxx + sx, fy - hh); g.quadraticCurveTo(bxx + ww * 0.9, fy - hh * 0.5, bxx + ww, fy - 3 * k); g.fill();
      }
    });
    glow(fx, fy - 14 * k, 40 * k * f, "255,200,100", 0.5 * fl);
    g.fillStyle = "#ffb347";
    for (i = 0; i < 14; i++) {   // braises
      var pr = (a * 0.3 + i / 14) % 1;
      g.globalAlpha = (1 - pr) * 0.9; g.fillRect(fx + Math.sin(i * 5.3 + pr * 5) * 26 * k * pr, fy - 20 * k - pr * 150 * k * f, 2, 2);
    }
    g.globalAlpha = 1;
  }

  function draw(now) {
    var a = on ? (now - t0) / 1000 : 2, sy = on ? scrollY : 0;
    g.clearRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i], y = ((s.y - sy * s.d) % span + span) % span;
      if (y > H) continue;
      g.globalAlpha = 0.45 + 0.5 * (on ? Math.sin(a * s.s + s.p) * 0.5 + 0.5 : 0.7);
      g.fillStyle = s.w ? "#ffd9a0" : "#eaf1ff"; g.fillRect(s.x, y, s.r, s.r);
    }
    g.globalAlpha = 1;
    world(a, sy); land(a);
  }
  function loop(n) { draw(n); raf = requestAnimationFrame(loop); }
  function set(v) {
    on = v; root.classList.toggle("no-motion", !v); cancelAnimationFrame(raf); raf = 0;
    btn.setAttribute("aria-pressed", v); btn.textContent = "Animations : " + (v ? "activées" : "désactivées");
    if (v) raf = requestAnimationFrame(loop); else draw(performance.now());
  }
  btn.onclick = function () { set(!on); try { localStorage.setItem("motion", on ? "on" : "off"); } catch (e) {} };
  addEventListener("resize", size);
  document.addEventListener("visibilitychange", function () { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (on && !raf) raf = requestAnimationFrame(loop); });
  addEventListener("pagehide", function () { cancelAnimationFrame(raf); });
  size(); set(on);

  // apparition douce des sections
  var blocks = document.querySelectorAll(".block");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: 0.08 });
    blocks.forEach(function (b) { b.classList.add("reveal"); io.observe(b); });
  }
  // écran d'entrée : « avec la musique » lance la pièce ultime (le clic autorise le son) ; « sans le son » est mémorisé pour la visite
  var intro = document.getElementById("intro"), quiet = false;
  try { quiet = sessionStorage.getItem("quiet") === "1"; } catch (e) {}
  function end() { if (!intro) return; var i = intro; intro = null; i.classList.add("bye"); setTimeout(function () { i.remove(); }, on ? 900 : 0); }
  if (quiet) { intro.remove(); intro = null; }
  else {
    document.getElementById("enter-music").onclick = function () { end(); document.dispatchEvent(new CustomEvent("melody:launch", { detail: "ultime" })); };
    document.getElementById("enter-quiet").onclick = function () { try { sessionStorage.setItem("quiet", "1"); } catch (e) {} end(); };
    document.getElementById("enter-music").focus();
  }
})();