/* Fix Glass: az oldal saját mozgásai és eszközei.
   Címek betűnként (Forge), soronként kigyúló bekezdés, haladásjelző, számoló, előtte–utána diák lenyomásra, vélemények kiemelése. */
(function () {
  'use strict';
  var K = window.KIT, html = document.documentElement;
  var finom = K.canHover && !K.reduced;
  K.setLang(K.lang, false);
  if (K.renderHours) K.renderHours();
  /* a Lenis csak egérrel kell: érintőn le se töltjük */
  if (finom) { var ls = document.createElement('script'); ls.src = 'js/vendor/lenis.min.js'; ls.onload = function () { K.startSmooth({ lerp: 0.09, wheel: 0.95 }); }; document.head.appendChild(ls); }
  var ev = K.$('[data-ev]'); if (ev) ev.textContent = String(new Date().getFullYear());
  function ft(n) { return Math.round(n).toLocaleString('hu-HU').replace(/\s/g, ' ') + ' Ft'; }

  /* ---------- betűnként érkező címek ---------- */
  function bont(el) {
    var txt = el.textContent.replace(/\s+/g, ' ').trim(); if (!txt) return;
    el.setAttribute('aria-label', txt);
    var i = 0, h = '<span aria-hidden="true">';
    txt.split(' ').forEach(function (w, wi) {
      if (wi) h += ' ';
      /* kötőjel után törhet a sor (pl. Fényszóró-polírozás keskeny oszlopban) */
      w.replace(/([-–])/g, '$1\u0001').split('\u0001').forEach(function (r) {
        if (r) h += '<span class="s">' + Array.prototype.map.call(r, function (c) { return '<span class="b" style="--i:' + (i++) + '">' + K.esc(c) + '</span>'; }).join('') + '</span>';
      });
    });
    el.innerHTML = h + '</span>';
  }
  var cimek = K.$$('.cim');
  cimek.forEach(bont);
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (en) {
    en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -12% 0px' }) : null;
  cimek.forEach(function (c) {
    if (c.classList.contains('hero__cim')) requestAnimationFrame(function () { c.classList.add('is-in'); });
    else if (io) io.observe(c); else c.classList.add('is-in');
  });

  /* ---------- soronként kigyúló bekezdés ---------- */
  var vil = K.$$('[data-vilagit]');
  function sorokra(el) {
    var txt = el.textContent.replace(/\s+/g, ' ').trim();
    el.innerHTML = txt.split(' ').map(function (w) { return '<span class="w">' + K.esc(w) + '</span>'; }).join(' ');
    var ws = K.$$('.w', el), sorok = [], top = null;
    ws.forEach(function (w) { var t = w.offsetTop; if (top === null || Math.abs(t - top) > 4) { sorok.push([]); top = t; } sorok[sorok.length - 1].push(w.textContent); });
    el.innerHTML = sorok.map(function (s) { return '<span class="sor">' + K.esc(s.join(' ')) + '</span>'; }).join(' ');
    el._sorok = K.$$('.sor', el);
  }
  function vilagit() {
    vil.forEach(function (el) {
      if (!el._sorok) return;
      var q = K.poz(el), vh = innerHeight, top = q.t - scrollY;
      var p = (vh * 0.82 - top) / (q.h + vh * 0.25);
      var n = el._sorok.length, lit = Math.floor(p * n + 0.35);
      el._sorok.forEach(function (s, i) { s.classList.toggle('is-ki', i < lit); });
    });
  }
  function vilagitEgyszer(el) {
    if (!('IntersectionObserver' in window)) { el._sorok.forEach(function (s) { s.classList.add('is-ki'); }); return; }
    var o = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return; o.disconnect();
      el._sorok.forEach(function (s, i) { setTimeout(function () { s.classList.add('is-ki'); }, 160 + i * 170); });
    }, { rootMargin: '0px 0px -20% 0px' });
    o.observe(el);
  }
  function vilagitMind() {
    vil.forEach(function (el) {
      sorokra(el);
      if (K.reduced) el._sorok.forEach(function (s) { s.classList.add('is-ki'); });
      else if (!finom) vilagitEgyszer(el);
    });
    if (finom) vilagit();
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(vilagitMind); else vilagitMind();

  /* ---------- vélemények: a középhez legközelebbi név világít ---------- */
  var nevek = K.$$('.nevek li'), idezetek = K.$$('.idezet'), vAktiv = 0, vKezi = 0;
  function vValt(i) {
    if (i === vAktiv) return; vAktiv = i;
    nevek.forEach(function (n, j) { n.classList.toggle('is-on', j === i); });
    idezetek.forEach(function (q, j) { q.classList.toggle('is-on', j === i); });
  }
  nevek.forEach(function (n, i) {
    var b = n.querySelector('button');
    b.addEventListener('click', function () { vKezi = Date.now(); vValt(i); });
    if (K.canHover) b.addEventListener('mouseenter', function () { vKezi = Date.now(); vValt(i); });
  });

  /* ---------- amit vállalunk: sorra mutatott kép ---------- */
  var mKepek = K.$$('.munkak__kep'), mSorok = K.$$('.munkak__lista li');
  function mValt(i) { mKepek.forEach(function (k, j) { k.classList.toggle('is-on', j === i); }); }
  mSorok.forEach(function (li) { if (K.canHover) li.addEventListener('mouseenter', function () { mValt(+li.getAttribute('data-kep')); }); });
  if (!K.canHover && 'IntersectionObserver' in window) {
    var mo = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) mValt(+e.target.getAttribute('data-kep')); }); }, { rootMargin: '-45% 0px -45% 0px' });
    mSorok.forEach(function (li) { mo.observe(li); });
  }

  /* ---------- számoló ---------- */
  var sz = K.$('[data-szamolo]');
  if (sz) {
    var fajta = 'kavics', db = 1, KAV = [0, 10000, 18000, 24000, 28000, 30000];
    var outDb = K.$('[data-db]', sz), cm = K.$('#cm', sz), outCm = K.$('[data-cm]', sz), netto = K.$('[data-netto]', sz), brutto = K.$('[data-brutto]', sz);
    var szamol = function () {
      var n = fajta === 'kavics' ? KAV[db] : 10000 + Math.max(0, +cm.value - 10) * 500;
      outDb.textContent = db; outCm.textContent = cm.value + ' cm';
      netto.textContent = ft(n);
      K.$$('[data-lep]', sz).forEach(function (b) { var d = +b.getAttribute('data-lep'); b.disabled = (d < 0 && db <= 1) || (d > 0 && db >= 5); });
    };
    K.$$('[data-fajta]', sz).forEach(function (b) {
      b.addEventListener('click', function () {
        fajta = b.getAttribute('data-fajta');
        K.$$('[data-fajta]', sz).forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
        K.$$('[data-be]', sz).forEach(function (x) { x.hidden = x.getAttribute('data-be') !== fajta; });
        szamol();
      });
    });
    K.$$('[data-lep]', sz).forEach(function (b) { b.addEventListener('click', function () { db = Math.min(5, Math.max(1, db + +b.getAttribute('data-lep'))); szamol(); }); });
    cm.addEventListener('input', szamol);
    K.onLang(szamol); szamol();
  }

  /* ---------- előtte–utána diák: lenyomva az utána állapot söpör be ---------- */
  var M = window.MUNKAK || [], ered = K.$('.eredmenyek'), keret = K.$('[data-dia-keret]');
  var diak = K.$$('.dia__kep'), sinG = K.$$('.sin button'), dCim = K.$('[data-dia-cim]'), dLe = K.$('[data-dia-leiras]'), dN = K.$('[data-dia-n]'), dO = K.$('[data-dia-ossz]');
  var hatter = K.$('.eredmenyek__hatter'), allapot = K.$('[data-allapot]');
  var aktiv = -1, u = 0, uCel = 0, uRaf = 0, tartD = false, lenyomva = 0;
  var ragad = finom && ered && M.length > 1;
  if (ragad) { html.classList.add('dia-ragad'); ered.style.setProperty('--n', M.length); }
  /* a párok képeit előre kibontjuk, mielőtt a szakasz a képernyőre ér: görgetés közben ne a dekódolás akasszon */
  if (ered && 'IntersectionObserver' in window) {
    var elo = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; elo.disconnect();
      K.$$('img', ered).forEach(function (im, j) {
        im.loading = 'eager';
        setTimeout(function () { if (im.decode) im.decode().catch(function () {}); }, j * 60);
      });
    }, { rootMargin: '150% 0px' });
    elo.observe(ered);
  }
  function ket(n) { return (n < 10 ? '0' : '') + n; }
  function allapotIr() { if (allapot) { var s = K.t(u > 50 ? 'utana' : 'elotte'); if (allapot.textContent !== s) allapot.textContent = s; } }
  function uRajz() { var d = diak[aktiv]; if (d) d.style.setProperty('--u', u.toFixed(2) + '%'); allapotIr(); }
  function uLep() {
    uRaf = 0;
    var cel = tartD ? 100 : uCel;
    if (!tartD && Math.abs(cel - u) < 0.3) { u = cel; uRajz(); return; }
    if (tartD) u = Math.min(100, u + 1.6); else u += (cel - u) * 0.16;
    uRajz(); uRaf = requestAnimationFrame(uLep);
  }
  function diaSzoveg() {
    if (aktiv < 0 || !M[aktiv]) return;
    dCim.textContent = K.L(M[aktiv].cim); dLe.textContent = K.L(M[aktiv].le);
    if (!K.reduced) { dCim.classList.remove('is-in'); bont(dCim); void dCim.offsetWidth; dCim.classList.add('is-in'); }
  }
  function dia(i) {
    i = (i + M.length) % M.length; if (i === aktiv) return;
    if (diak[aktiv]) diak[aktiv].style.removeProperty('--u');
    aktiv = i; u = 0; uCel = 0; tartD = false;
    diak.forEach(function (d, j) { d.classList.toggle('is-on', j === i); });
    sinG.forEach(function (b, j) { b.setAttribute('aria-current', String(j === i)); });
    dN.textContent = ket(i + 1); dO.textContent = ket(M.length);
    diaSzoveg(); allapotIr();
    if (hatter) {
      var kep = diak[i].querySelector('.dia__u img'), src = kep && (kep.currentSrc || kep.src);
      if (src) {
        var regi = K.$$('img', hatter);
        var im = new Image(); im.width = kep.naturalWidth || 1800; im.height = kep.naturalHeight || 1200; im.alt = ''; im.decoding = 'async'; im.src = src; hatter.appendChild(im);
        requestAnimationFrame(function () { requestAnimationFrame(function () { im.classList.add('is-on'); }); });
        regi.forEach(function (r) { r.classList.remove('is-on'); setTimeout(function () { if (r.parentNode) r.parentNode.removeChild(r); }, 1000); });
      }
    }
  }
  function diaHova(i) {
    if (!ragad) { dia(i); return; }
    i = (i + M.length) % M.length;
    var tav = ered.offsetHeight - innerHeight, y = scrollY + ered.getBoundingClientRect().top + tav * ((i + 0.5) / M.length);
    if (K.lenis) K.lenis.scrollTo(y, { duration: 1.2 }); else scrollTo({ top: y, behavior: 'smooth' });
  }
  function eGorget() {
    if (!ragad) return;
    var q = K.poz(ered), t = q.t - scrollY, tav = q.h - innerHeight;
    if (t > innerHeight || t + q.h < 0 || tav <= 0) return;
    dia(Math.floor(Math.min(0.9999, Math.max(0, -t / tav)) * M.length));
  }
  if (M.length && keret) {
    dia(0);
    sinG.forEach(function (b, i) { b.addEventListener('click', function () { diaHova(i); }); });
    K.$$('[data-dia-lep]').forEach(function (b) { b.addEventListener('click', function () { diaHova(aktiv + +b.getAttribute('data-dia-lep')); }); });
    var start = function () { if (u >= 99.5) { uCel = 0; u = 0; uRajz(); } tartD = true; lenyomva = Date.now(); if (!uRaf) uRaf = requestAnimationFrame(uLep); };
    var stop = function () {
      if (!tartD) return; tartD = false;
      if (Date.now() - lenyomva < 240) uCel = 100; else uCel = u;
      if (!uRaf) uRaf = requestAnimationFrame(uLep);
    };
    keret.addEventListener('pointerdown', function (e) { if (e.button > 0) return; start(); });
    keret.addEventListener('pointerup', stop); keret.addEventListener('pointerleave', stop);
    keret.addEventListener('pointercancel', function () { tartD = false; uCel = u; });
    keret.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    keret.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); }
      if (e.key === 'ArrowRight') diaHova(aktiv + 1); if (e.key === 'ArrowLeft') diaHova(aktiv - 1);
    });
    keret.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') stop(); });
    if (!K.canHover) {
      var sx = 0, sy = 0;
      keret.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
      keret.addEventListener('touchend', function (e) {
        var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) dia(aktiv + (dx < 0 ? 1 : -1));
      }, { passive: true });
    }
    K.onLang(function () { diaSzoveg(); allapotIr(); });
  }

  /* ---------- görgetésre: fejléc színe, haladásjelző, kigyúló sorok, parallax, vélemények, diák ---------- */
  var heroKep = finom ? K.$('.hero__kep') : null, palya = K.$('.hero-palya'), halad = K.$('.halad'), plx = finom ? K.$$('.parallax img') : [];
  var fut = false, sotetek = K.$$('.sotet');
  function gorgetes() {
    fut = false;
    var vh = innerHeight, y = scrollY;
    var aHero = palya ? K.poz(palya).t + K.poz(palya).h - y > 60 : false;
    var sot = false; sotetek.forEach(function (el) { var q = K.poz(el), t = q.t - y; if (t < 32 && t + q.h > 32) sot = true; });
    html.classList.toggle('a-hero', aHero); html.classList.toggle('a-sotet', sot);
    if (halad) { var max = K.poz(html).h - vh; halad.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0); }
    /* nyitókép: a fotó lassabban görög, mint az oldal (mélység) */
    if (heroKep && y < vh * 1.2) heroKep.style.transform = 'translate3d(0,' + (y * 0.28).toFixed(1) + 'px,0)';
    if (finom) {
      vilagit();
      plx.forEach(function (im) {
        var q = K.poz(im.parentNode), t = q.t - y; if (t + q.h < 0 || t > vh) return;
        var k = (t + q.h / 2 - vh / 2) / (vh + q.h);
        im.style.transform = 'translate3d(0,' + (k * -9).toFixed(2) + '%,0) scale(1.12)';
      });
    }
    if (nevek.length && Date.now() - vKezi > 900) {
      var best = -1, bd = 1e9, cel = vh * 0.42;
      nevek.forEach(function (n, i) { var q = K.poz(n), t = q.t - y; var d = Math.abs(t + q.h / 2 - cel); if (t + q.h > 0 && t < vh && d < bd) { bd = d; best = i; } });
      if (best > -1) vValt(best);
    }
    eGorget();
  }
  addEventListener('scroll', function () { if (!fut) { fut = true; requestAnimationFrame(gorgetes); } }, { passive: true });

  /* nyelvváltás után a címek és a kigyúló sorok újra felbontva */
  K.onLang(function () {
    cimek.forEach(function (c) { bont(c); c.classList.add('is-in'); });
    vilagitMind();
  });
  var szel = innerWidth;
  K.onResize(function () { if (innerWidth !== szel) { szel = innerWidth; vilagitMind(); } gorgetes(); });

  gorgetes();
  /* nyitó: a villanó képek egy vásznon (a vászon nem számít a böngésző LCP-mérésébe, így a betöltési pont nem romlik);
     akkor indulnak, ha már be vannak töltve (legfeljebb 1,4 s várakozás), az utolsó után a keret kinyílik a teljes nyitóképpé */
  if (html.classList.contains('ny-be')) {
    var nyKeret = K.$('.nyito__keret'), nyCv = K.$('.nyito__v'), nyC = nyCv.getContext('2d');
    var nyk = nyKeret.getAttribute('data-kepek').split(',').map(function (u) { var im = new Image(); im.src = u; return im; });
    var nyR = nyKeret.getBoundingClientRect(), nyD = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 3 : 2);
    nyCv.width = Math.round(nyR.width * nyD); nyCv.height = Math.round(nyR.height * nyD);
    var nyRajz = function (im) {
      nyC.clearRect(0, 0, nyCv.width, nyCv.height);
      if (!im || !im.naturalWidth) return;
      var cw = nyCv.width, ch = nyCv.height, s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
      nyC.drawImage(im, (cw - w) / 2, (ch - h) / 2, w, h);
    };
    Promise.race([Promise.all(nyk.map(function (im) { return im.decode ? im.decode().catch(function () {}) : 0; })), new Promise(function (r) { setTimeout(r, 1400); })]).then(function () {
      var n = 0;
      (function kov() { nyRajz(nyk[n]); n++; if (n <= nyk.length) setTimeout(kov, 150); })();
      var t = nyk.length * 150 + 140;
      setTimeout(function () {
        var r = nyKeret.getBoundingClientRect();
        nyKeret.style.setProperty('--sx', (innerWidth / r.width * 1.04).toFixed(3)); nyKeret.style.setProperty('--sy', (innerHeight / r.height * 1.04).toFixed(3));
        html.classList.add('ny-nyit');
      }, t);
      setTimeout(function () { html.classList.add('ny-volt', 'intro-done'); html.classList.remove('ny-be', 'ny-nyit', 'intro-on'); }, t + 1450);
    });
  }
  window.__kitReady = true;
})();
