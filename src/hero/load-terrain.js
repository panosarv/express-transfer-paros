/** Builds the island's shape off the main thread, or on it where workers can't. Small, so it can start before three.js arrives. */
export function loadTerrain(small) {
  const url = new URL('/hero/terrain.png', location.href).href;
  return new Promise((done, fail) => {
    const here = () => import('./terrain.js').then((m) => m.buildTerrain(small, url)).then(done, fail);
    let worker;
    try { worker = new Worker(new URL('./terrain.worker.js', import.meta.url), { type: 'module' }); } catch { return here(); }
    worker.onmessage = ({ data }) => { worker.terminate(); if (data.error) here(); else done(data); };
    worker.onerror = () => { worker.terminate(); here(); };
    worker.postMessage({ small, url });
  });
}
