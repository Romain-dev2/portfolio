// Piano jouable : 3 octaves (Do3 à Do6), polyphonie, pédale, vélocité, MIDI
(function () {
  var LO = 48, HI = 84, FR = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
  var BLACK = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 };
  var CODES = ["KeyA", "KeyW", "KeyS", "KeyE", "KeyD", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyK", "KeyO", "KeyL", "KeyP", "Semicolon"];
  var piano = document.getElementById("piano"), keys = {}, voices = {}, pedal = false, base = 60, ctx, master;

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
    master.connect(comp); master.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(ctx.destination);
  }
  function damp(v) {
    var t = ctx.currentTime;
    v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.setTargetAtTime(0, t, 0.09);
    v.o.forEach(function (o) { o.stop(t + 0.8); });
  }
  function noteOn(m, vel, ui) {
    init(); if (voices[m]) damp(voices[m]);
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
    if (!pedal) { damp(v); delete voices[m]; }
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

  // mélodie originale (ré mineur, 66 bpm) : main droite + arpèges main gauche, jouée par le même moteur que le clavier
  var MEL = [[69,1],[74,1],[76,2],[77,1],[76,1],[74,2],[72,1],[69,1],[67,2],[69,1],[72,1],[76,2],[74,3],[0,1],[77,1],[79,1],[81,2],[79,1],[77,1],[76,1],[72,1],[74,1],[73,1],[69,2],[74,4]];
  var CH = [[50,53,57],[55,58,62],[53,57,60],[48,52,55],[50,53,57],[55,58,62],[53,57,60],[57,61,64],[50,53,57]];
  var BEAT = 60000 / 66, pb = document.getElementById("play-mel"), rb = document.getElementById("replay-mel");
  var ev = [], ei = 0, tick = null, mt0 = 0, playing = false;
  (function () {   // événements [temps ms, type (0 relâcher, 1 pédale, 2 jouer, 3 fin), note, vélocité]
    var t = 0, i;
    MEL.forEach(function (n) { if (n[0]) { ev.push([t * BEAT, 2, n[0], 0.6 + 0.12 * Math.sin(t)]); ev.push([(t + n[1] * 0.95) * BEAT, 0, n[0]]); } t += n[1]; });
    CH.forEach(function (c, b) { ev.push([b * 4 * BEAT - 1, 1]); c.forEach(function (n, k) { ev.push([(b * 4 + k * 0.5) * BEAT, 2, n, 0.42]); ev.push([(b * 4 + 3) * BEAT, 0, n]); }); });
    ev.push([t * BEAT + 2500, 3]);
    ev.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
  })();
  // Bach, Prélude n°1 en do majeur BWV 846 (domaine public), mesures 1 à 11 puis accord final
  var evOrig = ev, evBach = [];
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
  function seq(B, a, v) { var e = [], t = 0; a.forEach(function (n) { if (n[0]) { e.push([t * B, 2, n[0], v]); e.push([(t + n[1] * 0.96) * B, 0, n[0]]); } t += n[1]; }); return e; }
  function arp(B, chs) { var e = []; chs.forEach(function (c, b) { e.push([b * 4 * B - 1, 1]); [0, 1, 2, 3, 2, 1, 2, 3].forEach(function (p, i) { var t = (b * 4 + i / 2) * B; e.push([t, 2, c[p], 0.38]); e.push([t + 2.5 * B, 0, c[p]]); }); }); return e; }
  function pedalEv(B, ts) { return ts.map(function (t) { return [t * B - 1, 1]; }); }
  function done(e) { e.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); e.push([e[e.length - 1][0] + 2500, 3]); return e; }
  var PIECES = { orig: evOrig, bach: evBach };
  (function () {
    var A = [[64,1],[64,1],[65,1],[67,1],[67,1],[65,1],[64,1],[62,1],[60,1],[60,1],[62,1],[64,1]], E1 = [[64,1.5],[62,.5],[62,2]], E2 = [[62,1.5],[60,.5],[60,2]];
    var Bm = [[62,1],[62,1],[64,1],[60,1],[62,1],[64,.5],[65,.5],[64,1],[60,1],[62,1],[64,.5],[65,.5],[64,1],[62,1],[60,1],[62,1],[55,2]];
    var bass = [[48,4],[55,4],[48,4],[55,4],[48,4],[55,4],[48,4],[55,4],[55,4],[55,4],[55,4],[48,2],[55,2],[48,4],[55,4],[48,4],[55,2],[48,2]], p = [], i;
    for (i = 0; i < 16; i++) p.push(i * 4);
    PIECES.ode = done(seq(540, A.concat(E1, A, E2, Bm, A, E2), 0.64).concat(seq(540, bass, 0.4), pedalEv(540, p)));
    var F = [[76,1],[75,1],[76,1],[75,1],[76,1],[71,1],[74,1],[72,1]];
    var mel = F.concat([[69,3],[60,1],[64,1],[69,1],[71,3],[64,1],[68,1],[71,1],[72,3]], F, [[69,3],[60,1],[64,1],[69,1],[71,3],[64,1],[72,1],[71,1],[69,4]]);
    var lh = [[0,8],[57,1],[64,1],[69,1],[0,3],[52,1],[56,1],[59,1],[0,3],[57,1],[64,1],[69,1],[0,8],[57,1],[64,1],[69,1],[0,3],[52,1],[56,1],[59,1],[0,3],[57,4]];
    PIECES.elise = done(seq(170, mel, 0.6).concat(seq(170, lh, 0.36), pedalEv(170, [0, 8, 14, 20, 23, 31, 37, 43])));
    var D = [50,57,62,66], Aa = [52,57,61,64], Bb = [54,59,62,66], Fs = [54,57,61,66], G = [55,59,62,67];
    var can = [[78,2],[76,2],[74,2],[73,2],[71,2],[69,2],[71,2],[73,2],[74,2],[73,2],[71,2],[69,2],[67,2],[66,2],[67,2],[69,2],[74,4]];
    PIECES.canon = done(seq(600, can, 0.62).concat(arp(600, [D, Aa, Bb, Fs, G, D, G, Aa, D])));
    var Em = [52,59,64,67], C = [48,55,60,64], Gg = [55,59,62,67], Dd = [50,57,62,66];
    var riv = [[71,2],[74,1],[76,1],[79,2],[76,2],[74,1.5],[71,.5],[67,2],[69,2],[66,1],[69,1],[71,2],[74,1],[79,1],[81,2],[79,1],[76,1],[74,3],[0,1],[76,4]];
    PIECES.rivages = done(seq(780, riv, 0.62).concat(arp(780, [Em, C, Gg, Dd, Em, C, Dd, Em])));
  })();
  // compositions originales « dans l'esprit » de jeux (aucune mélodie de leurs bandes originales)
  (function () {
    var G = [55,59,62,67], D = [50,57,62,66], Em = [52,59,64,67], C = [48,55,60,64];
    PIECES.camp = done(seq(640, [[74,1],[71,1],[67,2],[69,2],[66,1],[69,1],[71,1],[67,1],[64,2],[72,2],[67,1],[64,1],[74,1],[79,1],[74,2],[78,2],[74,1],[69,1],[76,1],[72,1],[67,2],[71,2],[67,2]], 0.6).concat(arp(640, [G, D, Em, C, G, D, C, G])));
    var Dm = [50,57,62,65], Bb = [53,58,62,65], F = [53,57,60,65], C2 = [48,55,64,67];
    PIECES.neon = done(seq(700, [[69,1.5],[72,.5],[74,2],[72,1],[70,1],[69,2],[69,1.5],[72,.5],[77,2],[76,2],[72,1],[67,1],[74,1],[77,1],[81,2],[79,1],[77,1],[74,2],[76,2],[72,2],[74,4]], 0.6).concat(arp(700, [Dm, Bb, F, C2, Dm, Bb, C2, Dm])));
    var Cc = [48,55,60,64], Am = [57,60,64,69], Ff = [53,57,60,65], Gg = [55,59,62,67];
    PIECES.spring = done(seq(720, [[76,2],[79,1],[76,1],[81,2],[79,1],[76,1],[77,2],[76,1],[72,1],[74,2],[71,2],[72,1],[76,1],[79,2],[81,2],[77,2],[79,2],[74,2],[76,4]], 0.58).concat(arp(720, [Cc, Am, Ff, Gg, Cc, Ff, Gg, Cc])));
  })();
  // trois autres compositions originales « dans l'esprit » de jeux
  (function () {
    var Am7 = [57,60,64,67], Dm7 = [50,57,60,65], G7 = [55,59,62,65], Cm7 = [48,55,59,64];
    PIECES.deathdoor = done(seq(620, [[76,1],[72,.5],[69,.5],[71,2],[74,1],[69,1],[72,2],[71,1],[74,.5],[77,.5],[76,2],[72,3],[0,1],[76,1],[79,1],[76,.5],[72,.5],[71,1],[74,.5],[77,.5],[81,1],[77,2],[79,1],[77,1],[74,1],[71,1],[72,4]], 0.6).concat(arp(620, [Am7, Dm7, G7, Cm7, Am7, Dm7, G7, Cm7])));
    var Dm = [50,57,62,65], A = [52,57,61,64], Gm = [55,58,62,67];
    PIECES.hades = done(seq(400, [[74,.5],[77,.5],[81,1],[79,.5],[77,.5],[74,1],[73,.5],[76,.5],[81,1],[79,.5],[76,.5],[73,1],[74,.5],[77,.5],[81,1],[82,.5],[81,.5],[77,1],[79,.5],[77,.5],[74,1],[70,1],[67,1],[74,.5],[77,.5],[81,1],[79,.5],[77,.5],[74,1],[73,.5],[76,.5],[79,1],[81,1],[79,1],[77,1],[74,1],[70,1],[74,1],[74,4]], 0.7).concat(arp(400, [Dm, A, Dm, Gm, Dm, A, Gm, Dm])));
    var Bm = [54,59,62,66], G = [55,59,62,67], D = [50,57,62,66];
    PIECES.celeste = done(seq(560, [[71,1],[74,1],[78,2],[79,2],[78,1],[74,1],[74,1],[78,1],[81,2],[81,1],[78,1],[76,2],[71,1],[74,1],[78,1],[83,1],[83,2],[81,1],[79,1],[81,1],[78,1],[76,1],[73,1],[74,4]], 0.58).concat(arp(560, [Bm, G, D, A, Bm, G, A, D])));
  })();
  var sel = document.getElementById("piece"), wrap = document.querySelector(".keys-wrap");
  sel.onchange = function () { if (playing) mstart(); };
  function mui(p) { playing = p; pb.textContent = p ? "■ Arrêter la mélodie" : "▶ Jouer la mélodie"; pb.setAttribute("aria-pressed", p); pb.classList.toggle("act", p); markList(); }
  function showPiano() {   // le piano ne bouge pas : c'est la page qui défile jusqu'à lui s'il n'est pas entièrement visible
    var r = wrap.getBoundingClientRect();
    if (r.top >= 0 && r.bottom <= window.innerHeight) return;
    var calm = (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || document.querySelector(".no-motion");
    wrap.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "center" });
  }
  function mstop() {
    clearInterval(tick); tick = null;
    for (var n = LO; n <= HI; n++) if (voices[n]) noteOff(n);
    setPedal(false); mui(false);
  }
  function run() {
    var now = performance.now() - mt0;
    while (ei < ev.length && ev[ei][0] <= now) {
      var e = ev[ei++];
      if (e[1] === 2) noteOn(e[2], e[3]);
      else if (e[1] === 0) noteOff(e[2]);
      else if (e[1] === 1) { setPedal(false); setPedal(true); }
      else { mstop(); return; }
    }
  }
  function mstart() { init(); mstop(); ev = PIECES[sel.value] || evOrig; ei = 0; document.dispatchEvent(new Event("melody:start")); mt0 = performance.now(); setPedal(true); mui(true); showPiano(); run(); tick = setInterval(run, 20); }

  // Playlist : générée depuis le <select> caché, un clic lance le morceau
  var plb = document.getElementById("pl-btn"), pl = document.getElementById("playlist");
  Array.prototype.forEach.call(sel.options, function (o) {
    var li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.dataset.v = o.value; b.textContent = o.textContent;
    b.onclick = function () { sel.value = o.value; mstart(); };
    li.appendChild(b); pl.appendChild(li);
  });
  plb.onclick = function () { var open = pl.hidden; pl.hidden = !open; plb.setAttribute("aria-expanded", open); plb.classList.toggle("act", open); };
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
  if (navigator.requestMIDIAccess) navigator.requestMIDIAccess().then(function (a) {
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
    bind(); a.onstatechange = bind;
  }, function () {});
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