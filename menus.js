/* Menus de l'en-tête (fiche « Menu de langue », « Menu des onglets ») : des <details> qui marchent sans script ;
   le script les referme : à l'ouverture de l'autre menu, à un appui ailleurs, à Échap,
   quand le focus du clavier sort du menu, au défilement, et après le choix d'un lien.
   Sans JavaScript : les menus s'ouvrent et se ferment par leur bouton.
   (Jusqu'au 12/12/2026, partage.js, qui partageait aussi l'adresse de la page depuis un téléphone.) */
(function () {
  'use strict';
  var menus = Array.prototype.slice.call(document.querySelectorAll('details[data-tink-menu]'));
  if (!menus.length) return;
  function ouvert() { return menus.some(function (d) { return d.open; }); }
  // Tout fermer, sauf le menu « garder ».
  function fermer(garder) { menus.forEach(function (d) { if (d !== garder && d.open) d.open = false; }); }
  function dans(t, sel) { return t && t.closest ? t.closest(sel) : null; }
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.matches && d.matches('details[data-tink-menu]') && d.open) fermer(d);
  }, true);
  // Un appui dans un menu referme seulement l'autre ; un appui ailleurs les referme tous.
  document.addEventListener('pointerdown', function (e) {
    if (!ouvert()) return;
    fermer(dans(e.target, 'details[data-tink-menu]'));
  });
  // Échap : le focus revient sur le bouton du menu qu'il quitte.
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !ouvert()) return;
    var d = null;
    menus.forEach(function (x) { if (x.open) d = x; });
    var revenir = !!d && d.contains(document.activeElement);
    fermer();
    if (revenir) { var s = d.querySelector('summary'); if (s) s.focus(); }
  });
  document.addEventListener('click', function (e) { if (dans(e.target, 'details[data-tink-menu] a')) fermer(); });
  document.addEventListener('focusout', function (e) {
    var d = dans(e.target, 'details[data-tink-menu]');
    if (d && d.open && e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false;
  });
  window.addEventListener('scroll', function () { if (ouvert()) fermer(); }, { passive: true });
})();
