import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DataTexture, DirectionalLight, Group, HemisphereLight, LinearFilter, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial, SphereGeometry,
  SRGBColorSpace, Texture, TubeGeometry, Vector3,
} from 'three';
import { EXTENT } from './extent.js';
import { routeBetween } from '../data/route.js';
import { seaFragment, seaVertex } from './shaders.js';
import { DEEP, UNIT, WIDE, buildTerrain, heightAt } from './terrain.js';

const MID = [(EXTENT.x0 + EXTENT.x1) / 2, (EXTENT.y0 + EXTENT.y1) / 2];
const world = ([x, y]) => [(x - MID[0]) * UNIT, (y - MID[1]) * UNIT];

/** Builds the terrain off the main thread, or on it where workers can't. */
function terrain(small) {
  const url = new URL('/hero/terrain.png', location.href).href;
  return new Promise((done, fail) => {
    const here = () => buildTerrain(small, url).then(done, fail);
    let worker;
    try { worker = new Worker(new URL('./terrain.worker.js', import.meta.url), { type: 'module' }); } catch { return here(); }
    worker.onmessage = ({ data }) => { worker.terminate(); if (data.error) here(); else done(data); };
    worker.onerror = () => { worker.terminate(); here(); };
    worker.postMessage({ small, url });
  });
}

export async function createIsland(small) {
  const made = await terrain(small);
  const { w, h } = made.field;
  const ground = (x, z) => heightAt(made.field, x / WIDE + 0.5, z / DEEP + 0.5);

  const scene = new Scene();
  const deep = new Color('#0b5a88');
  scene.background = deep;

  const land = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) land.setAttribute(name, new BufferAttribute(made[name], size));
  land.setIndex(new BufferAttribute(made.index, 1));
  const skin = new Texture(made.stone);
  skin.flipY = false; skin.colorSpace = SRGBColorSpace; skin.anisotropy = 4; skin.needsUpdate = true;
  const stone = new Mesh(land, new MeshStandardMaterial({ map: skin, roughness: 0.62 }));
  stone.castShadow = stone.receiveShadow = true;
  scene.add(stone);

  const shore = new DataTexture(made.shore, w, h, RedFormat);
  shore.minFilter = shore.magFilter = LinearFilter; shore.unpackAlignment = 1; shore.needsUpdate = true;
  const sea = new Mesh(new PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new ShaderMaterial({
    vertexShader: seaVertex.replace('WIDE', WIDE.toFixed(4)).replace('DEEP', DEEP.toFixed(4)), fragmentShader: seaFragment,
    uniforms: { uShore: { value: shore }, uTime: { value: 0 }, uDeep: { value: deep }, uShallow: { value: new Color('#3fb0c9') }, uFoam: { value: new Color('#dff4f8') } },
  }));
  scene.add(sea);

  const sun = new DirectionalLight('#fff1dc', 3.5);
  sun.position.set(-6.5, 3.6, -3); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.1, far: 20 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 3;
  scene.add(sun, new HemisphereLight('#cfe6f5', '#6f97b0', 1.35));

  // The route: a gold line with a bead at its head.
  const gold = new MeshBasicMaterial({ color: '#e0a23a' });
  const road = new Group();
  const bead = new Mesh(new SphereGeometry(0.085, 20, 14), new MeshBasicMaterial({ color: '#191c1f' }));
  scene.add(road, bead);
  let curve = null, tube = null;
  const ends = [new Vector3(), new Vector3()];
  function setRoute(a, b) {
    const pts = routeBetween(a, b).points.map(world);
    // Even steps along the road, so the line climbs the hills instead of cutting through them.
    const fine = [];
    pts.forEach((p, i) => {
      if (!i) return fine.push(p);
      const q = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.09));
      for (let k = 1; k <= n; k++) fine.push([q[0] + ((p[0] - q[0]) * k) / n, q[1] + ((p[1] - q[1]) * k) / n]);
    });
    if (fine.length < 2) return;
    curve = new CatmullRomCurve3(fine.map(([x, z]) => new Vector3(x, Math.max(0.05, ground(x, z)) + 0.035, z)));
    tube?.geometry.dispose(); road.clear();
    tube = new Mesh(new TubeGeometry(curve, Math.min(700, fine.length * 3), 0.034, 6), gold);
    road.add(tube);
    curve.getPoint(0, ends[0]); curve.getPoint(1, ends[1]);
  }

  const camera = new PerspectiveCamera(32, 1, 0.1, 80);
  const centre = new Vector3(1.15, 0, 0.05);
  const spot = new Vector3();
  let short = false;
  return {
    scene, camera, setRoute,
    /** Steps that upload the scene bit by bit, so its first real frame is cheap. */
    warmUp(renderer) {
      const drawn = (shadows) => (target) => {
        renderer.shadowMap.needsUpdate = shadows;
        renderer.setRenderTarget(target); renderer.render(scene, camera);
      };
      return [() => renderer.initTexture(skin), () => renderer.initTexture(shore), drawn(false), drawn(true)];
    },
    resize(width, height) {
      camera.aspect = width / height;
      const wide = camera.aspect > 1.5;
      short = !wide && height < 340;
      // Leave room for the words: on the left on wide screens, at the top on tall ones.
      camera.setViewOffset(width, height, wide ? -width * 0.12 : 0, wide ? height * 0.05 : -height * (short ? 0.17 : 0.07), width, height);
      camera.updateProjectionMatrix();
    },
    /** arrive: 0 seen from above, 1 settled. drawn: how much of the route is laid. */
    update(time, arrive, drawn, lean) {
      const k = 1 - (1 - arrive) ** 2;
      const far = (camera.aspect > 1.5 ? 13.6 : (short ? 17.5 : 13.2) / Math.min(1, camera.aspect)) * (1 + (1 - k) * 0.35);
      const turn = -0.5 + k * 0.62 + Math.sin(time * 0.13) * 0.07 + lean.x * 0.16;
      const tilt = 1.36 - k * 0.68 + lean.y * 0.06;
      camera.position.set(centre.x + far * Math.sin(turn) * Math.cos(tilt), far * Math.sin(tilt), centre.z + far * Math.cos(turn) * Math.cos(tilt));
      camera.lookAt(centre);
      sea.material.uniforms.uTime.value = time;
      if (tube) {
        const all = tube.geometry.index.count;
        tube.geometry.setDrawRange(0, Math.floor((all * drawn) / 36) * 36);
        bead.visible = drawn > 0; curve.getPoint(drawn, bead.position); bead.position.y += 0.03;
      }
    },
    /** Screen position (0 to 1) of the start and end of the route. */
    marks() { camera.updateMatrixWorld(); return ends.map((e) => { spot.copy(e).project(camera); return [spot.x / 2 + 0.5, 0.5 - spot.y / 2]; }); },
    dispose() { scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); shore.dispose(); },
  };
}
