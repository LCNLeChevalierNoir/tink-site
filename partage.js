/* Partage du lien et barre de téléchargement (page française, à la racine).
   - Encart « écran tactile » : partager le lien de la page, sinon le copier, sinon rien.
     Sans ce script, la partie partage reste cachée : la phrase et l'adresse suffisent.
   - Barre (dessinée par Claude Design, fiche « Barre de téléchargement ») : fixée en haut, montrée une fois le bloc
     du haut passé derrière elle, retirée tant que le bouton de l'étape 1 est entier à l'écran. Sur ordinateur, le
     bouton ; sur téléphone, l'adresse et le partage, qui partagent l'état de l'encart. Téléphone sans partage ni
     copie : pas de barre. Sans ce script : pas de barre. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var LIEN = 'https://tink.here/';
  var android = document.documentElement.classList.contains('cas-android');
  var tactile = window.matchMedia ? window.matchMedia('(hover: none) and (pointer: coarse)') : null;
  function telephone() { return android || !!(tactile && tactile.matches); }

  // Choix de l'état, dans l'ordre : feuille de partage, copie, rien.
  var mode = typeof navigator.share === 'function' ? 'feuille'
    : (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') ? 'copie' : null;
  var E = mode === 'feuille' ? {
    label: 'Partager le lien',
    aide: android ? 'Envoie-toi le lien par message, pour l’ouvrir sur ton Mac.' : 'Depuis un iPhone, AirDrop ouvre la page sur ton Mac.',
    ok: 'Lien partagé. Ouvre-le sur ton Mac.',
    echec: 'Le partage n’a pas marché. Sur ton Mac, tape tink.here.',
    barreOk: 'Lien partagé'
  } : mode === 'copie' ? {
    label: 'Copier le lien',
    aide: 'Colle-le dans un message ou une note, pour le retrouver sur ton Mac.',
    ok: 'Lien copié. Colle-le dans un message ou une note, pour le retrouver sur ton Mac.',
    echec: 'La copie n’a pas marché. Sur ton Mac, tape tink.here.',
    barreOk: 'Lien copié'
  } : null;
  var BARRE_AIDE = 'À ouvrir sur ton Mac', BARRE_ECHEC = 'Ça n’a pas marché. À taper sur ton Mac';

  var bloc = $('partage'), bouton = $('partage-bouton'), ligne = $('partage-texte');
  var barre = $('barre'), barreBouton = $('barre-bouton'), barreTexte = $('barre-texte');

  // Un seul état pour l'encart et la barre : null (aide), 'ok' ou 'echec'. L'annonce vient de la ligne de l'encart.
  function dire(k) {
    if (ligne) ligne.textContent = k === 'ok' ? E.ok : k === 'echec' ? E.echec : E.aide;
    if (barreTexte) barreTexte.textContent = k === 'ok' ? E.barreOk : k === 'echec' ? BARRE_ECHEC : BARRE_AIDE;
  }
  function partager() {
    dire(null);
    if (mode === 'feuille') {
      // Appelé dans le gestionnaire du clic, sans attente : sinon le navigateur refuse.
      var p;
      try { p = navigator.share({ title: 'Tink, dictée pour Mac', url: LIEN }); }
      catch (e) { return dire('echec'); }
      Promise.resolve(p).then(function () { dire('ok'); }, function (e) {
        if (!e || e.name !== 'AbortError') dire('echec');
      });
    } else {
      navigator.clipboard.writeText(LIEN).then(function () { dire('ok'); }, function () { dire('echec'); });
    }
  }
  if (E) {
    if (bloc && bouton && ligne) { bouton.textContent = E.label; bouton.addEventListener('click', partager); bloc.hidden = false; }
    if (barreBouton) { barreBouton.textContent = E.label; barreBouton.addEventListener('click', partager); }
    dire(null);
  }

  // Barre de téléchargement.
  if (!barre) return;
  var montree = false, image = 0;
  var DESCEND = 'transform .22s cubic-bezier(.2,.7,.2,1), visibility 0s';
  var REMONTE = 'transform .16s cubic-bezier(.4,0,1,1), visibility 0s linear .16s';
  // Le premier repère affiché : la ligne du bouton ou l'encart (« haut »), le bouton de l'étape 1 (« etape »).
  function repere(k) {
    var l = document.querySelectorAll('[data-tink-cta="' + k + '"]');
    for (var i = 0; i < l.length; i++) if (l[i].getClientRects().length) return l[i];
    return null;
  }
  function voulue() {
    if (barre.hidden) return false;
    var H = barre.offsetHeight, haut = repere('haut'), etape = repere('etape');
    // Montrée quand le bloc du haut est passé tout entier derrière elle…
    var voir = !!haut && haut.getBoundingClientRect().bottom < H;
    // … sauf tant que le bouton de l'étape 1 est entier à l'écran, sous la barre.
    if (voir && etape) { var r = etape.getBoundingClientRect(); voir = r.top < H || r.bottom > window.innerHeight; }
    // Elle ne se retire pas sous le focus du clavier.
    if (!voir) { try { voir = !!barre.querySelector(':focus-visible'); } catch (e) {} }
    return voir;
  }
  function poser(v, anime) {
    montree = v;
    barre.style.transition = anime ? (v ? DESCEND : REMONTE) : 'none';
    barre.style.transform = v ? 'none' : 'translateY(calc(-100% - 1px))';
    barre.style.visibility = v ? 'visible' : 'hidden';
  }
  function mesurer() {
    image = 0;
    barre.hidden = telephone() && !E;
    var v = voulue();
    if (v !== montree) poser(v, true);
  }
  function tic() { if (!image) image = requestAnimationFrame(mesurer); }

  barre.hidden = telephone() && !E;
  poser(voulue(), false);
  window.addEventListener('scroll', tic, { passive: true });
  window.addEventListener('resize', tic);
  document.addEventListener('focusout', tic);
  if (tactile) { if (tactile.addEventListener) tactile.addEventListener('change', tic); else if (tactile.addListener) tactile.addListener(tic); }
  window.addEventListener('load', tic);
})();
