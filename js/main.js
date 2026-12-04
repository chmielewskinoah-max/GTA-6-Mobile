import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { ThirdPersonCamera } from './camera.js';
import { NpcManager } from './npcs.js';
import { Traffic } from './traffic.js';
import { CarController } from './driving.js';
import { Settings } from './settings.js';
import { Menu } from './menu.js';

// ---------- Renderer & Szene ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1200);

// ---------- Himmel & Sonne ----------
const SUN_ELEVATION = 38;   // Grad über dem Horizont
const SUN_AZIMUTH = 215;
const sunDir = new THREE.Vector3().setFromSphericalCoords(
  1, THREE.MathUtils.degToRad(90 - SUN_ELEVATION), THREE.MathUtils.degToRad(SUN_AZIMUTH)
);

function makeSky() {
  const sky = new Sky();
  const u = sky.material.uniforms;
  u.turbidity.value = 5;
  u.rayleigh.value = 1.4;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.82;
  u.sunPosition.value.copy(sunDir);
  return sky;
}
const sky = makeSky();
sky.scale.setScalar(1000);
scene.add(sky);

// Umgebungslicht + Spiegelungen aus dem Himmel berechnen (Image Based Lighting)
{
  const envScene = new THREE.Scene();
  const envSky = makeSky();
  envSky.scale.setScalar(100);
  envScene.add(envSky);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(90, 24), new THREE.MeshBasicMaterial({ color: 0x5a5852 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2;
  envScene.add(ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  // nur dezentes Umgebungslicht, sonst wirkt alles flach und die Schatten verschwinden
  scene.environmentIntensity = 0.45;
  pmrem.dispose();
}

// Dunst in Horizontfarbe
scene.fog = new THREE.FogExp2(0xbfd0de, 0.0032);

// ---------- Licht ----------
scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x5c5446, 0.25));

const sun = new THREE.DirectionalLight(0xfff0d8, 5.5);
const SUN_OFFSET = sunDir.clone().multiplyScalar(90);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45;
sc.near = 1; sc.far = 250;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- Spielobjekte ----------
const world = buildWorld(scene, renderer);
const player = new Player();
player.position.copy(world.spawn);
scene.add(player.object);

const controls = new Controls();
const tpCam = new ThirdPersonCamera(camera, world);
const npcs = new NpcManager(scene, world);
const traffic = new Traffic(scene, world);
const carCtl = new CarController({ scene, world, player, traffic, npcs, tpCam });

// ---------- Einstellungen & Pause ----------
const settings = new Settings();
settings.watch('npcDensity', (v) => npcs.setDensity(v / 100));
settings.watch('trafficDensity', (v) => traffic.setDensity(v / 100));
settings.watch('uiScale', (v) => controls.setScale(v / 100));

// Versionsanzeige im Menü – bei jedem Update hochzählen, damit man sieht, ob es angekommen ist
const VERSION = '0.7 · Autos knacken & fahren';
document.getElementById('game-version').textContent = `Version ${VERSION}`;
// Als PWA gibt es keinen Neu-laden-Knopf vom Browser
document.getElementById('btn-reload').addEventListener('click', () => location.reload());

let paused = false;
const menu = new Menu(settings, {
  onOpen() {
    paused = true;
    controls.reset();
    document.getElementById('hint').classList.add('hidden');
  },
  onClose() {
    paused = false;
    clock.getDelta(); // Pausenzeit nicht als Zeitsprung werten
  },
});
// App im Hintergrund -> automatisch pausieren
document.addEventListener('visibilitychange', () => {
  const started = document.getElementById('overlay').classList.contains('hidden');
  if (document.hidden && started) menu.open();
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') (menu.isOpen ? menu.close() : menu.open());
});

// ---------- Resize ----------
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // im Hochformat etwas weiteres Sichtfeld
  camera.fov = w < h ? 78 : 62;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);
onResize();

// ---------- Startbildschirm ----------
const overlay = document.getElementById('overlay');
const hint = document.getElementById('hint');
overlay.addEventListener('pointerdown', async () => {
  overlay.classList.add('hidden');
  setTimeout(() => hint.classList.add('hidden'), 6000);
  const el = document.documentElement;
  try {
    if (el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch {
    // iOS Safari & Desktop unterstützen das teilweise nicht – egal
  }
}, { once: true });

// ---------- Game Loop ----------
const clock = new THREE.Clock();
const texel = (sc.right - sc.left) / sun.shadow.mapSize.x;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  // pausiert: nichts berechnen und nichts zeichnen (das letzte Bild bleibt stehen)
  if (paused) return;
  const input = controls.read();

  tpCam.rotate(input.lookX, input.lookY);

  if (carCtl.state === 'foot') {
    // Joystick ist relativ zur Kamera: oben = von der Kamera weg
    const { fx, fz, rx, rz } = tpCam.basis();
    const mx = rx * input.moveX - fx * input.moveY;
    const mz = rz * input.moveX - fz * input.moveY;
    player.update(dt, mx, mz, input.sprint, input.jump, world);
  }
  // Einbrechen / Einsteigen / Fahren (im Auto steuert der Joystick das Auto)
  carCtl.update(dt, input);
  const busy = carCtl.state !== 'foot';
  traffic.update(dt, player, npcs, camera, busy);

  if (carCtl.driving) {
    const car = carCtl.car;
    tpCam.update(dt, player.position, car.speed > -1 ? car.heading : null, Math.min(3, Math.abs(car.speed) * 0.12));
  } else {
    tpCam.update(dt, player.position);
    // Kamera direkt am Kopf (enge Ecke): Figur ausblenden statt hineinzuschauen
    if (carCtl.state === 'foot') player.object.visible = !tpCam.tooClose;
  }
  npcs.update(dt, player, camera, busy);

  // Schattenkamera folgt dem Spieler (auf Texel gerastert gegen Flimmern)
  const px = Math.round(player.position.x / texel) * texel;
  const pz = Math.round(player.position.z / texel) * texel;
  sun.target.position.set(px, 0, pz);
  sun.position.set(px + SUN_OFFSET.x, SUN_OFFSET.y, pz + SUN_OFFSET.z);
  sky.position.copy(camera.position);

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// für Debugging / Tests
window.__game = { player, tpCam, world, controls, renderer, npcs, traffic, carCtl, menu, settings };
