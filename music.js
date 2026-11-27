// Menu Musiques : choix des partitions jouées par le piano (feuille du bas sur portable)
(function () {
  var b = document.getElementById("music-btn"), panel = document.getElementById("amb-panel"), close = document.getElementById("amb-close"), fab = document.getElementById("stop-fab"), pb = document.getElementById("play-mel");
  function menu(open) { panel.hidden = !open; b.setAttribute("aria-expanded", open); b.classList.toggle("act", open); document.body.classList.toggle("menu-open", open); }
  b.onclick = function (e) { e.stopPropagation(); menu(panel.hidden); };
  close.onclick = function () { menu(false); b.focus(); };
  panel.addEventListener("click", function (e) { if (e.target.closest("#playlist button")) menu(false); });   // choisir un morceau referme le menu
  document.addEventListener("click", function (e) { if (!panel.hidden && !e.target.closest(".amb")) menu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { menu(false); b.focus(); } });
  fab.onclick = function () { pb.click(); };   // bouton « Arrêter la musique » toujours accessible à l'écran
  // quand le piano joue : ciel plus lumineux, feu qui s'anime, bouton d'arrêt visible
  document.addEventListener("melody:state", function (e) { document.body.classList.toggle("music-on", e.detail); });
})();