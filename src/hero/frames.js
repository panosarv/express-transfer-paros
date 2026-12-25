// Keeps every frame as a small compressed file and only the ones near the
// playhead decoded, so scrubbing is smooth without filling the phone's memory.
export function createFrames(count, urlFor, onArrive, reach) {
  const blobs = new Array(count), bitmaps = new Map(), pending = new Set();
  const abort = new AbortController();
  let centre = 0, dead = false;

  async function decode(i) {
    if (!blobs[i] || bitmaps.has(i) || pending.has(i)) return;
    pending.add(i);
    try {
      const bmp = await createImageBitmap(blobs[i]);
      if (dead || Math.abs(i - centre) > reach + 2) bmp.close();
      else { bitmaps.set(i, bmp); onArrive(); }
    } catch { /* a missing frame is covered by its neighbours */ }
    pending.delete(i);
  }
  function focus(i) {
    centre = i;
    for (const [k, bmp] of bitmaps) if (Math.abs(k - i) > reach + 2) { bmp.close(); bitmaps.delete(k); }
    for (let d = 0; d <= reach; d++) { decode(i + d); if (d) decode(i - d); }
  }
  async function get(i) {
    try {
      const r = await fetch(urlFor(i), { signal: abort.signal, priority: i % 8 ? 'low' : 'auto' });
      if (r.ok) { blobs[i] = await r.blob(); if (Math.abs(i - centre) <= reach || bitmaps.size < 2) decode(i); }
    } catch { /* offline or left the page */ }
  }
  const order = [0], seen = new Set(order);
  for (const step of [8, 4, 2, 1]) for (let i = step; i < count; i += step) if (!seen.has(i)) { seen.add(i); order.push(i); }
  let next = 0;
  for (let k = 0; k < 6; k++) (async () => { while (!dead && next < order.length) await get(order[next++]); })();

  return {
    focus,
    /** The decoded frame closest to i, as [index, bitmap]. */
    nearest(i) {
      let best = null;
      for (const [k, bmp] of bitmaps) if (!best || Math.abs(k - i) < Math.abs(best[0] - i)) best = [k, bmp];
      // Nothing decoded nearby yet: fetch the closest file we have.
      if (!best || Math.abs(best[0] - i) > reach) for (let d = 0; d < count; d++) { if (blobs[i - d]) { decode(i - d); break; } if (blobs[i + d]) { decode(i + d); break; } }
      return best;
    },
    destroy() { dead = true; abort.abort(); bitmaps.forEach((b) => b.close()); bitmaps.clear(); },
  };
}
