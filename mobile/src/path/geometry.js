// Pure geometry for the Path map (no React), unit-tested in __tests__.

/**
 * Points of an 8-pointed khatam star (two overlapping squares), as an SVG
 * polygon "x,y x,y …". `inner` is the radius of the notches relative to R;
 * 0.765 gives the classic Rub el Hizb proportions.
 */
export function khatamPoints(cx, cy, R, inner = 0.765) {
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? R : R * inner;
    const a = (Math.PI / 8) * i - Math.PI / 2; // first point straight up
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
}

/** A mihrab arch (pointed top) filling w×h, as an SVG path. */
export function archPath(w, h) {
  const shoulder = h * 0.42;
  return `M0 ${h} L0 ${shoulder} Q0 ${h * 0.08} ${w / 2} 0 Q${w} ${h * 0.08} ${w} ${shoulder} L${w} ${h} Z`;
}

/**
 * Node positions along a winding path: one row per node, swaying left and
 * right like a trail through the landscape.
 */
export function windingPositions(count, { width, rowHeight = 118, amplitude = 86, top = 60, phase = 0 }) {
  return Array.from({ length: count }, (_, i) => ({
    x: width / 2 + Math.sin(i * 0.9 + phase) * amplitude,
    y: top + i * rowHeight,
  }));
}

/**
 * Smooth SVG path through points (Catmull-Rom converted to cubic Béziers).
 * Returns '' for fewer than two points.
 */
export function smoothPath(points) {
  if (points.length < 2) return '';
  const p = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** stroke-dasharray for a ring showing `fraction` (0..1) of a circle of radius r. */
export function ringDash(r, fraction) {
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction || 0));
  return `${(c * f).toFixed(2)} ${c.toFixed(2)}`;
}

/** Index of the node to scroll to: the first active unit, else the first unmastered. */
/**
 * Where the Path opens: the first unlocked section with a surah still to work
 * on, or whose end challenge is waiting (then the gate itself, index =
 * units.length). Otherwise the last unlocked section — never a locked one.
 */
export function focusTarget(sections) {
  const si = sections.findIndex((s) => s.unlocked
    && (s.units.some((u) => u.state !== 'mastered') || s.challenge?.state === 'available'));
  if (si >= 0) {
    const { units } = sections[si];
    const pending = units.some((u) => u.state !== 'mastered');
    return { si, ui: pending ? focusIndex(units) : units.length };
  }
  let last = 0;
  sections.forEach((s, i) => { if (s.unlocked) last = i; });
  return { si: last, ui: focusIndex(sections[last]?.units || []) };
}

export function focusIndex(units) {
  const active = units.findIndex((u) => u.state === 'active');
  if (active >= 0) return active;
  const open = units.findIndex((u) => u.state !== 'mastered');
  return open >= 0 ? open : units.length - 1;
}

// ── Map layout (the Path screen renders sections lazily, so it needs their
// heights before they are drawn) ─────────────────────────────────────────────
export const MAP_ROW = 146;          // vertical distance between two surahs (node + two label lines)
export const MAP_TOP = 70;           // room above the first surah
export const MAP_GATE_ROOM = 190;    // room for the challenge gate
export const SECTION_BANNER = 176;   // fixed banner height
export const SECTION_GAP = 18;       // space above each banner

/** Full height of a section with `units` surahs (gap + banner + map). */
export const sectionHeight = (units) => SECTION_GAP + SECTION_BANNER + MAP_TOP + units * MAP_ROW + MAP_GATE_ROOM;

/** Offsets of each section from the top of the list of sections. */
export function sectionOffsets(unitCounts) {
  const offsets = [];
  let y = 0;
  for (const n of unitCounts) {
    offsets.push(y);
    y += sectionHeight(n);
  }
  return offsets;
}

/** Scroll position that shows unit `ui` of section `si` a third down the screen. */
export function focusOffset(unitCounts, si, ui, headerHeight, screenPad = 260) {
  const top = headerHeight + sectionOffsets(unitCounts)[si] + SECTION_GAP + SECTION_BANNER + MAP_TOP + ui * MAP_ROW;
  return Math.max(0, top - screenPad);
}
