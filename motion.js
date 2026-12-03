/* Winco — motion layer.
   Timings follow the reference reel: a scene zoom-out, masked text,
   letters fading up out of order, mounds closing to a V, captions left to right. */
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const QOUT = 'cubic-bezier(.25,1,.5,1)';
  const COUT = 'cubic-bezier(.33,1,.68,1)';
  const CIN  = 'cubic-bezier(.32,0,.67,0)';
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- progress rail + cursor ---------- */
  const prog = Object.assign(document.createElement('div'), { id: 'prog' });
  document.body.appendChild(prog);

  /* the pointer stays the system pointer — no bespoke cursor */

  /* ---------- the intro ---------- */
  document.body.classList.add('pre');

  const anim = (el, frames, opts) => el && el.animate(frames, { fill: 'both', ...opts });

  const intro = () => {
    document.body.classList.remove('pre');
    document.body.classList.add('ready');
    if (RM) { $('#glyphs').style.opacity = 1; $$('.cap .mi').forEach(m => m.style.transform = 'none'); return; }

    anim($('.plate'), [{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 1350, easing: QOUT });
    anim($('#mr'), [{ transform: 'translateX(45%)' }, { transform: 'none' }], { duration: 1700, easing: QOUT });
    anim($('#ml'), [{ transform: 'translateX(-45%)' }, { transform: 'none' }], { duration: 1700, delay: 40, easing: QOUT });

    $$('nav .nav-links a').forEach((a, i) =>
      anim(a, [{ transform: 'translateY(-130%)' }, { transform: 'none' }],
        { duration: 300, delay: 100 + i * 100, easing: COUT }));

    anim($('#glyphs'), [{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 400, delay: 600, easing: COUT });

    // letters of the wordmark, deliberately out of order
    const order = [0, 100, 270, 240, 200];
    $$('#word i').forEach((l, i) =>
      anim(l, [{ opacity: 0, transform: 'translateY(.07em)' }, { opacity: 1, transform: 'none' }],
        { duration: 450, delay: 630 + order[i], easing: COUT }));

    $$('.cap .mi').forEach((m, i) =>
      anim(m, [{ transform: 'translateY(100%)' }, { transform: 'none' }],
        { duration: 220, delay: 730 + i * 110, easing: COUT }));
  };

  let started = false;
  const start = () => { if (!started) { started = true; requestAnimationFrame(() => requestAnimationFrame(intro)); } };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  setTimeout(start, 2500);

  /* ---------- smooth scroll + scroll-driven work ---------- */
  const scrolled = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    prog.style.width = (h > 0 ? (scrollY / h) * 100 : 0) + '%';

    // the scene keeps moving while the hero leaves
    const t = Math.min(1, scrollY / innerHeight);
    const fg = $('.fg'), plate = $('.plate');
    if (fg && !RM) {
      fg.style.transform = `translateY(${t * 16}vh)`;
      $('#word').style.letterSpacing = (-.035 + t * .05) + 'em';
    }
    if (plate && !RM) plate.style.filter = `brightness(${1 - t * .45})`;
  };
  addEventListener('scroll', scrolled, { passive: true });
  scrolled();

  /* ---------- the band: one seamless loop, driven by hand ---------- */
  const band = $('.marquee-inner');
  if (band) {
    band.style.animation = 'none';
    // wrap everything into one half, then clone it: the wrap-around is invisible
    const half = document.createElement('div');
    half.className = 'mq-half';
    while (band.firstChild) half.appendChild(band.firstChild);
    band.appendChild(half);
    band.appendChild(half.cloneNode(true));

    let x = 0, last = performance.now(), base = 42, boost = 0, prevY = scrollY;
    addEventListener('scroll', () => {
      boost = Math.min(240, boost + Math.abs(scrollY - prevY) * 1.6);
      prevY = scrollY;
    }, { passive: true });

    const width = () => band.firstElementChild.getBoundingClientRect().width;
    const run = now => {
      const dt = Math.min(64, now - last) / 1000; last = now;
      boost *= Math.pow(0.0015, dt);              // decays smoothly
      x -= (base + boost) * dt;
      const w = width();
      if (w && x <= -w) x += w;
      band.style.transform = `translate3d(${x}px,0,0)`;
      requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }

  const gsapReady = () => typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';

  const enhance = () => {
    if (!gsapReady() || RM) return;
    gsap.registerPlugin(ScrollTrigger);


    // section titles rise word by word
    $$('.sec-title').forEach(el => {
      const words = el.textContent.trim().split(' ');
      el.innerHTML = words.map(w => `<span class="wordline"><span class="wd">${w}</span></span>`).join(' ');
      el.querySelectorAll('.wordline').forEach(w => w.style.display = 'inline-block');
      gsap.from(el.querySelectorAll('.wd'), {
        yPercent: 118, duration: .9, ease: 'power3.out', stagger: .045,
        scrollTrigger: { trigger: el, start: 'top 85%' }
      });
    });

    // the figures count
    $$('.fig b').forEach(b => {
      const raw = b.textContent.trim();
      const n = parseFloat(raw);
      if (isNaN(n)) return;
      const suffix = raw.replace(/^[\d.]+/, '');
      const o = { v: 0 };
      gsap.to(o, {
        v: n, duration: 1.6, ease: 'power2.out',
        onUpdate: () => b.textContent = (n % 1 ? o.v.toFixed(1) : Math.round(o.v)) + suffix,
        scrollTrigger: { trigger: b, start: 'top 88%' }
      });
    });

    // cards tilt and glow under the pointer; their arrival is handled by .rv
    $$('.cell').forEach(c => {
      c.insertAdjacentHTML('afterbegin', '<span class="glow"></span>');
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        c.style.setProperty('--mx', px * 100 + '%');
        c.style.setProperty('--my', py * 100 + '%');
        gsap.to(c, { rotateY: (px - .5) * 7, rotateX: -(py - .5) * 7, duration: .5, ease: 'power2.out' });
      });
      c.addEventListener('pointerleave', () => gsap.to(c, { rotateX: 0, rotateY: 0, duration: .7, ease: 'power3.out' }));
    });

    // steps ladder
    gsap.from('.step', {
      x: 34, opacity: 0, duration: .9, ease: 'power3.out', stagger: .1,
      scrollTrigger: { trigger: '.steps', start: 'top 80%' }
    });

    // the quotation scrubs its own reveal
    const bq = $('blockquote');
    if (bq) {
      const words = bq.textContent.trim().split(' ');
      bq.innerHTML = words.map(w => `<span style="opacity:.14">${w}</span>`).join(' ');
      gsap.to(bq.querySelectorAll('span'), {
        opacity: 1, stagger: .1, ease: 'none',
        scrollTrigger: { trigger: bq, start: 'top 78%', end: 'bottom 55%', scrub: .6 }
      });
    }


    // the configurator card, when it changes
    document.addEventListener('click', e => {
      if (!e.target.closest('.chip')) return;
      gsap.fromTo('.spec-row b', { opacity: 0, y: 8 },
        { opacity: 1, y: 0, duration: .45, stagger: .06, ease: 'power2.out' });
    });

    // footer heading
    gsap.from('.foot-grid h2', {
      y: 40, opacity: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.foot-grid', start: 'top 85%' }
    });
  };

  if (gsapReady()) enhance();
  else addEventListener('load', () => setTimeout(enhance, 120));
})();
