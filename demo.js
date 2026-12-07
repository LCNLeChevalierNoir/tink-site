/* Démonstration du haut de page : la touche 🌐, le badge et le message.
   Mêmes durées et mêmes textes que le prototype de la page.
   Sans ce script, la page montre l'état écrit dans le HTML (première phrase, badge « Parle » dessiné). */
(function () {
  'use strict';
  var DB = window.DictationBadge;
  var host = document.getElementById('demo-badge');
  var key = document.getElementById('demo-touche');
  var texte = document.getElementById('demo-texte');
  var consigne = document.getElementById('demo-consigne');
  var curseur = document.getElementById('demo-curseur');
  var rejouer = document.getElementById('demo-rejouer');
  if (!DB || !host || !key || !texte || !consigne) return;

  // Phrases « dictées », collées d'un bloc l'une après l'autre.
  var S = ['Merci pour ce matin. Je t’envoie le compte rendu avant midi, avec les deux points qu’il reste à trancher.', ' On peut se voir jeudi pour en parler ?', ' Dis-moi ce qui t’arrange.'];
  // Durées, en ms (fiche de portage).
  var D = { hold: 180, dbl: 350, arm: 500, min: 700, write: 700, autoWait: 700, autoTalk: [3800, 2000, 1600], autoRest: 2400, autoEnd: 4000 };
  var H = {
    idle: 'Tiens cette touche pour essayer, ou appuie deux fois.',
    auto: 'Démonstration. Tiens cette touche pour essayer toi-même.',
    arming: 'Garde la touche enfoncée.',
    hold: 'Tink écoute. Relâche pour écrire.',
    latched: 'La dictée reste allumée. Un appui l’arrête.',
    writing: 'Tink écrit…',
    pasted: 'Collé. Le texte arrive d’un bloc, là où est le curseur.',
    tap: 'Un appui bref n’écrit rien. Tiens la touche, ou appuie deux fois.',
    short: 'Trop court. Tiens la touche le temps d’une phrase.'
  };

  var m = { ph: 'idle', latched: false, auto: false, pressed: false, text: '', hint: 'idle', demo: false };
  var T = [], n = 0, loop = false, due = false, vis = true;
  var badge, ac, ca, io, isDown = false, kind = null, lastTap = 0, holdT, tapT, armT, t0 = 0;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var rm = function () { return !!(mq && mq.matches); };

  function render() {
    var live = m.ph === 'arming' || m.ph === 'listening';
    var k = m.auto || m.demo ? 'auto' : m.ph === 'writing' ? 'writing' : live ? (m.latched ? 'latched' : m.ph === 'arming' ? 'arming' : 'hold') : m.hint;
    if (texte.textContent !== m.text) texte.textContent = m.text;
    var h = H[k] || H.idle;
    if (consigne.textContent !== h) consigne.textContent = h;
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
    if (ca) { ca.cancel(); ca = null; }
    if (curseur && curseur.animate && !rm()) ca = curseur.animate([{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0, offset: 1 }], { duration: 1060, iterations: Infinity });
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
    var j = n % S.length;
    var o = { auto: true, demo: true, pressed: true }; if (!j) o.text = '';
    put(o);
    begin(false);
    later(D.arm + D.autoTalk[j], function () { if (m.auto) { put({ pressed: false }); finish(); } });
  }
  function begin(latched) {
    clearTimeout(tapT);
    badge.go('arming'); put({ ph: 'arming', latched: latched });
    armT = later(D.arm, function () { t0 = Date.now(); badge.go('listening'); put({ ph: 'listening' }); });
  }
  function finish() {
    clearTimeout(armT);
    if (m.ph === 'arming' || (m.ph === 'listening' && Date.now() - t0 < D.min)) { badge.go('silence'); return put({ ph: 'idle', latched: false, auto: false, hint: 'short' }); }
    if (m.ph !== 'listening') return;
    var el = Date.now() - t0;
    badge.go('writing'); put({ ph: 'writing', latched: false });
    later(Math.max(D.write, el / 10), function () {
      var i = n % S.length, auto = m.auto; n++;
      badge.go('pasted');
      put({ ph: 'idle', auto: false, hint: 'pasted', text: i === 0 ? S[0] : m.text + S[i] });
      if (auto && loop && !rm()) later(n % S.length ? D.autoRest : D.autoEnd, autoplay);
    });
  }

  function press() {
    if (isDown || !badge) return; isDown = true;
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (ac && ac.state === 'suspended') ac.resume();
    if (m.auto) { halt(); badge.hideNow(); m.ph = 'idle'; m.latched = false; m.auto = false; }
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
  if (rejouer) rejouer.addEventListener('click', function () { n = 0; reset({ text: '' }); loop = true; later(300, autoplay); });

  // Démarrage : le moteur du badge, puis la lecture automatique (sauf « Réduire les animations »).
  var tStart = performance.now(), t = function () { return (performance.now() - tStart) / 1000; };
  badge = new DB.Badge(host, { reduce: rm(), level: function () { return DB.voice(t()); }, bands: function () { return DB.voiceBands(t(), DB.voice(t())); }, onTink: tink });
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

  // « Réduire les animations » changé pendant la visite : plus de boucle, badge en fondus, curseur fixe.
  if (mq) {
    var onChange = function () { var r = rm(); if (r) loop = false; badge.set({ reduce: r }); blink(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
  }
})();
