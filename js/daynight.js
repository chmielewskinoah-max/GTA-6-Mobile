import * as THREE from 'three';

// Tag-Nacht-Zyklus: eigener Himmel (Verlauf, Sonne, Mond, Sterne, Wolken),
// Licht, Nebel, Belichtung und Stadtbeleuchtung folgen der Uhrzeit.
// Farbstimmung: sattes Florida-Licht – goldener Nachmittag, pink-lila
// Sonnenuntergang, tiefblau-violette Nacht mit warmen Fenstern und Neon.

export const DAY_LENGTH = 600;     // Sekunden Echtzeit für 24 Spielstunden
const SUNRISE = 6.2;
const SUNSET = 20.0;

/** Feste Uhrzeiten zum manuellen Umschalten */
export const TIMES = { morning: 7.5, noon: 13, evening: 19.3, night: 23.5 };

// Schlüsselbilder über den Tag (Farben als sRGB-Hex).
const KEYS = [
  {
    h: 0, zenith: '#060a1f', horizon: '#241c46', ground: '#0b0a14', glow: '#2a1c3c', sun: '#8fa6ff',
    sunI: 0, moonI: 1.5, hemiSky: '#4c58a6', hemiGround: '#2a2032', hemiI: 1.35,
    fog: '#1a1a36', fogD: 0.0042, exposure: 1.12, cloudLit: '#3d3560', cloudShade: '#141325', cover: 0.56, stars: 1, night: 1, env: 0.75,
  },
  {
    h: 4.8, zenith: '#0a1030', horizon: '#33264f', ground: '#100d18', glow: '#3a2448', sun: '#8fa6ff',
    sunI: 0, moonI: 1.5, hemiSky: '#4c58a6', hemiGround: '#2a2032', hemiI: 1.35,
    fog: '#22203c', fogD: 0.004, exposure: 1.12, cloudLit: '#4a3d66', cloudShade: '#17152a', cover: 0.56, stars: 0.8, night: 1, env: 0.75,
  },
  {
    h: 6.1, zenith: '#2e3a70', horizon: '#f19a8e', ground: '#3a3038', glow: '#ff9a7a', sun: '#ff9468',
    sunI: 1.2, moonI: 0.15, hemiSky: '#9a95c4', hemiGround: '#4a3a40', hemiI: 0.8,
    fog: '#b08ca2', fogD: 0.0038, exposure: 0.85, cloudLit: '#ffb4a2', cloudShade: '#6c5a80', cover: 0.5, stars: 0.1, night: 0.45, env: 0.35,
  },
  {
    h: 8, zenith: '#3e80d2', horizon: '#ffd8b4', ground: '#6a6258', glow: '#ffd4a6', sun: '#ffd79e',
    sunI: 4.4, moonI: 0, hemiSky: '#cfe0ff', hemiGround: '#6a5d4c', hemiI: 0.3,
    fog: '#dcd4cc', fogD: 0.0031, exposure: 0.64, cloudLit: '#ffffff', cloudShade: '#b6c3d8', cover: 0.53, stars: 0, night: 0, env: 0.45,
  },
  {
    h: 13, zenith: '#1b69e8', horizon: '#9fcdf5', ground: '#5a5852', glow: '#fff0d0', sun: '#fff0d4',
    sunI: 5.5, moonI: 0, hemiSky: '#b4d2ff', hemiGround: '#6e5a38', hemiI: 0.3,
    fog: '#9fc4ea', fogD: 0.0024, exposure: 0.62, cloudLit: '#ffffff', cloudShade: '#b0c6e2', cover: 0.55, stars: 0, night: 0, env: 0.5,
  },
  {
    h: 17.2, zenith: '#3172c8', horizon: '#f8d1a0', ground: '#6a5a48', glow: '#ffbf78', sun: '#ffc88a',
    sunI: 5, moonI: 0, hemiSky: '#dcdcf0', hemiGround: '#6a5440', hemiI: 0.28,
    fog: '#e0c8ae', fogD: 0.0031, exposure: 0.62, cloudLit: '#fff0d6', cloudShade: '#b4a6bc', cover: 0.53, stars: 0, night: 0, env: 0.45,
  },
  {
    h: 19, zenith: '#46307e', horizon: '#ff7d5e', ground: '#3a2a35', glow: '#ff6a48', sun: '#ff8a4e',
    sunI: 3.8, moonI: 0, hemiSky: '#b88ccc', hemiGround: '#5a3a3a', hemiI: 0.8,
    fog: '#d4869c', fogD: 0.0035, exposure: 0.86, cloudLit: '#ff9c8c', cloudShade: '#6e3f82', cover: 0.48, stars: 0, night: 0.15, env: 0.6,
  },
  {
    h: 20.1, zenith: '#251a56', horizon: '#c8467f', ground: '#20152a', glow: '#ff4c7c', sun: '#ff5a6a',
    sunI: 0.9, moonI: 0.3, hemiSky: '#7050a6', hemiGround: '#2a1a2a', hemiI: 1.1,
    fog: '#6e3a72', fogD: 0.004, exposure: 1.05, cloudLit: '#e6648f', cloudShade: '#3a2552', cover: 0.5, stars: 0.3, night: 0.65, env: 0.65,
  },
  {
    h: 21.6, zenith: '#0a0d28', horizon: '#3a2458', ground: '#0d0b16', glow: '#4a2450', sun: '#8fa6ff',
    sunI: 0, moonI: 1.5, hemiSky: '#4c58a6', hemiGround: '#2a2032', hemiI: 1.35,
    fog: '#20193a', fogD: 0.0042, exposure: 1.12, cloudLit: '#4a3a6a', cloudShade: '#161329', cover: 0.55, stars: 0.9, night: 1, env: 0.75,
  },
];
KEYS.push({ ...KEYS[0], h: 24 });

const COLOR_KEYS = ['zenith', 'horizon', 'ground', 'glow', 'sun', 'hemiSky', 'hemiGround', 'fog', 'cloudLit', 'cloudShade'];
for (const k of KEYS) for (const c of COLOR_KEYS) k[c] = new THREE.Color(k[c]);

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // immer ganz hinten
}`;

const SKY_FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uGround, uFog, uGlow, uSunColor, uCloudLit, uCloudShade;
uniform vec3 uSunDir, uMoonDir;
uniform float uSunVis, uMoonVis, uStars, uCover, uTime, uBright, uBow, uOver;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), u.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.5));
  // unter dem Horizont: in den Boden-/Dunstton übergehen
  // unter dem Horizont: Nebelfarbe, damit das ferne Gelände nahtlos verschwindet
  col = mix(col, mix(uHorizon, uFog, clamp(-h * 10.0, 0.0, 1.0)), step(h, 0.0));

  // Leuchten rund um die Sonne (auch knapp unter dem Horizont – Dämmerung)
  float sd = max(dot(d, uSunDir), 0.0);
  float horizonBand = exp(-abs(h) * 6.0);
  col += uGlow * (pow(sd, 5.0) * 0.55 + pow(sd, 40.0) * 0.6) * (0.4 + 0.6 * horizonBand);
  col += uSunColor * smoothstep(0.99935, 0.99965, sd) * 12.0 * uSunVis;

  // Mond
  float md = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.85, 0.9, 1.0) * smoothstep(0.99955, 0.99975, md) * 2.2 * uMoonVis;
  col += vec3(0.25, 0.3, 0.6) * pow(md, 60.0) * 0.35 * uMoonVis;

  // Sterne
  if (uStars > 0.01 && h > 0.0) {
    vec3 sp = floor(d * 260.0);
    float s = hash(sp);
    float tw = 0.6 + 0.4 * sin(uTime * 2.0 + s * 50.0);
    col += step(0.9978, s) * uStars * tw * smoothstep(0.02, 0.35, h) * vec3(1.0, 0.95, 0.9);
  }

  // Wolken: Rauschen auf einer Ebene über der Stadt, ziehen langsam
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 0.55 + vec2(uTime * 0.006, uTime * 0.0025);
    float n = fbm(uv);
    float detail = fbm(uv * 3.1 + 4.0);
    float dens = smoothstep(uCover, uCover + 0.22, n * 0.8 + detail * 0.25) * smoothstep(0.0, mix(0.18, 0.05, uOver), h);
    dens = max(dens, uOver * smoothstep(0.0, 0.1, h));
    float light = clamp(0.3 + (n - uCover) * 1.4 + pow(sd, 3.0) * 0.8, 0.0, 1.0);
    vec3 cc = mix(uCloudShade, uCloudLit, light);
    // Ränder in Sonnennähe leuchten (Silberrand)
    cc += uGlow * pow(sd, 8.0) * (1.0 - dens) * 0.8;
    col = mix(col, cc, dens * 0.9);
  }

  // Regenbogen: 42° um den Gegenpunkt der Sonne, außen rot
  if (uBow > 0.01 && h > -0.02) {
    float t = (acos(clamp(dot(d, -uSunDir), -1.0, 1.0)) - 0.690) / 0.052;
    if (t > 0.0 && t < 1.0) {
      vec3 bow = clamp(vec3(1.5 - abs(t - 0.95) * 3.2, 1.35 - abs(t - 0.55) * 3.4, 1.4 - abs(t - 0.12) * 3.4), 0.0, 1.0);
      col += bow * uBow * 0.22 * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.8, t) * smoothstep(-0.02, 0.12, h);
    }
  }

  gl_FragColor = vec4(col * uBright, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function smooth(t) {
  return t * t * (3 - 2 * t);
}

const FLASH = new THREE.Color(0.85, 0.9, 1);
const _grey = new THREE.Color();
const STUDIO_SKY = new THREE.Color('#fff6ea');
const STUDIO_GROUND = new THREE.Color('#8c8478');

export class DayNight {
  constructor({ renderer, scene, sun, hemi, world, traffic }) {
    this.renderer = renderer;
    this.scene = scene;
    this.sun = sun;
    this.hemi = hemi;
    this.world = world;
    this.traffic = traffic;
    this.hour = TIMES.evening;
    this.running = true;
    this.fogScale = 1;
    this.fogMul = 1; // zusätzlicher Dunst (z. B. beim Fliegen in der Höhe)
    this.wx = null;  // Wetter: { cloud, dark, fog, flash, bow } (weather.js)
    this.time = 0;

    this.uniforms = {
      uZenith: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uFog: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uCloudLit: { value: new THREE.Color() },
      uCloudShade: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uMoonDir: { value: new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(140)) },
      uSunVis: { value: 1 },
      uMoonVis: { value: 0 },
      uStars: { value: 0 },
      uCover: { value: 0.55 },
      uTime: { value: 0 },
      uBright: { value: 1.6 },
      uBow: { value: 0 },
      uOver: { value: 0 },
    };
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      side: THREE.BackSide, depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.userData.outdoor = true; // drinnen ohne Fensterblick nicht zeichnen (rooms.js)
    this.sky.renderOrder = -1;
    scene.add(this.sky);

    // Umgebung (Spiegelungen) aus demselben Himmel
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), this.skyMat));
    this.envGround = new THREE.Mesh(new THREE.CircleGeometry(90, 24), new THREE.MeshBasicMaterial({ color: 0x5a5852 }));
    this.envGround.rotation.x = -Math.PI / 2;
    this.envGround.position.y = -2;
    this.envScene.add(this.envGround);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envTarget = null;
    this.envHour = -99;

    this.state = {};
    for (const k of Object.keys(KEYS[0])) this.state[k] = k in KEYS[0] && KEYS[0][k].isColor ? new THREE.Color() : 0;
    this.sunDir = new THREE.Vector3();
    this.lightDir = new THREE.Vector3();
    this.apply(true);
  }

  setHour(h) {
    this.hour = ((h % 24) + 24) % 24;
    this.apply(true);
  }

  /** Uhrzeit als Text (HH:MM) */
  get clock() {
    const h = Math.floor(this.hour);
    const m = Math.floor((this.hour - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  get isNight() {
    return this.state.night > 0.5;
  }

  update(dt, focus) {
    this.time += dt;
    this.uniforms.uTime.value = this.time;
    if (this.running) {
      this.hour = (this.hour + (dt * 24) / DAY_LENGTH) % 24;
    }
    this.apply(false);
    this.placeLights(focus);
  }

  /** Werte aus den Schlüsselbildern mischen und auf Szene/Licht übertragen. */
  apply(force) {
    const h = this.hour;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].h <= h) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = smooth(THREE.MathUtils.clamp((h - a.h) / (b.h - a.h), 0, 1));
    const s = this.state;
    for (const k of Object.keys(a)) {
      if (k === 'h') continue;
      if (a[k].isColor) s[k].copy(a[k]).lerp(b[k], t);
      else s[k] = a[k] + (b[k] - a[k]) * t;
    }

    const wx = this.wx;
    if (wx) this.overcast(s, wx);

    // Sonnenstand: Aufgang Osten, Mittag Süden, Untergang Westen
    const phase = ((h - SUNRISE) / (SUNSET - SUNRISE)) * Math.PI;
    const elev = Math.sin(phase) * THREE.MathUtils.degToRad(68);
    const az = THREE.MathUtils.degToRad(90 + (phase / Math.PI) * 180);
    this.sunDir.setFromSphericalCoords(1, Math.PI / 2 - elev, az);
    const sunUp = THREE.MathUtils.smoothstep(this.sunDir.y, -0.02, 0.07);

    const u = this.uniforms;
    u.uZenith.value.copy(s.zenith);
    u.uHorizon.value.copy(s.horizon);
    u.uGround.value.copy(s.ground);
    u.uGlow.value.copy(s.glow);
    u.uSunColor.value.copy(s.sun);
    u.uCloudLit.value.copy(s.cloudLit);
    u.uCloudShade.value.copy(s.cloudShade);
    u.uSunDir.value.copy(this.sunDir);
    u.uSunVis.value = sunUp;
    u.uMoonVis.value = s.moonI > 0.05 ? Math.min(1, s.moonI * 1.2) : 0;
    u.uStars.value = s.stars;
    u.uCover.value = s.cover;
    u.uOver.value = wx ? Math.max(0, wx.cloud - 0.45) / 0.55 * 0.92 : 0;
    u.uBow.value = wx ? wx.bow : 0;
    if (wx) u.uSunVis.value *= Math.max(0, 1 - wx.cloud * 1.25 - wx.fog * 0.2);

    // Licht: Sonne, bei Nacht der Mond (gleiches Licht, damit Schatten bleiben)
    const sunI = s.sunI * sunUp;
    const moonI = s.moonI * (1 - sunUp);
    if (sunI >= moonI) {
      this.lightDir.copy(this.sunDir);
      this.lightDir.y = Math.max(this.lightDir.y, 0.06);
      this.sun.color.copy(s.sun);
    } else {
      this.lightDir.copy(u.uMoonDir.value);
      this.sun.color.set(0x9fb4ff);
    }
    this.lightDir.normalize();
    this.sun.intensity = Math.max(sunI, moonI);
    this.hemi.color.copy(s.hemiSky);
    this.hemi.groundColor.copy(s.hemiGround);
    this.hemi.intensity = s.hemiI;

    this.scene.fog.color.copy(s.fog);
    u.uFog.value.copy(s.fog);
    this.scene.fog.density = s.fogD * this.fogScale * this.fogMul;
    this.renderer.toneMappingExposure = s.exposure;
    this.scene.environmentIntensity = s.env;
    if (wx && wx.flash > 0.004) { this.hemi.intensity += wx.flash * 5; this.hemi.color.lerp(FLASH, Math.min(1, wx.flash)); }
    // Werkstatt-Licht (workshop.js): in der Halle hell und neutral, unabhängig von der Tageszeit
    const st = this.studio || 0;
    if (st > 0.001) {
      this.hemi.color.lerp(STUDIO_SKY, st);
      this.hemi.groundColor.lerp(STUDIO_GROUND, st);
      this.hemi.intensity = s.hemiI + (1.7 / s.exposure - s.hemiI) * st;
      this.scene.environmentIntensity = s.env + (0.9 - s.env) * st;
    }
    this.envGround.material.color.copy(s.ground).multiplyScalar(1.2);

    // Stadtbeleuchtung
    const n = s.night;
    this.night = n;
    // bei Unwetter gehen Scheinwerfer und Laternen schon tagsüber an
    const lit = wx ? Math.max(n, Math.min(0.6, Math.max(wx.dark - 0.3, (wx.fog - 1.2) * 0.2) * 0.9)) : n;
    const nl = this.world.nightLights;
    for (const m of nl.windows) m.emissiveIntensity = n * 0.75;
    nl.hour = h;
    nl.night = n;
    nl.beaconLights.update(this.time || 0, n, this.renderer.domElement.height, this.lightDist);
    nl.city.update(this.time || 0, h, n, (1 - n) * 0.24);
    nl.lampHeads.color.setRGB(0.2 + lit * 2.6, 0.2 + lit * 2.1, 0.2 + lit * 1.5);
    nl.pools.material.opacity = lit * 0.75;
    nl.pools.visible = lit > 0.02;
    for (const p of nl.points || []) {
      p.material.opacity = n;
      p.visible = n > 0.04;
    }
    this.traffic?.setNight(lit);

    // Spiegelungen erneuern, wenn sich die Zeit merklich geändert hat (~ alle 15 Spielminuten)
    let dh = Math.abs(h - this.envHour);
    dh = Math.min(dh, 24 - dh);
    // … oder das Wetter
    const gloom = wx ? wx.cloud + wx.dark + wx.fog * 0.3 : 0;
    if (force || dh > 0.25 || Math.abs(gloom - (this.envGloom || 0)) > 0.12) { this.envGloom = gloom; this.updateEnv(); }
  }

  /** Bis zu dieser Entfernung sind Lichtpunkte zu sehen (Nebel schluckt sie früher). */
  get lightDist() { return 600 / this.fogScale / (1 + (this.wx ? this.wx.fog * 0.55 : 0)); }

  /** Farben und Licht der Uhrzeit nach dem Wetter abtönen: grauer Himmel, weiches Licht, Dunst. */
  overcast(s, w) {
    const c = w.cloud;
    const lum = (k) => k.r * 0.3 + k.g * 0.59 + k.b * 0.11;
    if (c > 0.002) {
      const day = 1 - s.night;
      const L = lum(s.cloudLit) * (0.52 - 0.3 * w.dark * day);
      // nachts bleiben die Wolken violett angeleuchtet (Stadtlicht)
      const grey = (col, k, f) => { _grey.setRGB(L * f * 0.97, L * f, L * f * 1.05); col.lerp(_grey, k * (0.45 + 0.55 * day)); };
      grey(s.cloudLit, c, 1);
      grey(s.cloudShade, c, 0.62);
      grey(s.zenith, c * 0.9, 0.72);
      grey(s.horizon, c * 0.92, 1.02);
      grey(s.fog, c * 0.92, 0.95);
      s.glow.multiplyScalar(1 - 0.85 * c);
      s.stars *= Math.max(0, 1 - c * 1.2);
      s.sunI *= 1 - 0.93 * c;
      s.moonI *= 1 - 0.25 * c;
      s.hemiI *= 1 + c * day * (1.9 - 1.5 * w.dark);
      s.env *= 1 + c * day * (0.5 - 0.5 * w.dark);
      s.hemiSky.lerp(_grey.setRGB(0.72, 0.78, 0.86).multiplyScalar(day * 0.6 + 0.4 * lum(s.hemiSky)), c * 0.6 * day);
      s.hemiGround.lerp(_grey.setRGB(0.34, 0.35, 0.37), c * 0.7 * day);
      s.exposure *= 1 + 0.12 * c;
    }
    // Nebel: Himmel und Horizont gehen im Dunst auf
    const f = Math.min(1, w.fog / 3.2);
    if (f > 0.002) {
      s.horizon.lerp(s.fog, f);
      s.zenith.lerp(s.fog, f * 0.82);
      s.cloudLit.lerp(s.fog, f * 0.85);
      s.cloudShade.lerp(s.fog, f * 0.85);
      s.stars *= 1 - f;
      s.sunI *= 1 - 0.6 * f;
    }
    s.fogD *= 1 + w.fog;
  }

  updateEnv() {
    this.envHour = this.hour;
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0.03);
    this.scene.environment = this.envTarget.texture;
    old?.dispose();
  }

  /** Sonnen-/Mondlicht samt Schattenkamera folgt dem Spieler. */
  placeLights(focus) {
    const sc = this.sun.shadow.camera;
    const texel = (sc.right - sc.left) / this.sun.shadow.mapSize.x;
    const px = Math.round(focus.x / texel) * texel;
    const pz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(px, 0, pz);
    this.sun.position.set(px + this.lightDir.x * 90, this.lightDir.y * 90, pz + this.lightDir.z * 90);
  }

  /**
   * Sichtweite: Nebel so dicht, dass er an der Sichtgrenze alles verschluckt,
   * Himmelskugel innerhalb der Fernebene der Kamera.
   */
  setViewDistance(d, far) {
    this.fogScale = 600 / d;
    this.sky.scale.setScalar(Math.min(1, (far * 0.9) / 900));
    this.apply(true);
  }

  /** Himmelskugel um die Kamera zentrieren. */
  follow(cameraPos) {
    this.sky.position.copy(cameraPos);
  }
}
