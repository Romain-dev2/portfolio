// Menu Musiques : choix des partitions jouées par le piano
(function () {
  var b = document.getElementById("music-btn"), panel = document.getElementById("amb-panel");
  function menu(open) { panel.hidden = !open; b.setAttribute("aria-expanded", open); b.classList.toggle("act", open); }
  b.onclick = function (e) { e.stopPropagation(); menu(panel.hidden); };
  panel.addEventListener("click", function (e) { if (e.target.closest("#playlist button")) menu(false); });   // choisir un morceau referme le menu
  document.addEventListener("click", function (e) { if (!panel.hidden && !e.target.closest(".amb")) menu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") menu(false); });
  // quand le piano joue : ciel plus lumineux, feu qui s'anime
  document.addEventListener("melody:state", function (e) { document.body.classList.toggle("music-on", e.detail); });
})();