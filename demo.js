/* Démonstration du haut de page : la touche 🌐, le badge, le message et la correction apprise.
   Mêmes durées et mêmes textes que le prototype de la page.
   Sans ce script, la page montre l'état écrit dans le HTML (première phrase, badge « Parle » dessiné). */
(function () {
  'use strict';
  var DB = window.DictationBadge;
  var host = document.getElementById('demo-badge');
  var key = document.getElementById('demo-touche');
  var texteA = document.getElementById('demo-texte');
  var mot = document.getElementById('demo-mot');
  var texteB = document.getElementById('demo-texte-b');
  var consigne = document.getElementById('demo-consigne');
  var curseur = document.getElementById('demo-curseur');
  var curseurMot = document.getElementById('demo-curseur-mot');
  var rejouer = document.getElementById('demo-rejouer');
  if (!DB || !host || !key || !texteA || !mot || !texteB || !consigne) return;

  // Textes de la page : l'élément caché #tink-textes, un attribut data-<clé> par texte (fiche de portage, « Textes des scripts »).
  // Une seule copie du script pour toutes les langues. Sans ces textes, la page garde l'état écrit dans le HTML, comme sans JavaScript.
  var src = document.getElementById('tink-textes');
  function tx(k) { return (src && src.getAttribute('data-' + k)) || ''; }
  if (!tx('phrase-1') || !tx('consigne-idle')) return;
  // Phrases « dictées », collées d'un bloc l'une après l'autre ; une espace ouvre la deuxième et la troisième
  // (data-phrase-sep la remplace : vide en japonais, qui s'écrit sans espaces).
  // La deuxième contient le mot mal écrit (W.bad). Une fois le mot appris, Tink l'écrit juste (W.good).
  // Sans data-mot-faux ni data-mot-juste (page japonaise : Tink n'apprend rien d'un texte japonais), pas de correction.
  var sep = src.hasAttribute('data-phrase-sep') ? src.getAttribute('data-phrase-sep') : ' ';
  var S = [tx('phrase-1'), sep + tx('phrase-2'), sep + tx('phrase-3')];
  var W = { bad: tx('mot-faux'), good: tx('mot-juste') };
  var fixes = !!(W.bad && W.good);
  // Durées, en ms (fiche de portage).
  var D = { hold: 180, dbl: 350, arm: 500, min: 700, write: 700, autoWait: 700, autoTalk: [3800, 2000, 1600], autoRest: 2400, autoEnd: 4000, fixWait: 1300, fixSel: 500, fixKey: 80, fixBack: 500, learnWait: 700, learnHold: 2600, learnRest: 3600 };
  // Consignes sous la touche : data-consigne-<état> (idle, auto, arming, hold, latched, writing, pasted, tap, short, fix, learned, again).
  var H = {};
  ['idle', 'auto', 'arming', 'hold', 'latched', 'writing', 'pasted', 'tap', 'short', 'fix', 'learned', 'again'].forEach(function (k) { H[k] = tx('consigne-' + k); });

  var m = { ph: 'idle', latched: false, auto: false, pressed: false, text: '', hint: 'idle', demo: false, note: null, fix: null };
  var T = [], n = 0, loop = false, due = false, vis = true, learned = false, learnDue = false, fixOn = false;
  var badge, K, ac, ca, caM, io, isDown = false, kind = null, lastTap = 0, holdT, tapT, armT, t0 = 0;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var rm = function () { return !!(mq && mq.matches); };

  function txt(el, s) { if (el.textContent !== s) el.textContent = s; }
  function render() {
    var live = m.ph === 'arming' || m.ph === 'listening';
    var k = m.ph === 'idle' && m.note ? m.note : m.auto || m.demo ? 'auto' : m.ph === 'writing' ? 'writing' : live ? (m.latched ? 'latched' : m.ph === 'arming' ? 'arming' : 'hold') : m.hint;
    var fx = m.fix, t = m.text;
    txt(texteA, fx ? t.slice(0, fx.at) : t);
    txt(mot, fx ? fx.w : '');
    txt(texteB, fx ? t.slice(fx.at + W.bad.length) : '');
    mot.style.background = fx && fx.sel ? '#DAD8CE' : 'transparent';
    if (curseurMot) curseurMot.style.display = fx && !fx.sel ? 'inline-block' : 'none';
    if (curseur) curseur.style.display = fx ? 'none' : 'inline-block';
    consigne.setAttribute('aria-live', m.auto || m.demo ? 'off' : 'polite');
    txt(consigne, H[k] || H.idle);
    key.style.transform = m.pressed ? 'translateY(1px) scale(.96)' : 'none';
    key.style.boxShadow = live ? '0 0 0 4px rgba(244,100,29,.32)' : '0 0 0 0 rgba(244,100,29,0)';
  }
  function put(o) { for (var p in o) m[p] = o[p]; render(); }
  function later(ms, fn) { var id = setTimeout(fn, ms); T.push(id); return id; }
  function halt() { T.forEach(clearTimeout); T = []; clearTimeout(holdT); clearTimeout(tapT); }

  // Boucle : repart quand le cadre est visible, l'onglet au premier plan et la démonstration au repos.
  function next() {
    if (!badge || !loop || !due || !vis || document.hidden || m.ph !== 'idle') return;
    due = false; later(D.autoWait, autoplay);
  }

  function blink() {
    [ca, caM].forEach(function (a) { if (a) a.cancel(); }); ca = caM = null;
    if (rm()) return;
    var go = function (e) { return e && e.animate ? e.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0, offset: 1 }], { duration: 1060, iterations: Infinity }) : null; };
    ca = go(curseur); caM = go(curseurMot);
  }
  function reset(o) {
    halt(); if (fixOn) fixEnd(); if (badge) badge.hideNow(); isDown = false; kind = null;
    var base = { ph: 'idle', latched: false, auto: false, demo: false, pressed: false, hint: 'idle', note: null, fix: null };
    if (o) for (var p in o) base[p] = o[p];
    put(base);
  }
  // Le « tink » : seulement après un appui du visiteur, jamais en lecture automatique.
  function tink() {
    if (m.auto || !ac) return;
    try {
      var o = ac.createOscillator(), g = ac.createGain(), now = ac.currentTime;
      o.type = 'sine'; o.frequency.value = 1568;
      g.gain.setValueAtTime(0.0001, now); g.gain.exponentialRampToValueAtTime(0.06, now + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(now + 0.2);
    } catch (e) {}
  }

  // Lecture automatique : la touche est « tenue », puis relâchée.
  function autoplay() {
    if (!badge || !loop || m.ph !== 'idle') return;
    if (!vis || document.hidden) { due = true; return; }
    var j = n % S.length;
    if (!j) { learned = false; learnDue = false; } // la boucle repart de zéro : le mot est oublié
    var o = { auto: true, demo: true, pressed: true }; if (!j) o.text = '';
    put(o);
    begin(false);
    later(D.arm + D.autoTalk[j], function () { if (m.auto) { put({ pressed: false }); finish(); } });
  }
  function begin(latched) {
    clearTimeout(tapT);
    badge.go('arming'); put({ ph: 'arming', latched: latched, note: null });
    armT = later(D.arm, function () { t0 = Date.now(); badge.go('listening'); put({ ph: 'listening' }); });
  }
  function finish() {
    clearTimeout(armT);
    if (m.ph === 'arming' || (m.ph === 'listening' && Date.now() - t0 < D.min)) { badge.go('silence'); put({ ph: 'idle', latched: false, auto: false, hint: 'short' }); return owe(K.HOLD.silence); }
    if (m.ph !== 'listening') return;
    var el = Date.now() - t0;
    badge.go('writing'); put({ ph: 'writing', latched: false });
    later(Math.max(D.write, el / 10), function () {
      var i = n % S.length, auto = m.auto, bad = fixes && i === 1 && !learned; n++;
      var s = fixes && i === 1 && !bad ? S[1].replace(W.bad, W.good) : S[i];
      badge.go('pasted');
      put({ ph: 'idle', auto: false, hint: 'pasted', note: i && !bad && learned && !learnDue ? 'again' : null, text: i === 0 ? s : m.text + s });
      owe(K.HOLD.pasted);
      if (bad) fixStart(auto);
      else if (auto && loop && !rm()) later(n % S.length ? D.autoRest : D.autoEnd, autoplay);
    });
  }

  // Correction à la main, simulée : le mot est sélectionné, retapé lettre à lettre, puis le curseur revient en fin de message.
  // Avec « Réduire les animations », le mot juste remplace la sélection d'un coup.
  function fixStart(auto) {
    var k = rm() ? 1 : W.good.length;
    fixOn = true;
    later(D.fixWait, function () {
      var at = m.text.lastIndexOf(W.bad);
      put({ note: 'fix', fix: { at: at, w: W.bad, sel: true } });
      for (var i = 1; i <= k; i++) (function (i) {
        later(D.fixSel + D.fixKey * (i - 1), function () {
          if (i === 1 && caM) caM.currentTime = 0;
          put({ fix: { at: at, w: k === 1 ? W.good : W.good.slice(0, i), sel: false } });
        });
      })(i);
      later(D.fixSel + D.fixKey * (k - 1) + D.fixBack, function () {
        fixEnd();
        later(D.learnWait, function () { announce(); if (auto && loop && !rm()) later(D.learnRest, autoplay); });
      });
    });
  }
  // Fin de la correction : le mot juste est dans le message, le curseur en fin, le mot est appris, « Appris » est dû.
  function fixEnd() {
    var at = m.text.lastIndexOf(W.bad);
    fixOn = false; learned = true; learnDue = true;
    if (ca) ca.currentTime = 0;
    put({ fix: null, text: at < 0 ? m.text : m.text.slice(0, at) + W.good + m.text.slice(at + W.bad.length) });
  }
  // « Appris » attend que le badge soit libre : touche relâchée, pas de dictée en cours.
  function announce() {
    if (!learnDue || !badge || isDown || m.ph !== 'idle') return;
    learnDue = false;
    badge.go('learned'); put({ note: 'learned' });
    later(D.learnHold + 160, function () { if (m.note === 'learned') put({ note: null, hint: 'idle' }); });
  }
  // « Appris » dû pendant un résultat : la pilule ne s'en va pas, « Appris » la reprend à la fin de la tenue.
  function owe(ms) { if (!learnDue) return; badge.hold(true); later(ms, announce); }

  function press() {
    if (isDown || !badge) return; isDown = true;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (ac && ac.state === 'suspended') ac.resume();
    if (m.auto) { halt(); badge.hideNow(); m.ph = 'idle'; m.latched = false; m.auto = false; }
    if (fixOn) { halt(); fixEnd(); } // appui pendant la correction : elle se termine d'un coup
    loop = false; due = false; m.demo = false;
    put({ pressed: true }); kind = null;
    if (m.ph === 'writing') return;
    if (m.latched && m.ph !== 'idle') { kind = 'stop'; return finish(); }
    if (m.ph !== 'idle') return;
    if (lastTap && Date.now() - lastTap < D.dbl) { lastTap = 0; kind = 'dbl'; return begin(true); }
    kind = 'tap';
    holdT = setTimeout(function () { kind = 'hold'; begin(false); }, D.hold);
  }
  function release() {
    if (!isDown) return; isDown = false;
    clearTimeout(holdT); put({ pressed: false });
    if (kind === 'hold') return finish();
    if (kind === 'tap') {
      lastTap = Date.now();
      tapT = setTimeout(function () { lastTap = 0; if (m.ph !== 'idle') return; if (learnDue) announce(); else put({ hint: 'tap' }); }, D.dbl);
    }
  }

  key.addEventListener('pointerdown', function (e) { if (e.button) return; try { key.setPointerCapture(e.pointerId); } catch (x) {} press(); });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (t) { key.addEventListener(t, release); });
  key.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  key.addEventListener('keydown', function (e) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) press(); });
  key.addEventListener('keyup', function (e) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); release(); });
  if (rejouer) rejouer.addEventListener('click', function () { n = 0; reset({ text: '' }); learned = false; learnDue = false; loop = true; later(300, autoplay); });

  // Démarrage : le moteur du badge, l'état « Appris », puis la lecture automatique (sauf « Réduire les animations »).
  K = DB.K;
  // État « Appris » : le moteur ne le connaît pas. Mêmes valeurs que dans « Mots appris Tink ».
  // Libellés du badge dans la langue de la page, avant de construire le badge (le moteur les lit à la construction).
  ['arming', 'listening', 'writing', 'pasted', 'silence', 'learned'].forEach(function (k) { var v = tx('badge-' + k); if (v) K.LABEL[k] = v; });
  if (!K.LCOL.learned) { K.LCOL.learned = K.C.ivory; K.ICON.learned = ['M3.5 8h9', 'M8 3.5v9']; K.DRAW.learned = [[180, 0], [180, 120]]; }
  K.HOLD.learned = D.learnHold;
  var tStart = performance.now(), tt = function () { return (performance.now() - tStart) / 1000; };
  badge = new DB.Badge(host, { reduce: rm(), level: function () { return DB.voice(tt()); }, bands: function () { return DB.voiceBands(tt(), DB.voice(tt())); }, onTink: tink });
  // Libellé : « Appris », un point médian, puis le mot.
  var lab = badge.lab.learned, dot = document.createElement('span');
  dot.style.cssText = 'color:' + K.C.dim + ';margin:0 6px'; dot.textContent = '·';
  lab.appendChild(dot); lab.appendChild(document.createTextNode(W.good)); badge.measure();
  blink();
  render();
  if (rm()) { n = 1; put({ text: S[0] }); }
  else {
    loop = true; due = true; vis = !('IntersectionObserver' in window);
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) { vis = es[es.length - 1].intersectionRatio >= 0.6; next(); }, { threshold: [0, 0.6] });
      io.observe(host.parentNode);
    } else next();
  }
  document.addEventListener('visibilitychange', next);

  // « Réduire les animations » changé pendant la visite : plus de boucle, badge en fondus, curseurs fixes.
  if (mq) {
    var onChange = function () { var r = rm(); if (r) loop = false; badge.set({ reduce: r }); blink(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
  }
})();
