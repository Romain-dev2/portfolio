// Piano jouable : 3 octaves (Do3 à Do6), polyphonie, pédale, vélocité, MIDI
(function () {
  var LO = 48, HI = 84, FR = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
  var BLACK = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 };
  var CODES = ["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon"];
  var piano = document.getElementById("piano"), keys = {}, voices = {}, pedal = false, base = 60, ctx, master, noise;

  function name(m) { return FR[m % 12] + (Math.floor(m / 12) - 1); }
  // construction du clavier
  var whites = 0; for (var m = LO; m <= HI; m++) if (!BLACK[m % 12]) whites++;
  var w = 0, bw = 0.62 * 100 / whites;
  for (m = LO; m <= HI; m++) {
    var k = document.createElement("div"), blk = BLACK[m % 12];
    k.className = "k " + (blk ? "bk" : "wk"); k.dataset.m = m; k.title = name(m);
    if (blk) k.style.cssText = "left:" + (w * 100 / whites - bw / 2) + "%;width:" + bw + "%";
    else { w++; k.innerHTML = "<i>" + (m % 12 === 0 ? name(m) : FR[m % 12]) + "</i>"; }
    piano.appendChild(k); keys[m] = k;
  }

  // son : partiels à décroissance propre, filtre selon la vélocité, réverbération
  function init() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    var comp = ctx.createDynamicsCompressor(), conv = ctx.createConvolver(), wet = ctx.createGain();
    var n = ctx.sampleRate * 2, buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = buf.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    conv.buffer = buf; wet.gain.value = 0.2; master = ctx.createGain(); master.gain.value = 0.6;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); var nd = noise.getChannelData(0); for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    master.connect(comp); master.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(ctx.destination);
  }
  function damp(v) {
    var t = ctx.currentTime;
    v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.setTargetAtTime(0, t, 0.09);
    v.o.forEach(function (o) { o.stop(t + 0.8); });
  }
  function whistle(m, vel, ui) {   // voix « sifflée » : sinus pur, vibrato qui s'installe, un peu de souffle
    var f = 440 * Math.pow(2, (m - 69) / 12), t = ctx.currentTime, g = ctx.createGain(), os = ctx.createOscillator(), lf = ctx.createOscillator(), ld = ctx.createGain();
    var ns = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(), amp = vel * 0.42 * Math.min(1, Math.sqrt(900 / f));
    os.type = "sine"; os.frequency.value = f; lf.frequency.value = 5.2; ld.gain.setValueAtTime(0, t); ld.gain.linearRampToValueAtTime(f * 0.006, t + 0.5);
    lf.connect(ld); ld.connect(os.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.07);
    ns.buffer = noise; ns.loop = true; bp.type = "bandpass"; bp.frequency.value = f * 1.5; bp.Q.value = 6; ng.gain.value = amp * 0.12;
    ns.connect(bp); bp.connect(ng); ng.connect(g); os.connect(g); g.connect(master);
    os.start(t); lf.start(t); ns.start(t);
    voices[m] = { g: g, o: [os, lf, ns], down: true, w: true };
    if (ui !== false && keys[m]) keys[m].classList.add("on");
  }
  function noteOn(m, vel, ui, wh) {
    init(); if (voices[m]) damp(voices[m]);
    if (wh) return whistle(m, vel, ui);
    var f = 440 * Math.pow(2, (m - 69) / 12), t = ctx.currentTime;
    var g = ctx.createGain(), lp = ctx.createBiquadFilter(), tau = Math.max(1.1, 4.2 - (m - 36) / 14), o = [];
    lp.type = "lowpass"; lp.frequency.value = Math.min(f * (2 + vel * 9), 14000);
    [1, 2, 3, 4, 5, 6].forEach(function (p) {
      var os = ctx.createOscillator(), pg = ctx.createGain(), a = vel * 0.5 / Math.pow(p, 1.15);
      os.type = "sine"; os.frequency.value = f * p * (1 + 0.00015 * p * p);
      pg.gain.setValueAtTime(0, t); pg.gain.linearRampToValueAtTime(a, t + 0.005);
      pg.gain.setTargetAtTime(0, t + 0.005, tau / (0.6 + p * 0.5));
      os.connect(pg); pg.connect(g); os.start(t); o.push(os);
    });
    var dt = ctx.createOscillator(), dg = ctx.createGain();   // léger désaccord, comme les cordes doubles
    dt.type = "sine"; dt.frequency.value = f * 1.0025; dg.gain.setValueAtTime(vel * 0.18, t); dg.gain.setTargetAtTime(0, t + 0.005, tau * 0.8);
    dt.connect(dg); dg.connect(g); dt.start(t); o.push(dt);
    g.connect(lp); lp.connect(master);
    voices[m] = { g: g, o: o, down: true };
    if (ui !== false && keys[m]) keys[m].classList.add("on");
  }
  function noteOff(m) {
    var v = voices[m]; if (!v) return;
    v.down = false; if (keys[m]) keys[m].classList.remove("on");
    if (!pedal || v.w) { damp(v); delete voices[m]; }
  }
  function setPedal(on) {
    pedal = on; document.getElementById("sus").setAttribute("aria-pressed", on);
    document.getElementById("sus").classList.toggle("act", on);
    if (!on) for (var m in voices) if (!voices[m].down) { damp(voices[m]); delete voices[m]; }
  }

  // souris et tactile (glissando possible à la souris)
  var held = {};
  function keyAt(x, y) { var e = document.elementFromPoint(x, y); return e && e.closest ? e.closest(".k") : null; }
  function vel(e, k) { var r = k.getBoundingClientRect(); return 0.3 + 0.7 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)); }
  piano.addEventListener("pointerdown", function (e) {
    var k = e.target.closest(".k"); if (!k) return;
    var m = +k.dataset.m; held[e.pointerId] = m; noteOn(m, vel(e, k));
  });
  piano.addEventListener("pointermove", function (e) {
    if (held[e.pointerId] === undefined || e.pointerType === "touch") return;
    var k = keyAt(e.clientX, e.clientY); if (!k) return;
    var m = +k.dataset.m; if (m !== held[e.pointerId]) { noteOff(held[e.pointerId]); held[e.pointerId] = m; noteOn(m, vel(e, k)); }
  });
  function up(e) { if (held[e.pointerId] !== undefined) { noteOff(held[e.pointerId]); delete held[e.pointerId]; } }
  window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);

  // clavier d’ordinateur (positions physiques, valable en AZERTY et QWERTY)
  var down = {};
  function lab() { document.getElementById("octlab").textContent = "Clavier ordinateur : " + name(base); }
  function shift(d) { var nb = base + d * 12; if (nb >= 36 && nb <= 72) { base = nb; lab(); } }
  document.getElementById("oct-").onclick = function () { shift(-1); };
  document.getElementById("oct+").onclick = function () { shift(1); };
  var nb = document.getElementById("names");
  nb.onclick = function () { var on = piano.classList.toggle("names"); nb.setAttribute("aria-pressed", on); nb.classList.toggle("act", on); };
  document.getElementById("sus").onclick = function () { setPedal(!pedal); };
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === "Space" && document.activeElement === document.body) { e.preventDefault(); if (!e.repeat) setPedal(true); return; }
    var i = CODES.indexOf(e.code); if (i < 0 || e.repeat) return;
    var m = base + i; if (m > HI) return; down[e.code] = m; noteOn(m, 0.7);
  });
  document.addEventListener("keyup", function (e) {
    if (e.code === "Space" && document.activeElement === document.body) { setPedal(false); return; }
    if (down[e.code] !== undefined) { noteOff(down[e.code]); delete down[e.code]; }
  });

  var pb = document.getElementById("play-mel"), rb = document.getElementById("replay-mel");
  var ev = [], ei = 0, tick = null, mt0 = 0, playing = false;
  // Bach, Prélude n°1 en do majeur BWV 846 (domaine public), mesures 1 à 11 puis accord final
  var evBach = [];
  (function () {
    var S = 190, B = [[60,64,67,72,76],[60,62,69,74,77],[59,62,67,74,77],[60,64,67,72,76],[60,64,69,76,81],[60,62,66,69,74],[59,62,67,74,79],[59,60,64,67,72],[57,60,64,67,72],[50,57,62,66,72],[55,59,62,67,71]];
    B.forEach(function (c, b) {
      evBach.push([b * 16 * S - 1, 1]);
      for (var i = 0; i < 16; i++) {
        var n = c[[0,1,2,3,4,2,3,4][i % 8]], t = (b * 16 + i) * S;
        evBach.push([t, 2, n, i % 8 === 0 ? 0.6 : 0.46]); evBach.push([t + 5 * S, 0, n]);
      }
    });
    var e = B.length * 16 * S;
    evBach.push([e - 1, 1]);
    [48, 55, 64, 67, 72].forEach(function (n, k) { evBach.push([e + k * 90, 2, n, 0.55]); evBach.push([e + 6000, 0, n]); });
    evBach.push([e + 8500, 3]);
    evBach.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
  })();
  // morceaux supplémentaires (Beethoven, Pachelbel : domaine public ; « Rivages » : original)
  function seq(B, a, v, w) { var e = [], t = 0; a.forEach(function (n) { if (n[0]) { e.push([t * B, 2, n[0], v, w]); e.push([(t + n[1] * 0.96) * B, 0, n[0]]); } t += n[1]; }); return e; }
  function arp(B, chs) { var e = []; chs.forEach(function (c, b) { e.push([b * 4 * B - 1, 1]); [0, 1, 2, 3, 2, 1, 2, 3].forEach(function (p, i) { var t = (b * 4 + i / 2) * B; e.push([t, 2, c[p], 0.38]); e.push([t + 2.5 * B, 0, c[p]]); }); }); return e; }
  function pedalEv(B, ts) { return ts.map(function (t) { return [t * B - 1, 1]; }); }
  function done(e) { e.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); e.push([e[e.length - 1][0] + 2500, 3]); return e; }
  var PIECES = { bach: evBach };
  (function () {
    var F = [[76,1],[75,1],[76,1],[75,1],[76,1],[71,1],[74,1],[72,1]];
    var mel = F.concat([[69,3],[60,1],[64,1],[69,1],[71,3],[64,1],[68,1],[71,1],[72,3]], F, [[69,3],[60,1],[64,1],[69,1],[71,3],[64,1],[72,1],[71,1],[69,4]]);
    var lh = [[0,8],[57,1],[64,1],[69,1],[0,3],[52,1],[56,1],[59,1],[0,3],[57,1],[64,1],[69,1],[0,8],[57,1],[64,1],[69,1],[0,3],[52,1],[56,1],[59,1],[0,3],[57,4]];
    PIECES.elise = done(seq(170, mel, 0.6).concat(seq(170, lh, 0.36), pedalEv(170, [0, 8, 14, 20, 23, 31, 37, 43])));
  })();
  // compositions originales « dans l'esprit » de jeux (aucune mélodie de leurs bandes originales)
  (function () {
    var Dm = [50,57,62,65], Bb = [53,58,62,65], F = [53,57,60,65], C2 = [48,55,64,67];
    PIECES.neon = done(seq(700, [[69,1.5],[72,.5],[74,2],[72,1],[70,1],[69,2],[69,1.5],[72,.5],[77,2],[76,2],[72,1],[67,1],[74,1],[77,1],[81,2],[79,1],[77,1],[74,2],[76,2],[72,2],[74,4]], 0.6).concat(arp(700, [Dm, Bb, F, C2, Dm, Bb, C2, Dm])));
  })();
  // trois autres compositions originales « dans l'esprit » de jeux
  (function () {
    var Am7 = [57,60,64,67], Dm7 = [50,57,60,65], G7 = [55,59,62,65], Cm7 = [48,55,59,64];
    PIECES.deathdoor = done(seq(620, [[76,1],[72,.5],[69,.5],[71,2],[74,1],[69,1],[72,2],[71,1],[74,.5],[77,.5],[76,2],[72,3],[0,1],[76,1],[79,1],[76,.5],[72,.5],[71,1],[74,.5],[77,.5],[81,1],[77,2],[79,1],[77,1],[74,1],[71,1],[72,4]], 0.6).concat(arp(620, [Am7, Dm7, G7, Cm7, Am7, Dm7, G7, Cm7])));
    var A = [52,57,61,64];
    var Bm = [54,59,62,66], G = [55,59,62,67], D = [50,57,62,66];
    PIECES.celeste = done(seq(560, [[71,1],[74,1],[78,2],[79,2],[78,1],[74,1],[74,1],[78,1],[81,2],[81,1],[78,1],[76,2],[71,1],[74,1],[78,1],[83,1],[83,2],[81,1],[79,1],[81,1],[78,1],[76,1],[73,1],[74,4]], 0.58).concat(arp(560, [Bm, G, D, A, Bm, G, A, D])));
  })();
  // v1 : anciennes versions de « Mélodie originale » (piano, ré mineur) et de « Sortie des Enfers »
  (function () {
    var MEL = [[69,1],[74,1],[76,2],[77,1],[76,1],[74,2],[72,1],[69,1],[67,2],[69,1],[72,1],[76,2],[74,3],[0,1],[77,1],[79,1],[81,2],[79,1],[77,1],[76,1],[72,1],[74,1],[73,1],[69,2],[74,4]];
    var CH = [[50,53,57],[55,58,62],[53,57,60],[48,52,55],[50,53,57],[55,58,62],[53,57,60],[57,61,64],[50,53,57]];
    var BEAT = 60000 / 66, e = [], t = 0;
    MEL.forEach(function (n) { if (n[0]) { e.push([t * BEAT, 2, n[0], 0.6 + 0.12 * Math.sin(t)]); e.push([(t + n[1] * 0.95) * BEAT, 0, n[0]]); } t += n[1]; });
    CH.forEach(function (c, b) { e.push([b * 4 * BEAT - 1, 1]); c.forEach(function (n, k) { e.push([(b * 4 + k * 0.5) * BEAT, 2, n, 0.42]); e.push([(b * 4 + 3) * BEAT, 0, n]); }); });
    e.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); e.push([t * BEAT + 2500, 3]);
    PIECES.orig1 = e;
    var Dm = [50,57,62,65], A = [52,57,61,64], Gm = [55,58,62,67];
    PIECES.hades1 = done(seq(400, [[74,.5],[77,.5],[81,1],[79,.5],[77,.5],[74,1],[73,.5],[76,.5],[81,1],[79,.5],[76,.5],[73,1],[74,.5],[77,.5],[81,1],[82,.5],[81,.5],[77,1],[79,.5],[77,.5],[74,1],[70,1],[67,1],[74,.5],[77,.5],[81,1],[79,.5],[77,.5],[74,1],[73,.5],[76,.5],[79,1],[81,1],[79,1],[77,1],[74,1],[70,1],[74,1],[74,4]], 0.7).concat(arp(400, [Dm, A, Dm, Gm, Dm, A, Gm, Dm])));
  })();
  // v2 : « Mélodie originale » sifflée (esprit Outer Wilds) et « Sortie des Enfers » (esprit Hades) : compositions originales
  (function () {
    var G = [55,59,62,67], D = [50,57,62,66], Em = [52,59,64,67], C = [48,55,60,64];
    var A1 = [[79,1.5],[83,.5],[86,2],[85,1],[81,1],[78,2],[79,1],[83,1],[88,1.5],[86,.5],[84,2],[79,1],[76,1],[79,1.5],[83,.5],[86,1],[88,1],[90,2],[86,1],[81,1],[84,1],[83,1],[81,1],[79,1],[79,3],[0,1]];
    var B1 = [[83,2],[88,1],[86,1],[84,1.5],[88,.5],[91,2],[86,1],[91,1],[88,1],[86,1],[85,2],[81,2],[83,1],[86,1],[88,2],[91,1.5],[88,.5],[84,2],[86,1],[85,1],[81,1],[78,1],[79,4]];
    var ch = [G,D,Em,C,G,D,C,G, Em,C,G,D,Em,C,D,G, G,D,Em,C,G,D,C,G];

    // ★ Version ultime (≈ 2 min 50) : feu de camp, thème sifflé, tension du compte à rebours, apogée, retour, l'Œil
    var B = 750, bar = 4 * B, T = [];
    var Am = [57,60,64,69], B7 = [47,54,59,63], chA = ch.slice(0, 8), chB = ch.slice(8, 16), chD = [Em,Am,C,G,Em,Am,B7,Em];
    var D1 = [[83,2],[79,1],[76,1],[81,2],[84,1],[81,1],[79,1],[84,1],[88,2],[86,2],[83,1],[79,1],[83,1],[88,1],[91,2],[93,2],[88,1],[84,1],[87,1],[90,1],[88,1],[87,1],[88,3],[0,1]];
    function sh(e, bars) { return e.map(function (x) { return [x[0] + bars * bar].concat(x.slice(1)); }); }
    function vol(e, k) { return e.map(function (x) { return x[1] === 2 ? [x[0], 2, x[2], x[3] * k, x[4]] : x; }); }
    function bass(cs, v) { return seq(B, cs.map(function (c) { return [c[0] - 12, 4]; }), v); }
    function pad(cs, v) { var e = []; cs.forEach(function (c, b) { c.slice(1).forEach(function (n) { e.push([b * bar, 2, n + 12, v]); e.push([(b + 1) * bar - 20, 0, n + 12]); }); }); return e; }
    function put(bars, e) { T = T.concat(sh(e, bars)); }
    var tk = [], i;   // tic-tac : le temps presse, de plus en plus vite
    for (i = 0; i < 32; i++) [0, 0.5].forEach(function (h) { if (!h || i >= 16) tk.push([(i + h) * B, 2, 93, 0.07 + i * 0.004]); });
    var AB = A1.concat(B1), c16 = ch.slice(0, 16);
    put(0, vol(arp(B, [G, D, Em, C]), 0.7).concat(seq(B, [[0,8],[91,2],[0,2],[86,3],[0,1]], 0.3)));                   // feu de camp
    put(4, seq(B, A1, 0.5, true).concat(arp(B, chA), bass(chA, 0.3)));                                               // thème sifflé
    put(12, seq(B, B1, 0.52, true).concat(arp(B, chB), bass(chB, 0.32)));                                           // seconde partie
    put(20, seq(B, D1, 0.5, true).concat(arp(B, chD), bass(chD, 0.34), tk));                                         // le compte à rebours
    put(28, seq(B, AB, 0.6, true).concat(seq(B, AB.map(function (n) { return [n[0] ? n[0] - 12 : 0, n[1]]; }), 0.5), arp(B, c16), pad(c16, 0.26), bass(c16, 0.45)));   // apogée
    put(44, seq(B, A1, 0.38, true).concat(vol(arp(B, chA), 0.75), bass(chA, 0.25)));                                 // retour au calme
    put(52, seq(B, [[79,8],[0,8]], 0.34, true).concat([[-1, 1], [0, 2, 43, 0.4], [8 * B, 0, 43]],                    // l'Œil de l'Univers
      [[67,0],[74,1],[79,2],[83,3.5],[86,5],[91,7],[95,9.5],[98,12]].map(function (p, k) { return [p[1] * B, 2, p[0], 0.34 - k * 0.03]; })));
    T.push([52 * bar + 16 * B, 0, 67]);
    PIECES.ultime = done(T);

    var Dm = [50,62,65,69], Bb = [46,58,62,65], A = [45,57,61,64], Gm = [43,55,58,62], F = [41,53,57,60], Cc = [48,60,64,67];
    function drive(B, cs) {   // basse qui pulse en croches + accords frappés sur les temps 1 et 3, sans pédale
      var e = [[0, 1, 0]];
      cs.forEach(function (c, b) {
        for (var i = 0; i < 8; i++) { var n = c[0] + (i % 2 ? 12 : 0) + (i === 7 ? 7 : 0), t = (b * 4 + i / 2) * B; e.push([t, 2, n, i % 4 ? 0.36 : 0.52]); e.push([t + 0.42 * B, 0, n]); }
        [0, 2].forEach(function (st) { c.slice(1).forEach(function (n) { var t = (b * 4 + st) * B; e.push([t, 2, n, 0.3]); e.push([t + 0.5 * B, 0, n]); }); });
      });
      return e;
    }
    var H1 = [[81,1],[0,.5],[81,.5],[82,.5],[81,.5],[77,1],[74,.5],[77,.5],[79,.5],[77,.5],[74,2],[82,1],[0,.5],[82,.5],[84,.5],[82,.5],[79,1],[81,.5],[79,.5],[77,.5],[76,.5],[73,2],
              [81,1],[0,.5],[81,.5],[82,.5],[81,.5],[86,1],[85,.5],[86,.5],[88,1],[86,.5],[85,.5],[81,1],[79,.5],[82,.5],[86,1],[84,.5],[82,.5],[79,1],[81,1],[82,.5],[81,.5],[79,.5],[77,.5],[76,.5],[73,.5]];
    var H2 = [[84,1],[81,.5],[84,.5],[86,1],[84,1],[88,1],[84,.5],[88,.5],[91,1],[88,1],[86,1],[82,.5],[86,.5],[89,1],[86,1],[85,1],[88,.5],[85,.5],[81,1],[85,1],
              [84,.5],[86,.5],[84,.5],[81,.5],[77,1],[81,1],[84,.5],[88,.5],[84,.5],[79,.5],[76,1],[79,1],[81,.5],[85,.5],[88,.5],[91,.5],[93,2],[86,3],[0,1]];
    var hc = [Dm,Dm,Bb,A,Dm,Dm,Gm,A], hb = [F,Cc,Bb,A,F,Cc,A,Dm];
    PIECES.hades = done(seq(430, H1.concat(H2, H1, [[74,4]]), 0.68).concat(drive(430, hc.concat(hb, hc, [Dm]))));
  })();
  // ambiances « dans l'esprit de » TUNIC, Portal, 1000xRESIST et Forager (compositions originales, aucune mélodie de leurs bandes originales)
  (function () {
    function N(B, t, n, v, d) { return [[t * B, 2, n, v], [(t + d) * B, 0, n]]; }
    function rep(a, n) { var r = []; while (n--) r = r.concat(a); return r; }
    function bars(B, cs, f) { return [].concat.apply([], cs.map(function (c, b) { return f(c, b * 4, B); })); }
    function down(m) { return m.map(function (n) { return [n[0] ? n[0] - 12 : 0, n[1]]; }); }
    var B, cs, c2, mel;

    // TUNIC : ruines mystérieuses, mode lydien en ré, arpèges scintillants
    B = 800; cs = [[50,57,61,66],[52,56,59,64],[47,54,57,62],[50,57,61,66],[52,56,59,64],[45,57,61,64],[47,54,57,62],[52,56,59,64]]; c2 = cs.concat(cs);
    mel = [[78,2],[81,1],[85,1],[83,1.5],[80,.5],[76,2],[74,1],[78,1],[81,2],[85,2],[81,1],[78,1],[80,1.5],[83,.5],[88,2],[85,1],[81,1],[76,1],[81,1],[78,2],[74,1],[78,1],[80,3],[0,1]];
    PIECES.tunic = done(seq(B, rep(mel, 2), 0.55).concat(arp(B, c2), seq(B, c2.map(function (c) { return [c[0] - 12, 4]; }), 0.3)));

    // Portal : salle de test froide, pulsation mécanique, notes rares
    B = 900; cs = [[45,57,64,71],[41,57,60,64],[38,57,60,65],[40,56,59,62]];
    mel = [[81,3],[0,1],[77,2],[76,1],[0,1],[74,1],[77,1],[81,2],[80,2],[83,1],[0,1],[81,1],[84,1],[88,2],[84,2],[81,1],[77,1],[77,1],[74,1],[69,2],[80,4]];
    PIECES.portal = done([[0, 1, 0]].concat(seq(B, rep(mel, 2), 0.5), bars(B, cs.concat(cs, cs, cs), function (c, t, B) {
      var e = [], k; for (k = 0; k < 4; k++) e = e.concat(N(B, t + k, k % 2 ? c[0] + 7 : c[0], k ? 0.26 : 0.4, 0.45));
      c.slice(1).forEach(function (n) { e = e.concat(N(B, t, n, 0.16, 3.9)); }); return e; })));

    // 1000xRESIST : mélancolie lente, accords qui s'élèvent, coussin tenu à la pédale
    B = 1000; cs = [[42,54,57,61],[50,57,62,66],[45,57,61,64],[40,56,59,64],[42,54,57,61],[50,57,62,66],[47,54,59,62],[49,56,61,65]]; c2 = cs.concat(cs);
    mel = [[85,2],[81,1],[78,1],[86,2],[85,1],[81,1],[88,2],[85,1],[81,1],[88,1],[85,1],[83,2],[90,2],[88,1],[85,1],[86,1],[85,1],[81,2],[83,2],[86,1],[85,1],[85,1.5],[89,.5],[92,2]];
    PIECES.resist = done(seq(B, rep(mel, 2), 0.5).concat(bars(B, c2, function (c, t, B) {
      var e = [[t * B - 1, 1]]; [0, 2, 3, 2].forEach(function (p, k) { e = e.concat(N(B, t + k, c[p], k ? 0.26 : 0.36, 1.6)); });
      c.slice(1).forEach(function (n) { e = e.concat(N(B, t, n + 12, 0.14, 3.95)); }); return e; })));

    // Forager : île paisible, pentatonique, rebond « oom-pah » joyeux
    B = 520; cs = [[48,55,60,64],[43,55,59,62],[45,57,60,64],[41,57,60,65],[48,55,60,64],[43,55,59,62],[41,57,60,65],[48,55,60,64]];
    mel = [[76,.5],[79,.5],[84,1],[79,.5],[76,.5],[72,1],[74,.5],[79,.5],[83,1],[79,.5],[74,.5],[71,1],[76,.5],[81,.5],[84,1],[81,.5],[76,.5],[72,1],[77,.5],[81,.5],[84,1],[81,.5],[77,.5],[72,1],
           [79,.5],[84,.5],[88,1],[86,.5],[84,.5],[79,1],[79,.5],[83,.5],[86,1],[83,.5],[79,.5],[74,1],[81,1],[84,1],[81,.5],[77,.5],[76,1],[76,.5],[79,.5],[84,1],[88,2]];
    PIECES.forager = done([[0, 1, 0]].concat(seq(B, rep(mel, 3), 0.6), seq(B, [[0, 64]].concat(down(mel)), 0.45), bars(B, cs.concat(cs, cs), function (c, t, B) {
      var e = N(B, t, c[0], 0.42, 1.8).concat(N(B, t + 2, c[0] + 7, 0.36, 1.6));
      [1, 3].forEach(function (k) { c.slice(1).forEach(function (n) { e = e.concat(N(B, t + k, n, 0.26, 0.35)); }); }); return e; })));
  })();
  // 5 nouveaux morceaux : Satie, Beethoven, Pachelbel (domaine public, arrangements simplifiés) + 2 compositions originales
  (function () {
    function rep(a, n) { var r = []; while (n--) r = r.concat(a); return r; }
    function sh(e, t) { return e.map(function (x) { return [x[0] + t].concat(x.slice(1)); }); }
    function vol(e, k) { return e.map(function (x) { return x[1] === 2 ? [x[0], 2, x[2], x[3] * k, x[4]] : x; }); }
    function dn(m) { return m.map(function (n) { return [n[0] ? n[0] - 12 : 0, n[1]]; }); }
    function hit(B, t, n, v, d) { return [[t * B, 2, n, v], [(t + d) * B, 0, n]]; }

    // Satie, Gymnopédie n°1 (1888) : balancement sol / ré, mélodie lente et suspendue
    PIECES.satie = (function () {
      var B = 850, e = [], G = [59, 62, 66, 69], D = [57, 62, 66];
      for (var bar = 0; bar < 16; bar++) {
        var t = bar * 3, ch = bar % 2 ? D : G, lo = bar % 2 ? 38 : 43;
        e.push([t * B - 1, 1]);
        e = e.concat(hit(B, t, lo, 0.42, 2.9));
        ch.forEach(function (n) { e = e.concat(hit(B, t + 1, n, 0.28, 1.9)); });
      }
      var mel = [[0, 12], [78, 3], [81, 2], [79, 1], [78, 2], [73, 1], [71, 2], [73, 1], [74, 3], [69, 2], [71, 1], [73, 2], [78, 1], [76, 2], [74, 1], [73, 2], [71, 1], [69, 3], [74, 6]];
      return done(e.concat(seq(B, mel, 0.55)));
    })();

    // Beethoven, Sonate « Clair de lune », 1er mouvement (1801) : triolets en do dièse mineur, chant au-dessus
    PIECES.moon = (function () {
      var T = 340, e = [], tri = [56, 61, 64], P = [[37, tri], [37, tri], [35, tri], [33, [57, 61, 64]], [30, [57, 61, 66]], [32, [56, 60, 63]], [37, tri], [37, tri], [35, tri], [33, [57, 61, 64]], [32, [56, 60, 63]], [37, tri]];
      P.forEach(function (p, b) {
        var t0 = b * 12;
        e.push([t0 * T - 1, 1]);
        e = e.concat(hit(T, t0, p[0], 0.5, 11), hit(T, t0, p[0] + 12, 0.4, 11));
        for (var i = 0; i < 12; i++) e = e.concat(hit(T, t0 + i, p[1][i % 3], i % 3 ? 0.27 : 0.33, 3));
      });
      var mel = [[0, 24], [68, 9], [66, 3], [64, 6], [68, 6], [73, 9], [71, 3], [68, 6], [71, 6], [73, 12], [68, 9], [66, 3], [71, 6], [68, 6], [69, 6], [64, 6], [71, 6], [68, 6], [68, 12]];
      return done(e.concat(seq(T, mel, 0.6)));
    })();

    // Pachelbel, Canon en ré (vers 1680) : la basse tourne, les voix s'empilent et s'accélèrent
    PIECES.canon = (function () {
      var B = 620, e = [], k, ts = [];
      var bs = [[50, 2], [45, 2], [47, 2], [42, 2], [43, 2], [38, 2], [43, 2], [45, 2]];
      var v1 = [[78, 2], [76, 2], [74, 2], [73, 2], [71, 2], [69, 2], [71, 2], [73, 2]];
      var v2 = [[78, 1], [74, 1], [76, 1], [73, 1], [74, 1], [71, 1], [73, 1], [69, 1], [71, 1], [67, 1], [69, 1], [66, 1], [71, 1], [67, 1], [73, 1], [69, 1]];
      var v3 = [];
      [[74, 78, 81, 78], [73, 76, 81, 76], [74, 78, 83, 78], [73, 78, 81, 78], [74, 79, 83, 79], [74, 78, 81, 78], [74, 79, 83, 79], [73, 76, 81, 76]].forEach(function (c) { c.forEach(function (n) { v3.push([n, 0.5]); }); });
      function at(r, m, v) { return seq(B, [[0, 16 * r]].concat(m), v); }
      e = e.concat(seq(B, rep(bs, 7), 0.48), at(1, v1, 0.5), at(2, v1, 0.42), at(2, v2, 0.45), at(3, v2, 0.4), at(3, v3, 0.4), at(4, v1, 0.55), at(4, v3, 0.42), at(5, v1, 0.5), at(5, v2, 0.45), at(5, v3, 0.4), at(6, v1, 0.45));
      for (k = 0; k < 56; k++) ts.push(k * 2);
      e = e.concat(pedalEv(B, ts));
      [38, 50, 62, 66, 69, 74].forEach(function (n, i) { e.push([112 * B + i * 80, 2, n, 0.5]); e.push([112 * B + 7000, 0, n]); });
      return done(e);
    })();

    // Nuit de code (original) : lo-fi en ré dorien, accords qui ponctuent, mélodie rêveuse
    PIECES.nuit = (function () {
      var B = 770, e = [], CH = [[38, [53, 57, 60, 64]], [43, [55, 59, 62, 65]], [36, [52, 55, 59, 64]], [45, [55, 60, 64, 69]]];
      for (var b = 0; b < 17; b++) {
        var c = CH[b % 4], t = b * 4;
        e.push([t * B - 1, 1]);
        e = e.concat(hit(B, t, c[0], 0.5, 1.8), hit(B, t + 2.5, c[0] + 7, 0.34, 0.8));
        c[1].forEach(function (n) { e = e.concat(hit(B, t, n, 0.2, 1.6), hit(B, t + 1.5, n, 0.17, 0.45), hit(B, t + 3.5, n, 0.15, 0.4)); });
      }
      var P1 = [[0, .5], [74, 1], [76, .5], [77, 1.5], [76, .5], [74, 1.5], [72, .5], [71, 1], [0, 1], [72, 1], [76, 1], [79, 1.5], [76, .5], [76, 2], [74, 1], [72, 1]];
      var P2 = [[0, 1], [81, 1], [79, .5], [77, .5], [74, 1], [74, .5], [77, 1], [79, 1.5], [77, 1], [76, 2], [72, 1], [79, 1], [81, 1.5], [79, .5], [76, 2]];
      return done(e.concat(seq(B, P1.concat(P2, P1, P2, [[74, 4]]), 0.5)));
    })();

    // Horizons (original) : arpèges, thème qui s'élève, montée en puissance, apogée, retour au calme
    PIECES.horizons = (function () {
      var B = 600, bar = 4 * B, T = [];
      var C = [48, 55, 60, 64], G = [43, 55, 59, 62], Am = [45, 57, 60, 64], F = [41, 57, 60, 65], pr = [C, G, Am, F];
      var A = [[76, 1.5], [79, .5], [84, 2], [83, 1], [79, 1], [74, 1], [79, 1], [81, 1.5], [79, .5], [76, 1], [72, 1], [77, 1], [81, 1], [84, 2]];
      var Bm = [[79, 1], [84, 1], [88, 2], [86, 1.5], [83, .5], [79, 2], [84, 1], [81, 1], [84, 1], [88, 1], [89, 1.5], [88, .5], [84, 2]];
      function put(r, e) { T = T.concat(sh(e, r * 16 * B)); }
      function bass(cs, v) { return seq(B, cs.map(function (c) { return [c[0] - 12, 4]; }), v); }
      function pad(cs, v) { var e = []; cs.forEach(function (c, b) { c.slice(1).forEach(function (n) { e.push([b * bar, 2, n, v]); e.push([(b + 1) * bar - 20, 0, n]); }); }); return e; }
      function stab(cs, v) { var e = []; cs.forEach(function (c, b) { [0, 2].forEach(function (s) { c.slice(1).forEach(function (n) { e = e.concat(hit(B, b * 4 + s, n + 12, v, 1.5)); }); }); }); return e; }
      put(0, vol(arp(B, pr), 0.7));
      put(1, seq(B, A, 0.55).concat(vol(arp(B, pr), 0.7)));
      put(2, seq(B, Bm, 0.55).concat(arp(B, pr), bass(pr, 0.35)));
      put(3, seq(B, A, 0.6).concat(seq(B, dn(A), 0.45), arp(B, pr), pad(pr, 0.22), bass(pr, 0.42)));
      put(4, seq(B, Bm, 0.65).concat(seq(B, dn(Bm), 0.5), arp(B, pr), pad(pr, 0.26), stab(pr, 0.3), bass(pr, 0.5)));
      put(5, seq(B, A, 0.4).concat(vol(arp(B, pr), 0.6), bass(pr, 0.25)));
      put(6, seq(B, Bm, 0.7).concat(seq(B, dn(Bm), 0.55), arp(B, pr), pad(pr, 0.28), stab(pr, 0.34), bass(pr, 0.55)));
      put(7, seq(B, [[81, 2], [84, 2]], 0.5).concat(arp(B, [F])));
      [36, 48, 55, 60, 64, 72, 76, 84].forEach(function (n, i) { T.push([116 * B + i * 90, 2, n, 0.5]); T.push([116 * B + 7500, 0, n]); });
      return done(T);
    })();
  })();
  var sel = document.getElementById("piece"), wrap = document.querySelector(".keys-wrap");
  sel.onchange = function () { if (playing) mstart(); };
  function mui(p) { playing = p; pb.textContent = p ? "■ Arrêter la mélodie" : "▶ Jouer la mélodie"; pb.setAttribute("aria-pressed", p); pb.classList.toggle("act", p); markList(); document.dispatchEvent(new CustomEvent("melody:state", { detail: p })); }
  function showPiano() {   // le piano ne bouge pas : c'est la page qui défile jusqu'à lui s'il n'est pas entièrement visible
    var r = wrap.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= window.innerHeight) return;
    var calm = (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || document.querySelector(".no-motion");
    wrap.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  }
  function mstop() {
    clearInterval(tick); tick = null;
    for (var n in voices) noteOff(+n);
    setPedal(false); mui(false);
  }
  function run() {
    var now = performance.now() - mt0;
    while (ei < ev.length && ev[ei][0] <= now) {
      var e = ev[ei++];
      if (e[1] === 2) noteOn(e[2], e[3], undefined, e[4]);
      else if (e[1] === 0) noteOff(e[2]);
      else if (e[1] === 1) { setPedal(false); if (e[2] !== 0) setPedal(true); }
      else { mstop(); return; }
    }
  }
  function mstart(q) { init(); mstop(); ev = PIECES[sel.value] || PIECES.ultime; ei = 0; document.dispatchEvent(new Event("melody:start")); mt0 = performance.now(); setPedal(true); mui(true); if (q !== true) showPiano(); run(); tick = setInterval(run, 20); }

  document.addEventListener("melody:launch", function (e) { sel.value = e.detail; mstart(true); });   // lancé par l'écran d'entrée (sans faire défiler la page)

  // Playlist : générée depuis le <select> caché, un clic lance le morceau
  var pl = document.getElementById("playlist");
  Array.prototype.forEach.call(sel.options, function (o) {
    var li = document.createElement("li"), b = document.createElement("button");
    var m = o.textContent.match(/^(.*?)\s*\((.*)\)$/);   // titre + sous-titre sur deux lignes
    b.type = "button"; b.dataset.v = o.value;
    b.innerHTML = m ? "<strong>" + m[1] + "</strong><small>" + m[2] + "</small>" : "<strong>" + o.textContent + "</strong>";
    b.onclick = function () { if (playing && sel.value === o.value) mstop(); else { sel.value = o.value; mstart(); } };   // recliquer sur le morceau en cours l'arrête
    li.appendChild(b); pl.appendChild(li);
  });
  function markList() {
    Array.prototype.forEach.call(pl.querySelectorAll("button"), function (b) {
      b.classList.toggle("cur", playing && b.dataset.v === sel.value);
    });
  }

  pb.onclick = function () { playing ? mstop() : mstart(); };
  rb.onclick = mstart;
  document.addEventListener("visibilitychange", function () { if (document.hidden) mstop(); });
  window.addEventListener("pagehide", function () { mstop(); if (ctx) ctx.close(); });

  // clavier MIDI (Web MIDI, navigateurs Chrome et Edge)
  var mb = document.getElementById("midi-btn");
  if (!navigator.requestMIDIAccess) mb.hidden = true;
  else mb.onclick = function () { navigator.requestMIDIAccess().then(function (a) {
    function bind() {
      var n = 0;
      a.inputs.forEach(function (inp) {
        n++; inp.onmidimessage = function (ev) {
          var s = ev.data[0] & 240, m = ev.data[1], v = ev.data[2];
          if (s === 144 && v > 0) noteOn(m, Math.max(0.1, v / 127), m >= LO && m <= HI);
          else if (s === 128 || s === 144) noteOff(m);
          else if (s === 176 && m === 64) setPedal(v >= 64);
        };
      });
      if (n) document.getElementById("midistat").textContent = "Clavier MIDI détecté : jouez directement, la pédale de sustain est prise en charge.";
    }
    bind(); a.onstatechange = bind; mb.classList.add("act");
  }, function () { document.getElementById("midistat").textContent = "Accès MIDI refusé : autorise-le via le cadenas de la barre d’adresse."; }); };
})();

// Projets : carrousel horizontal
(function () {
  var G = "https://github.com/";
  var projects = [
    { id: "jazz", t: "Génération de jazz par IA", d: "Avril – juin 2026",
      p: "Réseaux LSTM puis Transformer entraînés sur 1500 fichiers MIDI, avec une plateforme web qui génère l’audio en direct. Écoutez l’évolution des modèles, niveau par niveau.",
      s: "Python, deep learning, MIDI, JavaScript",
      l: [["Code GitHub", G + "Romain-dev2/jazz_ai_stage_but2"], ["Démo en ligne", "https://romain-dev2.github.io/jazz_ai_stage_but2/"]],
      audio: [["Niveau 1 : LSTM de base", "audio/jazz-niveau1.mp3"], ["Niveau 2 : LSTM amélioré", "audio/jazz-niveau2.mp3"],
              ["Niveau 3 : Transformer", "audio/jazz-niveau3.mp3"], ["Niveau 4 : Suno", "audio/jazz-suno.mp3"]] },
    { id: "casino", t: "Casino, application web collaborative", d: "Sept. – oct. 2026",
      p: "Mini-jeux avec mises, gains et classement des joueurs, développés en équipe.",
      s: "Python, Flask, SQLite, Git", l: [["Code GitHub", G + "Wintide/Integration-QPC---Casino"]] },
    { id: "archilog", t: "Archilog, gestionnaire de cagnottes", d: "Mars 2026",
      p: "Suivi de dépenses partagées et calcul des remboursements, avec tests unitaires.",
      s: "Python, Flask, SQLAlchemy, unittest", l: [["Code GitHub", G + "Romain-dev2/Projet_archilog_GestionnaireDeCagnotte"]] },
    { id: "sae-bu2", t: "SAÉ de deuxième année, projet de groupe", d: "BUT 2",
      p: "Projet de groupe réalisé en SAÉ, avec répartition des tâches et travail collaboratif sur Git.",
      s: "Travail en équipe, Git", l: [["Code GitHub", G + "Wintide/SAE_BUT2_Groupe1"]] },
    { id: "voyage", t: "Projet Web Voyage", d: "Projet web",
      p: "Site web autour du voyage.", s: "", l: [["Code GitHub", G + "Romain-dev2/Projet_WEB_Voyage"]] },
    { id: "bomberman", t: "Bomberman", d: "Projet de jeu",
      p: "Réalisation d’un jeu inspiré de Bomberman.", s: "", l: [["Code GitHub", G + "Romain-dev2/Projet_Bomberman"]] }
  ];
  var track = document.getElementById("track"), dots = document.getElementById("dots");
  projects.forEach(function (x, i) {
    var a = x.audio ? '<div class="levels"><h4>Écouter</h4>' + x.audio.map(function (m) {
      return '<div class="level"><span>' + m[0] + '</span><audio controls preload="none" src="' + m[1] + '"></audio></div>';
    }).join("") + "</div>" : "";
    var s = document.createElement("article");
    s.className = "slide"; s.setAttribute("aria-label", x.t);
    s.innerHTML = '<div class="shot"><span class="ph">' + x.t + '</span><img src="images/projets/' + x.id + '.png" alt="Capture du projet ' + x.t + '" onerror="this.remove()"></div>' +
      '<div class="info"><time>' + x.d + "</time><h3>" + x.t + "</h3><p>" + x.p + "</p>" +
      (x.s ? '<p class="stack">' + x.s + "</p>" : "") + a +
      '<p class="links">' + x.l.map(function (k) { return '<a class="btn ghost" href="' + k[1] + '" target="_blank" rel="noopener">' + k[0] + "</a>"; }).join("") + "</p></div>";
    track.appendChild(s);
    var b = document.createElement("button");
    b.setAttribute("aria-label", "Projet " + (i + 1)); b.onclick = function () { go(i); };
    dots.appendChild(b);
  });
  var slides = track.children, cur = 0;
  function go(i) { i = Math.max(0, Math.min(slides.length - 1, i)); track.scrollTo({ left: slides[i].offsetLeft - track.offsetLeft, behavior: "smooth" }); }
  function mark() {
    var w = slides[0].offsetWidth + 24;
    cur = Math.round(track.scrollLeft / w);
    Array.prototype.forEach.call(dots.children, function (d, i) { d.classList.toggle("on", i === cur); });
  }
  track.addEventListener("scroll", mark); mark();
  document.getElementById("prev").onclick = function () { go(cur - 1); };
  document.getElementById("next").onclick = function () { go(cur + 1); };
  track.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); go(cur + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(cur - 1); }
  });
  // un seul extrait audio à la fois
  track.addEventListener("play", function (e) {
    track.querySelectorAll("audio").forEach(function (a) { if (a !== e.target) a.pause(); });
  }, true);
  // fichier audio absent : message à la place du lecteur
  track.addEventListener("error", function (e) {
    if (e.target.tagName === "AUDIO") { var m = document.createElement("em"); m.textContent = "extrait bientôt disponible"; e.target.replaceWith(m); }
  }, true);
})();

// Portable : la barre de liens se masque en descendant (réapparaît en remontant), clavier du piano centré
(function () {
  var h = document.querySelector(".nav"), last = scrollY, busy = false;
  addEventListener("scroll", function () {
    if (busy) return; busy = true;
    requestAnimationFrame(function () {
      var y = scrollY;
      if (Math.abs(y - last) > 8) { h.classList.toggle("hide-links", y > last && y > 140); last = y; }
      busy = false;
    });
  }, { passive: true });
  var ps = document.querySelector(".piano-scroll");
  if (ps && ps.scrollWidth > ps.clientWidth) ps.scrollLeft = (ps.scrollWidth - ps.clientWidth) / 2;
})();