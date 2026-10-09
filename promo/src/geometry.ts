// Same shapes as the app (mobile/src/path/geometry.js), for SVG on the web.

/** Points of an 8-pointed khatam star as an SVG polygon "x,y x,y …". */
export function khatamPoints(cx: number, cy: number, R: number, inner = 0.765) {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? R : R * inner;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

/** A mihrab arch (pointed top) filling w×h. */
export function archPath(w: number, h: number) {
  const shoulder = h * 0.42;
  return `M0 ${h} L0 ${shoulder} Q0 ${h * 0.08} ${w / 2} 0 Q${w} ${h * 0.08} ${w} ${shoulder} L${w} ${h} Z`;
}

type Pt = { x: number; y: number };

/** Smooth path through points (Catmull-Rom as cubic Béziers). */
export function smoothPath(points: Pt[]) {
  if (points.length < 2) return "";
  const p = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = p(i - 1), p1 = p(i), p2 = p(i + 1), p3 = p(i + 2);
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)} ${c1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/** stroke-dasharray for a ring showing `fraction` of a circle of radius r. */
export function ringDash(r: number, fraction: number) {
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return `${(c * f).toFixed(2)} ${c.toFixed(2)}`;
}
