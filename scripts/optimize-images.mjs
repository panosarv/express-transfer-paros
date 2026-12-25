// Builds the web-sized images the site ships from the originals in src/assets.
// Run with: npm run images
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => path.join(root, 'src/assets', f);
const FRAMES = 56; // later frames of the sequence are almost identical

const PHOTOS = {
  alyki: 'etp-alyki.jpg', golden: 'etp-drios.jpg', faragas: 'etp-faragas.jpg',
  fullday: 'etp-fullday-tour.jpeg', history: 'etp-history-tour.jpg', kalogeros: 'etp-kalogeros.jpg',
  kolymbithres: 'etp-kolympithres.jpg', krios: 'etp-krios.jpg', lefkes: 'etp-lefkes.jpg',
  logaras: 'etp-logaras.jpg', dusk: 'etp-meetteam.jpg', monastery: 'etp-monastery.png',
  monastiri: 'etp-monastiri-beach.jpg', folklore: 'etp-museum-folk.jpg', sculpture: 'etp-museum-scl.jpg',
  museum: 'etp-museum.jpg', naoussa: 'etp-naousa.jpg', parikia: 'etp-parikia.jpg',
  park: 'etp-paros-park.jpg', livadi: 'etp-piso-livadi.jpg', chauffeur: 'etp-private.jpg',
  santamaria: 'etp-santamaria.jpg', vito: 'vito-etp.jpeg',
};
const CUTOUTS = { 'car-vito': 'CarMoving-ETP.png', 'car-scala': 'skodaSkala.png' };

const pad = (n) => String(n).padStart(3, '0');
const jobs = [];
for (const [name, file] of Object.entries(PHOTOS)) {
  for (const w of [640, 1280]) {
    jobs.push(() => sharp(src(file)).rotate().resize({ width: w, withoutEnlargement: true })
      .webp({ quality: w === 640 ? 68 : 66 }).toFile(path.join(root, `src/assets/photos/${name}-${w}.webp`)));
  }
}
for (const [name, file] of Object.entries(CUTOUTS)) {
  jobs.push(() => sharp(src(file)).trim().resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 78, alphaQuality: 90 }).toFile(path.join(root, `src/assets/photos/${name}.webp`)));
}
jobs.push(() => sharp(src('etp-logo.png')).trim().resize({ height: 120 }).webp({ quality: 90 }).toFile(path.join(root, 'src/assets/photos/logo.webp')));
for (let i = 1; i <= FRAMES; i++) {
  // The originals carry a black bar along the bottom; crop it off.
  const frame = () => sharp(src(`hero_frames/ezgif-frame-${pad(i)}.png`)).extract({ left: 0, top: 0, width: 1920, height: 1000 });
  jobs.push(() => frame().resize(1600).webp({ quality: i === 1 ? 70 : 56 }).toFile(path.join(root, `public/hero/desktop/${pad(i)}.webp`)));
  jobs.push(() => frame().resize(960).webp({ quality: i === 1 ? 62 : 48 }).toFile(path.join(root, `public/hero/mobile/${pad(i)}.webp`)));
}
jobs.push(() => sharp(src(`hero_frames/ezgif-frame-056.png`)).extract({ left: 172, top: 100, width: 1576, height: 827 }).resize(1200, 630).jpeg({ quality: 78 }).toFile(path.join(root, 'public/share.jpg')));

// Photos the hero washes to after the harbour.
for (const [name, file] of [['kolymbithres', 'etp-kolympithres.jpg'], ['santamaria', 'etp-santamaria.jpg']]) {
  jobs.push(() => sharp(src(file)).resize(1700).webp({ quality: 64 }).toFile(path.join(root, `public/hero/desktop/${name}.webp`)));
  jobs.push(() => sharp(src(file)).resize({ height: 900 }).webp({ quality: 58 }).toFile(path.join(root, `public/hero/mobile/${name}.webp`)));
}
// The frames were sampled unevenly (big step, small step), which looks like stutter.
// Compare each step with its neighbours to recover when each frame really happened.
jobs.push(async () => {
  const grey = await Promise.all(Array.from({ length: FRAMES + 4 }, (_, i) => sharp(src(`hero_frames/ezgif-frame-${pad(i + 1)}.png`))
    .extract({ left: 0, top: 0, width: 1920, height: 1000 }).resize(320, 167).greyscale().raw().toBuffer()));
  const step = grey.slice(1).map((g, i) => g.reduce((sum, v, k) => sum + Math.abs(v - grey[i][k]), 0));
  const time = [0];
  for (let i = 0; i < FRAMES - 1; i++) {
    const near = step.slice(Math.max(0, i - 3), i + 4);
    time.push(time[i] + step[i] / (near.reduce((a, b) => a + b) / near.length));
  }
  fs.writeFileSync(path.join(root, 'src/hero/timing.json'), JSON.stringify(time.map((t) => +(t / time.at(-1)).toFixed(4))));
});

// Four at a time keeps memory use modest.
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => { while (next < jobs.length) await jobs[next++](); }));
console.log(`${jobs.length} images written`);
