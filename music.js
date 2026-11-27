// Lecteur d'ambiance : lance/arrête audio/ambiance.mp3 (fichier fourni par Romain) avec fondu
(function () {
  var a = document.getElementById("ambient"), b = document.getElementById("music-btn"), fade;
  function ui(p) { b.setAttribute("aria-pressed", p); b.textContent = "♪ Ambiance" + (p ? " : on" : ""); document.body.classList.toggle("music-on", p); }
  function ramp(to, done) {
    clearInterval(fade);
    fade = setInterval(function () {
      a.volume = Math.max(0, Math.min(1, a.volume + (to > a.volume ? 0.05 : -0.05)));
      if (Math.abs(a.volume - to) < 0.051) { a.volume = to; clearInterval(fade); if (done) done(); }
    }, 60);
  }
  b.onclick = function () {
    if (a.paused) { a.volume = 0; a.play().then(function () { ui(true); ramp(0.5); }).catch(function () { b.textContent = "Ajoutez audio/ambiance.mp3"; }); }
    else { ui(false); ramp(0, function () { a.pause(); }); }
  };
  document.addEventListener("melody:start", function () { if (a.paused) b.onclick(); });   // la mélodie lance l'ambiance de fond
  addEventListener("pagehide", function () { clearInterval(fade); a.pause(); });
})();