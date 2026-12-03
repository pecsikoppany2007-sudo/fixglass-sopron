/* Nyitókép: a műhely fotója WebGL-ben, előtte egy vastag üveglap a névvel.
   A lap pereme valódi lencseként töri a mögötte lévő képet (befelé húzza, a szélén színekre bontja),
   a fény a kurzor felől csillan rajta, görgetéskor a fotó elúszik alatta, így a törés is mozog.
   WebGL nélkül vagy csökkentett átlátszóság kérésekor a CSS-ből jövő matt üveg marad. */
(function () {
  var hero = document.querySelector('.hero'), lap = document.querySelector('.hero__lap'), img = document.querySelector('.hero__kep img');
  if (!hero || !lap || !img) return;
  var html = document.documentElement;
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  var csendes = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = document.createElement('canvas'); cv.className = 'hero__gl'; cv.setAttribute('aria-hidden', 'true');
  var gl = cv.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  if (!gl) return;
  /* szoftveres WebGL (nincs GPU): ott a teljes képernyős üveg akadozna, marad a CSS-üveg */
  var dbg = gl.getExtension('WEBGL_debug_renderer_info');
  if (dbg && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))) return;

  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D T;uniform vec2 R,I,P;uniform float Y,D,K,Z;uniform vec4 L;uniform vec2 F;uniform float RR;',
    /* a fotó "cover" vágással, mint az img object-fit:cover */
    'vec2 fuv(vec2 p){float s=max(R.x/I.x,R.y/I.y)*Z;vec2 m=I*s;vec2 o=(R-m)*P;return (p-o-vec2(0.,Y))/m;}',
    'vec3 kep(vec2 p){return texture2D(T,clamp(fuv(p),0.001,.999)).rgb;}',
    'float sd(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}',
    'void main(){',
    ' vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);',
    ' vec2 c=L.xy+L.zw*.5, b=L.zw*.5; float r=min(RR,min(b.x,b.y));',
    ' float d=sd(p-c,b,r);',
    ' vec3 col=kep(p);',
    ' float vy=p.y/R.y; col*=(1.-.34*smoothstep(.16,0.,vy))*(1.-.5*smoothstep(.5,1.,vy));',
    /* puha árnyék a lap alatt */
    ' float sh=exp(-max(sd(p-c-vec2(0.,14.*D),b,r),0.)/(30.*D))*.32*K;',
    ' col*=1.-sh*step(0.,d);',
    ' if(d<1.5*D){',
    '  float e=-d, B=min(b.y*.62,46.*D);',
    '  vec2 h=vec2(1.,0.);',
    '  vec2 n=normalize(vec2(sd(p-c+h,b,r)-sd(p-c-h,b,r),sd(p-c+h.yx,b,r)-sd(p-c-h.yx,b,r))+1e-5);',
    '  float t=clamp(1.-e/B,0.,1.); float g=t*t*(3.-2.*t);',
    '  vec2 q=c+(p-c)*mix(1.,.9,K);',            /* belül enyhe nagyítás */
    '  vec2 off=-n*g*g*82.*D*K;',                 /* a perem befelé húzza a képet */
    '  float ca=g*g*.16*K;',
    '  vec3 s=vec3(kep(q+off*(1.+ca)).r,kep(q+off).g,kep(q+off*(1.-ca)).b);',
    '  s*=(1.-.5*smoothstep(.5,1.,vy));',
    '  vec3 s2=(kep(q+off+vec2(1.6,0.)*D)+kep(q+off-vec2(1.6,0.)*D)+kep(q+off+vec2(0.,1.6)*D)+kep(q+off-vec2(0.,1.6)*D))*.25;',
    '  s=mix(s,s2,.55*K);',
    '  s=mix(s,s*vec3(.72,.75,.76),.9*K);',      /* sötétebb, hidegebb üveg: olvasható rajta a fehér szöveg */
    '  s*=1.-.16*K*smoothstep(c.y-b.y,c.y+b.y,p.y);',
    '  vec2 ld=normalize(F+1e-4);',
    '  float rim=smoothstep(2.4*D,0.,e)*(.35+.65*max(dot(n,ld),0.));',
    '  float bel=exp(-e/(9.*D))*max(dot(n,ld),0.)*.42+exp(-e/(5.*D))*max(dot(n,-ld),0.)*.16;',
    '  float fe=exp(-max(e-B*.55,0.)/(B*.9))*g*.10;',
    '  s+=vec3(rim*.75+bel+fe)*K;',
    '  col=mix(s,col,smoothstep(-1.,1.,d));',
    ' }',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');
  function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
  var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  var bu = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bu); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var la = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(la); gl.vertexAttribPointer(la, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['T', 'R', 'I', 'P', 'Y', 'D', 'K', 'Z', 'L', 'F', 'RR'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });
  var tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  var W = 0, H = 0, dpr = 1, iw = 1, ih = 1, kesz = false, bx = 0, by = 0, bw = 0, bh = 0, rad = 30;
  var mx = 0, my = 0, cx = 0, cy = 0, lx = -.6, ly = -1, clx = -.6, cly = -1, k = 0, kCel = 0, kT0 = 0, fut = false, latszik = true;
  var finom = matchMedia('(hover:hover) and (pointer:fine)').matches;

  function meret() {
    var r = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, finom ? 2 : 1.75);
    W = cv.width = Math.round(r.width * dpr); H = cv.height = Math.round(r.height * dpr);
    gl.viewport(0, 0, W, H);
    /* a lap alaphelyzete a hero-hoz képest (transzform nélkül) */
    lap.style.transform = '';
    var hr = hero.getBoundingClientRect(), lr = lap.getBoundingClientRect();
    bx = lr.left - hr.left; by = lr.top - hr.top; bw = lr.width; bh = lr.height;
    rad = parseFloat(getComputedStyle(lap).borderTopLeftRadius) || 30;
    kerj();
  }
  function objPoz() {
    var s = getComputedStyle(img).objectPosition.split(' ');
    return [parseFloat(s[0]) / 100 || .5, parseFloat(s[1]) / 100 || .5];
  }
  var op = [.5, .46];
  function rajz(now) {
    fut = false;
    if (!kesz || !latszik) return;
    var y = scrollY;
    /* a lap enyhén a kurzor felé úszik, a fény a kurzor felől jön */
    cx += (mx - cx) * .09; cy += (my - cy) * .09; clx += (lx - clx) * .08; cly += (ly - cly) * .08;
    if (kCel && k < 1) { var q = Math.min(1, (now - kT0) / 1500); k = 1 - Math.pow(1 - q, 4); }
    var be = .82 + .18 * k, w = bw * be, h = bh * be;
    var x = bx + cx + (bw - w) / 2, yy = by + cy + (bh - h) / 2;
    lap.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
    gl.uniform2f(U.R, W, H); gl.uniform2f(U.I, iw, ih); gl.uniform2f(U.P, op[0], op[1]);
    gl.uniform1f(U.Y, Math.min(y, innerHeight * 1.3) * .28 * dpr); gl.uniform1f(U.D, dpr); gl.uniform1f(U.K, k);
    gl.uniform1f(U.Z, 1.0 + .03 * (1 - k)); gl.uniform4f(U.L, x * dpr, yy * dpr, w * dpr, h * dpr);
    gl.uniform2f(U.F, clx, cly); gl.uniform1f(U.RR, (rad + 26 * (1 - k)) * dpr);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (Math.abs(mx - cx) > .05 || Math.abs(my - cy) > .05 || Math.abs(lx - clx) > .002 || Math.abs(ly - cly) > .002 || (kCel && k < 1)) kerj();
  }
  function kerj() { if (!fut) { fut = true; requestAnimationFrame(rajz); } }

  function indul() {
    var im = new Image(); im.decoding = 'async';
    im.onload = function () {
      iw = im.naturalWidth; ih = im.naturalHeight;
      gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
      op = objPoz();
      hero.insertBefore(cv, hero.querySelector('.hero__also'));
      meret(); kesz = true;
      html.classList.add('hero-gl');
      formal();
    };
    im.src = img.currentSrc || img.src;
  }
  /* a lap az intró után "kiválik": a perem lassan felveszi a törést, közben a lap a helyére nő */
  function formal() {
    if (csendes) { k = 1; kerj(); html.classList.add('lap-kesz'); return; }
    var var1 = function () {
      if (html.classList.contains('ny-be')) { setTimeout(var1, 120); return; }
      setTimeout(function () { kCel = 1; kT0 = performance.now(); html.classList.add('lap-kesz'); kerj(); }, html.classList.contains('ny-volt') ? 250 : 900);
    };
    var1(); kerj();
  }

  if (finom && !csendes) {
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
      mx = px * 26; my = py * 18;
      var lc = lap.getBoundingClientRect(), dx = e.clientX - (lc.left + lc.width / 2), dy = e.clientY - (lc.top + lc.height / 2), l = Math.hypot(dx, dy) || 1;
      lx = dx / l; ly = dy / l; kerj();
    });
    hero.addEventListener('pointerleave', function () { mx = my = 0; lx = -.6; ly = -1; kerj(); });
  } else if (!csendes) {
    /* érintős eszközön a fény lassan körbejár, amíg a nyitókép látszik */
    var t0 = performance.now();
    (function jar(now) {
      if (latszik && kesz) { var a = (now - t0) / 2600 - 2.2; lx = Math.cos(a); ly = Math.sin(a); kerj(); }
      if (now - t0 < 14000) setTimeout(function () { requestAnimationFrame(jar); }, 66);
    })(t0);
  }
  addEventListener('scroll', function () { if (latszik) kerj(); }, { passive: true });
  if (window.IntersectionObserver) new IntersectionObserver(function (en) { latszik = en[0].isIntersecting; if (latszik) kerj(); }).observe(hero);
  var rw = innerWidth, rh = innerHeight;
  addEventListener('resize', function () { if (!kesz) return; if (innerWidth === rw && Math.abs(innerHeight - rh) < 120) return; rw = innerWidth; rh = innerHeight; lap.style.transform = ''; op = objPoz(); meret(); });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); kesz = false; html.classList.remove('hero-gl'); cv.remove(); });
  var K = window.KIT; if (K && K.onLang) K.onLang(function () { if (kesz) { lap.style.transform = ''; meret(); } });

  /* a fotó (LCP) előbb kirajzolódik, a WebGL csak utána indul */
  function ha() { (window.requestIdleCallback || setTimeout)(indul, { timeout: 900 }); }
  if (document.readyState === 'complete') ha(); else addEventListener('load', ha);
})();
