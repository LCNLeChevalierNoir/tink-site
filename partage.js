/* Partage du lien et en-tête. Une seule copie du script pour toutes les langues :
   textes et adresse viennent de l'élément caché #tink-textes de la page (data-partage-url, data-partager…, data-copier…).
   - Encart « écran tactile » : partager l'adresse de la page (feuille de partage, AirDrop sur iPhone), sinon la copier.
     Sans partage ni copie possibles : rien sous l'adresse.
   - En-tête (fiche « Bouton de l'en-tête ») : sur téléphone, le même partage ; son message s'affiche dans une bulle
     sous l'en-tête. Une réussite s'efface après 8 s, un échec reste. Le message s'affiche là où l'on a appuyé, jamais aux deux endroits.
   - Menus de l'en-tête (fiche « Menu de langue », « Menu des onglets ») : des <details> qui marchent sans script ;
     le script les referme, eux et la bulle : à l'ouverture de l'autre menu, à un appui ailleurs, à Échap,
     quand le focus du clavier sort du menu, au défilement, et après le choix d'un lien.
   Sans JavaScript : pas de partage ; les menus s'ouvrent et se ferment par leur bouton. */
(function () {
  'use strict';
  var src = document.getElementById('tink-textes');
  if (!src) return;
  function tx(k) { return src.getAttribute('data-' + k) || ''; }
  function $(id) { return document.getElementById(id); }
  var android = document.documentElement.classList.contains('cas-android');

  // Partage : feuille de partage, sinon copie, sinon rien.
  var lien = tx('partage-url');
  var mode = !lien ? null : typeof navigator.share === 'function' ? 'feuille'
    : (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') ? 'copie' : null;
  var E = mode === 'feuille'
    ? { bouton: tx('partager'), aide: tx(android ? 'partager-aide-android' : 'partager-aide'), ok: tx('partager-ok'), echec: tx('partager-echec') }
    : mode === 'copie'
    ? { bouton: tx('copier'), aide: tx('copier-aide'), ok: tx('copier-ok'), echec: tx('copier-echec') }
    : null;
  if (E && !E.bouton) E = null;

  var bloc = $('partage'), bouton = $('partage-bouton'), ligne = $('partage-texte');
  var tete = $('tete-partage'), teteBouton = $('tete-partage-bouton'), teteMot = $('tete-partage-mot'), bulle = $('tete-bulle');
  var minuteur = 0;

  function ecrireEncart(k) { if (ligne && E) ligne.textContent = k === 'ok' ? E.ok : k === 'echec' ? E.echec : E.aide; }
  // La bulle : vide et cachée au repos ; le role="status" qui la contient annonce le message.
  function ecrireBulle(k) {
    clearTimeout(minuteur);
    if (!bulle) return;
    if (!k) { bulle.hidden = true; bulle.textContent = ''; return; }
    bulle.textContent = k === 'ok' ? E.ok : E.echec;
    bulle.hidden = false;
    if (k === 'ok') minuteur = setTimeout(function () { ecrireBulle(null); }, 8000);
  }
  function bulleOuverte() { return !!bulle && !bulle.hidden; }
  // ou : 'encart' ou 'tete'. Le message va là où l'on a appuyé ; l'autre endroit revient au repos.
  function dire(k, ou) {
    if (ou === 'tete') { ecrireEncart(null); ecrireBulle(k); }
    else { ecrireBulle(null); ecrireEncart(k); }
  }
  function partager(ou) {
    fermer();
    dire(null, ou);
    if (mode === 'feuille') {
      var p; try { p = navigator.share({ title: tx('partage-titre'), url: lien }); } catch (e) { return dire('echec', ou); }
      Promise.resolve(p).then(function () { dire('ok', ou); }, function (e) { if (!e || e.name !== 'AbortError') dire('echec', ou); });
    } else {
      navigator.clipboard.writeText(lien).then(function () { dire('ok', ou); }, function () { dire('echec', ou); });
    }
  }
  if (E) {
    if (bloc && bouton && ligne) { bouton.textContent = E.bouton; bouton.addEventListener('click', function () { partager('encart'); }); bloc.hidden = false; }
    if (tete && teteBouton && teteMot) {
      teteMot.textContent = E.bouton;
      teteBouton.setAttribute('aria-label', E.bouton);
      var signe = tete.querySelector('[data-mode="' + mode + '"]');
      if (signe) signe.removeAttribute('hidden');
      teteBouton.addEventListener('click', function () { partager('tete'); });
      tete.hidden = false;
    }
    ecrireEncart(null);
  }

  // Menus de l'en-tête.
  var menus = Array.prototype.slice.call(document.querySelectorAll('details[data-tink-menu]'));
  function ouvert() { return bulleOuverte() || menus.some(function (d) { return d.open; }); }
  // Tout fermer, sauf le menu « garder ».
  function fermer(garder) {
    menus.forEach(function (d) { if (d !== garder && d.open) d.open = false; });
    if (bulleOuverte()) ecrireBulle(null);
  }
  function dans(t, sel) { return t && t.closest ? t.closest(sel) : null; }
  document.addEventListener('toggle', function (e) {
    var d = e.target;
    if (d && d.matches && d.matches('details[data-tink-menu]') && d.open) fermer(d);
  }, true);
  document.addEventListener('pointerdown', function (e) {
    if (!ouvert()) return;
    var sur = dans(e.target, 'details[data-tink-menu], [data-tink-partage]');
    if (!sur) return fermer();
    // Un appui dans un menu ou sur le partage referme seulement l'autre menu ; la bulle reste (l'adresse s'y sélectionne).
    menus.forEach(function (d) { if (d !== sur && d.open) d.open = false; });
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
