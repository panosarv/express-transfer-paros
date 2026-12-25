import map from './map.json' with { type: 'json' };

/** Road path between two places as map points, plus its length in km. */
export function routeBetween(a, b) {
  if (a === b) return { km: 0, points: [map.points[a]] };
  const forward = map.routes[`${a}-${b}`];
  const leg = forward || map.routes[`${b}-${a}`];
  if (!leg) return null;
  const n = leg.d.split(' ').map(Number);
  const points = [];
  for (let i = 0; i < n.length; i += 2) points.push([n[i], n[i + 1]]);
  return { km: leg.km, points: forward ? points : points.reverse() };
}

/** One line through several places. `stops` is how far along (0 to 1) each place sits. */
export function routeThrough(keys) {
  if (keys.length < 2) return { d: '', km: 0, stops: keys.map(() => 0) };
  let km = 0, len = 0;
  const pts = [], at = [0];
  for (let i = 1; i < keys.length; i++) {
    const leg = routeBetween(keys[i - 1], keys[i]);
    km += leg.km;
    leg.points.forEach((p, j) => {
      if (j) len += Math.hypot(p[0] - leg.points[j - 1][0], p[1] - leg.points[j - 1][1]);
      pts.push(p);
    });
    at.push(len);
  }
  return { d: `M${pts.map((p) => p.join(' ')).join('L')}`, km, stops: at.map((v) => (len ? v / len : 0)) };
}
