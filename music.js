// Menu Ambiance : ambiance sonore (audio/ambiance.mp3, avec fondu) + choix des partitions jouées par le piano
(function () {
  var a = document.getElementById("ambient"), b = document.getElementById("music-btn"), t = document.getElementById("amb-toggle"), panel = document.getElementById("amb-panel"), fade;
  function ui(p) { t.setAttribute("aria-pressed", p); t.textContent = "Ambiance sonore : " + (p ? "on" : "off"); document.body.classList.toggle("music-on", p); }
  function ramp(to, done) {
    clearInterval(fade);
    fade = setInterval(function () {
      a.volume = Math.max(0, Math.min(1, a.volume + (to > a.volume ? 0.05 : -0.05)));
      if (Math.abs(a.volume - to) < 0.051) { a.volume = to; clearInterval(fade); if (done) done(); }
    }, 60);
  }
  function toggle() {
    if (a.paused) { a.volume = 0; a.play().then(function () { ui(true); ramp(0.5); }).catch(function () { t.textContent = "Ajoutez audio/ambiance.mp3"; }); }
    else { ui(false); ramp(0, function () { a.pause(); }); }
  }
  function menu(open) { panel.hidden = !open; b.setAttribute("aria-expanded", open); b.classList.toggle("act", open); }
  t.onclick = toggle;
  b.onclick = function (e) { e.stopPropagation(); menu(panel.hidden); };
  panel.addEventListener("click", function (e) { if (e.target.closest("#playlist button")) menu(false); });   // choisir une partition referme le menu
  document.addEventListener("click", function (e) { if (!panel.hidden && !e.target.closest(".amb")) menu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") menu(false); });
  document.addEventListener("melody:start", function () { if (a.paused) toggle(); });   // la mélodie lance l'ambiance de fond
  addEventListener("pagehide", function () { clearInterval(fade); a.pause(); });
})();