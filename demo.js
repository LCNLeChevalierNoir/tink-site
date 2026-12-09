/* Démonstration du haut de page (Claude Design, 08/12) : « Tu dis » en haut, « Tink écrit » en bas, la touche 🌐 et le badge.
   Mêmes durées, mêmes règles et mêmes textes que le prototype de la page (tink-page.js, partie démonstration).
   Sans ce script, la page montre l'état écrit dans le HTML : la dictée 1 terminée, le badge « Collé » dessiné. */
(function () {
  'use strict';
  var DB = window.DictationBadge;
  var host = document.getElementById('demo-badge');
  var key = document.getElementById('demo-touche');
  var dits = document.getElementById('demo-dits');
  var texte = document.getElementById('demo-texte');
  var gain = document.getElementById('demo-gain');
  var gainTexte = document.getElementById('demo-gain-texte');
  var consigne = document.getElementById('demo-consigne');
  var curseur = document.getElementById('demo-curseur');
  var rejouer = document.getElementById('demo-rejouer');
  if (!DB || !host || !key || !dits || !texte || !gain || !gainTexte || !consigne) return;

  // Textes de la page : l'élément caché #tink-textes, un attribut data-<clé> par texte (fiche de portage, « Textes des scripts »).
  // Une seule copie du script pour toutes les langues. Sans ces textes, la page garde l'état écrit dans le HTML.
  var src = document.getElementById('tink-textes');
  function tx(k) { return (src && src.getAttribute('data-' + k)) || ''; }
  if (!tx('dit-1') || !tx('ecrit-1') || !tx('consigne-idle')) return;

  // Dictées : dit-N (ce que tu dis), ecrit-N (ce que Tink écrit), gain-N (ce que Tink vient d'apporter).
  var N = 3;
  // Durées, en ms (fiche de portage, « Démonstration »). autoTalk : « Parle », une valeur par dictée.
  var D = { hold: 180, dbl: 350, arm: 500, min: 700, write: 700, autoFirst: 2400, autoWait: 700, autoTalk: [4200, 3000, 5000], autoRest: 2600, autoEnd: 4000 };
  // Consignes à côté de la touche : data-consigne-<état>.
  var H = {};
  ['idle', 'auto', 'arming', 'hold', 'latched', 'writing', 'pasted', 'tap', 'short'].forEach(function (k) { H[k] = tx('consigne-' + k); });

  // Les mots de dit-N. Une espace sépare deux mots et s'affiche ; « | » les sépare sans rien afficher (japonais).
  // Les hésitations sont entre crochets, un mot ou plusieurs : « [euh] je suis en route ».
  var SAY = [];
  function say(j) {
    if (SAY[j]) return SAY[j];
    var out = [], h = false;
    tx('dit-' + (j + 1)).split(/( |\|)/).forEach(function (p) {
      if (!p) return;
      if (p === ' ' || p === '|') { if (out.length) out[out.length - 1].sp = p === ' ' ? ' ' : ''; return; }
      var a = p.charAt(0) === '[', z = p.charAt(p.length - 1) === ']';
      if (a) h = true;
      out.push({ w: p.slice(a ? 1 : 0, z ? -1 : undefined), euh: h, sp: '' });
      if (z) h = false;
    });
    return (SAY[j] = out);
  }

  // sj : la dictée affichée. said : nombre de mots dits (-1 : tous). cut : hésitations barrées. gain : ligne de gain (-1 : aucune).
  var m = { ph: 'idle', latched: false, auto: false, pressed: false, hint: 'idle', demo: false, sj: 0, said: -1, cut: true, gain: 0, text: tx('ecrit-1') };
  var T = [], ST = [], n = 1, loop = false, due = false, vis = true, seen = false;
  var badge, ac, ca, io, isDown = false, kind = null, lastTap = 0, holdT, tapT, armT, t0 = 0;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var rm = function () { return !!(mq && mq.matches); };

  // Les mots dits : un <span> par mot, puis un <span> pour l'espace (le trait des hésitations ne la couvre pas).
  // Tous sont dans la page dès que la dictée commence ; un mot dit passe de l'opacité 0 à 1. Le texte ne se recompose jamais.
  var shown = -1, spans = [];
  function build(j) {
    while (dits.firstChild) dits.removeChild(dits.firstChild);
    spans = say(j).map(function (x) {
      var s = document.createElement('span');
      s.style.cssText = 'text-decoration-color:#F4641D; text-decoration-thickness:1.5px;';
      s.textContent = x.w;
      dits.appendChild(s);
      if (x.sp) { var e = document.createElement('span'); e.textContent = x.sp; dits.appendChild(e); }
      return s;
    });
    shown = j;
  }
  function txt(el, s) { if (el.textContent !== s) el.textContent = s; }
  function render() {
    var live = m.ph === 'arming' || m.ph === 'listening';
    var k = m.auto || m.demo ? 'auto' : m.ph === 'writing' ? 'writing' : live ? (m.latched ? 'latched' : m.ph === 'arming' ? 'arming' : 'hold') : m.hint;
    if (shown !== m.sj) build(m.sj);
    var W = say(m.sj), tr = rm() ? '0s' : '.12s';
    spans.forEach(function (s, i) {
      var on = m.said < 0 || i < m.said, cut = m.cut && W[i].euh;
      s.style.transition = 'opacity ' + (on ? tr : '0s') + ' linear';
      s.style.opacity = on ? '1' : '0';
      s.style.color = cut ? '#8D8B81' : '#FBF9F2';
      s.style.textDecorationLine = cut ? 'line-through' : 'none';
    });
    txt(texte, m.text);
    gain.style.opacity = m.gain >= 0 ? '1' : '0';
    txt(gainTexte, m.gain >= 0 ? tx('gain-' + (m.gain + 1)) : '');
    consigne.setAttribute('aria-live', m.auto || m.demo ? 'off' : 'polite');
    txt(consigne, H[k] || H.idle);
    key.style.transform = m.pressed ? 'translateY(1px) scale(.96)' : 'none';
    key.style.boxShadow = live ? '0 0 0 4px rgba(244,100,29,.32)' : '0 0 0 0 rgba(244,100,29,0)';
  }
  function put(o) { for (var p in o) m[p] = o[p]; render(); }
  function later(ms, fn) { var id = setTimeout(fn, ms); T.push(id); return id; }
  function hush() { ST.forEach(clearTimeout); ST = []; }
  function halt() { T.forEach(clearTimeout); T = []; hush(); clearTimeout(holdT); clearTimeout(tapT); }

  // Boucle : repart quand le cadre est visible à moitié, l'onglet au premier plan et la démonstration au repos.
  // Le premier départ laisse le temps de lire la dictée 1, déjà affichée.
  function next() {
    if (!badge || !loop || !due || !vis || document.hidden || m.ph !== 'idle') return;
    due = false;
    var w = seen ? D.autoWait : D.autoFirst; seen = true;
    later(w, autoplay);
  }
  function blink() {
    if (ca) ca.cancel(); ca = null;
    if (rm() || !curseur || !curseur.animate) return;
    ca = curseur.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0, offset: 1 }], { duration: 1060, iterations: Infinity });
  }
  function reset(o) {
    halt(); if (badge) badge.hideNow(); isDown = false; kind = null;
    var base = { ph: 'idle', latched: false, auto: false, demo: false, pressed: false, hint: 'idle' };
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
    var j = n % N;
    put({ auto: true, demo: true, pressed: true });
    begin(false);
    later(D.arm + D.autoTalk[j], function () { if (m.auto) { put({ pressed: false }); finish(); } });
  }
  // Une dictée commence : les deux bandes se vident.
  function begin(latched) {
    clearTimeout(tapT); hush();
    var j = n % N;
    badge.go('arming'); put({ ph: 'arming', latched: latched, sj: j, said: 0, cut: false, gain: -1, text: '' });
    armT = later(D.arm, function () { t0 = Date.now(); badge.go('listening'); put({ ph: 'listening' }); speak(j); });
  }
  // Les mots arrivent au rythme de la voix : le premier avec « Parle », les suivants sur 90 % de la durée de « Parle »,
  // au prorata des lettres déjà dites (une de plus par mot, pour l'espace). Avec « Réduire les animations » : tous ensemble.
  function speak(j) {
    var W = say(j), tot = W.reduce(function (s, x) { return s + x.w.length + 1; }, 0) || 1, talk = D.autoTalk[j] * 0.9, at = 0;
    hush();
    if (rm()) return put({ said: -1 });
    W.forEach(function (x, i) {
      var ms = talk * at / tot; at += x.w.length + 1;
      ST.push(setTimeout(function () { put({ said: i + 1 }); }, ms));
    });
  }
  function finish() {
    clearTimeout(armT); hush();
    if (m.ph === 'arming' || (m.ph === 'listening' && Date.now() - t0 < D.min)) { badge.go('silence'); return put({ ph: 'idle', latched: false, auto: false, hint: 'short', said: 0 }); }
    if (m.ph !== 'listening') return;
    var el = Date.now() - t0;
    // Touche relâchée : les mots restants arrivent d'un coup.
    badge.go('writing'); put({ ph: 'writing', latched: false, said: -1 });
    later(Math.max(D.write, el / 10), function () {
      var j = n % N, auto = m.auto; n++;
      badge.go('pasted');
      // « Collé » : le texte arrive d'un bloc, les hésitations sont barrées, la ligne de gain apparaît.
      put({ ph: 'idle', auto: false, hint: 'pasted', text: tx('ecrit-' + (j + 1)), cut: true, gain: j });
      if (auto && loop && !rm()) later(n % N ? D.autoRest : D.autoEnd, autoplay);
    });
  }

  function press() {
    if (isDown || !badge) return; isDown = true;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (ac && ac.state === 'suspended') ac.resume();
    // Appui pendant une dictée de la lecture automatique : elle s'arrête, les deux bandes restent vides.
    if (m.auto) { halt(); badge.hideNow(); m.ph = 'idle'; m.latched = false; m.auto = false; m.said = 0; }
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
    if (kind === 'tap') { lastTap = Date.now(); tapT = setTimeout(function () { lastTap = 0; if (m.ph === 'idle') put({ hint: 'tap' }); }, D.dbl); }
  }

  key.addEventListener('pointerdown', function (e) { if (e.button) return; try { key.setPointerCapture(e.pointerId); } catch (x) {} press(); });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(function (t) { key.addEventListener(t, release); });
  key.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  key.addEventListener('keydown', function (e) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); if (!e.repeat) press(); });
  key.addEventListener('keyup', function (e) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); release(); });
  // « Rejouer » : le cadre se vide, la lecture automatique repart de la dictée 1 (une seule dictée avec « Réduire les animations »).
  if (rejouer) rejouer.addEventListener('click', function () { n = 0; reset({ said: 0, cut: false, gain: -1, text: '' }); loop = true; later(300, autoplay); });

  // Démarrage : libellés du badge dans la langue de la page (le moteur les lit à la construction), le badge, puis la boucle.
  ['arming', 'listening', 'writing', 'pasted', 'silence'].forEach(function (k) { var v = tx('badge-' + k); if (v) DB.K.LABEL[k] = v; });
  var tStart = performance.now(), tt = function () { return (performance.now() - tStart) / 1000; };
  badge = new DB.Badge(host, { reduce: rm(), level: function () { return DB.voice(tt()); }, bands: function () { return DB.voiceBands(tt(), DB.voice(tt())); }, onTink: tink });
  render();
  blink();
  if (!rm()) {
    loop = true; due = true; vis = !('IntersectionObserver' in window);
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(function (es) { vis = es[es.length - 1].intersectionRatio >= 0.5; next(); }, { threshold: [0, 0.5] });
      io.observe(host.parentNode);
    } else next();
  }
  document.addEventListener('visibilitychange', next);

  // « Réduire les animations » changé pendant la visite : plus de boucle, badge en fondus, curseur fixe.
  if (mq) {
    var onChange = function () { var r = rm(); if (r) loop = false; badge.set({ reduce: r }); blink(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
  }
})();
