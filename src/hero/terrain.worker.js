import { buildTerrain } from './terrain.js';

self.onmessage = async ({ data }) => {
  try {
    const t = await buildTerrain(data.small, data.url);
    self.postMessage(t, [t.field.coast.buffer, t.field.hills.buffer, t.position.buffer, t.normal.buffer, t.uv.buffer, t.index.buffer, t.shore.buffer, t.stone]);
  } catch (e) { self.postMessage({ error: String(e) }); }
};
