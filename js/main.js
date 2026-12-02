import * as THREE from 'three';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { ThirdPersonCamera } from './camera.js';

// ---------- Renderer & Szene ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
const skyColor = new THREE.Color(0xa8d4f5);
scene.background = skyColor;
scene.fog = new THREE.Fog(skyColor, 90, 280);

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 400);

// ---------- Licht ----------
scene.add(new THREE.HemisphereLight(0xe3f1ff, 0x6b5a45, 1.3));

const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
const SUN_OFFSET = new THREE.Vector3(35, 60, 22);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40;
sc.near = 1; sc.far = 180;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// ---------- Spielobjekte ----------
const world = buildWorld(scene, renderer);
const player = new Player();
player.position.copy(world.spawn);
scene.add(player.object);

const controls = new Controls();
const tpCam = new ThirdPersonCamera(camera, world);

// ---------- Resize ----------
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // im Hochformat etwas weiteres Sichtfeld
  camera.fov = w < h ? 80 : 65;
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
  const dt = Math.min(clock.getDelta(), 0.05);
  const input = controls.read();

  tpCam.rotate(input.lookX, input.lookY);

  // Joystick ist relativ zur Kamera: oben = von der Kamera weg
  const { fx, fz, rx, rz } = tpCam.basis();
  const mx = rx * input.moveX - fx * input.moveY;
  const mz = rz * input.moveX - fz * input.moveY;

  player.update(dt, mx, mz, input.sprint, input.jump, world);
  tpCam.update(dt, player.position);

  // Schattenkamera folgt dem Spieler (auf Texel gerastert gegen Flimmern)
  const px = Math.round(player.position.x / texel) * texel;
  const pz = Math.round(player.position.z / texel) * texel;
  sun.target.position.set(px, 0, pz);
  sun.position.set(px + SUN_OFFSET.x, SUN_OFFSET.y, pz + SUN_OFFSET.z);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// für Debugging / Tests
window.__game = { player, tpCam, world, controls };
