/* Fix Glass nyitókép: a műhelyt a szélvédőn át nézzük. Fent a kerámia pöttysor (frit), lent a műszerfal árnyéka.
   Betöltéskor az üveg vizes: apró cseppek (mindegyik kis lencse, fordított képpel) és párás, elmosódott kilátás.
   Egyszer végigmegy az ablaktörlő (fel és vissza), amerre a lapát járt, ott tiszta és éles a műhely, a sarkokban marad pár csepp, mint a valóságban.
   Utána jelenik meg a sarokban a név. Egérrel az üveg és a műhely kicsit máshogy mozdul (mélység); görgetve az üveg elhalad a kamera mellett.
   WebGL nélkül, szoftveres GL-en vagy csökkentett mozgásnál a CSS-tartalék marad (fotó + élességváltás). */
(function () {
  'use strict';
  var hero = document.querySelector('.hero'); if (!hero) return;
  var html = document.documentElement;
  var cv = hero.querySelector('.hero__uveg'), also = hero.querySelector('.hero__also');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finom = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reduced || !cv) return;
  var gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
  /* szoftveres WebGL (GPU nélküli gép) helyett marad a sima fotó: ott csak akadozna */
  if (gl && !/[?&]gl=1/.test(location.search)) { var di = gl.getExtension('WEBGL_debug_renderer_info'); if (di && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(di.UNMASKED_RENDERER_WEBGL)))) gl = null; }
  if (!gl) return;

  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform sampler2D uImg;uniform vec2 uRes,uIs,uM,uL;uniform vec4 uP;uniform float uS,uDpr,uA,uAm,uE,uB;varying vec2 v;',
    'vec2 cover(vec2 q,float z){float ra=uRes.x/uRes.y,ri=uIs.x/uIs.y;vec2 s=ra>ri?vec2(1.,ra/ri):vec2(ri/ra,1.);s=1./s;',
    ' vec2 st=vec2(.5*(1.-s.x),.54*(1.-s.y));return st+((q-.5)/z+.5)*s;}',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    /* a lapát által súrolt körcikk: a forgáspont körül r0..r1 között, a nyugalmi szögtől a legnagyobb elért szögig */
    'float sopor(vec2 g,vec2 pv){vec2 d=g-pv;float r=length(d);float a=atan(d.y,d.x);float e=3.*uDpr;',
    ' return smoothstep(uL.x-e,uL.x+e,r)*smoothstep(uL.y+e,uL.y-e,r)*smoothstep(-e,e,(uAm-a)*r);}',
    /* a lapát: közel van a kamerához, ezért életlen, sötét sziluett (kar + gumilapát) */
    'float lapat(vec2 g,vec2 pv){vec2 d=vec2(cos(uA),sin(uA)),n=vec2(-d.y,d.x),p=g-pv;float t=dot(p,d),y=dot(p,n);float s=15.*uDpr;',
    ' float kar=smoothstep(8.*uDpr+s,8.*uDpr-s,abs(y))*smoothstep(-s,s,t)*smoothstep(uL.y+s,uL.y-s,t);',
    ' float gum=smoothstep(20.*uDpr+s,20.*uDpr-s,abs(y-14.*uDpr))*smoothstep(uL.x-s,uL.x+s,t)*smoothstep(uL.y+s,uL.y-s,t);',
    ' return max(kar*.85,gum);}',
    /* cseppek két méretben, rácscellánként véletlen helyen; visszaadja a csepp belső koordinátáját (xy) és a takarást (z) */
    'vec3 csepp(vec2 g,float cs,float rmin,float rmax,float dens){vec2 id=floor(g/cs),f=g-id*cs;float h=h21(id);',
    ' vec2 c=(vec2(h21(id+3.1),h21(id+7.7))*.56+.22)*cs;float rr=(rmin+(rmax-rmin)*h21(id+1.9)*h21(id+1.9))*cs*step(1.-dens,h);',
    ' vec2 dd=(f-c)/max(vec2(rr,rr*1.12),vec2(1e-3));float l=length(dd);return vec3(dd,(1.-smoothstep(.82,1.,l))*step(.001,rr));}',
    'void main(){',
    ' vec2 px=v*uRes;float H=uRes.y;',
    ' float k=1.+2.6*uS*uS;vec2 g=(px+uM*vec2(10.,7.)*uDpr-.5*uRes)/k+.5*uRes;',
    ' float ga=1.-smoothstep(.45,.95,uS);',
    ' float z=1.+.14*uS;vec2 q=v-uM*vec2(.006,.004);',
    ' vec3 c=texture2D(uImg,cover(q,z)).rgb;',
    ' float tiszta=max(sopor(g,uP.xy),sopor(g,uP.zw));float viz=(1.-tiszta)*ga;',
    /* friss törlés: a lapát után vékony vízcsíkok maradnak a forgáspont körül, gyorsan felszáradnak */
    ' float rr1=length(g-uP.xy),rr2=length(g-uP.zw);float rk=sopor(g,uP.xy)>sopor(g,uP.zw)?rr1:rr2;',
    ' float csik=uE*tiszta*ga*smoothstep(.55,1.,sin(rk*.55/uDpr+h21(vec2(floor(rk/(7.*uDpr)),1.))*6.28)*.5+.5);',
    ' if(viz>.002||csik>.002){',
    '  vec3 b=vec3(0.);float rb=11.*uDpr;for(int i=0;i<16;i++){float fi=float(i);float r=sqrt((fi+.5)/16.);float a=fi*2.39996;',
    '   b+=texture2D(uImg,cover(q+vec2(cos(a),sin(a))*r*rb/uRes,z)).rgb;}b/=16.;',
    '  b=mix(b,vec3(.66,.7,.7),.1);',
    '  c=mix(c,b,max(viz,csik*.3));',
    '  vec3 d1=csepp(g,30.*uDpr,.1,.3,.55);vec3 d2=csepp(g+vec2(11.,17.)*uDpr,12.*uDpr,.12,.3,.5);',
    '  vec3 d=d1.z>0.?d1:d2;float rr=d1.z>0.?30.*.2:12.*.2;',
    '  if(d.z>0.){',
    '   vec3 dc=texture2D(uImg,cover(q-d.xy*rr*2.6*uDpr/uRes,z)).rgb;',
    '   float l=length(d.xy);dc*=1.-.42*smoothstep(.45,1.,l);',
    '   vec3 nn=normalize(vec3(d.xy,.7));dc+=pow(max(0.,dot(nn,normalize(vec3(-.45,.55,.7)))),18.)*.55;',
    '   c=mix(c,dc,d.z*viz);',
    '  }',
    ' }',
    ' float lp=max(lapat(g,uP.xy),lapat(g,uP.zw))*uB;c=mix(c,vec3(.02,.022,.022),lp*.94);',
    ' c*=mix(vec3(1.),vec3(.9,.95,.94),ga);',
    ' float sa=v.x*.75-v.y;',
    ' c+=exp(-pow((sa+.42+uM.x*.06+uM.y*.02)/.16,2.))*.05*ga;',
    ' c+=exp(-pow((sa+.13+uM.x*.09+uM.y*.03)/.035,2.))*.028*ga;',
    ' float gy=g.y/H;float dash=smoothstep(.5,0.,gy);c=mix(c,vec3(.035,.04,.04),dash*dash*.6*ga+dash*.32*ga);',
    ' float sw=2.2*uDpr;',
    ' float ty=H-g.y;float band=.086*H,dz=.075*H,cell=9.*uDpr;float tt=(ty-band)/dz;',
    ' vec2 cp=mod(g,cell)-cell*.5;float r=cell*.48*(1.-tt);',
    ' float dots=(1.-smoothstep(r-sw,r+sw,length(cp)))*step(0.,tt)*step(tt,1.);',
    ' float frit=max(smoothstep(band+sw,band-sw,ty),dots);',
    ' c*=1.-.14*smoothstep(.3*H,band,ty)*ga;',
    ' c=mix(c,vec3(.03,.034,.034),frit*.97*ga);',
    ' gl_FragColor=vec4(c,1.);}'
  ].join('\n');

  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  var pr;
  try { pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('link'); }
  catch (e) { if (window.console) console.warn(e); return; }
  html.classList.add('uveg-on');
  /* ha bármi elakad, a név akkor is megjelenik */
  var vesz = setTimeout(function () { html.classList.add('torolve'); }, 7000);
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['uImg', 'uRes', 'uIs', 'uM', 'uL', 'uP', 'uS', 'uDpr', 'uA', 'uAm', 'uE', 'uB'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });

  function tex(img) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.decoding = 'async'; i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  var heroImg = hero.querySelector('.hero__kep img');
  var ready = false, dpr = 1, W = 0, Hh = 0, raf = 0, utolso = 0;
  var st = { s: 0, mx: 0, my: 0, tx: 0, ty: 0 };

  /* ablaktörlő: nyugalomban a kép alja alatt fekszik; egy menet fel (0,8 s) és vissza (0,8 s), szinuszos mozgással, mint a valódi forgattyú */
  var NYUG = -0.14, MAX = 1.92, FEL = 800, LE = 800, VAR = 650, SZARAD = 900;
  var FIX = /[?&]torlo=(\d+)/.exec(location.search); /* csak teszthez: a törlés adott pillanatában megállítva */
  var t0 = 0, kesz = false, szog = NYUG, szogMax = NYUG, csik = 0, lathato = 0;
  function torlo(now) {
    if (!t0) return true;
    var t = now - t0;
    if (t < 0) { szog = NYUG; szogMax = NYUG; csik = 0; lathato = 0; return true; }
    lathato = 1;
    if (t < FEL) { var u = t / FEL; szog = NYUG + (MAX - NYUG) * (0.5 - 0.5 * Math.cos(Math.PI * u)); szogMax = szog; csik = 1; return true; }
    szogMax = MAX;
    if (t < FEL + LE) { var w = (t - FEL) / LE; szog = MAX - (MAX - NYUG) * (0.5 - 0.5 * Math.cos(Math.PI * w)); }
    else { szog = NYUG; lathato = 0; if (!kesz) { kesz = true; clearTimeout(vesz); html.classList.add('torolve'); } }
    csik = Math.max(0, 1 - (t - FEL) / SZARAD);
    return csik > 0 || t < FEL + LE;
  }
  /* forgáspontok és lapáthossz: fekvő képen két lapát (bal és közép), álló képen egy */
  function geo() {
    var L = Math.min(1.05 * Hh, Math.max(0.62 * W, 0.98 * Hh)), y = -0.06 * Hh;
    var fekvo = W > Hh * 1.1, p1 = fekvo ? 0.2 * W : 0.56 * W, p2 = fekvo ? 0.66 * W : p1;
    MAX = fekvo ? 1.92 : 2.7;
    gl.uniform4f(U.uP, p1, y, p2, y); gl.uniform2f(U.uL, (fekvo ? 0.32 : 0.15) * L, L);
  }

  function meret() {
    dpr = Math.min(devicePixelRatio || 1, finom ? 1.5 : 1.75);
    var r = hero.getBoundingClientRect(); W = Math.round(r.width * dpr); Hh = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    gl.viewport(0, 0, W, Hh); if (ready) geo(); kell();
  }
  function rajz() {
    if (!ready) return;
    gl.uniform2f(U.uRes, W, Hh); gl.uniform2f(U.uM, st.mx, st.my); gl.uniform1f(U.uS, st.s); gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uA, szog); gl.uniform1f(U.uAm, szogMax); gl.uniform1f(U.uE, csik); gl.uniform1f(U.uB, lathato);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function kell() { if (!raf) raf = requestAnimationFrame(lep); }
  function lep(t) {
    raf = 0;
    var dt = utolso ? Math.min(.05, (t - utolso) / 1000) : .016; utolso = t;
    if (t0 < 0) t0 = t + VAR + (t0 < -1 ? -1e5 : 0);
    var mozog = torlo(FIX ? t0 + +FIX[1] : t) && !kesz || csik > 0 || !!FIX;
    var a = 1 - Math.exp(-dt / 0.14);
    st.mx += (st.tx - st.mx) * a; st.my += (st.ty - st.my) * a;
    if (Math.abs(st.tx - st.mx) > 1e-4 || Math.abs(st.ty - st.my) > 1e-4) mozog = true;
    rajz();
    if (mozog) kell(); else utolso = 0;
  }

  if (finom) {
    hero.addEventListener('pointermove', function (e) {
      st.tx = e.clientX / innerWidth * 2 - 1; st.ty = -(e.clientY / innerHeight * 2 - 1); kell();
    }, { passive: true });
    var palya = hero.parentNode;
    var gorget = function () {
      var q = window.KIT.poz(palya), tav = Math.max(1, q.h - innerHeight);
      var s = Math.min(1, Math.max(0, (scrollY - q.t) / tav));
      if (Math.abs(s - st.s) > 1e-4) {
        st.s = s; kell();
        if (also) { also.style.transform = 'translate3d(0,' + (-s * 8) + 'vh,0)'; also.style.opacity = String(1 - Math.max(0, (s - .35) / .45)); }
      }
    };
    addEventListener('scroll', gorget, { passive: true }); gorget();
  }

  var mehet = function () {
    (heroImg.complete && heroImg.naturalWidth ? Promise.resolve(heroImg) : new Promise(function (ok) { heroImg.addEventListener('load', function () { ok(heroImg); }, { once: true }); }))
      .then(function (im) { return load(im.currentSrc || im.src); })
      .then(function (full) {
        tex(full); gl.uniform1i(U.uImg, 0); gl.uniform2f(U.uIs, full.naturalWidth, full.naturalHeight);
        ready = true; meret(); rajz();
        /* néhány képkocka rajzolás után jelenik meg, különben az első kocka fekete lehet; a törlés a vászon beúszása után indul */
        var n = 0; (function f() { rajz(); if (++n === 2) html.classList.add('uveg-kesz'); if (n < 4) requestAnimationFrame(f); })();
        t0 = scrollY > innerHeight ? -2 : -1;
        kell();
      }).catch(function () { html.classList.add('torolve'); });
  };
  var rT = 0; addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(meret, 120); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { if (en[0].isIntersecting) kell(); }).observe(hero);
  if (document.readyState === 'complete') mehet(); else addEventListener('load', mehet, { once: true });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); html.classList.remove('uveg-kesz'); html.classList.add('torolve'); ready = false; });
})();
