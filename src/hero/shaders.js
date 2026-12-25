export const quad = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

// A small wave tank: red is height, green is speed.
export const tank = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uTexel, uDrop, uDropPrev;
uniform float uForce, uAspect;
float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0., 1.));
}
void main() {
  vec2 c = texture2D(uPrev, vUv).xy;
  float around = (texture2D(uPrev, vUv + vec2(uTexel.x, 0.)).x + texture2D(uPrev, vUv - vec2(uTexel.x, 0.)).x
    + texture2D(uPrev, vUv + vec2(0., uTexel.y)).x + texture2D(uPrev, vUv - vec2(0., uTexel.y)).x) * .25;
  c.y = (c.y + (around - c.x) * 1.6) * .982;
  c.x = (c.x + c.y) * .994;
  vec2 k = vec2(uAspect, 1.);
  float d = seg(vUv * k, uDropPrev * k, uDrop * k);
  c.x += uForce * exp(-d * d * 900.);
  gl_FragColor = vec4(clamp(c, -2., 2.), 0., 1.);
}`;

export const screen = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D uA, uB, uFrom, uTo, uTank;
uniform vec4 uFitVan, uFitFrom, uFitTo;   // scale.xy, offset.xy into the image
uniform vec2 uTexel;
uniform float uMix, uTide, uTime, uAspect, uSea;
uniform float uVan, uFromIsle, uToIsle;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 19.) * .15; }

vec3 isle(sampler2D t, vec2 uv) {
  vec3 c = clamp(texture2D(t, uv).rgb, 0., 1.);
  return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
}
vec2 fit(vec4 f, vec2 uv) { return vec2(uv.x, 1. - uv.y) * f.xy + f.zw; } // images are stored top-down

vec3 van(vec2 uv) {
  vec2 p = fit(uFitVan, uv);
  // The harbour water moves; ripples tighten towards the quay.
  float depth = (p.y - .698) / .302;
  if (uSea > 0. && depth > 0.) {
    float k = 1. / (depth + .16);
    float n = noise(vec2(p.x * 26. * k * .4, depth * 60. * k * .35 - uTime * .9)) - .5;
    float m = noise(vec2(p.x * 9. + uTime * .25, depth * 22. - uTime * .5)) - .5;
    p += vec2(n * .006 + m * .01, m * .006) * uSea * smoothstep(0., .12, depth) * (.4 + depth);
  }
  return mix(texture2D(uA, p).rgb, texture2D(uB, p).rgb, uMix);
}
vec3 from(vec2 uv) {
  vec3 c = vec3(0.);
  if (uVan > .5) c = van(uv);
  else if (uFromIsle > .5) c = isle(uFrom, uv);
  else c = texture2D(uFrom, fit(uFitFrom, uv)).rgb;
  return c;
}
vec3 to(vec2 uv) { return uToIsle > .5 ? isle(uTo, uv) : texture2D(uTo, fit(uFitTo, uv)).rgb; }

float tide(vec2 uv) {
  vec2 q = uv * vec2(uAspect, 1.);
  float level = mix(-.32, 1.32, uTide);
  float swell = .045 * sin(q.x * 4.2 + uTime * .9) + .025 * sin(q.x * 9.1 - uTime * 1.3);
  return level + swell + .34 * (fbm(q * 2.6 + vec2(uTime * .06, -uTide * 1.6)) - .5) - uv.y;
}

void main() {
  vec2 uv = vUv;
  float h = texture2D(uTank, uv).x;
  vec2 g = vec2(texture2D(uTank, uv + vec2(uTexel.x, 0.)).x - texture2D(uTank, uv - vec2(uTexel.x, 0.)).x,
                texture2D(uTank, uv + vec2(0., uTexel.y)).x - texture2D(uTank, uv - vec2(0., uTexel.y)).x);
  vec2 bend = g * vec2(1. / uAspect, 1.) * .11;
  vec3 c;
  if (uTide > .0005) {
    float d = tide(uv), s = .004;
    vec2 n = vec2(tide(uv + vec2(s, 0.)) - d, tide(uv + vec2(0., s)) - d) / s;
    n /= max(length(n), .001);
    float edge = exp(-abs(d) * 15.);
    float m = smoothstep(-.003, .003, d);
    vec3 a = from(uv + bend + n * edge * .06);
    vec3 b = to(uv + bend - n * edge * .085 + vec2(0., .07 * (1. - uTide) * (1. - uv.y)));
    b *= mix(vec3(1.), vec3(.72, .93, 1.04), edge * .75);
    c = mix(a, b, m);
    float light = max(dot(n, normalize(vec2(-.45, -.9))), 0.);
    c += light * smoothstep(.0, .006, d) * (1. - smoothstep(.006, .03, d)) * .42;
    c *= 1. - .22 * (1. - m) * exp(d * 26.);
  } else c = from(uv + bend);
  c += pow(max(dot(g, vec2(-.7, .7)), 0.), 1.4) * 1.3;
  gl_FragColor = vec4(c, 1.);
}`;

export const seaVertex = /* glsl */`
varying vec2 vMap; varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz;
  vMap = vec2(w.x / WIDE + .5, w.z / DEEP + .5);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const seaFragment = /* glsl */`
precision highp float;
varying vec2 vMap; varying vec3 vWorld;
uniform sampler2D uShore; uniform float uTime; uniform vec3 uDeep, uShallow, uFoam;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
void main() {
  vec2 e = smoothstep(vec2(0.), vec2(.06), vMap) * smoothstep(vec2(0.), vec2(.06), 1. - vMap);
  float near = texture2D(uShore, vMap).r * e.x * e.y;          // 1 at the coast, 0 out at sea
  float n = noise(vWorld.xz * 2.3 + uTime * .12) + .5 * noise(vWorld.xz * 6.1 - uTime * .2);
  vec3 c = mix(uDeep, uShallow, smoothstep(.02, .95, near + (n - .75) * .1));
  // Swell lines that leave the shore and fade.
  float w = sin((near + n * .035) * 34. + uTime * 1.1);
  c = mix(c, uFoam, smoothstep(.86, 1., w) * smoothstep(.12, .7, near) * .5);
  float glint = noise(vWorld.xz * vec2(14., 30.) + vec2(uTime * .7, -uTime * .5));
  c += uFoam * smoothstep(.86, 1., glint) * .07;
  gl_FragColor = vec4(c, 1.);
}`;
