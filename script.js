/* ==========================================================================
   LYPO-SMART · script.js
   Sin librerías. Cada módulo va aislado en safe() para que un fallo no
   rompa el resto. Todo el contenido es visible por defecto; aquí solo se
   añade movimiento (clase html.fx) y comportamiento.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- ÚNICA constante del número de WhatsApp (formato 52 + 10 dígitos) ---------- */
  const WHATSAPP_NUMBER = "523313326223";

  const root = document.documentElement;
  const FX = root.classList.contains('fx');
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const safe = fn => { try { fn(); } catch (e) { if (window.console) console.warn('[lypo]', e); } };
  const fine = matchMedia('(pointer: fine)').matches;
  const cache = new WeakMap();
  const setVar = (el, k, v) => {
    let c = cache.get(el); if (!c) { c = {}; cache.set(el, c); }
    if (c[k] === v) return; c[k] = v; el.style.setProperty(k, v);
  };

  root.classList.add('ready');

  /* ---------- WhatsApp ---------- */
  const waLink = msg => 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(msg);
  safe(function () {
    const targets = $$('[data-wa]');
    if (!WHATSAPP_NUMBER) {
      targets.forEach(a => { a.hidden = true; });
      const wf = $('#waFloat'); if (wf) wf.hidden = true;
      const sb = $('#waSubmit'); if (sb) sb.hidden = true;
      const n = $('#formNote'); if (n) n.textContent = 'Por ahora no tenemos WhatsApp disponible. Vuelve pronto.';
      return;
    }
    targets.forEach(a => {
      a.href = waLink(a.getAttribute('data-wa'));
      a.target = '_blank'; a.rel = 'noopener';
    });
  });

  /* ---------- Cargador + arranque de revelados ---------- */
  let started = false;
  function startPage() {
    if (started) return; started = true;
    document.body.classList.add('loaded');
    const ld = $('#loader');
    if (ld) {
      ld.classList.add('out');
      setTimeout(() => { ld.classList.add('gone'); }, 620);
    }
    safe(startReveal);
    requestTick();
  }
  safe(function () {
    const num = $('#ldNum'); const t0 = performance.now(); const dur = 1500;
    (function step(now) {
      const k = clamp((now - t0) / dur);
      if (num) num.textContent = String(Math.round(k * 100)).padStart(3, '0');
      if (k < 1 && !started) requestAnimationFrame(step); else { if (num) num.textContent = '100'; startPage(); }
    })(t0);
    setTimeout(startPage, 1800); // por si rAF se pausa
  });

  /* ---------- Revelado con IntersectionObserver + respaldo por geometría ---------- */
  const rvEls = $$('[data-rv]');
  function markIn(el) {
    if (el.classList.contains('in')) return;
    el.classList.add('in');
    if (el.classList.contains('counters')) runCounters(el);
    if (el.classList.contains('cmp')) sweepCmp(el);
  }
  function geoSweep() {
    const vh = innerHeight;
    rvEls.forEach(el => {
      if (el.classList.contains('in')) return;
      const r = el.getBoundingClientRect();
      if (r.bottom > -40 && r.top < vh * .97 && (r.width || r.height)) markIn(el);
    });
  }
  let sweepQueued = false;
  function queueSweep() { if (sweepQueued) return; sweepQueued = true; requestAnimationFrame(() => { sweepQueued = false; geoSweep(); }); }
  function startReveal() {
    if (!FX) return;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) { markIn(e.target); io.unobserve(e.target); } });
      }, { rootMargin: '0px 0px -6% 0px' });
      rvEls.forEach(el => io.observe(el));
    }
    geoSweep();
    addEventListener('scroll', queueSweep, { passive: true });
    addEventListener('resize', queueSweep);
    setTimeout(geoSweep, 2000); setTimeout(geoSweep, 4500);
    setInterval(function () { geoSweep(); const c = document.getElementById('contacto'); if (c && innerHeight + scrollY >= document.documentElement.scrollHeight - 40) c.querySelectorAll('[data-rv]').forEach(markIn); }, 700);
  }

  /* ---------- Cabecera, progreso, scrollspy, menú ---------- */
  const hdr = $('#hdr'); const progress = $('.progress');
  let lastY = scrollY;
  function headerScroll() {
    const y = scrollY;
    if (hdr) {
      hdr.classList.toggle('solid', y > 40);
      const menuOpen = $('#menu') && $('#menu').classList.contains('open');
      if (!menuOpen) {
        if (y > 140 && y > lastY + 4) hdr.classList.add('hide');
        else if (y < lastY - 4 || y < 140) hdr.classList.remove('hide');
      }
    }
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.setProperty('--sp', max > 0 ? clamp(y / max).toFixed(4) : 0);
    lastY = y;
  }
  safe(function () {
    headerScroll();
    addEventListener('scroll', headerScroll, { passive: true });
    const links = $$('.nav a');
    if ('IntersectionObserver' in window && links.length) {
      const map = {}; links.forEach(a => { map[a.getAttribute('href').slice(1)] = a; });
      const so = new IntersectionObserver(es => {
        es.forEach(e => { const a = map[e.target.id]; if (a && e.isIntersecting) { links.forEach(l => l.classList.remove('active')); a.classList.add('active'); } });
      }, { rootMargin: '-45% 0px -50% 0px' });
      Object.keys(map).forEach(id => { const s = document.getElementById(id); if (s) so.observe(s); });
    }
  });
  safe(function () {
    const menu = $('#menu'), burger = $('#burger'), x = $('#menuX'); if (!menu || !burger) return;
    let opener = null;
    const focusables = () => $$('a[href], button', menu).filter(e => !e.hidden);
    function open() {
      opener = document.activeElement; menu.classList.add('open'); menu.setAttribute('aria-hidden', 'false');
      burger.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; setTimeout(() => x.focus(), 50);
    }
    function close() {
      menu.classList.remove('open'); menu.setAttribute('aria-hidden', 'true'); burger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = ''; if (opener) opener.focus();
    }
    burger.addEventListener('click', open); x.addEventListener('click', close);
    $$('a', menu).forEach(a => a.addEventListener('click', close));
    document.addEventListener('keydown', e => {
      if (!menu.classList.contains('open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        const f = focusables(); if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  });

  /* ---------- Etiqueta del botón flotante ---------- */
  safe(function () {
    const wf = $('#waFloat'); if (!wf || wf.hidden) return;
    setTimeout(() => { wf.classList.add('tip'); setTimeout(() => wf.classList.remove('tip'), 6000); }, 4000);
  });

  /* ---------- Brillo de cursor, magnético, tilt ---------- */
  safe(function () {
    if (!fine || !FX) return;
    const g = $('.glow'); let tx = innerWidth / 2, ty = innerHeight / 2, x = tx, y = ty;
    if (g) {
      addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; g.classList.add('on'); }, { passive: true });
      document.addEventListener('mouseleave', () => g.classList.remove('on'));
      (function loop() { x += (tx - x) * .12; y += (ty - y) * .12; g.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; requestAnimationFrame(loop); })();
    }
    $$('[data-magnetic]').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.translate = ((e.clientX - r.left - r.width / 2) * .22).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * .3).toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  });
  safe(function () {
    if (!fine) return;
    $$('[data-tilt]').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
        el.style.setProperty('--ry', (nx * 14).toFixed(2) + 'deg'); el.style.setProperty('--rx', (-ny * 14).toFixed(2) + 'deg');
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
    });
  });

  /* ---------- Hero: tilt 3D del frasco (mouse u orientación) ---------- */
  const mouse = { x: -9999, y: -9999 };
  safe(function () {
    const tilt = $('#heroTilt'), stage = $('#heroStage'); if (!tilt || !stage) return;
    let trx = 0, try_ = 0, rx = 0, ry = 0, active = false;
    if (fine) {
      addEventListener('pointermove', e => {
        mouse.x = e.clientX; mouse.y = e.clientY;
        const r = stage.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        const nx = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2), -1, 1);
        const ny = clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2), -1, 1);
        try_ = nx * 10; trx = -ny * 10; active = true;
      }, { passive: true });
      (function loop() {
        rx += (trx - rx) * .1; ry += (try_ - ry) * .1;
        tilt.style.setProperty('--rx', rx.toFixed(2) + 'deg'); tilt.style.setProperty('--ry', ry.toFixed(2) + 'deg');
        requestAnimationFrame(loop);
      })();
    } else {
      addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
      addEventListener('deviceorientation', e => {
        if (e.gamma == null) return;
        tilt.classList.add('no-sway');
        tilt.style.setProperty('--ry', clamp(e.gamma / 4, -10, 10).toFixed(2) + 'deg');
        tilt.style.setProperty('--rx', clamp(((e.beta || 45) - 45) / -5, -10, 10).toFixed(2) + 'deg');
      }, { passive: true });
    }
  });

  /* ---------- Hero: espiral de Fibonacci en canvas (filotaxis 137.508°) ---------- */
  safe(function () {
    const cv = $('#heroCanvas'); if (!cv || !cv.getContext) return;
    const hero = $('#inicio'); const ctx = cv.getContext('2d');
    const GOLD = 137.508 * Math.PI / 180;
    const SPEC = ['#F26A1B', '#2E95D3', '#1FA34A', '#E5322D', '#7A2A5C'];
    let W = 0, H = 0, dpr = 1, pts = [], N = 0, visible = true, running = false, t = 0, last = 0;
    function build() {
      N = innerWidth < 768 ? 220 : 420; pts = [];
      for (let n = 1; n <= N; n++) {
        const sp = Math.random() < .05;
        pts.push({ n, ox: 0, oy: 0, vx: 0, vy: 0, sp: sp ? SPEC[(Math.random() * 5) | 0] : null, aq: n % 3 === 0 });
      }
    }
    function resize() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = hero.clientWidth; H = hero.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!pts.length || (innerWidth < 768) !== (N === 220)) build();
      draw(0);
    }
    function draw(dt) {
      t += dt;
      ctx.clearRect(0, 0, W, H);
      const cx = W * (W >= 1024 ? .66 : .5), cy = H * (W >= 1024 ? .48 : .55);
      const c = Math.max(W, H) * .6 / Math.sqrt(N);
      const rot = t * .035;
      const cr = cv.getBoundingClientRect();
      const mx = mouse.x - cr.left, my = mouse.y - cr.top;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], n = p.n;
        const ang = n * GOLD + rot, rad = c * Math.sqrt(n);
        const bx = cx + Math.cos(ang) * rad, by = cy + Math.sin(ang) * rad;
        const x = bx + p.ox, y = by + p.oy;
        if (dt > 0) {
          const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
          if (d2 < 16900 && d2 > 1) { const d = Math.sqrt(d2), f = (1 - d / 130) * 2.4; p.vx += dx / d * f; p.vy += dy / d * f; }
          p.vx += -p.ox * .05; p.vy += -p.oy * .05; p.vx *= .9; p.vy *= .9; p.ox += p.vx; p.oy += p.vy;
        }
        if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue;
        const k = n / N;
        const s = (.9 + k * 2.3) * (1 + .35 * Math.sin(t * 1.6 + n * .35));
        const a = .22 + k * .5;
        ctx.beginPath(); ctx.arc(x, y, s, 0, 6.2832);
        ctx.fillStyle = p.sp ? p.sp : (p.aq ? 'rgba(110,239,220,' + (a + .2).toFixed(2) + ')' : 'rgba(10,157,180,' + a.toFixed(2) + ')');
        if (p.sp) ctx.globalAlpha = .75; ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    function loop(ts) {
      if (!running) return;
      const dt = Math.min(.05, (ts - last) / 1000 || .016); last = ts;
      draw(dt); requestAnimationFrame(loop);
    }
    function play() { if (running || !visible || document.hidden || !FX) return; running = true; last = performance.now(); requestAnimationFrame(loop); }
    function stop() { running = false; }
    build(); resize();
    addEventListener('resize', resize);
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? play() : stop(); }).observe(hero);
    document.addEventListener('visibilitychange', () => { document.hidden ? stop() : play(); });
    play();
  });

  /* ---------- Manifiesto: palabra por palabra ---------- */
  safe(function () {
    const el = $('#manText'); if (!el || !FX) return;
    let idx = 0;
    (function walk(node, hl) {
      Array.from(node.childNodes).forEach(ch => {
        if (ch.nodeType === 3) {
          const parts = ch.textContent.split(/(\s+)/); const frag = document.createDocumentFragment();
          parts.forEach(w => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.append(document.createTextNode(' ')); return; }
            const s = document.createElement('span'); s.className = 'w' + (hl ? ' hl' : ''); s.style.setProperty('--i', idx++); s.textContent = w; frag.append(s);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) { walk(ch, hl || ch.tagName === 'EM'); }
      });
    })(el, false);
    el.querySelectorAll('em').forEach(e => { e.style.color = 'inherit'; });
    el.style.setProperty('--n', idx);
  });

  /* ---------- Cápsula 3D (caras + domos + órbita) ---------- */
  safe(function () {
    const scene = $('#capScene'), cap = $('#cap3d'); if (!scene || !cap) return;
    const f = document.createDocumentFragment();
    for (let k = 0; k < 14; k++) { const i = document.createElement('i'); i.className = 'cf' + (k % 2 ? ' alt' : ''); i.style.setProperty('--k', k); f.append(i); }
    for (let k = 0; k <= 6; k++) {
      const th = k * 13 * Math.PI / 180, r = 55 * Math.cos(th), y = 85 + 55 * Math.sin(th);
      const a = document.createElement('i'); a.className = 'cd'; a.style.cssText = '--r:' + r.toFixed(1) + 'px;--y:' + (-y).toFixed(1) + 'px';
      const b = document.createElement('i'); b.className = 'cd dn'; b.style.cssText = '--r:' + r.toFixed(1) + 'px;--y:' + y.toFixed(1) + 'px';
      f.append(a, b);
    }
    cap.append(f);
    const shine = document.createElement('div'); shine.className = 'cap-shine'; shine.setAttribute('aria-hidden', 'true');
    const orb = document.createElement('div'); orb.className = 'cap-orbit'; orb.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < 12; k++) { const d = document.createElement('i'); d.style.setProperty('--k', k); orb.append(d); }
    scene.append(shine, orb); scene.classList.add('is3d');
  });

  /* ---------- Marquee reactivo al scroll ---------- */
  const mq = { track: $('#mqTrack'), skew: $('#mqSkew'), sk: 0, rate: 1, lastY: scrollY };
  function marqueeTick() {
    if (!mq.track || !FX) return false;
    const v = scrollY - mq.lastY; mq.lastY = scrollY;
    const tSk = clamp(v * .25, -6, 6), tRate = 1 + Math.min(Math.abs(v) * .12, 5);
    mq.sk += (tSk - mq.sk) * .15; mq.rate += (tRate - mq.rate) * .12;
    if (mq.skew) mq.skew.style.setProperty('--sk', mq.sk.toFixed(2) + 'deg');
    try { const an = mq.track.getAnimations && mq.track.getAnimations()[0]; if (an) an.playbackRate = mq.rate; } catch (e) { /* noop */ }
    return Math.abs(mq.sk) > .03 || mq.rate > 1.02;
  }

  /* ---------- Motor de scroll único ---------- */
  const scrollers = $$('[data-scroll]');
  const heroEl = $('#inicio');
  const resCards = $$('[data-res]');
  const mcols = $$('.mcol');
  const promTrack = $('#promTrack'), promSec = $('#promesas');
  const hooks = {};
  let ticking = false;
  function requestTick() { if (ticking || !FX) return; ticking = true; requestAnimationFrame(tick); }

  hooks.balanza = function (el, p) {
    const q = ease(clamp((p - .12) / .63));
    setVar(el, '--tilt', (-12 * (1 - q)).toFixed(2) + 'deg');
    setVar(el, '--q', q.toFixed(3));
    setVar(el, '--rs', p > .5 ? '1' : '0');
    setVar(el, '--ta', p < .5 ? '1' : '0'); setVar(el, '--tb', p < .5 ? '0' : '1');
    setVar(el, '--eq', p > .85 ? '1' : '0');
    el.classList.toggle('glow', p > .85);
  };
  hooks.formula = function (el, p) {
    const step = p < .34 ? '1' : p < .67 ? '2' : '3';
    if (el.dataset.step !== step) el.dataset.step = step;
    setVar(el, '--rail', clamp(p / .9).toFixed(3));
    el.classList.toggle('end', p > .9);
  };
  hooks.promesas = function (el, p) {
    if (innerWidth >= 900 && promTrack) { setVar(el, '--dx', Math.max(0, promTrack.scrollWidth - innerWidth) + 'px'); }
    $$('.pcard', el).forEach(c => {
      const r = c.getBoundingClientRect(); const mid = r.left + r.width / 2;
      c.classList.toggle('on', Math.abs(mid - innerWidth / 2) < r.width * .5);
    });
  };
  hooks.personas = function (el, p) {
    setVar(el, '--e', ease(clamp(p / .65)).toFixed(3));
    setVar(el, '--tx', clamp((p - .6) / .2).toFixed(3));
    el.classList.toggle('cta-on', p > .85);
  };
  hooks.fundacion = function (el, p) {
    const o = $('#oruga'); if (o) setVar(o, '--m', ease(clamp((p - .4) / .3)).toFixed(3));
  };
  hooks.empezar = function (el, p) {
    const l = clamp((p - .2) / .5); const path = $('#pathSteps');
    if (path) { setVar(path, '--l', l.toFixed(3)); $$('.pstep', path).forEach((s, i) => s.classList.toggle('on', l >= [0.02, .5, .97][i])); }
  };

  function tick() {
    ticking = false;
    const vh = innerHeight, y = scrollY;
    if (heroEl) setVar(heroEl, '--hp', clamp(y / Math.max(1, heroEl.offsetHeight)).toFixed(3));
    scrollers.forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -vh * 1.5 && el.dataset.done === 'end') return;
      if (r.top > vh * 2.5 && el.dataset.done === 'start') return;
      const view = el.getAttribute('data-scroll') === 'view';
      const p = view ? clamp((vh - r.top) / (vh + r.height)) : clamp(-r.top / Math.max(1, r.height - vh));
      el.dataset.done = p >= 1 ? 'end' : p <= 0 ? 'start' : '';
      setVar(el, '--p', p.toFixed(4));
      const h = hooks[el.id]; if (h) h(el, p);
    });
    // Tarjetas apiladas de resultados
    const wide = innerWidth >= 768;
    resCards.forEach((c, i) => {
      if (i === resCards.length - 1) return;
      const topPx = (wide ? 88 : 76) + i * (wide ? 18 : 14);
      const r = c.getBoundingClientRect(), nr = resCards[i + 1].getBoundingClientRect();
      const s = clamp(1 - (nr.top - topPx) / Math.max(1, r.height));
      setVar(c, '--sc', (1 - s * .04).toFixed(4)); setVar(c, '--dim', (s * .4).toFixed(3));
    });
    // Mosaico con parallax
    mcols.forEach(c => {
      const r = c.getBoundingClientRect(); const sp = parseFloat(c.dataset.speed) || 40;
      const off = clamp(((r.top + r.height / 2) - vh / 2) / vh, -1, 1);
      setVar(c, '--py', (off * -sp * (innerWidth < 768 ? .5 : 1)).toFixed(1) + 'px');
    });
    if (marqueeTick()) requestTick();
  }
  safe(function () {
    resCards.forEach((c, i) => c.style.setProperty('--ci', i));
    if (!FX) return;
    addEventListener('scroll', requestTick, { passive: true });
    addEventListener('resize', requestTick);
    if (promTrack) promTrack.addEventListener('scroll', requestTick, { passive: true });
    tick(); setTimeout(requestTick, 300); addEventListener('load', requestTick);
  });

  /* ---------- Comparador antes / después ---------- */
  function sweepCmp(fig) {
    if (fig._swept) return; fig._swept = true;
    const input = $('input', fig); if (!input) return;
    const dur = 1600, t0 = performance.now();
    function setV(v) { fig.style.setProperty('--v', v.toFixed(1)); input.value = v.toFixed(0); }
    (function step(now) {
      if (fig._touched) return;
      const k = clamp((now - t0) / dur);
      // 0 → 100 en el primer 70 %, vuelve a 50 en el resto
      const v = k < .7 ? ease(k / .7) * 100 : 100 - ease((k - .7) / .3) * 50;
      setV(v); if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  safe(function () {
    $$('[data-cmp]').forEach(fig => {
      const input = $('input', fig); if (!input) return;
      const upd = () => { fig._touched = true; fig.style.setProperty('--v', input.value); };
      input.addEventListener('input', upd);
      input.addEventListener('pointerdown', () => { fig._touched = true; });
      if (FX) fig.setAttribute('data-rv', 'fade'); // el comparador se revela y barre al entrar
    });
    // Los comparadores se observan en el mismo sistema (no están recortados)
    $$('[data-cmp]').forEach(f => { if (rvEls.indexOf(f) < 0) rvEls.push(f); });
  });

  /* ---------- Contadores ---------- */
  function runCounters(wrap) {
    if (!FX) return;
    $$('[data-count]', wrap).forEach(b => {
      const to = parseInt(b.getAttribute('data-count'), 10) || 0; const t0 = performance.now(), dur = 1400;
      (function step(now) {
        const k = clamp((now - t0) / dur); b.textContent = Math.round(easeOut(k) * to);
        if (k < 1) requestAnimationFrame(step); else b.textContent = to;
      })(t0);
    });
  }

  /* ---------- Lightbox con FLIP ---------- */
  safe(function () {
    const tiles = $$('.tile[data-lb]'); const lb = $('#lb'), fig = $('#lbFig'), img = $('#lbImg'), cap = $('#lbCap');
    if (!tiles.length || !lb) return;
    const x = $('#lbX'), prev = $('#lbPrev'), next = $('#lbNext');
    const EASE = 'cubic-bezier(.22,1,.36,1)'; const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cur = -1, opener = null;
    function finalRect(im) {
      const ratio = (im.naturalWidth || im.width || 1) / (im.naturalHeight || im.height || 1);
      let w = innerWidth * .92, h = w / ratio; const mh = innerHeight * .74;
      if (h > mh) { h = mh; w = h * ratio; }
      return { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2 - 16, width: w, height: h };
    }
    function place(f) { fig.style.left = f.left + 'px'; fig.style.top = f.top + 'px'; fig.style.width = f.width + 'px'; fig.style.height = f.height + 'px'; }
    function load(i) {
      const t = tiles[i], im = $('img', t); cur = i;
      img.src = im.currentSrc || im.src; img.alt = im.alt; cap.textContent = im.alt; img.style.objectPosition = im.style.objectPosition || '50% 50%';
      return im;
    }
    function open(i) {
      opener = tiles[i]; const im = load(i); const f = finalRect(im); place(f);
      lb.classList.add('show'); lb.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => lb.classList.add('open'));
      if (!rm) {
        const r = opener.getBoundingClientRect();
        fig.animate([{ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: '22px' },
                     { left: f.left + 'px', top: f.top + 'px', width: f.width + 'px', height: f.height + 'px', borderRadius: '16px' }], { duration: 560, easing: EASE })
          .onfinish = () => { img.style.objectPosition = '50% 50%'; };
      } else img.style.objectPosition = '50% 50%';
      x.focus();
    }
    function close() {
      const t = tiles[cur]; const r = t && t.getBoundingClientRect(); const f = fig.getBoundingClientRect();
      lb.classList.remove('open');
      const done = () => { lb.classList.remove('show'); lb.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; if (opener) opener.focus(); };
      if (!rm && r && r.bottom > 0 && r.top < innerHeight) {
        img.style.objectPosition = $('img', t).style.objectPosition || '50% 50%';
        fig.animate([{ left: f.left + 'px', top: f.top + 'px', width: f.width + 'px', height: f.height + 'px' },
                     { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }], { duration: 440, easing: EASE, fill: 'forwards' }).onfinish = done;
      } else setTimeout(done, 300);
    }
    function go(d) {
      const i = (cur + d + tiles.length) % tiles.length; const im = load(i); place(finalRect(im));
      fig.animate([{ opacity: 0, transform: 'translateX(' + (d * 40) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 400, easing: EASE });
      img.style.objectPosition = '50% 50%'; opener = tiles[i];
    }
    tiles.forEach((t, i) => t.addEventListener('click', () => open(i)));
    x.addEventListener('click', close); prev.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1));
    lb.addEventListener('click', e => { if (e.target === lb) close(); });
    img.addEventListener('load', () => { if (lb.classList.contains('open')) place(finalRect(img)); });
    addEventListener('resize', () => { if (lb.classList.contains('show')) place(finalRect(img)); });
    document.addEventListener('keydown', e => {
      if (!lb.classList.contains('show')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'Tab') {
        const f = [x, prev, next], i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    });
  });

  /* ---------- Acordeón de dudas (altura animada) ---------- */
  safe(function () {
    const EASE = 'cubic-bezier(.22,1,.36,1)';
    $$('.qa').forEach(d => {
      const s = $('summary', d), a = $('.qa-a', d); if (!s || !a) return;
      s.addEventListener('click', e => {
        e.preventDefault();
        if (a._an) a._an.cancel();
        if (d.open) {
          d.classList.add('closing');
          const an = a._an = a.animate([{ height: a.offsetHeight + 'px' }, { height: '0px' }], { duration: 360, easing: EASE });
          an.onfinish = () => { d.open = false; d.classList.remove('closing'); a._an = null; };
          an.oncancel = () => { d.classList.remove('closing'); };
        } else {
          d.open = true;
          const an = a._an = a.animate([{ height: '0px' }, { height: a.scrollHeight + 'px' }], { duration: 420, easing: EASE });
          an.onfinish = () => { a._an = null; };
        }
      });
    });
  });

  /* ---------- Formulario → WhatsApp ---------- */
  safe(function () {
    const form = $('#waForm'); if (!form) return;
    const nombre = $('#f-nombre'), err = $('#e-nombre'), note = $('#formNote');
    nombre.addEventListener('input', () => { err.textContent = ''; nombre.parentElement.classList.remove('bad'); nombre.removeAttribute('aria-invalid'); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const n = nombre.value.trim();
      if (!n) {
        err.textContent = 'Escribe tu nombre para continuar.'; nombre.parentElement.classList.add('bad'); nombre.setAttribute('aria-invalid', 'true');
        note.textContent = 'Falta tu nombre.'; nombre.focus(); return;
      }
      if (!WHATSAPP_NUMBER) { note.textContent = 'Por ahora no tenemos WhatsApp disponible.'; return; }
      const interes = $('#f-int').value, meta = $('#f-msg').value.trim();
      const msg = 'Hola, soy ' + n + '. Me interesa: ' + interes + '.' + (meta ? ' ' + meta : '');
      const a = document.createElement('a'); a.href = waLink(msg); a.target = '_blank'; a.rel = 'noopener';
      document.body.append(a); a.click(); a.remove();
      note.textContent = 'Abriendo WhatsApp con tu mensaje listo…';
    });
  });
})();
