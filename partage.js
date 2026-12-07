/* Encart « écran tactile » : partager le lien de la page, sinon le copier, sinon rien.
   Sans ce script, la partie partage reste cachée : la phrase et l'adresse suffisent. */
(function () {
  'use strict';
  var bloc = document.getElementById('partage');
  var bouton = document.getElementById('partage-bouton');
  var ligne = document.getElementById('partage-texte');
  if (!bloc || !bouton || !ligne) return;

  var LIEN = 'https://tink.here/';
  var android = document.documentElement.classList.contains('cas-android');
  // Choix de l'état, dans l'ordre : feuille de partage, copie, rien.
  var mode = typeof navigator.share === 'function' ? 'feuille'
    : (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') ? 'copie' : null;
  if (!mode) return;
  var E = mode === 'feuille' ? {
    label: 'Partager le lien',
    aide: android ? 'Envoie-toi le lien par message, pour l’ouvrir sur ton Mac.' : 'Depuis un iPhone, AirDrop ouvre la page sur ton Mac.',
    ok: 'Lien partagé. Ouvre-le sur ton Mac.',
    echec: 'Le partage n’a pas marché. Sur ton Mac, tape tink.here.'
  } : {
    label: 'Copier le lien',
    aide: 'Colle-le dans un message ou une note, pour le retrouver sur ton Mac.',
    ok: 'Lien copié. Colle-le dans un message ou une note, pour le retrouver sur ton Mac.',
    echec: 'La copie n’a pas marché. Sur ton Mac, tape tink.here.'
  };
  bouton.textContent = E.label;
  ligne.textContent = E.aide;
  bloc.hidden = false;

  function dire(t) { ligne.textContent = t; }

  bouton.addEventListener('click', function () {
    dire(E.aide);
    if (mode === 'feuille') {
      // Appelé dans le gestionnaire du clic, sans attente : sinon le navigateur refuse.
      var p;
      try { p = navigator.share({ title: 'Tink, dictée pour Mac', url: LIEN }); }
      catch (e) { return dire(E.echec); }
      Promise.resolve(p).then(function () { dire(E.ok); }, function (e) {
        if (!e || e.name !== 'AbortError') dire(E.echec);
      });
    } else {
      navigator.clipboard.writeText(LIEN).then(function () { dire(E.ok); }, function () { dire(E.echec); });
    }
  });
})();
