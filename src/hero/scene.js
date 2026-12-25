import {
  HalfFloatType, LinearFilter, Mesh, NoBlending, OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace,
  Texture, Vector2, Vector4, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { createFrames } from './frames.js';
import { createIsland } from './island.js';
import { quad, screen, tank } from './shaders.js';
import { ROUTE, TIDES, VAN_END, clamp, framesAt, limitFor, ramp, sceneAt } from './timeline.js';
import times from './timing.json';

const PHOTOS = ['kolymbithres', 'santamaria'];

/**
 * Draws the hero. `terrain` is the promise from loadTerrain(). `onFrame({ p, marks })` runs every drawn frame with the eased
 * scroll position, so the words on top move with the picture.
 */
export function createHero(canvas, { small, terrain, onReady, onFrame, onFail }) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.autoClear = false;

  const dir = `/hero/${small ? 'mobile' : 'desktop'}`;
  const newTexture = () => { const t = new Texture(); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter; return t; };

  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const plane = new PlaneGeometry(2, 2);
  const target = (w, h, extra) => new WebGLRenderTarget(w, h, { type: HalfFloatType, depthBuffer: false, ...extra });
  let pool = [target(8, 8), target(8, 8)];
  let isleShot = target(8, 8, { depthBuffer: true, samples: small ? 2 : 4 });

  const tankMat = new ShaderMaterial({ vertexShader: quad, fragmentShader: tank, blending: NoBlending, depthTest: false, depthWrite: false,
    uniforms: { uPrev: { value: null }, uTexel: { value: new Vector2() }, uDrop: { value: new Vector2(-1, -1) }, uDropPrev: { value: new Vector2(-1, -1) }, uForce: { value: 0 }, uAspect: { value: 1 } } });
  const u = Object.fromEntries(['uA', 'uB', 'uFrom', 'uTo', 'uTank'].map((k) => [k, { value: null }]));
  Object.assign(u, { uFitVan: { value: new Vector4(1, 1, 0, 0) }, uFitFrom: { value: new Vector4(1, 1, 0, 0) }, uFitTo: { value: new Vector4(1, 1, 0, 0) }, uTexel: { value: new Vector2() } });
  for (const k of ['uMix', 'uTide', 'uTime', 'uAspect', 'uSea', 'uVan', 'uFromIsle', 'uToIsle']) u[k] = { value: 0 };
  const screenMat = new ShaderMaterial({ vertexShader: quad, fragmentShader: screen, uniforms: u, blending: NoBlending, depthTest: false, depthWrite: false });
  const mesh = new Mesh(plane, screenMat); mesh.frustumCulled = false;
  const flat = new Scene(); flat.add(mesh);

  let aspect = 1, dpr = 1, want = 0, p = 0, speed = 0, last = 0, raf = 0, clock = 0, visible = true, ready = false, dead = false;
  let slow = 0, island = null, islandAsked = false, route = ['port', 'naoussa'], warm = false;
  const pointer = { x: -1, y: -1, px: -1, py: -1, force: 0 }, lean = { x: 0, y: 0 }, aim = { x: 0, y: 0 };

  const frames = createFrames(times.length, (i) => `${dir}/${String(i + 1).padStart(3, '0')}.webp`, () => {}, small ? 5 : 7);
  const slots = [0, 1].map(() => ({ i: -1, tex: newTexture() }));
  const photos = PHOTOS.map(() => null);
  const states = ['waiting', 'waiting', 'waiting'];
  let photosAsked = false, held = false;

  function askPhotos() {
    photosAsked = true;
    PHOTOS.forEach(async (name, i) => {
      try {
        const r = await fetch(`${dir}/${name}.webp`, { priority: 'high' });
        const image = await createImageBitmap(await r.blob());
        if (dead) return image.close();
        photos[i] = newTexture(); photos[i].image = image; photos[i].needsUpdate = true;
        renderer.initTexture(photos[i]); // upload now, not in the middle of a scroll
        states[i] = 'ready';
      } catch { states[i] = 'failed'; }
    });
  }
  async function askIsland() {
    islandAsked = true;
    try {
      const shape = await terrain;
      if (dead) return;
      const made = createIsland(small, shape);
      made.setRoute(...route); made.resize(canvas.clientWidth, canvas.clientHeight);
      // Compile for the target it is drawn into, or three.js compiles it all again on first use.
      renderer.setRenderTarget(isleShot);
      const compiled = renderer.compileAsync(made.scene, made.camera);
      renderer.setRenderTarget(null);
      await compiled;
      // Then hand the GPU one piece per frame: textures, land, shadows.
      for (const step of made.warmUp(renderer)) {
        await new Promise(requestAnimationFrame);
        if (dead) return made.dispose();
        step(isleShot);
      }
      renderer.setRenderTarget(null);
      island = made; states[2] = 'ready';
    } catch (e) { states[2] = 'failed'; console.warn('Island unavailable', e); }
  }

  // Cover the screen with an image, optionally zoomed, with a chosen horizontal focus.
  function fit(out, img, zoom = 1, fx = 0.5) {
    const ia = img ? img.width / img.height : 1.6;
    const sx = Math.min(1, aspect / ia) / zoom, sy = Math.min(1, ia / aspect) / zoom;
    out.set(sx, sy, (1 - sx) * fx, (1 - sy) * 0.5);
  }

  function setVan(t) {
    const f = framesAt(times, t);
    frames.focus(f.a);
    let a = frames.nearest(f.a), b = frames.nearest(f.b);
    if (!a) return false;
    // Put each wanted frame in a slot, reusing one that already holds it.
    let [sa, sb] = slots;
    if (sb.i === a[0] || sa.i === b[0]) [sa, sb] = [sb, sa];
    for (const [s, [i, bmp]] of [[sa, a], [sb, b]]) if (s.i !== i) { s.i = i; s.tex.image = bmp; s.tex.needsUpdate = true; }
    slots[0] = sa; slots[1] = sb;
    u.uA.value = sa.tex; u.uB.value = sb.tex;
    // While moving, neighbours melt together; at rest one sharp frame wins.
    const soft = 0.06 + 0.44 * clamp(Math.abs(speed) * 14);
    const m = ramp(f.mix, 0.5 - soft, 0.5 + soft);
    u.uMix.value = m * m * (3 - 2 * m);
    // On tall screens begin with the window's left edge just in view, then pan to the harbour.
    const ia = a[1].width / a[1].height, view = Math.min(1, aspect / ia);
    const start = view < 0.62 ? clamp((0.155 - view * 0.05) / (1 - view), 0, 0.5) : 0.5;
    fit(u.uFitVan.value, a[1], 1, start + (0.5 - start) * t);
    u.uSea.value = ramp(f.a, 47, 54);
    return true;
  }

  function wave() {
    const [from, to] = pool;
    const k = tankMat.uniforms;
    k.uPrev.value = from.texture; k.uForce.value = pointer.force;
    k.uDropPrev.value.set(pointer.px, pointer.py); k.uDrop.value.set(pointer.x, pointer.y);
    pointer.px = pointer.x; pointer.py = pointer.y; pointer.force = 0;
    mesh.material = tankMat; renderer.setRenderTarget(to); renderer.render(flat, cam);
    pool = [to, from];
  }

  function draw(now) {
    raf = 0;
    if (dead || !visible) return;
    raf = requestAnimationFrame(draw);
    const gap = Math.min(100, now - last || 16), dt = Math.min(0.05, gap / 1000);
    last = now; clock += dt;
    const before = p;
    // Wait at the last picture that has loaded; once the next arrives, play its wave at a watchable speed.
    const goal = Math.min(want, limitFor(states));
    if (goal < want) held = true;
    const step = (goal - p) * (1 - Math.exp(-dt * 7.5));
    p += held ? Math.min(step, dt * 0.16) : step;
    if (Math.abs(goal - p) < 0.00004) p = goal;
    if (goal === want && want - p < 0.002) held = false;
    speed += ((p - before) / dt - speed) * 0.25;
    lean.x += (aim.x - lean.x) * dt * 2.5; lean.y += (aim.y - lean.y) * dt * 2.5;

    // Prepare what comes later while the visitor is still reading the headline.
    if (!photosAsked && ready && (clock > 0.6 || want > 0.03)) askPhotos();
    if (!islandAsked && ready) askIsland();

    let { scene, tide } = sceneAt(p);
    if (scene === 0 || !ready) { if (!setVan(clamp(p / VAN_END)) && !ready) return; }
    // Anything still loading is replaced by the scene before it.
    const has = (i) => (i === 0 ? true : i === 3 ? !!island : !!photos[i - 1]);
    let next = scene + 1;
    if (next > 3 || !has(next)) { tide = 0; next = scene; }
    while (!has(scene)) scene--;
    if (scene === 0 && u.uFitVan.value && slots[0].i < 0) return;

    const show = (i, tex, box, flag) => {
      if (i === 3) { tex.value = isleShot.texture; flag.value = 1; return; }
      flag.value = 0;
      if (i === 0) return;
      tex.value = photos[i - 1];
      const since = p - TIDES[i - 1][0];
      fit(box.value, photos[i - 1].image, 1.16 - ramp(since, 0, 0.27) * 0.13, i === 2 ? 0.62 : 0.55);
    };
    u.uVan.value = scene === 0 ? 1 : 0;
    show(scene, u.uFrom, u.uFitFrom, u.uFromIsle);
    if (tide > 0) show(next, u.uTo, u.uFitTo, u.uToIsle); else u.uToIsle.value = 0;
    u.uTide.value = tide; u.uTime.value = clock;

    let marks = null;
    if (island && (scene === 3 || (next === 3 && tide > 0) || !warm)) {
      warm = true;
      island.update(clock, ramp(p, TIDES[2][0], 0.97), ramp(p, ...ROUTE), lean);
      renderer.setRenderTarget(isleShot); renderer.clear(); renderer.render(island.scene, island.camera);
      marks = island.marks();
    }
    wave();
    u.uTank.value = pool[0].texture;
    mesh.material = screenMat; renderer.setRenderTarget(null); renderer.render(flat, cam);
    if (!ready) { ready = true; onReady?.(); }
    onFrame?.({ p, marks });

    // Struggling device: draw fewer pixels rather than drop frames.
    slow = gap > 26 && gap < 100 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 24 && dpr > 1) { dpr = Math.max(1, dpr * 0.8); slow = 0; resize(); }
  }
  const wake = () => { if (!raf && visible && !dead) { last = 0; raf = requestAnimationFrame(draw); } };

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    aspect = w / h; u.uAspect.value = tankMat.uniforms.uAspect.value = aspect;
    const tw = Math.round(aspect > 1 ? 224 : 224 * aspect), th = Math.round(tw / aspect);
    pool.forEach((t) => t.setSize(tw, th));
    for (const x of [u.uTexel, tankMat.uniforms.uTexel]) x.value.set(1 / tw, 1 / th);
    isleShot.setSize(Math.round(w * dpr), Math.round(h * dpr));
    island?.resize(w, h);
  }

  const lost = (e) => { e.preventDefault(); destroy(); onFail?.(); };
  canvas.addEventListener('webglcontextlost', lost);
  function destroy() {
    if (dead) return;
    dead = true; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', lost);
    frames.destroy(); slots.forEach((s) => s.tex.dispose()); photos.forEach((t) => { t?.image.close(); t?.dispose(); });
    island?.dispose(); pool.forEach((t) => t.dispose()); isleShot.dispose(); plane.dispose(); screenMat.dispose(); tankMat.dispose(); renderer.dispose();
  }

  dpr = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75);
  resize(); wake();
  return {
    resize, destroy,
    scroll(v, jump) { want = v; if (jump) p = v; wake(); },
    show(v) { visible = v; if (v) wake(); },
    /** Stir the water. x and y run from 0 to 1, from the top left. */
    stir(x, y, force = 0.2, fresh = false) {
      const fy = 1 - y;
      if (fresh || pointer.x < 0) { pointer.px = x; pointer.py = fy; }
      pointer.x = x; pointer.y = fy; pointer.force = force;
      aim.x = x * 2 - 1; aim.y = y * 2 - 1;
    },
    setRoute(a, b) { route = [a, b]; island?.setRoute(a, b); },
    get quality() { return dpr; },
  };
}
