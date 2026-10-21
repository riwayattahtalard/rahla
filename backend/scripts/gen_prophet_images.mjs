// Draws the story illustrations (static/images/prophets/<slug>.jpg): one
// landscape per prophet with the sign of his story. Scenes and symbols only,
// never a human figure: prophets are not depicted.
// Run: node scripts/gen_prophet_images.mjs (needs Google Chrome; macOS sips
// converts to JPEG). Output is committed, so this only runs when a scene changes.
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const W = 1200;
const H = 750;
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = fileURLToPath(new URL('../static/images/prophets/', import.meta.url));

// ── Building blocks ──────────────────────────────────────────────────────────

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uid = 0;
const id = (p) => `${p}${++uid}`;

function sky(stops) {
  const g = id('sky');
  const s = stops.map((c, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${c}"/>`).join('');
  return `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1">${s}</linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${g})"/>`;
}

function glow(x, y, r, color, opacity = 0.55) {
  const g = id('glow');
  return `<defs><radialGradient id="${g}"><stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${g})"/>`;
}

const sun = (x, y, r, color, halo = '#fff3c4') => glow(x, y, r * 4, halo, 0.5) + `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;

function crescent(x, y, r, color) {
  const m = id('moon');
  return glow(x, y, r * 3.2, color, 0.25)
    + `<defs><mask id="${m}"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + r * 0.42}" cy="${y - r * 0.18}" r="${r * 0.86}" fill="#000"/></mask></defs>`
    + `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" mask="url(#${m})"/>`;
}

function stars(n, seed, maxY, color = '#fff', big = 2.2) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = r() * W;
    const y = r() * maxY;
    const s = 0.6 + r() * big;
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s.toFixed(2)}" fill="${color}" opacity="${(0.35 + r() * 0.65).toFixed(2)}"/>`;
  }
  return out;
}

/** A four-pointed sparkle (used for the stars of a dream). */
const sparkle = (x, y, s, color) =>
  `<path d="M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z" fill="${color}"/>`;

/** A smooth ridge across the picture, closed to the bottom. */
function ridge(seed, baseY, amp, color, { points = 7, sharp = false } = {}) {
  const r = rng(seed);
  const pts = [];
  for (let i = 0; i <= points; i++) {
    pts.push([(i / points) * W, baseY - r() * amp]);
  }
  let d = `M0 ${H} L0 ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (sharp) d += ` L${x1.toFixed(1)} ${y1.toFixed(1)}`;
    else d += ` Q${x0.toFixed(1)} ${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)}`;
  }
  d += ` L${W} ${pts[pts.length - 1][1].toFixed(1)} L${W} ${H} Z`;
  return `<path d="${d}" fill="${color}"/>`;
}

/** A rugged mountain: jagged slopes up to a summit, the right face lit. */
function mountain(x, base, w, h, color, lit, seed = Math.round(x + h)) {
  const r = rng(seed);
  const top = base - h;
  const steps = 7;
  const left = [];
  const right = [];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const j = (r() - 0.5) * h * 0.09;
    left.push([x - w / 2 + (w / 2) * t + (r() - 0.5) * w * 0.03, base - h * t + j]);
  }
  for (let i = steps - 1; i >= 1; i--) {
    const t = i / steps;
    const j = (r() - 0.5) * h * 0.09;
    right.push([x + w / 2 - (w / 2) * t + (r() - 0.5) * w * 0.03, base - h * t + j]);
  }
  const summit = [[x - w * 0.03, top + h * 0.02], [x + w * 0.02, top], [x + w * 0.05, top + h * 0.04]];
  const pts = [[x - w / 2, base], ...left, ...summit, ...right, [x + w / 2, base]];
  const d = (list) => list.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join(' ') + ' Z';
  let out = `<path d="${d(pts)}" fill="${color}"/>`;
  if (lit) {
    // The lit face: from the summit down the right slope, back along a crease.
    const crease = [[x + w * 0.1, base - h * 0.45], [x + w * 0.04, base - h * 0.2], [x + w * 0.12, base]];
    out += `<path d="${d([[x + w * 0.02, top], [x + w * 0.05, top + h * 0.04], ...right, [x + w / 2, base], ...crease.reverse()])}" fill="${lit}" opacity="0.45"/>`;
  }
  return out;
}

function waves(y, color, amp = 14, len = 120, opacity = 1, phase = 0) {
  let d = `M0 ${H} L0 ${y}`;
  for (let x = 0; x <= W + len; x += len) {
    d += ` q${len / 4} ${-amp} ${len / 2} 0 t${len / 2} 0`;
  }
  d += ` L${W + len} ${H} Z`;
  return `<path d="${d}" transform="translate(${-phase} 0)" fill="${color}" opacity="${opacity}"/>`;
}

function palm(x, y, s, color) {
  const trunk = `<path d="M${x} ${y} C${x + 6 * s} ${y - 60 * s} ${x + 2 * s} ${y - 120 * s} ${x + 14 * s} ${y - 170 * s}" stroke="${color}" stroke-width="${9 * s}" fill="none" stroke-linecap="round"/>`;
  const cx = x + 14 * s;
  const cy = y - 172 * s;
  let leaves = '';
  for (const [dx, dy, bend] of [[-95, 30, -40], [-70, -25, -55], [-20, -55, -30], [40, -50, 30], [85, -10, 50], [100, 40, 40], [-50, 55, -10]]) {
    leaves += `<path d="M${cx} ${cy} Q${cx + (dx / 2 + bend / 3) * s} ${cy + (dy / 2 - 30) * s} ${cx + dx * s} ${cy + dy * s} Q${cx + (dx / 2) * s} ${cy + (dy / 2 - 8) * s} ${cx} ${cy}Z" fill="${color}"/>`;
  }
  return trunk + leaves;
}

function roundTree(x, y, s, trunk, crown) {
  return `<rect x="${x - 5 * s}" y="${y - 70 * s}" width="${10 * s}" height="${70 * s}" fill="${trunk}"/>`
    + `<circle cx="${x}" cy="${y - 95 * s}" r="${42 * s}" fill="${crown}"/><circle cx="${x - 30 * s}" cy="${y - 75 * s}" r="${30 * s}" fill="${crown}"/><circle cx="${x + 32 * s}" cy="${y - 78 * s}" r="${30 * s}" fill="${crown}"/>`;
}

function olive(x, y, s, trunk, crown) {
  return `<path d="M${x} ${y} C${x - 6 * s} ${y - 30 * s} ${x + 8 * s} ${y - 40 * s} ${x} ${y - 62 * s}" stroke="${trunk}" stroke-width="${8 * s}" fill="none" stroke-linecap="round"/>`
    + `<ellipse cx="${x}" cy="${y - 80 * s}" rx="${46 * s}" ry="${26 * s}" fill="${crown}"/><ellipse cx="${x - 26 * s}" cy="${y - 66 * s}" rx="${26 * s}" ry="${15 * s}" fill="${crown}"/><ellipse cx="${x + 28 * s}" cy="${y - 64 * s}" rx="${24 * s}" ry="${14 * s}" fill="${crown}"/>`;
}

function bird(x, y, s, color) {
  return `<path d="M${x - 14 * s} ${y} Q${x - 7 * s} ${y - 8 * s} ${x} ${y} Q${x + 7 * s} ${y - 8 * s} ${x + 14 * s} ${y} Q${x + 7 * s} ${y - 3 * s} ${x} ${y + 2 * s} Q${x - 7 * s} ${y - 3 * s} ${x - 14 * s} ${y}Z" fill="${color}"/>`;
}

function tent(x, y, s, color, door) {
  return `<path d="M${x - 70 * s} ${y} L${x} ${y - 70 * s} L${x + 70 * s} ${y} Z" fill="${color}"/><path d="M${x - 14 * s} ${y} L${x} ${y - 44 * s} L${x + 14 * s} ${y} Z" fill="${door}"/>`
    + `<line x1="${x}" y1="${y - 70 * s}" x2="${x}" y2="${y - 84 * s}" stroke="${color}" stroke-width="${3 * s}"/>`;
}

function lamp(x, y, s, metal, light) {
  return glow(x, y + 20 * s, 120 * s, light, 0.55)
    + `<line x1="${x}" y1="${y - 90 * s}" x2="${x}" y2="${y - 24 * s}" stroke="${metal}" stroke-width="${2 * s}"/>`
    + `<path d="M${x - 22 * s} ${y - 24 * s} L${x + 22 * s} ${y - 24 * s} L${x + 30 * s} ${y + 22 * s} Q${x} ${y + 44 * s} ${x - 30 * s} ${y + 22 * s} Z" fill="${metal}"/>`
    + `<ellipse cx="${x}" cy="${y + 8 * s}" rx="${16 * s}" ry="${12 * s}" fill="${light}"/>`;
}

/** A pointed (mihrab) arch outline, filled. */
function archPath(x, base, w, h) {
  const top = base - h;
  return `M${x - w / 2} ${base} L${x - w / 2} ${top + w * 0.55} Q${x - w / 2} ${top + w * 0.12} ${x} ${top} Q${x + w / 2} ${top + w * 0.12} ${x + w / 2} ${top + w * 0.55} L${x + w / 2} ${base} Z`;
}

const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;

// ── Scenes ───────────────────────────────────────────────────────────────────

const scenes = {
  // The Garden: a river among trees at dawn.
  adam: () => svg(
    sky(['#f7c59f', '#f5e1b8', '#e8efd2'])
    + sun(840, 300, 46, '#fff6da')
    + ridge(3, 430, 70, '#9cc59a')
    + ridge(4, 520, 60, '#6fa77a')
    + `<path d="M520 ${H} C560 640 700 600 640 540 C600 500 720 470 760 455 L790 455 C760 480 660 510 700 560 C760 620 640 690 680 ${H} Z" fill="#a9d6e5"/>`
    + roundTree(200, 600, 1.4, '#5b4a3a', '#3f7d58') + roundTree(1010, 610, 1.6, '#5b4a3a', '#2f6b4a') + roundTree(380, 560, 0.9, '#5b4a3a', '#4f8f63')
    + ridge(5, 690, 30, '#4b8a5e'),
  ),
  // Stars over a scroll and pen.
  idris: () => svg(
    sky(['#0d1b3e', '#1d3466', '#3b4f84'])
    + stars(170, 11, 520) + sparkle(930, 150, 22, '#ffe8a3') + crescent(240, 150, 44, '#f5e6b8')
    + ridge(12, 560, 50, '#1a2a52')
    + `<rect x="420" y="560" width="360" height="110" rx="14" fill="#efe2c2"/><rect x="400" y="550" width="40" height="130" rx="20" fill="#d9c79f"/><rect x="760" y="550" width="40" height="130" rx="20" fill="#d9c79f"/>`
    + [590, 610, 630].map((y, i) => `<line x1="470" y1="${y}" x2="${740 - i * 50}" y2="${y}" stroke="#a48a5c" stroke-width="5" stroke-linecap="round"/>`).join('')
    + `<path d="M800 470 L700 640 L708 646 L812 480 Z" fill="#c8a45c"/><path d="M800 470 Q835 430 860 410 Q842 450 812 480 Z" fill="#f1ead8"/>`,
  ),
  // The ark on mountain-high waves under rain.
  nuh: () => svg(
    sky(['#3d4a5c', '#5d6b7e', '#8796a6'])
    + Array.from({ length: 70 }, (_, i) => { const r = rng(21 + i); const x = r() * W; const y = r() * 420; return `<line x1="${x}" y1="${y}" x2="${x - 12}" y2="${y + 46}" stroke="#c9d3dd" stroke-width="2" opacity="0.35"/>`; }).join('')
    + mountain(1020, 470, 380, 190, '#4a5666', '#6e7b8b')
    + waves(470, '#2f4d6b', 26, 170, 1, 20)
    + `<g transform="translate(600 470)"><path d="M-230 -40 L230 -40 L180 40 L-180 40 Z" fill="#6b4a2f"/><rect x="-150" y="-110" width="300" height="72" fill="#8a6440"/><path d="M-170 -110 L0 -160 L170 -110 Z" fill="#5a3d26"/>`
    + [-110, -40, 30, 100].map((x) => `<rect x="${x}" y="-92" width="26" height="22" rx="3" fill="#f3d9a4"/>`).join('') + `</g>`
    + waves(520, '#24405c', 22, 150, 1, 60) + waves(600, '#1b334b', 18, 130, 1, 10),
  ),
  // A furious wind over the dunes of al-Ahqaf and the pillars of 'Ad.
  hud: () => svg(
    sky(['#c47a45', '#de9f63', '#efc58c'])
    + glow(300, 260, 380, '#7a3f1f', 0.35)
    + [0, 1, 2, 3, 4].map((i) => `<path d="M${-100 + i * 40} ${180 + i * 60} C${250 + i * 30} ${120 + i * 60} ${500} ${260 + i * 50} ${1300} ${170 + i * 55}" stroke="#fbe6c4" stroke-width="${6 - i}" fill="none" opacity="0.5" stroke-linecap="round"/>`).join('')
    + [760, 840, 920, 1000].map((x, i) => `<rect x="${x}" y="${330 + i * 8}" width="46" height="${260 - i * 8}" fill="#8f5a33"/><rect x="${x - 8}" y="${320 + i * 8}" width="62" height="16" fill="#7a4b2a"/>`).join('')
    + ridge(31, 560, 70, '#d08a50') + ridge(32, 640, 60, '#b9733f') + ridge(33, 710, 30, '#a0622f'),
  ),
  // Homes carved in the rock, and the she-camel.
  salih: () => svg(
    sky(['#f2b880', '#f6d3a3', '#f9e7c8'])
    + sun(220, 210, 40, '#fff1cf')
    + `<path d="M520 640 L560 250 Q640 200 760 220 L840 230 Q980 250 1010 300 L1080 640 Z" fill="#c97b4b"/>`
    + `<path d="M630 640 L630 420 L780 420 L780 640 Z" fill="#a85f36"/><path d="${archPath(705, 640, 70, 150)}" fill="#5e321c"/><rect x="620" y="390" width="170" height="30" fill="#b8693e"/><rect x="640" y="360" width="130" height="30" fill="#c27346"/>`
    + `<path d="M860 640 L860 470 L960 470 L960 640 Z" fill="#a85f36"/><path d="${archPath(910, 640, 50, 110)}" fill="#5e321c"/>`
    + ridge(41, 650, 30, '#d9a36d')
    + `<g fill="#6a3f22" transform="translate(250 600) scale(1.25)"><path d="M0 0 C10 -50 60 -70 90 -55 C110 -90 150 -90 160 -60 C175 -55 180 -40 175 -30 L165 -32 C160 -10 150 0 140 5 L140 60 L130 60 L128 12 L60 12 L58 60 L48 60 L46 10 C20 10 0 20 0 0Z"/><path d="M160 -60 C170 -110 200 -120 215 -110 L222 -100 L212 -96 C200 -100 192 -90 190 -70 C188 -55 180 -50 175 -45Z"/></g>`,
  ),
  // The fire made cool and peaceful: flames crowned with flowers.
  ibrahim: () => svg(
    sky(['#2c1a3d', '#5a2c47', '#9a4a4a'])
    + stars(60, 51, 260, '#ffe8d2', 1.4)
    + glow(600, 560, 420, '#ffb36b', 0.55)
    + [[-160, 260], [-80, 330], [0, 380], [80, 320], [160, 250]].map(([dx, h]) => `<path d="M${600 + dx - 70} 660 C${600 + dx - 80} ${660 - h * 0.5} ${600 + dx - 10} ${660 - h * 0.7} ${600 + dx} ${660 - h} C${600 + dx + 20} ${660 - h * 0.65} ${600 + dx + 80} ${660 - h * 0.45} ${600 + dx + 70} 660 Z" fill="#f08a3c" opacity="0.85"/>`).join('')
    + [[-90, 280], [0, 300], [90, 270]].map(([dx, h]) => `<path d="M${600 + dx - 40} 660 C${600 + dx - 40} ${660 - h * 0.5} ${600 + dx} ${660 - h * 0.6} ${600 + dx} ${660 - h * 0.85} C${600 + dx + 15} ${660 - h * 0.55} ${600 + dx + 45} ${660 - h * 0.4} ${600 + dx + 40} 660 Z" fill="#ffd27a"/>`).join('')
    + ridge(52, 650, 20, '#3b5e3a')
    + Array.from({ length: 26 }, (_, i) => { const r = rng(60 + i); const x = 330 + r() * 540; const y = 600 + r() * 90; const c = ['#ffffff', '#f7c6d4', '#fff1a8'][i % 3]; return [0, 72, 144, 216, 288].map((a) => `<ellipse cx="${x + Math.cos(a * Math.PI / 180) * 9}" cy="${y + Math.sin(a * Math.PI / 180) * 9}" rx="8" ry="5" transform="rotate(${a} ${x + Math.cos(a * Math.PI / 180) * 9} ${y + Math.sin(a * Math.PI / 180) * 9})" fill="${c}"/>`).join('') + `<circle cx="${x}" cy="${y}" r="5" fill="#f3b23c"/>`; }).join('')
    + ridge(53, 720, 14, '#2f4f30'),
  ),
  // A town overturned by the Dead Sea, under a sky of falling stones.
  lut: () => svg(
    sky(['#3a1d24', '#7a3328', '#c0623a'])
    + Array.from({ length: 22 }, (_, i) => { const r = rng(70 + i); const x = 200 + r() * 900; const y = 40 + r() * 300; return `<line x1="${x}" y1="${y}" x2="${x - 50}" y2="${y + 120}" stroke="#ffcf9a" stroke-width="2.5" opacity="0.5"/><circle cx="${x - 50}" cy="${y + 120}" r="5" fill="#ffd9b0" opacity="0.8"/>`; }).join('')
    + ridge(71, 470, 110, '#4d2620', { sharp: true, points: 9 })
    + `<rect x="0" y="560" width="${W}" height="190" fill="#3e5a62"/>` + waves(565, '#4f6d73', 6, 90, 0.7)
    + ridge(72, 690, 40, '#2a1915'),
  ),
  // The valley of Makkah: the House between the mountains, and its spring.
  ismail: () => svg(
    sky(['#e9a66c', '#f3caa0', '#f7e5cc'])
    + sun(600, 250, 42, '#fff4dc')
    + mountain(180, 560, 520, 280, '#9c6a4a', '#b98462') + mountain(1030, 560, 560, 300, '#8d5d40', '#ad7b5a') + mountain(600, 560, 380, 150, '#a8755a')
    + ridge(81, 600, 25, '#d6ad86')
    + `<g transform="translate(600 600)"><path d="M-80 0 L-80 -120 L40 -140 L110 -118 L110 0 Z" fill="#141414"/><path d="M40 -140 L40 -20 L-80 0 L-80 -120 Z" fill="#1d1d1d"/><path d="M-80 -92 L40 -110 L110 -90" stroke="#d4a64a" stroke-width="9" fill="none"/></g>`
    + `<ellipse cx="400" cy="680" rx="110" ry="22" fill="#8fc7d8"/><ellipse cx="400" cy="676" rx="70" ry="12" fill="#b9e0ea"/>`
    + ridge(82, 730, 10, '#c49b74'),
  ),
  // A tent under the stars of the good news.
  ishaq: () => svg(
    sky(['#101b3a', '#2a3a6b', '#6b5f8a'])
    + stars(190, 91, 520) + crescent(980, 140, 34, '#f8eac4')
    + ridge(92, 560, 60, '#2c2f4f') + ridge(93, 640, 30, '#3b3550')
    + glow(560, 610, 200, '#ffb35c', 0.5)
    + tent(560, 640, 2.0, '#d7b98a', '#ffcf7a')
    + palm(260, 650, 1.1, '#1f2238') + palm(900, 660, 0.9, '#1f2238'),
  ),
  // The hills of Canaan at dusk, a path waiting for the return.
  yaqub: () => svg(
    sky(['#6c4a7a', '#c77b6b', '#f2c08c'])
    + sun(880, 400, 56, '#ffe3b0')
    + ridge(101, 470, 80, '#8d6a7d') + ridge(102, 560, 70, '#6f5468')
    + `<path d="M560 ${H} C600 660 520 620 620 580 C700 550 780 560 860 540" stroke="#e8c79b" stroke-width="16" fill="none" opacity="0.8" stroke-linecap="round"/>`
    + olive(240, 640, 1.6, '#3d2b33', '#55606a') + olive(420, 610, 1.0, '#3d2b33', '#4d5a62') + olive(1020, 650, 1.4, '#3d2b33', '#4f5a62')
    + tent(760, 600, 1.0, '#c99f7a', '#5a3a3a')
    + ridge(103, 690, 25, '#4c3a48'),
  ),
  // The well, under the sun, the moon and the eleven stars of the dream.
  yusuf: () => svg(
    sky(['#0f1d3d', '#26386a', '#59588a'])
    + stars(110, 111, 480, '#dfe6ff', 1.2)
    + Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.12 + (i / 10) * 0.76); return sparkle(600 - Math.cos(a) * 420, 360 - Math.sin(a) * 250, 14, '#ffe7a6'); }).join('')
    + crescent(470, 170, 40, '#f8ecc6') + sun(730, 165, 40, '#ffd36e', '#ffcf73')
    + ridge(112, 600, 40, '#3c3a5c') + ridge(113, 660, 25, '#4b4466')
    + `<g transform="translate(600 640)"><ellipse cx="0" cy="-60" rx="110" ry="26" fill="#2b2238"/><path d="M-110 -60 L-110 30 Q0 60 110 30 L110 -60 Q0 -34 -110 -60Z" fill="#8a7a72"/>`
    + [-80, -30, 20, 70].map((x) => `<line x1="${x}" y1="-48" x2="${x}" y2="40" stroke="#6f625c" stroke-width="3"/>`).join('')
    + `<rect x="-118" y="-200" width="14" height="150" fill="#5b4636"/><rect x="104" y="-200" width="14" height="150" fill="#5b4636"/><rect x="-124" y="-210" width="248" height="16" fill="#6b5442"/><line x1="0" y1="-194" x2="0" y2="-80" stroke="#c9b28c" stroke-width="3"/><path d="M-16 -86 L16 -86 L12 -60 L-12 -60Z" fill="#7a5b42"/></g>`,
  ),
  // A spring gushing from the rock, and the green it brings back.
  ayyub: () => svg(
    sky(['#bfe0e8', '#e6f1ea', '#f4f1e2'])
    + sun(950, 170, 38, '#fffbe8')
    + ridge(121, 470, 60, '#b9c6a2') + ridge(122, 560, 50, '#93ad85')
    + `<path d="M380 640 C390 560 470 500 560 500 C650 500 720 560 730 640 Z" fill="#8d8476"/><path d="M430 640 C450 580 500 540 560 540 C600 540 640 570 660 640 Z" fill="#a29a8b"/>`
    + `<path d="M560 520 C540 430 520 380 560 330 C600 380 580 430 560 520Z" fill="#cdeaf2" opacity="0.9"/>` + Array.from({ length: 9 }, (_, i) => `<circle cx="${520 + i * 10}" cy="${330 - (i % 3) * 14}" r="${4 + (i % 2) * 2}" fill="#e6f6fa"/>`).join('')
    + `<path d="M470 640 C520 620 620 625 700 645 C760 660 820 680 900 700 L900 ${H} L420 ${H} Z" fill="#8fcbe0"/>`
    + roundTree(230, 650, 1.1, '#6a5a44', '#6ea86e') + roundTree(1000, 640, 1.2, '#6a5a44', '#5e9a62')
    + Array.from({ length: 30 }, (_, i) => { const r = rng(130 + i); const x = r() * W; return `<path d="M${x} 730 q4 -22 8 0" stroke="#4f8f57" stroke-width="3" fill="none"/>`; }).join(''),
  ),
  // The well of Madyan, with the flock and the scales of honest trade.
  shuayb: () => svg(
    sky(['#f1b07a', '#f6d2a6', '#f7e6cc'])
    + sun(260, 250, 46, '#fff3d6')
    + ridge(141, 500, 70, '#c99a6b') + ridge(142, 590, 50, '#b0825a')
    + `<g transform="translate(880 230)" stroke="#6e5034" stroke-width="5" fill="none"><line x1="0" y1="0" x2="0" y2="130"/><line x1="-110" y1="10" x2="110" y2="10"/><line x1="-110" y1="10" x2="-140" y2="80"/><line x1="-110" y1="10" x2="-80" y2="80"/><line x1="110" y1="10" x2="80" y2="80"/><line x1="110" y1="10" x2="140" y2="80"/><path d="M-150 80 Q-110 110 -70 80 Z" fill="#8a6644"/><path d="M70 80 Q110 110 150 80 Z" fill="#8a6644"/><line x1="-40" y1="130" x2="40" y2="130"/></g>`
    + `<g transform="translate(560 650)"><ellipse cx="0" cy="-40" rx="90" ry="20" fill="#3d3027"/><path d="M-90 -40 L-90 30 Q0 54 90 30 L90 -40 Q0 -20 -90 -40Z" fill="#a08b74"/></g>`
    + [[300, 680], [380, 700], [700, 690], [780, 670], [850, 700]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="34" ry="22" fill="#f3ede2"/><circle cx="${x + 32}" cy="${y - 10}" r="12" fill="#3f3530"/><rect x="${x - 20}" y="${y + 14}" width="6" height="20" fill="#3f3530"/><rect x="${x + 12}" y="${y + 14}" width="6" height="20" fill="#3f3530"/>`).join(''),
  ),
  // The sea parted: two walls of water and a dry path between them.
  musa: () => svg(
    sky(['#ffd9a8', '#f6e7cf', '#d4e6ec'])
    + sun(600, 210, 44, '#fff5df')
    + `<path d="M0 330 L0 ${H} L470 ${H} C500 600 520 480 540 330 Z" fill="#2e6f8e"/><path d="M${W} 330 L${W} ${H} L730 ${H} C700 600 680 480 660 330 Z" fill="#2e6f8e"/>`
    + `<path d="M0 330 C200 300 400 360 540 330 C520 480 500 600 470 ${H} L420 ${H} C450 600 470 470 480 360 C350 380 160 340 0 370Z" fill="#4a93b2" opacity="0.8"/><path d="M${W} 330 C1000 300 800 360 660 330 C680 480 700 600 730 ${H} L780 ${H} C750 600 730 470 720 360 C850 380 1040 340 ${W} 370Z" fill="#4a93b2" opacity="0.8"/>`
    + [[60, 420], [120, 520], [260, 460], [160, 620], [340, 580], [980, 420], [1080, 520], [900, 470], [1040, 620], [860, 590]].map(([x, y]) => `<path d="M${x} ${y} q30 -14 60 0" stroke="#bfe3ef" stroke-width="4" fill="none" opacity="0.7" stroke-linecap="round"/>`).join('')
    + `<path d="M540 330 C520 480 500 600 470 ${H} L730 ${H} C700 600 680 480 660 330 Z" fill="#e5cfa4"/><path d="M590 330 C585 480 570 620 560 ${H} L640 ${H} C630 620 615 480 610 330 Z" fill="#efdcb8"/>`,
  ),
  // Mount Tur in the light, above the camp of the Children of Israel.
  harun: () => svg(
    sky(['#2a2a4a', '#5a4a6e', '#b07a76'])
    + stars(80, 151, 300, '#fff', 1.3)
    + Array.from({ length: 9 }, (_, i) => `<path d="M640 230 L${380 + i * 65} 0 L${400 + i * 65} 0 Z" fill="#ffe9b8" opacity="${0.08 + (i % 3) * 0.04}"/>`).join('')
    + glow(640, 240, 220, '#ffe1a0', 0.6)
    + mountain(640, 600, 700, 380, '#4b3b52', '#7c6176')
    + ridge(152, 640, 40, '#3c3044')
    + [[220, 690, 0.8], [330, 700, 0.7], [880, 695, 0.8], [990, 705, 0.7], [1090, 690, 0.6], [120, 705, 0.6]].map(([x, y, s]) => tent(x, y, s, '#c6a581', '#6e4a3c')).join('')
    + ridge(153, 735, 10, '#2f2636'),
  ),
  // A lamp in a niche: patience in the quiet of the night.
  dhulkifl: () => svg(
    sky(['#0e1a2c', '#1b2d46', '#2c4060'])
    + `<rect x="0" y="0" width="${W}" height="${H}" fill="#2a2420"/>`
    + `<path d="${archPath(600, 640, 400, 520)}" fill="#120f0d"/><path d="${archPath(600, 640, 340, 470)}" fill="#1c2c46"/>`
    + `<g clip-path="url(#nichesky)"><defs><clipPath id="nichesky"><path d="${archPath(600, 640, 340, 470)}"/></clipPath></defs>${stars(70, 161, 640, '#fff', 1.4)}${crescent(680, 260, 30, '#f8ecc6')}</g>`
    + lamp(600, 470, 1.6, '#c8973f', '#ffd27a')
    + `<rect x="380" y="640" width="440" height="30" fill="#3b322b"/><rect x="0" y="670" width="${W}" height="80" fill="#1d1916"/>`,
  ),
  // Mountains and birds joining in the praise at sunrise.
  dawud: () => svg(
    sky(['#f4a97a', '#f7cfa0', '#fbe7c6'])
    + sun(620, 400, 70, '#fff1cf')
    + mountain(260, 620, 640, 360, '#7d6a8a', '#9b88a5') + mountain(900, 620, 720, 420, '#6c5a7b', '#8d7a9b') + mountain(600, 620, 420, 200, '#8a7894')
    + Array.from({ length: 24 }, (_, i) => { const r = rng(170 + i); return bird(300 + r() * 620, 90 + r() * 220, 0.9 + r() * 1.2, '#3e3348'); }).join('')
    + ridge(171, 660, 30, '#5a4b66') + ridge(172, 720, 15, '#4a3d55'),
  ),
  // A palace with a floor like water, and the hoopoe.
  sulayman: () => svg(
    sky(['#1f4e6e', '#3f7fa0', '#9cc9d8'])
    + sun(1000, 160, 34, '#fff8e2')
    + `<rect x="0" y="560" width="${W}" height="190" fill="#7fc0d6"/><rect x="0" y="560" width="${W}" height="190" fill="#bde4ee" opacity="0.35"/>`
    + `<g><rect x="300" y="300" width="600" height="260" fill="#e8dcc2"/>`
    + [340, 440, 540, 640, 740, 840].map((x) => `<path d="${archPath(x + 20, 560, 60, 180)}" fill="#3b6c86"/>`).join('')
    + `<path d="M520 300 Q600 170 680 300 Z" fill="#d9c79c"/><rect x="590" y="140" width="20" height="40" fill="#d9c79c"/><rect x="290" y="290" width="620" height="16" fill="#cbb98f"/>`
    + `<rect x="250" y="220" width="50" height="340" fill="#d9c79c"/><path d="M245 220 Q275 170 305 220Z" fill="#cbb98f"/><rect x="900" y="220" width="50" height="340" fill="#d9c79c"/><path d="M895 220 Q925 170 955 220Z" fill="#cbb98f"/></g>`
    + `<g opacity="0.35" transform="translate(0 1120) scale(1 -1)"><rect x="300" y="300" width="600" height="260" fill="#e8dcc2"/><rect x="250" y="220" width="50" height="340" fill="#d9c79c"/><rect x="900" y="220" width="50" height="340" fill="#d9c79c"/></g>`
    + `<g transform="translate(160 470) scale(1.3)"><path d="M0 0 C10 -26 40 -34 62 -24 L90 -30 L66 -14 C66 4 46 16 20 14 L-30 26 L-6 8 Z" fill="#c7814a"/><path d="M60 -24 C56 -44 64 -60 70 -66 L74 -54 L84 -70 L84 -54 L96 -66 L90 -46 C84 -34 76 -28 66 -22Z" fill="#d8955a"/><path d="M72 -66 L76 -76 L80 -66 L86 -74 L88 -62Z" fill="#2c2320"/><circle cx="74" cy="-22" r="3" fill="#2c2320"/><path d="M84 -20 L116 -14 L86 -14Z" fill="#2c2320"/><path d="M10 -4 L40 -10 L30 4 Z" fill="#2c2320"/><path d="M18 2 L48 -2 L36 10 Z" fill="#f2efe8"/></g>`,
  ),
  // Rain coming back over the hills after the call to leave Ba'l.
  ilyas: () => svg(
    sky(['#6f7f8c', '#a3b2b8', '#d9e0d8'])
    + `<ellipse cx="420" cy="150" rx="260" ry="70" fill="#5c6b78"/><ellipse cx="650" cy="130" rx="220" ry="80" fill="#667682"/><ellipse cx="860" cy="170" rx="240" ry="62" fill="#5a6976"/>`
    + Array.from({ length: 60 }, (_, i) => { const r = rng(180 + i); const x = 220 + r() * 820; const y = 200 + r() * 140; return `<line x1="${x}" y1="${y}" x2="${x - 8}" y2="${y + 40}" stroke="#e4ecf0" stroke-width="2" opacity="0.6"/>`; }).join('')
    + glow(1050, 380, 260, '#fff4cf', 0.5)
    + ridge(181, 470, 80, '#7d9a74') + ridge(182, 560, 70, '#5f8559') + ridge(183, 650, 50, '#4a7046')
    + olive(260, 690, 1.2, '#3e3a2c', '#425d3e') + olive(980, 700, 1.4, '#3e3a2c', '#3b5638'),
  ),
  // An olive grove on the path of the prophets, at sunrise.
  alyasa: () => svg(
    sky(['#f5c48e', '#f8dcb0', '#eaf0d8'])
    + sun(600, 330, 56, '#fff6dc')
    + ridge(191, 450, 60, '#b7c49a') + ridge(192, 540, 60, '#99ad80')
    + `<path d="M520 ${H} C560 650 580 600 600 470 C620 600 640 650 680 ${H} Z" fill="#e6d3a6"/>`
    + [[120, 700, 1.5], [300, 640, 1.0], [430, 590, 0.6], [770, 590, 0.6], [900, 640, 1.0], [1080, 700, 1.5]].map(([x, y, s]) => olive(x, y, s, '#4e4232', '#67805a')).join('')
    + ridge(193, 730, 12, '#7c9466'),
  ),
  // The great fish in the dark sea, and the gourd on the shore.
  yunus: () => svg(
    sky(['#081627', '#10294a', '#1d4066'])
    + stars(120, 201, 280) + crescent(980, 120, 32, '#f6ecc8')
    + `<rect x="0" y="300" width="${W}" height="450" fill="#0d2c4a"/>` + waves(302, '#144066', 8, 110, 0.8)
    + glow(560, 520, 260, '#3aa0c8', 0.25)
    + `<g transform="translate(560 540)"><path d="M-300 0 C-260 -110 -40 -150 120 -100 C200 -76 250 -40 280 -10 L360 -80 L340 10 L370 90 L280 20 C240 60 120 100 -20 96 C-180 92 -290 60 -300 0Z" fill="#1d5f86"/><path d="M-290 20 C-200 70 0 96 160 70 C200 62 240 44 270 22 C220 70 120 104 -20 98 C-160 94 -260 66 -290 20Z" fill="#9ed2e3" opacity="0.6"/><circle cx="-210" cy="-30" r="9" fill="#e8f4f8"/></g>`
    + `<path d="M820 ${H} C840 690 940 660 ${W} 650 L${W} ${H} Z" fill="#c7b58a"/>`
    + `<g transform="translate(1040 650)"><path d="M0 0 C-10 -60 30 -110 70 -120" stroke="#3f7a3c" stroke-width="6" fill="none"/><ellipse cx="-30" cy="-70" rx="50" ry="30" fill="#4c9a4a" transform="rotate(-25 -30 -70)"/><ellipse cx="50" cy="-110" rx="52" ry="30" fill="#5aa957" transform="rotate(15 50 -110)"/><ellipse cx="-10" cy="-10" rx="22" ry="14" fill="#e3c463"/></g>`,
  ),
  // The prayer niche, with its lamp and the provision from Allah.
  zakariya: () => svg(
    `<rect width="${W}" height="${H}" fill="#2b3b36"/>`
    + Array.from({ length: 12 }, (_, i) => `<path d="M${i * 110 - 20} 0 l55 55 l-55 55 l-55 -55 Z" fill="none" stroke="#3a4d46" stroke-width="3"/>`).join('')
    + `<path d="${archPath(600, 690, 520, 620)}" fill="#c9a96b"/><path d="${archPath(600, 690, 460, 570)}" fill="#1e2b27"/>`
    + `<path d="${archPath(600, 690, 400, 520)}" fill="#25352f"/>`
    + lamp(600, 330, 1.5, '#d4a24a', '#ffd88a')
    + `<path d="M470 640 Q600 600 730 640 L700 690 L500 690 Z" fill="#a8743d"/>`
    + [[530, 620, '#d94b3b'], [575, 612, '#f0b33c'], [620, 610, '#7a3f8a'], [665, 618, '#d94b3b'], [600, 595, '#f0b33c'], [552, 600, '#8ab43c'], [645, 598, '#7a3f8a']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="20" fill="${c}"/>`).join('')
    + `<rect x="0" y="690" width="${W}" height="60" fill="#18221f"/>`,
  ),
  // The river among the reeds at dawn.
  yahya: () => svg(
    sky(['#d9a9c0', '#f1d4c4', '#f4ead6'])
    + sun(760, 300, 40, '#fff4e0')
    + ridge(211, 430, 50, '#b9b0a8') + ridge(212, 500, 40, '#97a490')
    + `<path d="M0 560 C300 520 700 600 ${W} 540 L${W} ${H} L0 ${H} Z" fill="#9cc6cf"/><path d="M0 600 C320 570 720 640 ${W} 590" stroke="#d5ebef" stroke-width="4" fill="none" opacity="0.7"/>`
    + Array.from({ length: 70 }, (_, i) => { const r = rng(220 + i); const x = (i < 35 ? r() * 360 : 840 + r() * 360); const h = 80 + r() * 140; return `<path d="M${x} ${H} Q${x + 6} ${H - h / 2} ${x + (r() - 0.5) * 30} ${H - h}" stroke="#5f7d4c" stroke-width="3" fill="none"/>` + (r() > 0.6 ? `<ellipse cx="${x + (r() - 0.5) * 30}" cy="${H - h}" rx="4" ry="12" fill="#7a5b3c"/>` : ''); }).join('')
    + palm(1000, 600, 0.9, '#5b6b4a'),
  ),
  // The palm tree with its dates, and the stream beneath it.
  isa: () => svg(
    sky(['#1e2d55', '#5a5b8c', '#e8b48e'])
    + stars(70, 231, 260, '#fff', 1.3) + sparkle(300, 120, 20, '#fff1c2')
    + ridge(232, 520, 60, '#6c5a6e') + ridge(233, 600, 40, '#8a6a64')
    + `<path d="M0 670 C260 640 520 700 760 660 C900 640 1050 670 ${W} 650 L${W} ${H} L0 ${H} Z" fill="#7fb6c6"/>`
    + palm(640, 650, 2.0, '#2f3a2c')
    + [[-30, 0], [-10, 14], [10, 4], [28, 16], [-22, 26], [4, 28]].map(([dx, dy]) => `<circle cx="${668 + dx}" cy="${310 + dy}" r="9" fill="#a8562c"/>`).join('')
    + ridge(234, 700, 12, '#5d7a55'),
  ),
  // The cave of Hira on the Mountain of Light, under the crescent.
  muhammad: () => svg(
    sky(['#07122a', '#132a52', '#28497a'])
    + stars(200, 241, 480) + crescent(900, 140, 46, '#f8eec8')
    + glow(560, 330, 200, '#ffe7a8', 0.35)
    + `<path d="M120 ${H} L380 380 Q470 260 560 250 Q650 260 720 330 L1080 ${H} Z" fill="#2b2a3c"/><path d="M560 250 Q650 260 720 330 L1080 ${H} L760 ${H} Z" fill="#3a3850" opacity="0.7"/>`
    + `<path d="M520 360 Q560 320 610 350 L620 400 Q570 420 515 400 Z" fill="#0c0b12"/>` + glow(565, 385, 90, '#ffdf9c', 0.8) + `<path d="M532 395 Q565 368 600 392 Q568 402 532 395Z" fill="#ffe9b8" opacity="0.9"/>`
    + ridge(242, 700, 40, '#1d1c2a'),
  ),
};

// ── Render ───────────────────────────────────────────────────────────────────

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const tmp = join(tmpdir(), 'prophet-images');
mkdirSync(tmp, { recursive: true });
for (const [slug, scene] of Object.entries(scenes)) {
  if (only.length && !only.includes(slug)) continue;
  const html = join(tmp, `${slug}.html`);
  const png = join(tmp, `${slug}.png`);
  writeFileSync(html, `<!doctype html><html><body style="margin:0;overflow:hidden">${scene()}</body></html>`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
    `--window-size=${W},${H}`, `--screenshot=${png}`, `file://${html}`], { stdio: 'ignore' });
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', png, '--out', join(OUT, `${slug}.jpg`)], { stdio: 'ignore' });
  console.log(`${slug}.jpg`);
}
rmSync(tmp, { recursive: true, force: true });
