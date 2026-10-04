// Qibla direction: the initial great-circle bearing from a place to the Kaaba,
// in degrees clockwise from true north. Pure (unit-tested).
const KAABA = { lat: 21.422487, lon: 39.826206 };
const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

export function qiblaBearing(lat, lon) {
  const φ1 = rad(lat);
  const φ2 = rad(KAABA.lat);
  const Δλ = rad(KAABA.lon - lon);
  const y = Math.sin(Δλ);
  const x = Math.cos(φ1) * Math.tan(φ2) - Math.sin(φ1) * Math.cos(Δλ);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Signed turn (−180…180) from the current heading to a target bearing: negative = turn left. */
export const turnTo = (heading, target) => ((target - heading + 540) % 360) - 180;

/** Distance to the Kaaba in km (haversine), for display. */
export function distanceToKaaba(lat, lon) {
  const R = 6371;
  const dφ = rad(KAABA.lat - lat);
  const dλ = rad(KAABA.lon - lon);
  const a = Math.sin(dφ / 2) ** 2 + Math.cos(rad(lat)) * Math.cos(rad(KAABA.lat)) * Math.sin(dλ / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
