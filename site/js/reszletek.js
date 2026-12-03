/* Fix Glass v2: apró részletek (betűgörgetés, sarokcímkék, kurzorcímke, menüképek),
   fényszóró-polírozás a kurzorral, műhelygaléria (a következő kép kicsiben a kurzor alatt). */
(function () {
  'use strict';
  var K = window.KIT, html = document.documentElement;
  var eger = K.canHover, nyugi = K.reduced;

  /* ---------- betűgörgetés: a felirat betűi egymás után felgördülnek, alattuk a másolatuk ---------- */
  function gorog(el) {
    var t = el.textContent; if (!t || el.querySelector('.gorog')) return;
    var h = '<span class="sr">' + K.esc(t) + '</span><span class="gorog" aria-hidden="true">';
    Array.prototype.forEach.call(t, function (c, i) { h += '<span style="--i:' + i + '">' + K.esc(c) + '</span>'; });
    el.innerHTML = h + '</span>';
  }
  function celok() {
    var a = K.$$('[data-gorog], .fejlec__nyelv button, .labresz__jogi a');
    K.$$('.gomb:not([data-cim])').forEach(function (g) {
      if (g.hasAttribute('data-i18n') || !g.children.length) a.push(g);
      else if (g.children.length === 1 && g.firstElementChild.hasAttribute('data-i18n')) a.push(g.firstElementChild);
    });
    return a;
  }
  function meretek() {
    var s = K.$('.sarok'); if (s) html.style.setProperty('--sarok-w', s.offsetWidth + 'px');
    K.$$('.tag__cs').forEach(function (c) {
      var m = c.querySelector('.tag__m'), b = c.querySelector('.tag__b');
      c.style.setProperty('--cs-w', Math.max(m.scrollWidth, b.scrollWidth) + 'px');
    });
  }
  function mind() { celok().forEach(gorog); meretek(); }
  mind();
  K.onLang(mind);
  K.onResize(meretek);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(meretek);

  /* ---------- kurzorcímke: csak a polírozásnál és a galériánál ---------- */
  var kc = K.$('.kcimke'), kcs = K.$('[data-kcimke]'), kx = 0, ky = 0, tx = 0, ty = 0, kfut = false, kzona = null;
  function klep() {
    kfut = false;
    kx += (tx - kx) * 0.32; ky += (ty - ky) * 0.32;
    kc.style.transform = 'translate3d(' + kx.toFixed(1) + 'px,' + ky.toFixed(1) + 'px,0)';
    if (kzona && Math.abs(tx - kx) + Math.abs(ty - ky) > 0.4) { kfut = true; requestAnimationFrame(klep); }
  }
  if (eger && kc) {
    K.$$('[data-kurzor]').forEach(function (z) {
      z.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        kzona = z; kcs.textContent = K.t(z.getAttribute('data-kurzor'));
        kx = tx = e.clientX; ky = ty = e.clientY; klep(); html.classList.add('kc-on');
      });
      z.addEventListener('pointerleave', function () { kzona = null; html.classList.remove('kc-on'); });
    });
    addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (kzona && !kfut) { kfut = true; requestAnimationFrame(klep); }
    }, { passive: true });
    K.onLang(function () { if (kzona) kcs.textContent = K.t(kzona.getAttribute('data-kurzor')); });
  }
  function kcEltol(x, y) { if (kc) { kc.style.setProperty('--ox', x + 'px'); kc.style.setProperty('--oy', y + 'px'); } }

  /* ---------- menü: a rámutatott link képe ---------- */
  var mk = K.$$('.menu__k');
  K.$$('.menu__nav a').forEach(function (a) {
    function be() { var n = +a.getAttribute('data-mkep'); mk.forEach(function (k, i) { k.classList.toggle('is-on', i === n); }); }
    a.addEventListener('pointerenter', be); a.addEventListener('focus', be);
  });

  /* ---------- fényszóró-polírozás ---------- */
  var pv = K.$('[data-polir]');
  if (pv) polir(pv);
  function polir(box) {
    var LAMPAK = ['51', '37', '68'];
    var cv = box.querySelector('canvas'), c = cv.getContext('2d');
    var mk = document.createElement('canvas'), m = mk.getContext('2d');
    var tk = document.createElement('canvas'), t = tk.getContext('2d');
    /* nedves fátyol: ahol épp polírozol, egy pillanatra tejes lesz a búra, aztán kitisztul */
    var nk = document.createElement('canvas'), nc = nk.getContext('2d');
    var M = null, KV = null, mSum = 1, hint = true, csillan = 0;
    var pctEl = K.$('[data-polir-pct]'), gombok = K.$$('[data-lampa]');
    var E = null, U = null, akt = 0, W = 0, H = 0, dpr = 1, r = 60;
    var lx = null, ly = null, px = -1, py = -1, fen = 0, fut = false, kesz = false, szamolt = 0, nyom = false, jart = false, toltve = false;
    var vegAnim = 0;

    function meret() {
      var b = box.getBoundingClientRect(); if (!b.width) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      var nW = Math.round(b.width * dpr), nH = Math.round(b.height * dpr);
      if (nW === W && nH === H) return;
      var regi = null;
      if (mk.width) { regi = document.createElement('canvas'); regi.width = mk.width; regi.height = mk.height; regi.getContext('2d').drawImage(mk, 0, 0); }
      W = cv.width = tk.width = nW; H = cv.height = tk.height = nH;
      mk.width = nk.width = Math.max(1, Math.round(W / 2)); mk.height = nk.height = Math.max(1, Math.round(H / 2));
      if (regi) m.drawImage(regi, 0, 0, mk.width, mk.height);
      r = b.width * (b.width < 640 ? 0.12 : 0.075);
      box.style.setProperty('--d', Math.round(r * 1.7) + 'px');
      rajz();
    }
    function rajz() {
      if (!E) return;
      c.globalCompositeOperation = 'source-over';
      c.drawImage(E, 0, 0, W, H);
      /* csak a búrán tisztul: a húzás nyomát a lámpa maszkja vágja */
      t.globalCompositeOperation = 'copy'; t.drawImage(mk, 0, 0, W, H);
      if (M) { t.globalCompositeOperation = 'destination-in'; t.drawImage(M, 0, 0, W, H); }
      t.globalCompositeOperation = 'source-in'; t.drawImage(U, 0, 0, W, H);
      c.drawImage(tk, 0, 0);
      if (nedv > 0.01) {
        t.globalCompositeOperation = 'copy'; t.drawImage(nk, 0, 0, W, H);
        if (M) { t.globalCompositeOperation = 'destination-in'; t.drawImage(M, 0, 0, W, H); }
        t.globalCompositeOperation = 'source-in'; t.fillStyle = 'rgba(236,238,236,.62)'; t.fillRect(0, 0, W, H);
        c.drawImage(tk, 0, 0);
      }
      if (csillan > 0 && M) {
        /* kész: egy fénycsík fut végig a tiszta búrán */
        var q = 1 - csillan, gx = (-0.3 + q * 1.6) * W, lg = t.createLinearGradient(gx - W * .16, 0, gx + W * .16, H * .4);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(.5, 'rgba(255,255,255,.55)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        t.globalCompositeOperation = 'copy'; t.drawImage(M, 0, 0, W, H);
        t.globalCompositeOperation = 'source-in'; t.fillStyle = lg; t.fillRect(0, 0, W, H);
        c.globalCompositeOperation = 'screen'; c.drawImage(tk, 0, 0); c.globalCompositeOperation = 'source-over';
      }
      if (hint && KV && !nyugi) {
        /* amíg nem nyúltak hozzá: a búra körvonala halkan pulzál, hogy látszódjon, hol lehet polírozni */
        c.globalAlpha = 0.3 + 0.3 * Math.sin(performance.now() / 420); c.drawImage(KV, 0, 0, W, H); c.globalAlpha = 1;
      }
      if (fen > 0.02 && px >= 0) {
        var X = px * dpr, Y = py * dpr, R = r * dpr * 1.05, g = c.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, 'rgba(255,255,255,' + (0.2 * fen).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.globalCompositeOperation = 'screen'; c.fillStyle = g; c.fillRect(X - R, Y - R, R * 2, R * 2);
        c.globalCompositeOperation = 'source-over';
      }
    }
    function folt(x, y, k) {
      var s = mk.width / box.clientWidth, R = r * s, X = x * s, Y = y * s, g = m.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, 'rgba(0,0,0,' + (0.15 * k) + ')'); g.addColorStop(0.6, 'rgba(0,0,0,' + (0.09 * k) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = g; m.fillRect(X - R, Y - R, R * 2, R * 2);
      var g2 = nc.createRadialGradient(X, Y, 0, X, Y, R * 0.9);
      g2.addColorStop(0, 'rgba(0,0,0,.5)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
      nc.fillStyle = g2; nc.fillRect(X - R, Y - R, R * 2, R * 2); nedv = 1;
    }
    function huz(x, y, k) {
      if (kesz || !E) { lx = x; ly = y; return; }
      if (lx === null) folt(x, y, k);
      else {
        var dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy), n = Math.min(60, Math.max(1, Math.ceil(d / (r * 0.2))));
        if (d < 1) return;
        for (var i = 1; i <= n; i++) folt(lx + dx * i / n, ly + dy * i / n, k);
      }
      lx = x; ly = y; px = x; py = y; fen = 1; jart = true; hint = false; indit();
    }
    var kis = document.createElement('canvas'); kis.width = 48; kis.height = 32; var kc2 = kis.getContext('2d', { willReadFrequently: true });
    function szamol() {
      kc2.globalCompositeOperation = 'copy'; kc2.drawImage(mk, 0, 0, 48, 32);
      if (M) { kc2.globalCompositeOperation = 'destination-in'; kc2.drawImage(M, 0, 0, 48, 32); }
      kc2.globalCompositeOperation = 'source-over';
      var d = kc2.getImageData(0, 0, 48, 32).data, s = 0;
      for (var i = 3; i < d.length; i += 4) s += d[i];
      var p = Math.min(100, Math.round(s / mSum * 100 / 0.94));
      pctEl.textContent = p;
      if (p >= 90 && !kesz) befejez();
    }
    function befejez() { kesz = true; vegAnim = performance.now(); csillanT = vegAnim + 500; pctEl.textContent = '100'; indit(); }
    var nedv = 0, csillanT = 0, lat = false;
    function indit() { if (!fut) { fut = true; requestAnimationFrame(keret); } }
    function keret(now) {
      fut = false;
      if (vegAnim) {
        var q = Math.max(0, Math.min(1, (now - vegAnim) / 900));
        m.globalAlpha = 0.12 + q * 0.3; m.fillStyle = '#000'; m.fillRect(0, 0, mk.width, mk.height); m.globalAlpha = 1;
        if (q >= 1) { m.fillRect(0, 0, mk.width, mk.height); vegAnim = 0; }
      }
      fen *= 0.9;
      if (nedv > 0.01) { nedv *= 0.93; nc.globalCompositeOperation = 'destination-out'; nc.fillStyle = 'rgba(0,0,0,.09)'; nc.fillRect(0, 0, nk.width, nk.height); nc.globalCompositeOperation = 'source-over'; }
      if (csillanT && now > csillanT) { csillan = 1 - Math.min(1, (now - csillanT) / 1300); if (csillan <= 0) { csillan = 0; csillanT = 0; } }
      rajz();
      if (now - szamolt > 400 && !kesz) { szamolt = now; szamol(); }
      if (fen > 0.02 || vegAnim || demo || nedv > 0.01 || csillanT || (hint && lat)) { fut = true; requestAnimationFrame(keret); }
      else if (!kesz) szamol();
    }
    function ujra() {
      m.clearRect(0, 0, mk.width, mk.height); nc.clearRect(0, 0, nk.width, nk.height); nedv = 0; csillan = 0; csillanT = 0; kesz = false; vegAnim = 0; lx = null; pctEl.textContent = '0'; hint = true; rajz(); indit();
    }
    function tolt(i, kesz2) {
      var w = box.clientWidth * Math.min(window.devicePixelRatio || 1, 2) > 1250 ? 1800 : 1200, n = 0, e = new Image(), u = new Image(), mm = new Image(), kv = new Image();
      function k() {
        if (++n === 4 && i === akt) {
          E = e; U = u; M = mm; KV = kv;
          kc2.globalCompositeOperation = 'copy'; kc2.drawImage(M, 0, 0, 48, 32); kc2.globalCompositeOperation = 'source-over';
          var d = kc2.getImageData(0, 0, 48, 32).data; mSum = 1; for (var j = 3; j < d.length; j += 4) mSum += d[j];
          ujra(); if (kesz2) kesz2();
        }
      }
      e.onload = u.onload = mm.onload = kv.onload = k;
      mm.src = 'img/polir-m-' + LAMPAK[i] + '.png'; kv.src = 'img/polir-k-' + LAMPAK[i] + '.png';
      e.src = 'img/polir-e-' + LAMPAK[i] + '-' + w + '.webp'; u.src = 'img/polir-u-' + LAMPAK[i] + '-' + w + '.webp';
    }
    /* bemutató: egy lassú húzás végig a lámpán, ha a látogató még nem nyúlt hozzá (Enterrel: az egész) */
    var demo = null;
    function bemutat(teljes) {
      if (!E || demo) return;
      var pont = teljes
        ? [[.06, .22], [.94, .26], [.92, .5], [.08, .48], [.1, .76], [.94, .8]]
        : [[.12, .62], [.42, .5], [.72, .4], [.9, .34]];
      var hossz = teljes ? 2600 : 1500, t0 = performance.now(), bw = box.clientWidth, bh = box.clientHeight;
      lx = null; demo = true;
      (function lep(now) {
        var q = Math.max(0, Math.min(1, (now - t0) / hossz)), f = q * (pont.length - 1), j = Math.min(pont.length - 2, Math.floor(f)), a = f - j;
        var e = 0.5 - Math.cos(Math.PI * a) / 2;
        huz((pont[j][0] + (pont[j + 1][0] - pont[j][0]) * e) * bw, (pont[j][1] + (pont[j + 1][1] - pont[j][1]) * e) * bh, teljes ? 2.2 : 1);
        if (q < 1) requestAnimationFrame(lep); else { demo = null; lx = null; px = -1; if (teljes && !kesz) befejez(); }
      })(t0);
    }
    function hely(e) { var b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
    var pad = box.querySelector('.polir__pad');
    box.addEventListener('pointerenter', function (e) {
      lx = null;
      if (e.pointerType === 'mouse') { box.classList.add('is-benn'); kcEltol(Math.round(r * 0.62 + 6), Math.round(r * 0.62 + 6)); }
    });
    box.addEventListener('pointerleave', function () { box.classList.remove('is-benn', 'is-nyom'); lx = null; px = -1; nyom = false; });
    box.addEventListener('pointerdown', function (e) {
      nyom = true; box.classList.add('is-nyom'); var p = hely(e); lx = null; huz(p[0], p[1], 1.6);
      if (e.pointerType === 'mouse') e.preventDefault();
    });
    addEventListener('pointerup', function () { nyom = false; box.classList.remove('is-nyom'); });
    box.addEventListener('pointercancel', function () { nyom = false; lx = null; });
    var ucx = -1, ucy = -1;
    box.addEventListener('pointermove', function (e) {
      /* görgetés után a böngésző álló egérrel is küld mozgást: az nem polírozás */
      if (e.clientX === ucx && e.clientY === ucy) { lx = null; return; }
      ucx = e.clientX; ucy = e.clientY;
      var p = hely(e);
      if (pad) pad.style.transform = 'translate3d(' + p[0] + 'px,' + p[1] + 'px,0)';
      if (e.pointerType === 'mouse' || nyom) huz(p[0], p[1], nyom ? 1.6 : 1);
    });
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (kesz) ujra(); else if (nyugi) { kesz = true; m.fillStyle = '#000'; m.fillRect(0, 0, mk.width, mk.height); pctEl.textContent = '100'; rajz(); } else bemutat(true); }
    });
    gombok.forEach(function (g) {
      g.addEventListener('click', function () {
        var i = +g.getAttribute('data-lampa'); if (i === akt) return;
        akt = i; gombok.forEach(function (x) { x.setAttribute('aria-pressed', String(x === g)); });
        tolt(i, function () { if (!nyugi && cv.animate) cv.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 600, easing: 'cubic-bezier(.19,1,.22,1)' }); });
      });
    });
    var uj = K.$('[data-polir-ujra]'); if (uj) uj.addEventListener('click', ujra);
    K.onResize(meret);
    /* csak akkor töltjük be, ha közel van; ha a látogató 1,8 mp-ig nem nyúl hozzá, egy húzással megmutatjuk */
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        lat = x.isIntersecting; if (lat) indit();
        if (x.isIntersecting && !toltve) { toltve = true; meret(); tolt(0); }
        if (x.isIntersecting && x.intersectionRatio > 0.6 && !jart && !nyugi) setTimeout(function () { if (!jart) bemutat(false); }, 1800);
      });
    }, { rootMargin: '500px 0px', threshold: [0, 0.6] });
    io.observe(box);
  }

  /* ---------- műhelygaléria: egy vásznon (canvas 2D) rajzolva, nem DOM-képekkel, így nincs újrafestés és akadás.
     A következő kép négyzetes kivágásban követi a kurzort; kattintásra a négyzet kinyílik teljes képpé,
     közben a kivágás folyamatosan bővül (nem nagyítás). Easing: cubic-bezier(.4,.4,0,1), 1 s. ---------- */
  var gal = K.$('[data-galeria]');
  if (gal) galeria(gal);
  function bezier(x1, y1, x2, y2) {
    function a(p1, p2) { return 1 - 3 * p2 + 3 * p1; } function b(p1, p2) { return 3 * p2 - 6 * p1; } function c(p1) { return 3 * p1; }
    function f(t, p1, p2) { return ((a(p1, p2) * t + b(p1, p2)) * t + c(p1)) * t; }
    function d(t, p1, p2) { return 3 * a(p1, p2) * t * t + 2 * b(p1, p2) * t + c(p1); }
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      var t = x; for (var i = 0; i < 8; i++) { var e = f(t, x1, x2) - x, s = d(t, x1, x2); if (Math.abs(e) < 1e-5 || !s) break; t -= e / s; }
      return f(t, y1, y2);
    };
  }
  function galeria(g) {
    var CAP = [
      ['Piros Audi TT a műhelyben', 'Roter Audi TT in der Werkstatt', 'Red Audi TT in the workshop'],
      ['Honda Civic a műhelyben', 'Honda Civic in der Werkstatt', 'Honda Civic in the workshop'],
      ['Fekete Ford Mustang a műhelyben', 'Schwarzer Ford Mustang in der Werkstatt', 'Black Ford Mustang in the workshop'],
      ['Kőfelverődés javítása gyantával', 'Steinschlagreparatur mit Harz', 'Repairing a stone chip with resin'],
      ['Polírpaszták: Heavy, Medium és Fine Cut', 'Polierpasten: Heavy, Medium und Fine Cut', 'Polishing compounds: Heavy, Medium and Fine Cut'],
      ['Szélvédőjavító készlet', 'Set zur Scheibenreparatur', 'Windscreen repair kit'],
      ['Motormodellek a műhely ablakában', 'Motorradmodelle im Werkstattfenster', 'Motorbike models in the workshop window'],
      ['Koch Chemie szerek a polcon', 'Koch-Chemie-Mittel im Regal', 'Koch Chemie products on the shelf']
    ];
    /* a kép fókuszpontja a kivágáshoz (az autóknál kicsit lejjebb) */
    var FOK = [[.5, .62], [.5, .62], [.5, .62], [.6, .45], [.42, .5], [.5, .5], [.42, .6], [.5, .5]];
    var EASE = bezier(.4, .4, 0, 1);
    var ker = g.querySelector('.galeria__kepek'), F = K.$$('.galeria__kep', g), IM = F.map(function (f) { return f.querySelector('img'); }), n = F.length;
    var szam = g.querySelector('[data-gal-n]'), fel = g.querySelector('[data-gal-felirat]'), felP = fel.parentNode;
    var cv = document.createElement('canvas'), c = cv.getContext('2d');
    if (!c) return;
    cv.className = 'galeria__vaszon'; cv.setAttribute('aria-hidden', 'true'); ker.appendChild(cv);
    var kesz = {}, BM = {}, W = 0, H = 0, dpr = 1, TB = 214, fut = false;
    var S = { bg: 0, kov: 1, tr: [], pos: null, nyers: null, benn: false, sc: 1, scT: null, hov: 1 };

    function rajzKep(idx, x, y, w, h) {
      var im = BM[idx]; if (!kesz[idx] || !im || w < 1 || h < 1) return;
      var iw = im.naturalWidth, ih = im.naturalHeight, ra = iw / ih, rb = w / h, sx, sy, sw, sh, fk = FOK[idx] || [.5, .5];
      if (ra > rb) { sh = ih; sw = ih * rb; sy = 0; sx = Math.max(0, Math.min(iw - sw, fk[0] * iw - sw / 2)); }
      else { sw = iw; sh = iw / rb; sx = 0; sy = Math.max(0, Math.min(ih - sh, fk[1] * ih - sh / 2)); }
      c.drawImage(im, sx, sy, sw, sh, x * dpr, y * dpr, w * dpr, h * dpr);
    }
    function pihen() { return { x: W - TB - 16, y: H - TB - 16 }; }
    function rajz() {
      c.fillStyle = '#d9dcdb'; c.fillRect(0, 0, cv.width, cv.height);
      rajzKep(S.bg, 0, 0, W, H);
      S.tr.forEach(function (t) { rajzKep(t.idx, t.r.x, t.r.y, t.r.w, t.r.h); });
      if (S.pos && !erint) {
        var m = TB * S.sc * S.hov;
        if (m > 1) rajzKep(S.kov, S.pos.x + TB / 2 - m / 2, S.pos.y + TB / 2 - m / 2, m, m);
      }
    }
    function lep(now) {
      fut = false;
      var mozog = false;
      /* a négyzet negyedútnyit lép a kurzor felé minden kockán (ESR: 0,25), pihenéskor a jobb alsó sarokba áll */
      var cel = S.benn && S.nyers ? S.nyers : pihen();
      if (!S.pos) S.pos = { x: cel.x, y: cel.y };
      S.pos.x += (cel.x - S.pos.x) * .25; S.pos.y += (cel.y - S.pos.y) * .25;
      if (Math.abs(cel.x - S.pos.x) + Math.abs(cel.y - S.pos.y) > .3) mozog = true;
      var bent = S.pos.x >= 0 && S.pos.y >= 0 && S.pos.x + TB <= W && S.pos.y + TB <= H ? 1 : 0;
      S.hov += (bent - S.hov) * .2; if (Math.abs(bent - S.hov) > .002) mozog = true;
      if (S.scT) {
        var q = (now - S.scT.t0) / S.scT.d; if (q < 0) q = 0;
        S.sc = q >= 1 ? 1 : EASE(q); if (q < 1) mozog = true; else S.scT = null;
      }
      for (var k = S.tr.length - 1; k >= 0; k--) {
        var t = S.tr[k], p = Math.max(0, Math.min(1, (now - t.t0) / t.d)), e = EASE(p);
        t.r = { x: t.a.x * (1 - e), y: t.a.y * (1 - e), w: t.a.w + (W - t.a.w) * e, h: t.a.h + (H - t.a.h) * e };
        if (p >= 1) { S.bg = t.idx; S.tr.splice(k, 1); } else mozog = true;
      }
      rajz();
      if (mozog) megy();
    }
    function megy() { if (!fut) { fut = true; requestAnimationFrame(lep); } }
    function meret() {
      var b = ker.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = b.width; H = b.height; TB = W < 600 ? 88 : Math.round(Math.max(120, Math.min(214, W * .15)));
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      if (!S.benn) S.pos = null;
      megy();
    }
    function felirat(anim, idx) {
      szam.textContent = String(idx + 1).padStart(2, '0');
      fel.textContent = K.L(CAP[idx] || '');
      if (anim && !nyugi) { felP.classList.add('is-cser'); void felP.offsetWidth; felP.classList.remove('is-cser'); }
    }
    var aktiv = 0;
    /* érintőképernyőn nincs kurzort követő kis kép: a következő kép onnan nyílik ki, ahová koppintottál (gombbal középről) */
    var erint = !matchMedia('(hover: hover) and (pointer: fine)').matches;
    function lapoz(e) {
      var idx = S.kov; if (!kesz[idx]) return;
      var m = TB * S.sc * S.hov, p = S.pos || pihen();
      var a = { x: p.x + TB / 2 - m / 2, y: p.y + TB / 2 - m / 2, w: m, h: m };
      if (erint) { var bb = ker.getBoundingClientRect(), tx = e && e.clientX ? e.clientX - bb.left : W / 2, ty = e && e.clientY ? e.clientY - bb.top : H / 2; m = TB; a = { x: Math.max(0, Math.min(W - m, tx - m / 2)), y: Math.max(0, Math.min(H - m, ty - m / 2)), w: m, h: m }; }
      if (nyugi) S.bg = idx;
      else S.tr.push({ idx: idx, a: a, r: a, t0: performance.now(), d: 1000 });
      aktiv = idx; S.kov = (idx + 1) % n; felirat(true, aktiv);
      S.sc = 0; S.scT = nyugi ? null : { t0: performance.now() + 200, d: 800 }; if (nyugi) S.sc = 1;
      megy();
    }
    function tolt() {
      g.classList.add('is-vaszon');
      IM.forEach(function (im, idx) {
        im.loading = 'eager';
        /* külön Image a kiválasztott fájlból: a srcset-es img naturalWidth-je sűrűséggel osztott érték, a drawImage viszont valódi pixelben vág (ettől látszott csak a kép sarka) */
        var ok = function () { var bm = new Image(); bm.src = im.currentSrc || im.src; (bm.decode ? bm.decode() : new Promise(function (r) { bm.onload = r; })).catch(function () {}).then(function () { if (bm.naturalWidth) { BM[idx] = bm; kesz[idx] = true; megy(); } }); };
        if (im.complete && im.naturalWidth) ok(); else im.addEventListener('load', ok, { once: true });
      });
      meret();
    }
    felirat(false, 0);
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); tolt(); } }, { rootMargin: '800px 0px' });
    io.observe(g);
    ker.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { S.benn = true; kcEltol(0, -30); } });
    ker.addEventListener('pointerleave', function () { S.benn = false; megy(); });
    ker.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var b = ker.getBoundingClientRect(); S.nyers = { x: e.clientX - b.left, y: e.clientY - b.top }; S.benn = true; megy();
    });
    ker.addEventListener('click', lapoz);
    var tov = g.querySelector('[data-gal-tovabb]'); if (tov) tov.addEventListener('click', function () { lapoz(); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); lapoz(); } });
    K.onResize(meret);
    K.onLang(function () { felirat(false, aktiv); });
  }
})();

/* Üveg fejléc-kapszula: a lebegő fejléc háttere valódi üvegként töri meg, ami alatta görög.
   Chromiumban SVG elmozdítási térkép a backdrop-filterben (a széleken befelé hajlik a kép, mint egy üveglap pereme);
   máshol (Safari, Firefox) sima matt üveg a CSS-ből. Saját megoldás, a liquid-glass-js (MIT) ötlete alapján, kód nem átvéve. */
(function () {
  var cs = document.querySelectorAll('.fejlec');
  var chromium = !!(navigator.userAgentData && navigator.userAgentData.brands && navigator.userAgentData.brands.some(function (b) { return /Chromium/.test(b.brand); }));
  if (!cs.length || !chromium || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  document.body.appendChild(svg);
  function terkep(w, h) {
    var dpr = 1, c = document.createElement('canvas'); c.width = w * dpr; c.height = h * dpr;
    var g = c.getContext('2d'), d = g.createImageData(c.width, c.height), p = d.data, b = Math.min(20, h * .4);
    for (var y = 0; y < c.height; y++) for (var x = 0; x < c.width; x++) {
      var px = (x + .5) / dpr, py = (y + .5) / dpr, l = px, r = w - px, t = py, bo = h - py;
      var dx = l < r ? Math.max(0, 1 - l / b) : -Math.max(0, 1 - r / b);
      var dy = t < bo ? Math.max(0, 1 - t / b) : -Math.max(0, 1 - bo / b);
      dx = Math.sign(dx) * dx * dx; dy = Math.sign(dy) * dy * dy;
      var i = (y * c.width + x) * 4; p[i] = 128 + dx * 127; p[i + 1] = 128 + dy * 127; p[i + 2] = 128; p[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); return c.toDataURL();
  }
  cs.forEach(function (el, n) {
    var id = 'uvegc' + n, f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id); f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', '100%'); f.setAttribute('height', '100%');
    f.setAttribute('color-interpolation-filters', 'sRGB');
    f.innerHTML = '<feImage result="m" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="m" scale="58" xChannelSelector="R" yChannelSelector="G" result="t"/><feGaussianBlur in="t" stdDeviation="1.6" result="b"/><feColorMatrix in="b" type="saturate" values="1.7"/>';
    svg.appendChild(f);
    var im = f.firstChild, ww = 0, hh = 0;
    function frissit() {
      var w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || !h || (w === ww && h === hh)) return; ww = w; hh = h;
      im.setAttribute('href', terkep(w, h)); im.setAttribute('width', w); im.setAttribute('height', h);
      el.style.setProperty('--uveg', 'url(#' + id + ')');
    }
    frissit();
    if (window.ResizeObserver) new ResizeObserver(frissit).observe(el);
  });
  document.documentElement.classList.add('uveg-tores');
})();

/* Előtte–utána: a bélyegképoszlop pont olyan magas, mint a nagy kép (gépen), ne lógjon alá. */
(function () {
  var k = document.querySelector('.dia__keret'), s = document.querySelector('.sin');
  if (!k || !s || !window.ResizeObserver) return;
  new ResizeObserver(function () { s.style.setProperty('--keret-h', k.offsetHeight + 'px'); }).observe(k);
})();
