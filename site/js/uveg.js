/* Fix Glass nyitókép: a műhelyt a szélvédőn át nézzük. Fent a kerámia pöttysor (frit), lent a műszerfal árnyéka.
   Betöltéskor a kamera élessége az üvegről a műhelyre vált (rack focus): a pöttyök éles helyett lágyak lesznek, a műhely kiélesedik.
   Egérrel az üveg és a műhely kicsit máshogy mozdul (mélység), a fény az üvegen végigcsúszik; görgetve az üveg elhalad a kamera mellett.
   WebGL nélkül, szoftveres GL-en vagy csökkentett mozgásnál a CSS-tartalék marad (fotó + ugyanez az élességváltás CSS-ből). */
(function () {
  'use strict';
  var hero = document.querySelector('.hero'); if (!hero) return;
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
    'uniform sampler2D uImg;uniform vec2 uRes,uIs,uM;uniform float uS,uDpr,uF;varying vec2 v;',
    'vec2 cover(vec2 q,float z){float ra=uRes.x/uRes.y,ri=uIs.x/uIs.y;vec2 s=ra>ri?vec2(1.,ra/ri):vec2(ri/ra,1.);s=1./s;',
    ' vec2 st=vec2(.5*(1.-s.x),.54*(1.-s.y));return st+((q-.5)/z+.5)*s;}',
    'void main(){',
    ' vec2 px=v*uRes;float H=uRes.y;',
    ' float k=1.+2.6*uS*uS;vec2 g=(px+uM*vec2(10.,7.)*uDpr-.5*uRes)/k+.5*uRes;',
    ' float ga=1.-smoothstep(.45,.95,uS);',
    ' float z=1.+.14*uS+.035*(1.-uF);vec2 q=v-uM*vec2(.006,.004);',
    ' float rb=(1.-uF)*15.*uDpr;vec3 c;',
    ' if(rb<.3){c=texture2D(uImg,cover(q,z)).rgb;}',
    ' else{c=vec3(0.);for(int i=0;i<16;i++){float fi=float(i);float r=sqrt((fi+.5)/16.);float a=fi*2.39996;',
    '  c+=texture2D(uImg,cover(q+vec2(cos(a),sin(a))*r*rb/uRes,z)).rgb;}c/=16.;}',
    ' c=mix(c,vec3(.6,.64,.64),.07*(1.-uF)*ga);',
    ' c*=mix(vec3(1.),vec3(.9,.95,.94),ga);',
    ' float sa=v.x*.75-v.y;',
    ' c+=exp(-pow((sa+.42+uM.x*.06+uM.y*.02)/.16,2.))*.05*ga;',
    ' c+=exp(-pow((sa+.13+uM.x*.09+uM.y*.03)/.035,2.))*.028*ga;',
    ' float gy=g.y/H;float dash=smoothstep(.5,0.,gy);c=mix(c,vec3(.035,.04,.04),dash*dash*.6*ga+dash*.32*ga);',
    ' float sw=mix(.7,2.8,uF)*uDpr;',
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
  catch (e) { return; }
  gl.useProgram(pr);
  var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['uImg', 'uRes', 'uIs', 'uM', 'uS', 'uDpr', 'uF'].forEach(function (n) { U[n] = gl.getUniformLocation(pr, n); });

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
  var st = { s: 0, mx: 0, my: 0, tx: 0, ty: 0, f: 0 };
  /* az élességváltás ugyanazon az órán fut, mint a CSS-tartalék animációja (első festés + 0,35 s, 2 s, lassan indul és lassan áll meg) */
  var fcp = 0; try { var pe = performance.getEntriesByName('first-contentful-paint')[0]; if (pe) fcp = pe.startTime; } catch (e) {}
  function fokusz(now) { var q = (now - fcp - 350) / 2000; return q <= 0 ? 0 : q >= 1 ? 1 : q < .5 ? 4 * q * q * q : 1 - Math.pow(2 - 2 * q, 3) / 2; }

  function meret() {
    dpr = Math.min(devicePixelRatio || 1, finom ? 1.5 : 1.75);
    var r = hero.getBoundingClientRect(); W = Math.round(r.width * dpr); Hh = Math.round(r.height * dpr);
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    gl.viewport(0, 0, W, Hh); kell();
  }
  function rajz() {
    if (!ready) return;
    gl.uniform2f(U.uRes, W, Hh); gl.uniform2f(U.uM, st.mx, st.my); gl.uniform1f(U.uS, st.s); gl.uniform1f(U.uDpr, dpr); gl.uniform1f(U.uF, st.f);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function kell() { if (!raf) raf = requestAnimationFrame(lep); }
  function lep(t) {
    raf = 0;
    var dt = utolso ? Math.min(.05, (t - utolso) / 1000) : .016; utolso = t;
    var mozog = false;
    if (st.f < 1) { st.f = fokusz(performance.now()); mozog = true; }
    var a = 1 - Math.exp(-dt / 0.14);
    st.mx += (st.tx - st.mx) * a; st.my += (st.ty - st.my) * a;
    if (Math.abs(st.tx - st.mx) > 1e-4 || Math.abs(st.ty - st.my) > 1e-4) mozog = true;
    rajz();
    if (mozog) kell(); else utolso = 0;
  }

  if (finom) {
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      st.tx = (e.clientX - r.left) / r.width * 2 - 1; st.ty = -((e.clientY - r.top) / r.height * 2 - 1); kell();
    }, { passive: true });
    var palya = hero.parentNode;
    var gorget = function () {
      var r = palya.getBoundingClientRect(), tav = Math.max(1, r.height - innerHeight);
      var s = Math.min(1, Math.max(0, -r.top / tav));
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
        ready = true; st.f = fokusz(performance.now()); meret(); rajz();
        /* néhány képkocka rajzolás után jelenik meg, különben az első kocka fekete lehet */
        var n = 0; (function f() { rajz(); if (++n === 2) document.documentElement.classList.add('uveg-kesz'); if (n < 4) requestAnimationFrame(f); })();
        kell();
      }).catch(function () {});
  };
  var rT = 0; addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(meret, 120); });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { if (en[0].isIntersecting) kell(); }).observe(hero);
  if (document.readyState === 'complete') mehet(); else addEventListener('load', mehet, { once: true });
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); document.documentElement.classList.remove('uveg-kesz'); ready = false; });
})();
