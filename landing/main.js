/* Rahla landing — scroll choreography.
 *
 * Everything that depends on the language (split words, pinned sections,
 * measured positions) is built inside one gsap.context by `init()`, so a
 * language switch reverts it, swaps the copy and builds it again.
 * Language-independent pieces (starfield, cursor, mockups) are built once.
 */
(() => {
  const { gsap, ScrollTrigger, MotionPathPlugin, Lenis, RAHLA_I18N: I18N } = window;
  gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  // 8-pointed khatam star — same geometry as the app (src/path/geometry.js).
  const khatam = (cx, cy, R, inner = 0.765) => Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? R * inner : R;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

  /* ------------------------------------------------------------ language */
  const LANGS = ['fr', 'en', 'ar'];
  const store = {
    get: () => { try { return localStorage.getItem('rahla-lang'); } catch (_e) { return null; } },
    set: (v) => { try { localStorage.setItem('rahla-lang', v); } catch (_e) { /* private mode */ } },
  };
  const fromUrl = new URLSearchParams(location.search).get('lang');
  let lang = [fromUrl, store.get()].find((l) => LANGS.includes(l)) || 'fr';
  const t = (k) => I18N[lang][k] ?? I18N.fr[k] ?? '';

  function applyLang() {
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('meta_title');
    $('meta[name="description"]').setAttribute('content', t('meta_desc'));
    $$('[data-i18n]').forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
    $$('.lang button').forEach((b) => b.classList.toggle('on', b.dataset.lang === lang));
    buildMarquee();
    buildLeagueNames();
  }

  /* ------------------------------------------------- static builds (once) */
  const LEAGUES = [
    { key: 'seed', colors: ['#EBD3AC', '#A87C4F'], emblem: '#FFFFFF' },
    { key: 'sprout', colors: ['#A6E8B7', '#2E9E63'], emblem: '#FFFFFF' },
    { key: 'palm', colors: ['#86E0D2', '#137A72'], emblem: '#FFFFFF' },
    { key: 'lantern', colors: ['#FFDB8E', '#D9731A'], emblem: '#FFFFFF' },
    { key: 'crescent', colors: ['#C3CBFF', '#4A52C6'], emblem: '#FFFFFF' },
    { key: 'star', colors: ['#3B4196', '#11143A'], emblem: '#FFD66B' },
  ];
  function emblem(key, c, ink) {
    const s = `stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"`;
    switch (key) {
      case 'seed': return `<path d="M50 30 C60 41 62 53 50 68 C38 53 40 41 50 30 Z" fill="${c}"/><path d="M50 37 L50 61" stroke="${ink}" stroke-width="2.5" stroke-linecap="round" opacity=".45"/>`;
      case 'sprout': return `<path d="M50 70 L50 44" ${s}/><path d="M50 54 C40 54 33 46 33 36 C44 36 50 43 50 54 Z" fill="${c}"/><path d="M50 47 C59 47 67 40 67 30 C56 30 50 37 50 47 Z" fill="${c}"/>`;
      case 'palm': return `<path d="M50 71 C48.5 61 48.5 52 51 43" ${s} stroke-width="5.5"/><path d="M51 42 C44 34 36 34 29 40" ${s}/><path d="M51 42 C58 34 66 34 73 40" ${s}/><path d="M51 42 C46 33 41 29 34 29" ${s}/><path d="M51 42 C56 33 61 29 68 29" ${s}/><path d="M51 42 L51 26" ${s}/><path d="M33 73 Q50 67 67 73" ${s} stroke-width="3.5"/>`;
      case 'lantern': return `<circle cx="50" cy="27" r="3" stroke="${c}" stroke-width="2.5" fill="none"/><path d="M44 35 L56 35 L53 30.5 L47 30.5 Z" fill="${c}"/><path d="M41 37 L59 37 L63 50 L59 63 L41 63 L37 50 Z" fill="${c}"/><path d="M50 39 L50 61 M39.5 50 L60.5 50" stroke="${ink}" stroke-width="2.2" opacity=".5"/><path d="M45 63 L55 63 L52.5 69 L47.5 69 Z" fill="${c}"/>`;
      case 'crescent': return `<path d="M56 31 A20 20 0 1 0 56 69 A15.5 15.5 0 1 1 56 31 Z" fill="${c}"/><polygon points="${khatam(65, 41, 6.5, 0.5)}" fill="${c}"/>`;
      default: return `<polygon points="${khatam(50, 50, 23)}" fill="${c}"/><circle cx="50" cy="50" r="8" fill="${ink}"/><circle cx="50" cy="50" r="3.5" fill="${c}"/>`;
    }
  }
  let medalSeq = 0;
  function medalSVG(key) {
    const L = LEAGUES.find((l) => l.key === key);
    const [light, dark] = L.colors;
    const id = `mg${medalSeq++}`;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>`
      + `<polygon points="${khatam(50, 53, 47)}" fill="${dark}" opacity=".55"/>`
      + `<polygon points="${khatam(50, 50, 47)}" fill="url(#${id})" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>`
      + `<circle cx="50" cy="50" r="31" fill="#fff" opacity=".12"/>${emblem(key, L.emblem, dark)}</svg>`;
  }

  // Path map inside the hero phone: done → current → locked, zigzagging.
  function buildPathMock() {
    const map = $('.sp-map');
    const xs = [50, 70, 78, 60, 36, 24, 40];
    const kinds = ['done', 'done', 'done', 'current', 'locked', 'locked', 'locked'];
    const glyph = { done: '✓', current: '★', locked: '' };
    const fill = { done: ['#F6DB9A', '#C9962F'], current: ['#F59A4A', '#D0651C'], locked: ['#E7DDCD', '#CDBFA8'] };
    map.innerHTML = xs.map((x, i) => {
      const [top, base] = fill[kinds[i]];
      const lock = kinds[i] === 'locked'
        ? '<rect x="42" y="47" width="16" height="13" rx="3" fill="#fff"/><path d="M45 47 v-4 a5 5 0 0 1 10 0 v4" stroke="#fff" stroke-width="3" fill="none"/>' : '';
      return `<div class="node ${kinds[i]}" style="left:${x}%;top:${i * 58 + 18}px">`
        + `<svg viewBox="0 0 100 100"><polygon points="${khatam(50, 56, 46)}" fill="${base}"/><polygon points="${khatam(50, 50, 46)}" fill="${top}"/>${lock}</svg>`
        + `<b>${glyph[kinds[i]]}</b>${kinds[i] === 'current' ? '<span class="node-bubble">+10 XP</span>' : ''}</div>`;
    }).join('');
    $('.sp-league').innerHTML = medalSVG('palm');
  }

  function buildMiniPath() {
    const svg = $('.mini-path');
    const pts = [[30, 150], [80, 120], [140, 138], [190, 100], [150, 60], [90, 44], [140, 14]];
    const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
    svg.innerHTML = `<path class="mp-line" d="${d}" fill="none" stroke="rgba(226,180,88,.55)" stroke-width="2" stroke-dasharray="4 6"/>`
      + pts.map(([x, y], i) => `<polygon class="mp-node" points="${khatam(x, y, i === 3 ? 17 : 12)}" fill="${i < 3 ? '#E2B458' : i === 3 ? '#F59A4A' : 'rgba(239,231,214,.18)'}"/>`).join('');
  }

  const AYAH = ['الْحَمْدُ', 'لِلَّهِ', 'رَبِّ', 'الْعَالَمِينَ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ'];
  const HEARD = ['الحمد', 'لله', 'رب', 'العالمين', 'الرحمن', 'الرحيم'];
  function buildRecitationMock() {
    $('.rec-ayah').innerHTML = AYAH.map((w) => `<span>${w}</span>`).join(' ');
    $('.rec-meter').innerHTML = '<i></i>'.repeat(26);
  }

  const LETTERS = [
    ['ا', '#F59A4A', 92, 12, 10], ['ب', '#2E9E63', 110, 52, 6], ['ت', '#4A52C6', 84, 30, 44],
    ['ث', '#D9731A', 70, 78, 30], ['ج', '#137A72', 96, 14, 62], ['ح', '#E0503C', 78, 62, 70],
    ['خ', '#A87C4F', 64, 40, 78], ['د', '#7B5CD6', 88, 80, 60],
  ];
  function buildBubbles() {
    $('.bubbles').innerHTML = LETTERS.map(([ch, c, s, x, y]) => `<button class="bubble" style="--c:${c};--s:calc(${s}px * var(--k, 1));left:${x}%;top:${y}%" aria-label="${ch}">${ch}</button>`).join('');
  }

  function buildMarquee() {
    const star = `<svg class="mq-star" viewBox="0 0 100 100"><polygon points="${khatam(50, 50, 48)}"/></svg>`;
    const row = t('mq').map((s) => `<span class="mq-item">${s}${star}</span>`).join('');
    $('.mq-track').innerHTML = row + row;
  }

  function buildLeagueNames() {
    $('.lg-names').innerHTML = LEAGUES.map((l) => `<div class="lg-name"><span>${t(`lg_${l.key}`)}</span><small>${t(`lgd_${l.key}`)}</small></div>`).join('');
    $$('.medal').forEach((m, i) => m.setAttribute('aria-label', t(`lg_${LEAGUES[i].key}`)));
  }

  function buildMedals() {
    $('.lg-medals').innerHTML = LEAGUES.map((l) => `<div class="medal" role="img">${medalSVG(l.key)}</div>`).join('');
  }

  /* ---------------------------------------------------------- split text */
  function splitWords(el, cls = 'w') {
    [...el.childNodes].forEach((node) => {
      if (node.nodeType === 3) {
        const frag = document.createDocumentFragment();
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const outer = document.createElement('span');
          outer.className = cls;
          if (cls === 'w') {
            const inner = document.createElement('span');
            inner.className = 'wi';
            inner.textContent = part;
            outer.append(inner);
          } else outer.textContent = part;
          frag.append(outer);
        });
        node.replaceWith(frag);
      } else if (node.nodeType === 1 && node.tagName !== 'BR') splitWords(node, cls);
    });
    return el;
  }

  /* ------------------------------------------------------------- scroll */
  const lenis = reduced ? null : new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    if (lenis) lenis.scrollTo(target, { duration: 1.8 });
    else window.scrollTo({ top: target === 0 ? 0 : target.getBoundingClientRect().top + scrollY });
  });

  /* ------------------------------------------------------- the choreography */
  let firstRun = true;
  function heroIntro(delay = 0) {
    const tl = gsap.timeline({ delay, defaults: { ease: 'expo.out' } });
    tl.from('.hero-title .wi', { yPercent: 120, rotate: 5, duration: 1.4, stagger: 0.07 })
      .from('.hero-def', { opacity: 0, y: 20, duration: 1 }, 0.1)
      .from('.hero-sub, .hero-ctas', { opacity: 0, y: 30, duration: 1.2, stagger: 0.1 }, 0.35)
      .from('.hero-phone-wrap', { opacity: 0, y: 160, rotate: lang === 'ar' ? -8 : 8, duration: 1.8 }, 0.1)
      .from('.hero-ghost', { opacity: 0, scale: 1.15, duration: 2.4 }, 0)
      .fromTo('.nav', { yPercent: -100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.2 }, 0.3)
      .from('.scroll-hint', { opacity: 0, duration: 1 }, 0.9);
    return tl;
  }

  function init() {
    const isRTL = lang === 'ar';
    $$('.split').forEach((el) => splitWords(el));
    const manifesto = splitWords($('.manifesto-text'), 'mw');

    // --- hero
    if (!firstRun) heroIntro(0.1);
    gsap.to('.hero-ghost', { yPercent: -40, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-phone-wrap', { y: -140, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-inner', { y: 80, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'center center', end: 'bottom top', scrub: true } });

    // --- nav: hide going down, back going up, solid once scrolled
    const nav = $('.nav');
    let navHidden = false;
    ScrollTrigger.create({
      start: 0, end: 'max',
      onUpdate: (self) => {
        nav.classList.toggle('solid', self.scroll() > 60);
        const hide = self.direction === 1 && self.scroll() > 400;
        if (hide !== navHidden) { navHidden = hide; gsap.to(nav, { yPercent: hide ? -110 : 0, duration: 0.6, ease: 'expo.out', overwrite: 'auto' }); }
      },
    });

    // --- reveals for every split heading
    $$('.split').forEach((el) => {
      if (el.closest('.hero')) return;
      gsap.from($$('.wi', el), {
        yPercent: 115, rotate: isRTL ? -4 : 4, duration: 1.3, ease: 'expo.out', stagger: 0.06,
        scrollTrigger: { trigger: el, start: 'top 85%' },
      });
    });
    $$('.lead, .points li, .chips span, .kicker').forEach((el) => {
      if (el.closest('.hero') || el.closest('.journey') || el.closest('.hs')) return;
      gsap.from(el, { opacity: 0, y: 30, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%' } });
    });

    // --- manifesto: words light up as you read
    gsap.to($$('.mw', manifesto), {
      opacity: 1, stagger: 0.1, ease: 'none',
      scrollTrigger: { trigger: manifesto, start: 'top 80%', end: 'bottom 45%', scrub: 0.6 },
    });

    journey();
    const stopRecitation = recitation();
    features(isRTL);
    leagues(isRTL);
    kids();

    // --- marquee: runs forever, faster (and skewed) while scrolling
    const mq = gsap.to('.mq-track', { xPercent: -50, duration: 38, ease: 'none', repeat: -1 });
    const skew = gsap.quickTo('.mq-track', 'skewX', { duration: 0.5, ease: 'power3' });
    ScrollTrigger.create({
      trigger: '.marquee', start: 'top bottom', end: 'bottom top',
      onUpdate: (self) => {
        const v = self.getVelocity();
        gsap.to(mq, { timeScale: 1 + Math.min(Math.abs(v) / 250, 6), duration: 0.2, overwrite: true, onComplete: () => gsap.to(mq, { timeScale: 1, duration: 1.2 }) });
        skew(gsap.utils.clamp(-10, 10, v / -180));
      },
    });

    // --- final
    gsap.from('.final-icon', { y: 120, scale: 0.6, rotate: -12, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.final', start: 'top 70%' } });
    gsap.to('.final-rays', { rotate: 360, duration: 90, repeat: -1, ease: 'none' });
    gsap.from('.final-rays', { scale: 0.4, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.final', start: 'top bottom', end: 'center center', scrub: true } });
    gsap.from('.store', { opacity: 0, y: 30, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '.store', start: 'top 95%' } });
    gsap.from('.footer-word span', { yPercent: 100, duration: 1.4, ease: 'expo.out', stagger: 0.06, scrollTrigger: { trigger: '.footer', start: 'top 85%' } });
    return stopRecitation; // gsap.context calls it on revert
  }

  // The signature: a golden road draws itself while a star travels along it.
  function journey() {
    const stage = $('.journey-stage');
    const svg = $('.journey-svg');
    const land = innerWidth / innerHeight >= 1;
    const VB = land ? [1600, 900] : [400, 900];
    const D = land
      ? 'M -80 660 C 180 700, 240 360, 470 370 S 720 730, 930 550 S 1080 130, 1290 210 S 1530 500, 1700 130'
      : 'M 60 -40 C 380 60, 380 200, 200 260 S 20 420, 200 500 S 380 640, 200 720 S 60 880, 330 960';
    const STOPS = [0.1, 0.3, 0.5, 0.7, 0.9];
    svg.setAttribute('viewBox', `0 0 ${VB[0]} ${VB[1]}`);
    $('.jtrack').setAttribute('d', D);
    const path = $('.jpath');
    path.setAttribute('d', D);
    const len = path.getTotalLength();
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: len });
    $('.traveler-star').setAttribute('points', khatam(0, 0, land ? 17 : 13, 0.5));

    // Stops evenly spread across the screen (landscape) or down it (portrait):
    // find the length at which the road reaches each target coordinate.
    const along = (target, axis) => {
      let lo = 0; let hi = len;
      for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (path.getPointAtLength(mid)[axis] < target) lo = mid; else hi = mid; }
      return lo / len;
    };
    const fr = STOPS.map((f) => (land ? along(VB[0] * (0.08 + f * 0.92), 'x') : along(VB[1] * f, 'y')));
    STOPS.splice(0, STOPS.length, ...fr);
    const pts = STOPS.map((f) => path.getPointAtLength(f * len));
    $('.jstations').innerHTML = pts.map((p) => `<circle class="jstop" cx="${p.x}" cy="${p.y}" r="${land ? 9 : 7}"/>`).join('');

    // Cards sit next to their stop (desktop); on portrait CSS docks them at the bottom.
    const cards = $$('.station');
    if (land) {
      const m = svg.getScreenCTM();
      const box = stage.getBoundingClientRect();
      pts.forEach((p, i) => {
        const x = p.x * m.a + m.e - box.left;
        const y = p.y * m.d + m.f - box.top;
        const w = cards[i].offsetWidth;
        const h = cards[i].offsetHeight;
        const left = gsap.utils.clamp(24, box.width - w - 24, x - w / 2);
        const top = i % 2 ? y + 40 : y - h - 40; // alternate above / below the road
        cards[i].style.left = `${left}px`;
        cards[i].style.top = `${gsap.utils.clamp(130, box.height - h - 24, top)}px`;
      });
    }

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: stage, pin: true, start: 'top top', end: '+=420%', scrub: 1.2 },
    });
    tl.to(path, { strokeDashoffset: 0, duration: 1 }, 0)
      .to('.traveler', { motionPath: { path, align: path, alignOrigin: [0.5, 0.5] }, duration: 1 }, 0)
      .to('.traveler-star', { rotate: 360, svgOrigin: '0 0', duration: 1 }, 0)
      .to('.journey-dawn', { opacity: 1, duration: 1 }, 0)
      .from('.journey-kicker', { opacity: 0, y: 20, duration: 0.05 }, 0);
    $$('.jstop').forEach((stop, i) => {
      tl.to(stop, { attr: { r: land ? 13 : 10 }, fill: '#E2B458', stroke: '#F6DB9A', duration: 0.03 }, STOPS[i] - 0.01);
      tl.fromTo(cards[i], { opacity: 0, y: 40, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.05, ease: 'power2.out' }, STOPS[i] - 0.01);
      if (!land && i < cards.length - 1) tl.to(cards[i], { opacity: 0, y: -30, duration: 0.04 }, STOPS[i + 1] - 0.05);
    });
  }

  // A recitation looping in the phone: words light up, one slip, then fixed.
  function recitation() {
    const words = $$('.rec-ayah span');
    const heard = $('.rec-heard');
    const score = $('.rec-score');
    const live = $('.rec-live');
    const bars = $$('.rec-meter i');
    let speaking = false;
    const levels = bars.map(() => 0.1);
    const tick = () => {
      levels.shift();
      levels.push(speaking ? 0.3 + Math.random() * 0.7 : 0.05 + Math.random() * 0.08);
      bars.forEach((b, i) => { b.style.height = `${4 + levels[i] * 40}px`; b.style.opacity = levels[i] > 0.2 ? 1 : 0.35; });
    };
    const meter = setInterval(tick, 110);
    const said = [];
    const setScore = (n) => { score.textContent = `${Math.round(n)}%`; };
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.2, paused: true });
    tl.call(() => { words.forEach((w) => { w.className = ''; }); said.length = 0; heard.textContent = '…'; setScore(0); speaking = true; live.classList.add('speaking'); });
    AYAH.forEach((_, i) => {
      tl.call(() => words[i].classList.add('cur'), null, '+=0.35');
      if (i === 4) {
        tl.call(() => { words[i].className = 'bad'; said.push('الرحيم'); heard.textContent = said.join(' '); }, null, '+=0.45')
          .call(() => { said.pop(); heard.textContent = said.join(' '); words[i].className = 'cur'; }, null, '+=1.1');
      }
      tl.call(() => { words[i].className = 'ok'; said.push(HEARD[i]); heard.textContent = said.join(' '); setScore(((i + 1) / AYAH.length) * 100); }, null, '+=0.45');
    });
    tl.call(() => { speaking = false; live.classList.remove('speaking'); }, null, '+=0.2');
    tl.to({}, { duration: 2.2 });
    ScrollTrigger.create({ trigger: '.recite', start: 'top 70%', end: 'bottom top', onToggle: (s) => (s.isActive ? tl.play() : tl.pause()) });
    gsap.from('.recite-phone', { y: 140, rotate: -6, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.recite', start: 'top 70%' } });
    gsap.to('.recite-phone', { y: -60, ease: 'none', scrollTrigger: { trigger: '.recite', start: 'top bottom', end: 'bottom top', scrub: true } });
    return () => clearInterval(meter);
  }

  // Features scroll sideways while the section is pinned.
  function features(isRTL) {
    const track = $('.hs-track');
    const amount = () => Math.max(0, track.scrollWidth - innerWidth);
    const tl = gsap.timeline({
      scrollTrigger: { trigger: '.hs', pin: '.hs-pin', start: 'top top', end: () => `+=${amount()}`, scrub: 1, invalidateOnRefresh: true },
    });
    tl.to(track, { x: () => (isRTL ? amount() : -amount()), ease: 'none' }, 0)
      .to('.hs-progress i', { scaleX: 1, ease: 'none' }, 0);
    gsap.from('.card', { y: 80, opacity: 0, stagger: 0.08, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.hs', start: 'top 70%' } });
    gsap.from('.hs-kicker', { opacity: 0, y: 20, duration: 1, scrollTrigger: { trigger: '.hs', start: 'top 70%' } });

    // the little living visuals inside the cards
    const vis = gsap.timeline({ scrollTrigger: { trigger: '.hs', start: 'top 55%' } });
    vis.from('.mp-node', { scale: 0, transformOrigin: 'center', stagger: 0.12, duration: 0.6, ease: 'back.out(3)' })
      .from('.mp-line', { opacity: 0, duration: 0.8 }, 0)
      .from('.cl-row b', { scaleX: 0, duration: 1.4, stagger: 0.12, ease: 'expo.out' }, 0.2)
      .from('.wg', { y: 30, opacity: 0, stagger: 0.1, duration: 0.8, ease: 'power3.out' }, 0.1)
      .to('.dl-prog', { strokeDashoffset: 0, duration: 2.4, ease: 'power2.inOut' }, 0.3)
      .to({ p: 0 }, { p: 100, duration: 2.4, ease: 'power2.inOut', onUpdate() { $('.dl-num').textContent = `${Math.round(this.targets()[0].p)}%`; } }, 0.3)
      .to({ n: 0 }, { n: 33, duration: 2.6, ease: 'power1.inOut', onUpdate() { $('.counter b').textContent = Math.round(this.targets()[0].n); } }, 0.3);
    gsap.fromTo('.qibla-needle', { rotate: -70 }, { rotate: 38, duration: 2.2, ease: 'elastic.out(1, 0.35)', scrollTrigger: { trigger: '.hs', start: 'top 55%' } });
  }

  // Six medallions light up one after the other as you climb.
  function leagues(isRTL) {
    const medals = $$('.medal');
    const names = $$('.lg-name');
    const P = LEAGUES.map((_, i) => {
      const x = 10 + i * 16;
      const y = 86 - i * 14.5 + (i % 2 ? 6 : -2);
      return [isRTL ? 100 - x : x, y];
    });
    medals.forEach((m, i) => { m.style.left = `${P[i][0]}%`; m.style.top = `${P[i][1]}%`; });
    let d = `M ${P[0][0]} ${P[0][1]}`;
    for (let i = 1; i < P.length; i++) {
      const [x0, y0] = P[i - 1]; const [x1, y1] = P[i];
      d += ` C ${x0 + (x1 - x0) * 0.5} ${y0}, ${x0 + (x1 - x0) * 0.5} ${y1}, ${x1} ${y1}`;
    }
    const svg = $('.lg-line');
    svg.innerHTML = `<path d="${d}" style="stroke-opacity:.25"/><path class="lg-draw" d="${d}" style="stroke-dasharray:none;stroke-width:2.5"/>`;
    const draw = $('.lg-draw');
    const len = draw.getTotalLength();
    gsap.set(draw, { strokeDasharray: len, strokeDashoffset: len });
    gsap.set(medals.map((m) => $('svg', m)), { filter: 'grayscale(1) brightness(0.55)' });
    gsap.set(medals, { scale: 0.78 });

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: '.lg-stage', pin: true, start: 'top top', end: '+=260%', scrub: 1 },
    });
    tl.to(draw, { strokeDashoffset: 0, duration: 1 }, 0);
    medals.forEach((m, i) => {
      const at = i / (medals.length - 1) * 0.96;
      tl.to($('svg', m), { filter: 'grayscale(0) brightness(1)', duration: 0.04 }, at)
        .to(m, { scale: 1.08, duration: 0.05, ease: 'back.out(3)' }, at);
      tl.fromTo(names[i], { opacity: 0, yPercent: 30 }, { opacity: 1, yPercent: 0, duration: 0.04 }, at);
      if (i < names.length - 1) tl.to(names[i], { opacity: 0, yPercent: -30, duration: 0.04 }, (i + 1) / (medals.length - 1) * 0.96 - 0.02);
    });
    medals.forEach((m, i) => gsap.to(m, { yPercent: -8, duration: 2 + i * 0.3, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
  }

  // Daylight opens in a circle; letters float and pop when touched.
  function kids() {
    gsap.fromTo('.kids', { clipPath: 'circle(0% at 50% 20%)' }, {
      clipPath: 'circle(150% at 50% 20%)', ease: 'none',
      scrollTrigger: { trigger: '.kids', start: 'top 95%', end: 'top 5%', scrub: true },
    });
    $$('.bubble').forEach((b, i) => {
      gsap.to(b, { yPercent: gsap.utils.random(-22, 22), rotate: gsap.utils.random(-10, 10), duration: gsap.utils.random(2.2, 3.4), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * 0.2 });
    });
    gsap.from('.bubble', { scale: 0, duration: 1, ease: 'back.out(2.5)', stagger: 0.07, scrollTrigger: { trigger: '.kids-play', start: 'top 75%' } });
  }

  /* --------------------------------------------------- once: interactivity */
  function stars() {
    const canvas = $('.sky');
    const ctx = canvas.getContext('2d');
    let w, h, dpr, pts = [], mx = 0, my = 0, visible = true, shoot = null;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts = Array.from({ length: Math.round((w * h) / 5200) }, () => ({ x: Math.random() * w, y: Math.random() * h, z: Math.random(), p: Math.random() * 6.28 }));
    };
    resize();
    addEventListener('resize', resize);
    addEventListener('mousemove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
    const frame = (time) => {
      requestAnimationFrame(frame);
      if (!visible) return;
      ctx.clearRect(0, 0, w, h);
      for (const s of pts) {
        const a = 0.25 + 0.75 * Math.abs(Math.sin(time / 1400 + s.p)) * s.z;
        const x = s.x - mx * 30 * s.z; const y = s.y - my * 30 * s.z;
        ctx.fillStyle = s.z > 0.85 ? `rgba(246,219,154,${a})` : `rgba(239,231,214,${a * 0.8})`;
        ctx.beginPath(); ctx.arc(x, y, 0.4 + s.z * 1.2, 0, 6.28); ctx.fill();
      }
      if (!shoot && Math.random() < 0.004) shoot = { x: Math.random() * w * 0.7 + w * 0.3, y: Math.random() * h * 0.4, l: 0 };
      if (shoot) {
        shoot.l += 14;
        const g = ctx.createLinearGradient(shoot.x - shoot.l, shoot.y + shoot.l * 0.45, shoot.x - shoot.l + 90, shoot.y + shoot.l * 0.45 - 40);
        g.addColorStop(0, 'rgba(246,219,154,0)'); g.addColorStop(1, 'rgba(255,246,218,.9)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(shoot.x - shoot.l, shoot.y + shoot.l * 0.45); ctx.lineTo(shoot.x - shoot.l + 90, shoot.y + shoot.l * 0.45 - 40); ctx.stroke();
        if (shoot.l > w * 0.6) shoot = null;
      }
    };
    requestAnimationFrame(frame);
  }

  function cursor() {
    if (!finePointer) return;
    const root = $('.cursor');
    const dot = $('.cursor-dot');
    const ring = $('.cursor-ring');
    const label = $('.cursor-label');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.08 }); const dy = gsap.quickTo(dot, 'y', { duration: 0.08 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.5, ease: 'power3' }); const ry = gsap.quickTo(ring, 'y', { duration: 0.5, ease: 'power3' });
    addEventListener('mousemove', (e) => {
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      const el = e.target instanceof Element ? e.target : null;
      const link = el?.closest('[data-cursor], .bubble');
      const lab = !link && el?.closest('[data-cursor-label]');
      root.classList.toggle('is-link', !!link);
      root.classList.toggle('is-label', !!lab);
      root.classList.toggle('is-light', !!el?.closest('.kids'));
      if (lab) label.textContent = t(lab.dataset.cursorLabel);
    });
    document.addEventListener('mouseleave', () => gsap.to(root, { opacity: 0 }));
    document.addEventListener('mouseenter', () => gsap.to(root, { opacity: 1 }));
  }

  function magnetic() {
    if (!finePointer) return;
    $$('.magnetic').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.4, duration: 0.6, ease: 'power3.out' });
      });
      el.addEventListener('mouseleave', () => gsap.to(el, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, 0.35)' }));
    });
  }

  function heroTilt() {
    if (!finePointer) return;
    const phone = $('.hero-phone');
    const rx = gsap.quickTo(phone, 'rotateX', { duration: 1, ease: 'power3' });
    const ry = gsap.quickTo(phone, 'rotateY', { duration: 1, ease: 'power3' });
    $('.hero').addEventListener('mousemove', (e) => { rx(-(e.clientY / innerHeight - 0.5) * 14); ry((e.clientX / innerWidth - 0.5) * 22); });
  }

  function bubbles() {
    const play = $('.kids-play');
    const list = $$('.bubble');
    const movers = list.map((b) => ({ b, x: gsap.quickTo(b, 'x', { duration: 0.8, ease: 'power3' }), y: gsap.quickTo(b, 'y', { duration: 0.8, ease: 'power3' }) }));
    play.addEventListener('mousemove', (e) => {
      movers.forEach(({ b, x, y }) => {
        const r = b.getBoundingClientRect();
        const cx = r.left + r.width / 2 - gsap.getProperty(b, 'x'); const cy = r.top + r.height / 2 - gsap.getProperty(b, 'y');
        const ddx = cx - e.clientX; const ddy = cy - e.clientY; const d = Math.hypot(ddx, ddy);
        const push = d < 160 ? (160 - d) / 160 : 0;
        x((ddx / (d || 1)) * push * 60); y((ddy / (d || 1)) * push * 60);
      });
    });
    play.addEventListener('mouseleave', () => movers.forEach(({ x, y }) => { x(0); y(0); }));
    list.forEach((b) => b.addEventListener('click', (e) => {
      gsap.fromTo(b, { scale: 0.75 }, { scale: 1, duration: 0.9, ease: 'elastic.out(1.2, 0.35)' });
      for (let i = 0; i < 6; i++) {
        const s = document.createElement('span');
        s.className = 'star-pop'; s.textContent = '⭐';
        s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`;
        document.body.append(s);
        const a = (Math.PI * 2 * i) / 6 + Math.random() * 0.5;
        gsap.fromTo(s, { x: -11, y: -11, scale: 0.4 }, { x: Math.cos(a) * 90 - 11, y: Math.sin(a) * 90 - 11, scale: 1, opacity: 0, rotate: 180, duration: 0.9, ease: 'power3.out', onComplete: () => s.remove() });
      }
    }));
  }

  /* ---------------------------------------------------- language switching */
  let ctx = null;
  const build = () => { ctx = gsap.context(init); ScrollTrigger.refresh(); };
  let switching = false;
  $$('.lang button').forEach((b) => b.addEventListener('click', () => {
    const next = b.dataset.lang;
    if (next === lang || switching) return;
    switching = true;
    const y = scrollY;
    gsap.timeline()
      .set('.curtain', { pointerEvents: 'auto' })
      .fromTo('.curtain', { clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0)', duration: 0.7, ease: 'expo.inOut' })
      .from('.curtain svg', { rotate: -90, scale: 0.4, duration: 0.7, ease: 'expo.out' }, 0.3)
      .call(() => {
        lang = next; store.set(lang);
        ctx?.revert();
        applyLang();
        if (reduced) return;
        build();
        lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y);
      })
      .to('.curtain', { clipPath: 'inset(0 0 100% 0)', duration: 0.8, ease: 'expo.inOut' }, '+=0.15')
      .set('.curtain', { pointerEvents: 'none', onComplete: () => { switching = false; } });
  }));

  /* ------------------------------------------------------------- start */
  function loader() {
    const star = $('.loader-star');
    star.setAttribute('points', khatam(100, 100, 92));
    const len = star.getTotalLength();
    const count = $('.loader-count');
    const n = { v: 0 };
    return gsap.timeline()
      .fromTo(star, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.7, ease: 'power2.inOut' }, 0)
      .to(n, { v: 100, duration: 1.7, ease: 'power2.inOut', onUpdate: () => { count.textContent = String(Math.round(n.v)).padStart(2, '0'); } }, 0)
      .to('.loader-word', { opacity: 1, y: 0, duration: 1, ease: 'power3.out' }, 0.6)
      .to(star, { fill: 'rgba(226,180,88,.12)', rotate: 45, transformOrigin: 'center', duration: 0.8, ease: 'power2.inOut' }, 1.4)
      .to('.loader', { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut' }, 2.05)
      .set('.loader', { display: 'none' });
  }

  $('.curtain-star').setAttribute('points', khatam(100, 100, 90));
  buildPathMock(); buildMiniPath(); buildRecitationMock(); buildBubbles(); buildMedals();
  applyLang();

  if (reduced) {
    document.documentElement.classList.add('rm');
    return;
  }
  document.body.classList.add('loading');
  lenis?.stop();
  const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
  const loading = loader();
  fontsReady.then(() => {
    build();
    firstRun = false;
    const ready = () => { document.body.classList.remove('loading'); lenis?.start(); ScrollTrigger.refresh(); };
    if (loading.progress() === 1) ready(); else loading.eventCallback('onComplete', ready);
    heroIntro(Math.max(0, loading.duration() - loading.time() - 0.75));
  });
  stars(); cursor(); magnetic(); heroTilt(); bubbles();

  // For headless screenshots: window.__rahla.go(y)
  window.__rahla = { go: (y) => (lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y)), lenis };
})();
