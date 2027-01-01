import * as THREE from 'three';
import './nachtlicht.js'; // zuerst: ergänzt alle Materialien um das Licht der Lichtkarte
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { Controls } from './controls.js';
import { ThirdPersonCamera } from './camera.js';
import { NpcManager, MAX_NPCS } from './npcs.js';
import { Traffic, MAX_TRAFFIC, ANZEIGE } from './traffic.js';
import { CarController } from './driving.js';
import { Settings, SETTINGS } from './settings.js';
import { DayNight, TIMES } from './daynight.js';
import { Menu } from './menu.js';
import { Effects } from './effects.js';
import { Survival } from './survival.js';
import { setRoomLight } from './character.js';
import { EngineAudio } from './audio.js';
import { Garage, formatMoney } from './garage.js';
import { GarageMenu } from './garageui.js';
import { CarThumbs } from './carthumbs.js';
import { Minimap } from './minimap.js';
import { BigMap } from './bigmap.js';
import { Exploration } from './explore.js';
import { FpsMeter } from './fps.js';
import { Graphics, PRESETS, SHADOW_LEVELS } from './graphics.js';
import { sparsam } from './sparsam.js';
import { analyseType } from './damage.js';
import { Rides } from './rides.js';
import { LiftRider } from './liftride.js';
import { RadFahrt } from './radfahrt.js';
import { Skiing, SKI } from './skiing.js';
import { SkiControls } from './skicontrols.js';
import { SkiFx } from './skifx.js';
import { SkiScore } from './skitricks.js';
import * as Rag from './ragdoll.js';
import { Planes, PlaneCam } from './planes.js';
import { Boarding } from './boarding.js';
import { FlightUI } from './flightui.js';
import { Arsenal } from './weapons.js';
import { Combat } from './combat.js';
import { Navi, fmtDist } from './navi.js';
import { Guns } from './gunplay.js';
import { GunShopMenu } from './gunshopui.js';
import { SkiLocker, SkiShopMenu, skiIcon } from './skishop.js';
import { measureViewport, viewW, viewH, viewInfo } from './viewport.js';
import { SpawnPoint } from './spawnpoint.js';
import { Workshops } from './workshop.js';
import { Halls } from './halls.js';
import { Tiefgarage } from './tiefgarage.js';
import { TuningMenu } from './tuningui.js';
import { Fader } from './fader.js';
import { Protokoll } from './protokoll.js';
import { Messfahrt } from './messfahrt.js';
import { AutoLicht } from './autolicht.js';
import { Ambience } from './ambience.js';
import { LiftKlang } from './liftklang.js';
import { Nature } from './nature.js';
import { Dots } from './dots.js';
import { Daily } from './daily.js';
import { Weather } from './weather.js';
import { AirTraffic } from './airtraffic.js';
import { Scenes } from './scenes.js';
import { HafenLeben } from './hafenleben.js';
import { StegLeben } from './stegleben.js';
import { LiftLeben } from './liftleben.js';
import { Fernrohr } from './fernrohr.js';
import { Drehkran } from './drehkran.js';
import { Essen } from './essen.js';
import { Apartment } from './apartment.js';
import { Outfits, loadLook } from './outfits.js';
import { Stats } from './stats.js';
import { Messages, SPOTS } from './messages.js';
import { Phone } from './phone.js';
import { PhotoMode } from './photo.js';
import { CharStudio } from './charstudio.js';
import { Festive } from './festive.js';
import { FERN } from './nebellicht.js';
import { abbruch, breathe, fuelle, geladen, merke, schritt } from './ladebalken.js';

// Versionsanzeige im Menü und auf dem Ladebildschirm – bei jedem Update hochzählen,
// damit man sieht, ob es angekommen ist
const VERSION = '0.103.0 · Glut';
document.getElementById('game-version').textContent = `Version ${VERSION}`;
document.getElementById('load-version').textContent = `Version ${VERSION}${abbruch ? ` · Neustart nach Abbruch bei ${Math.round(abbruch.p * 100)} %` : ''}`;

// ---------- Ladebildschirm ----------
// Der Aufbau läuft in Etappen; dazwischen darf der Browser zeichnen (Ladebalken, Bilder).
const overlay = document.getElementById('overlay');
const loadLog = (window.__loadLog = []); // Zeiten der Etappen (zum Nachmessen)
async function loadStage(p, text) {
  loadLog.push([Math.round(performance.now()), p, text || '']);
  fuelle(p, text);
  merke(p);
  await breathe();
  await breathe(); // zweimal: sicher, dass der neue Stand auch gezeichnet ist
}
await loadStage(0.06, 'Stadt und Umland werden gebaut …');
if (abbruch) await new Promise((r) => setTimeout(r, 1200)); // dem Handy Zeit geben, den Speicher des abgebrochenen Starts freizugeben

// Einstellungen (vor dem Renderer: die Kantenglättung lässt sich nur beim Anlegen wählen)
const settings = new Settings();

// ---------- Renderer & Szene ----------
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.get('antialias') !== false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
measureViewport();
renderer.setSize(viewW(), viewH(), false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.6;
sparsam(renderer);

// Schatten: eigene, gleich eingestellte Tiefen-Materialien für instanzierte und animierte Objekte.
// three.js nimmt sonst eines für alles und muss dabei pro Bild viele Male das Shaderprogramm
// wechseln (normal ↔ instanziert ↔ mit Instanzfarbe ↔ Skelett). Das Ergebnis ist identisch.
(function stableShadowDepth() {
  const mk = () => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const inst = mk();
  const instColor = mk();
  const skinned = mk();
  // Sonderfälle (Alpha-Test, Verschiebung, Schnittebenen) behandelt three.js weiter selbst
  const plain = (m) => m && !Array.isArray(m) && !(m.alphaTest > 0) && !m.alphaMap && !m.displacementMap && !(m.clippingPlanes && m.clippingPlanes.length);
  const define = (proto, pick) => Object.defineProperty(proto, 'customDepthMaterial', {
    configurable: true,
    get() { return this._customDepth !== undefined ? this._customDepth : plain(this.material) ? pick(this) : undefined; },
    set(v) { this._customDepth = v; },
  });
  define(THREE.InstancedMesh.prototype, (o) => (o.instanceColor ? instColor : inst));
  define(THREE.SkinnedMesh.prototype, () => skinned);
})();

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, viewW() / viewH(), 0.1, 1200);

// ---------- Licht (Farben/Stärken setzt der Tag-Nacht-Zyklus) ----------
scene.fog = new THREE.FogExp2(0xbfd0de, 0.0032);
const hemi = new THREE.HemisphereLight(0xd6e6ff, 0x5c5446, 0.25);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff0d8, 5.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45;
sc.near = 1; sc.far = 250;
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// ---------- Spielobjekte ----------
const world = await buildWorld(scene, renderer, (t) => schritt(0.06 + t * 0.42));
world.rooms.sun = sun;
await loadStage(0.48, 'Figuren und Verkehr …');
const player = new Player();
// Die realistische Figur lädt nebenher; ohne Verbindung bleibt die einfache Figur
const dressed = player.dress(loadLook()).catch((e) => { console.info('Figur:', e.message); });
player.position.copy(world.spawn);
scene.add(player.object);

const controls = new Controls();
const tpCam = new ThirdPersonCamera(camera, world);
const npcs = new NpcManager(scene, world);
const fx = new Effects(scene, world, renderer, camera);
fx.warmUp();
const traffic = new Traffic(scene, world, fx);
traffic.sicht = world.sicht;
world.sicht.sonne = sun;
const carCtl = new CarController({ scene, world, player, traffic, npcs, tpCam, controls });
// Schneemobile und Pistenraupen im Skigebiet
const rides = new Rides({ scene, world, traffic, npcs });
const liftRider = new LiftRider({ world, scene });
carCtl.rides = rides;
carCtl.lifts = liftRider;
const radFahrt = new RadFahrt({ ...world.liveSpots.sights.radTeile(), haltung: liftRider }); // Riesenrad auf der Seebrücke
carCtl.rad = radFahrt;
const fernrohr = new Fernrohr({ plaetze: world.liveSpots.steg.fernrohre, tpCam, boote: world.liveSpots.sights.live.boats.filter((b) => b.kind === 'segel') }); // Fernrohre auf der Seebrücke
carCtl.fernrohr = fernrohr;
const drehkran = new Drehkran({ scene, world, ...world.liveSpots.drehkran, haltung: liftRider, tpCam }); // Türen und Fahrerstuhl am alten Drehkran
carCtl.drehkran = drehkran;
// Skifahren: eigene Physik (skiing.js), Steuerung mit LINKS/RECHTS-Buttons und Gesten (skicontrols.js)
const skiControls = new SkiControls({ controls, holdSteer: SKI.HOLD_STEER });
const skiing = new Skiing({ world, player, tpCam, traffic, input: skiControls });
carCtl.skiing = skiing;
carCtl.skiInput = (input, dt) => skiControls.read(input, dt);
skiing.listeners.push((ev) => {
  if (ev.type === 'takeoff' && (ev.kicker || ev.pop)) skiControls.hint('air');
});
// Flugzeuge am Flugplatz (fliegbar), Flug-Bedienung und -Kamera
const planes = new Planes({ scene, world, fx });
const planeCam = new PlaneCam(camera, world);
const flightUI = new FlightUI(controls);
carCtl.planes = planes;
carCtl.planeCam = planeCam;
carCtl.flight = flightUI;
flightUI.onGear = () => {
  const pl = carCtl.plane;
  if (!pl || pl.destroyed) return;
  if (pl.onGround) {
    survival.flash('Am Boden bleibt das Fahrwerk ausgefahren');
    return;
  }
  pl.gearDown = !pl.gearDown;
};
flightUI.onCam = () => {
  if (!carCtl.plane) return;
  planeCam.toggle();
  flightUI.setCockpit(planeCam.mode === 'cockpit');
  carCtl.plane.setInside(planeCam.mode === 'cockpit');
  player.object.visible = planeCam.mode !== 'cockpit';
};
const dayNight = new DayNight({ renderer, scene, sun, hemi, world, traffic });
const breakables = world.breakables;
breakables.fx = fx;
breakables.traffic = traffic;
breakables.auge = camera.position;
const bales = world.bales;
// auf Autos (Dach, Haube) und Heuballen stehen
const balesTop = { y: 0, car: null };
world.carSupport = (x, z, yMax) => {
  const c = traffic.carSupportAt(x, z, yMax);
  const b = bales.supportAt(x, z, yMax);
  if (b > -Infinity && (!c || b > c.y)) {
    balesTop.y = b;
    return balesTop;
  }
  return c;
};
bales.fx = fx;
bales.traffic = traffic;
npcs.fx = fx;

// ---------- Einstellungen & Pause ----------
settings.watch('npcDensity', (v) => npcs.setDensity(v / 100));
settings.watch('trafficDensity', (v) => traffic.setDensity(v / 100));
settings.watch('uiScale', (v) => controls.setScale(v / 100));
settings.watch('driveControls', (v) => document.body.classList.toggle('drive-sliders', v === 'sliders'));
settings.watch('pedalLayout', (v) => document.body.classList.toggle('pedals-swapped', v === 'gasRight'));
settings.watch('rideControls', (v) => {
  carCtl.rideScheme = v;
  document.body.classList.toggle('ride-joy', v === 'joystick');
});
settings.watch('dayCycle', (v) => { dayNight.running = v; });
settings.watch('steerLimit', (v) => { traffic.steerGripScale = 100 / Math.max(10, v); });
settings.watch('damageLevel', (v) => traffic.damage.setLevel(v));
settings.watch('swipeButtons', (v) => controls.setSwipe(v));
settings.watch('skiSens', (v) => { skiControls.sens = v / 100; });
// Grafik / Performance
const gfx = new Graphics({ renderer, scene, camera, sun, world, traffic, fx });
settings.watch('renderScale', (v) => gfx.setScale(v));
settings.watch('autoScale', (v) => gfx.setAuto(v !== false));
settings.watch('shadows', (v) => gfx.setShadows(v));
settings.watch('detail', (v) => gfx.setDetail(v));
settings.watch('effects', (v) => gfx.setEffects(v));
settings.watch('nachtlicht', (v) => gfx.setNachtlicht(v));
settings.watch('wasser', (v) => world.wasser.setStufe(v));
// zusätzliche Ultra-Lichter der Autos, je Effekt abschaltbar
world.nachtlicht.extra = {};
for (const [id, k] of [['lichtBrems', 'brems'], ['lichtWeit', 'weit'], ['lichtGlanz', 'glanz'], ['lichtStrahl', 'strahl']]) settings.watch(id, (v) => { world.nachtlicht.extra[k] = v !== false; });
const autoLicht = new AutoLicht({ scene, traffic, nachtlicht: world.nachtlicht });
settings.watch('groundCover', (v) => gfx.setGroundCover(v));
settings.watch('verdeckt', (v) => { world.sicht.an = v === 'on'; world.instPools.force = true; });
settings.watch('frameCap', (v) => gfx.setFrameCap(v === '30' ? 30 : v === '60' ? 60 : 0));
{
  // Voreinstellungen: setzen mehrere Regler; markiert ist die, die gerade genau passt
  const def = SETTINGS.find((d) => d.id === 'gfxPreset');
  def.apply = (name) => { for (const [k, v] of Object.entries(PRESETS[name] || {})) settings.set(k, v); };
  def.current = () => Object.keys(PRESETS).find((n) => Object.entries(PRESETS[n]).every(([k, v]) => settings.get(k) === v)) || 'custom';
  def.status = () => (def.current() === 'custom' ? 'Eigene' : '');
  // Kantenglättung wirkt erst nach dem Neuladen
  const aaOn = settings.get('antialias') !== false;
  SETTINGS.find((d) => d.id === 'antialias').pending = (v) => ((v !== false) !== aaOn ? '→ Wird nach „Spiel neu starten“ wirksam' : '');
  // Ultra-Schatten nur, wenn die Grafikkarte so große Texturen kann
  SETTINGS.find((d) => d.id === 'shadows').unavailable = (v) => (gfx.canShadow(v) ? '' : `Dieses Gerät kann keine Schattenkarte mit ${SHADOW_LEVELS[v].size} Pixeln`);
  // Auflösung über 100 % nur, wo das Display es hergibt
  SETTINGS.find((d) => d.id === 'renderScale').max = gfx.maxScale;
  // Info zur Auflösung: wie viele Bildpunkte gerade berechnet werden
  SETTINGS.find((d) => d.id === 'renderScale').perfNow = (v) => {
    const [w, h] = gfx.pixelsAt(v);
    const [w0, h0] = gfx.pixelsAt(100);
    const pct = Math.round((w * h * 100) / (w0 * h0));
    return (pct === 100 ? `Jetzt ${w} × ${h} Bildpunkte (Standard)` : `Jetzt ${w} × ${h} Bildpunkte = ${pct} % der Pixel von 100 %`) + (gfx.autoPct < 100 ? `, hier gerade automatisch ${gfx.autoPct} %` : '');
  };
  SETTINGS.find((d) => d.id === 'trafficDensity').perfNow = (v) => `Jetzt bis zu ${Math.round((v / 100) * MAX_TRAFFIC)} fahrende Autos`;
  SETTINGS.find((d) => d.id === 'npcDensity').perfNow = (v) => `Jetzt bis zu ${Math.round((v / 100) * MAX_NPCS)} Passanten`;
}
// Motorsound (startet auf iPhone/iPad erst mit dem ersten Tippen)
const engineAudio = new EngineAudio();
carCtl.audio = engineAudio;
// Skifahren: Spuren, Schneestaub, Wind/Kratzen/Landung (gleiche Lautstärke wie der Motor)
const skiFx = new SkiFx({ scene, world, fx, audio: engineAudio, skiing });
// Tricks: Namen, Punkte im Funpark, Runde und Rekord
const skiScore = new SkiScore({ skiing });

// Ski-Sturz: Figur fliegt als Ragdoll weiter (Ski ab), nach ~2 s steht sie an einer freien Stelle
// wieder auf den Ski, Blick talwärts. Schaden nur bei harten Stürzen.
let skiResume = null;
skiing.onCrash = (ev) => {
  const K = skiing.skier;
  const v = K.crashed?.vel || K.vel;
  const model = skiing.model;
  carCtl.exitSki();
  const sp = Math.hypot(v.x, v.z);
  const spin = (Math.random() < 0.5 ? -1 : 1) * (2 + Math.min(4, sp * 0.3));
  if (ev.cause === 'wall') survival.throwPlayer(v.x * 0.25, 1.2, v.z * 0.25, spin, 1.0);
  else survival.throwPlayer(v.x * 0.75, Math.max(1, v.y * 0.3 + 1.6), v.z * 0.75, spin, 0.9);
  if (ev.hurt > 0.5) survival.hurt(ev.hurt, 'fall', `Skisturz mit ${Math.round(ev.v * ANZEIGE)} km/h`);
  skiResume = { model, t: 2.0, yaw: Math.atan2(v.x, v.z) };
  document.body.classList.add('ski-down'); // (kein Joystick / Fuß-Hinweis für die zwei Sekunden)
};
function skiSpot(x, z, y) {
  for (let r = 0; r <= 9; r += 1.5) {
    const n = r === 0 ? 1 : 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const pz = z + Math.sin(a) * r;
      const gy = survival.freeAt(px, pz, y);
      if (gy !== null && !(world.supportAt && world.supportAt(px, pz, gy + 2, 0.3) > gy + 0.2)) return { x: px, z: pz, y: gy };
    }
  }
  return { x, z, y };
}
function updateSkiResume(dt) {
  if (!skiResume) return;
  skiResume.t -= dt;
  if (survival.dead || carCtl.state !== 'foot') { skiResume = null; document.body.classList.remove('ski-down'); return; }
  if (skiResume.t > 0) return;
  // nicht ewig den Hang hinunterrutschen: nach ~2 s geht es dort weiter, wo der Körper liegt
  const rd = player.object.userData.rd;
  if (rd) {
    if (rd.phase === 'fly' && skiResume.t > -1.5) return; // fliegt noch: kurz warten
    player.position.set(rd.c.x, rd.c.y, rd.c.z);
    Rag.clear(player.object, player.rig);
  }
  const p = player.position;
  const at = skiSpot(p.x, p.z, p.y);
  p.set(at.x, at.y, at.z);
  // talwärts (auf flachem Boden: in die alte Fahrtrichtung)
  const g = skiing.skier.ground.sample(at.x, at.z, at.y, skiing.skier.gs);
  player.heading = Math.hypot(g.n.x, g.n.z) > 0.03 ? Math.atan2(g.n.x, g.n.z) : skiResume.yaw;
  const model = skiResume.model;
  skiResume = null;
  document.body.classList.remove('ski-down');
  carCtl.enterSki(model);
}
settings.watch('volume', (v) => engineAudio.setVolume(v / 100));
settings.watch('silentSound', (v) => engineAudio.setSilentOk(v));
const survival = new Survival({ player, traffic, npcs, carCtl, world, fx, tpCam, settings, breakables });
// Spawnpunkt (auf der großen Karte festlegen; ohne eigenen: Skidorf) – dort beginnt das Spiel
const spawnPoint = new SpawnPoint();
survival.spawnPoint = spawnPoint;
survival.placeAtSpawn();
// Aktionspunkte: Essen und Trinken [Meldung, wenn das Leben schon voll ist; sonst]
const SNACKS = {
  eat: ['🍔 Lecker!', '🍔 Satt'],
  coffee: ['☕ Frisch gebrüht!', '☕ Gestärkt'],
  hut: ['🍲 Kaiserschmarrn – köstlich!', '🍲 Aufgewärmt'],
  fischbrot: ['🐟 Fischbrötchen – herrlich frisch!', '🐟 Gestärkt'],
  zucker: ['🍭 Zuckerwatte – klebt überall!', '🍭 Süß gestärkt'],
  eis: ['🍦 Zwei Kugeln, bitte sehr!', '🍦 Erfrischt'],
  popcorn: ['🍿 Popcorn – noch warm!', '🍿 Gestärkt'],
  limo: ['🍋 Limonade – eiskalt!', '🍋 Erfrischt'],
  kuchen: ['🍰 Möwentorte – himmlisch!', '🍰 Gestärkt'],
};
const SPEISE = { eat: 'burger', coffee: 'kaffee', fischbrot: 'fischbrot' }; // sonst wie die id (speisen.js)
const essen = new Essen({ player, scene, warm: (m) => world.rooms.warm(m) });
carCtl.onInteract = (id, it) => {
  if (id.startsWith('fernrohr:')) return carCtl.enterFernrohr(+id.slice(9));
  if (id.startsWith('kran:tuer:')) return drehkran.schalte(id);
  if (id === 'kran:stuhl') return carCtl.enterKran();
  if (essen.active && (SNACKS[id] || id === 'home:coffee' || id === 'home:fridge')) return; // erst aufessen
  if (id === 'coffee' || id === 'home:coffee') stats.count('coffee');
  if (id === 'home:sleep') stats.count('sleeps');
  if (id === 'home:enter' || id === 'home:exit' || id === 'tief:aufzug') return tiefgarage.aufzug({ 'home:enter': 'strasse', 'home:exit': 'wohnung' }[id] || 'garage');
  if (id === 'tief:tafel') return tiefgarage.einteilen();
  if (id.startsWith('home:')) return apartment.action(id);
  if (id.startsWith('fest:')) return festive.action(id);
  if (SNACKS[id]) {
    essen.start(SPEISE[id] || id, { zu: it?.zu, satt: () => { // nach dem ersten Bissen
      const satt = survival.hp >= 100;
      survival.hp = 100;
      survival.sinceHurt = 999;
      survival.flash(satt ? SNACKS[id][0] : `${SNACKS[id][1]} – Leben voll`);
    } });
  } else if (id === 'dealer') {
    garageMenu.open('dealer', 'dealer'); // Autohaus am Flugplatz: Auto steht danach vor der Tür
  } else if (id.startsWith('gunshop:')) {
    gunMenu.open(id.slice(8)); // Waffenladen: Kaufmenü an der Theke
  } else if (id === 'skishop') {
    skiMenu.open(); // Sporthaus Firngrat: Ski kaufen an der Kasse
  }
};
// Eigene Wohnung im Hochhaus (Schwarzblende, eigener Raum über der Karte) und Outfits
const fader = new Fader();
const outfits = new Outfits(player);
const apartment = new Apartment({ renderer, scene, camera, world, player, tpCam, dayNight, traffic, sun, hemi, survival, fader, haltung: carCtl.lifts });
const ambience = new Ambience({ audio: engineAudio, world, traffic, dayNight, player, camera, carCtl });
radFahrt.hint = (t) => survival.flash(t, 3.2);
const liftKlang = new LiftKlang({ ambience, world, rider: liftRider });
drehkran.player = player; radFahrt.sound = drehkran.sound = essen.sound = (name) => ambience.event(name);
const boarding = new Boarding({ carCtl, player, world, planes, tpCam, camera, fader, sound: (name) => ambience.event(name) });
carCtl.boarding = boarding;
breakables.onKlang = (art, x, y, z, v) => ambience.laut(art, x, y, z, 120, v);
// die ersten drei Male vor einem höheren Hindernis: Tipp zum Hochklettern
{
  let n = 0;
  try { n = +localStorage.getItem('opencity.klettertipp') || 0; } catch { /* kein Speicher */ }
  const fertig = () => { player.onKante = null; };
  if (n < 3) player.onKante = () => {
    survival.flash('Nochmal springen = hochklettern', 2.2);
    try { localStorage.setItem('opencity.klettertipp', ++n); } catch { n++; }
    if (n >= 3) fertig();
  };
}
player.onGriff = (K) => { if (K.zaun) ambience.laut('rasseln', K.x, K.y, K.z, 40, 0.5); };
settings.watch('ambience', (v) => ambience.setVolume(v / 100));
apartment.onSound = (name) => ambience.event(name);
apartment.essen = essen;
if (apartment.teleskop) fernrohr.plaetze.push(apartment.teleskop); // Teleskop am Fenster
fernrohr.onEnde = (F) => { if (F.auge) apartment.zurueck(); };
apartment.onTon = (m, v) => ambience.klavier(m, v);
apartment.onSitz = (k) => carCtl.enterSitz(apartment.wohnen, k);
apartment.onScope = () => carCtl.enterFernrohr(fernrohr.plaetze.length - 1);
// Wind, Vögel, Fahnen, Kaminrauch, Atemwolken
const nature = new Nature({ scene, world, fx, player, npcs, traffic, carCtl, dayNight, camera, renderer });
nature.onFlutter = (x, z) => ambience.flutter(x, z);
// Tagesablauf: Verkehr nach Uhrzeit, Liftbetrieb, Pistenraupen nachts, Linienflugzeug, kleine Straßenszenen
const dots = new Dots(scene);
const daily = new Daily({ scene, world, dayNight, traffic, npcs, rides, ambience, carCtl, player, camera, dots, survival });
const airTraffic = new AirTraffic({ scene, world, planes, carCtl, player, camera, dayNight, dots, ambience });
const scenes = new Scenes({ scene, renderer, world, traffic, npcs, player, camera, dayNight, dots, fx, carCtl });
// Hafen: Verkäufer, Arbeiter, Besatzung, Angler, Stapler, Möwen, Hafenlichter
const hafenLeben = new HafenLeben({ scene, renderer, world, npcs, player, camera, dayNight, dots, ambience, fx, carCtl, traffic });
// Seebrücke: Buden, Café, Riesenrad, Angler, Spaziergänger, Drehorgel, Möwen
const stegLeben = new StegLeben({ scene, renderer, world, npcs, player, camera, dayNight, dots, ambience, fx, carCtl, traffic, rad: world.liveSpots.sights.radTeile().rad });
const liftLeben = new LiftLeben({ scene, renderer, world, npcs, player, camera, dayNight, dots, ambience, fx, carCtl, traffic });
// Wetter: ein Teilchenfeld für Regen und Schnee, dazu Himmel, Dunst, nasse Straßen, Blitze
const weather = new Weather({ scene, world, camera, dayNight, player, nature, ambience, traffic, npcs, carCtl, fx });
world.wasser.himmel = dayNight.sky; world.wasser.quelle = () => ({ wind: weather.now.wind, tag: dayNight, ort: player.position });
{
  let first = true;
  settings.watch('weather', (v) => { weather.setMode(v, first); first = false; });
  const quality = () => weather.setQuality(settings.get('effects'), settings.get('detail'));
  settings.watch('effects', quality);
  settings.watch('detail', quality);
  SETTINGS.find((d) => d.id === 'weather').status = () => (settings.get('weather') === 'off' ? '' : weather.label(weather.mix > 0.5 ? 'ski' : 'city'));
}
apartment.weather = () => weather.codes();
apartment.onOutfit = () => outfits.next().then((t) => t && survival.flash(`Outfit: ${t}`)).catch(() => survival.flash('Outfit lädt nicht – keine Verbindung'));
// Eigene Fahrzeuge, Geld, Händler
const garage = new Garage({ traffic, world, player, carCtl, npcs, survival, audio: engineAudio });
// Waffen: Inventar (gespeichert) und Treffer-System – Passanten, Autos und Spieler sind Trefferziele
const arsenal = new Arsenal();
const combat = new Combat({ world, fx });
npcs.setCombat(combat);
combat.add(traffic.shotTarget());
const playerTarget = combat.add(survival.shotTarget());
// Straftaten mitzählen (Grundlage für ein späteres Fahndungslevel)
npcs.onShot = (npc, info, killed) => {
  if (info.source === playerTarget) combat.heat.report(killed ? 'kill' : 'hurt', npc.obj.position.x, npc.obj.position.z);
};
traffic.onShotCar = (c, info) => {
  if (info.source === playerTarget) combat.heat.report('car', c.x, c.z);
};
// Schießen: Waffe in der Hand, Zielen, Feuern, Nachladen, Waffenrad, Munitionsanzeige
const guns = new Guns({ scene, camera, player, tpCam, controls, carCtl, survival, arsenal, combat, npcs, fx });
essen.guns = guns;
guns.playerTarget = playerTarget;
guns.isPaused = () => paused;
settings.watch('aimAssist', (v) => { guns.assist = v; });
// Minimap oben links (Form und Größe in den Einstellungen)
const minimap = new Minimap({ world, player, carCtl, garage, camera });
minimap.spawnPoint = spawnPoint;
// Navi: Ziel auf der großen Karte antippen, Route auf Minimap und Karte, Entfernung im HUD
const navi = new Navi(world);
minimap.navi = navi;
const naviEl = document.getElementById('bar-navi');
const naviText = naviEl.querySelector('.navi-text');
let naviShown = '';
navi.onArrive = (name) => survival.flash(`✓ Ziel erreicht${name && name !== 'Wegpunkt' ? `: ${name}` : ''}`);
function updateNaviHud() {
  const T = navi.target;
  const txt = T ? fmtDist(navi.remaining) : '';
  if (txt === naviShown) return;
  naviShown = txt;
  naviText.textContent = txt;
  naviEl.classList.toggle('hidden', !T);
}
settings.watch('minimap', (v) => minimap.setShape(v));
settings.watch('minimapSize', (v) => minimap.setSize(v));
// FPS-Anzeige neben der Uhr
const fpsMeter = new FpsMeter();
fpsMeter.info = () => (gfx.autoPct < 100 ? ` · Auflösung ${gfx.autoPct} %` : '');
settings.watch('fpsCounter', (v) => fpsMeter.setMode(v));
// Ruckel-Protokoll (Menü → Grafik), aus, bis man es startet
const protokoll = new Protokoll({
  renderer,
  ctx: {
    pos: () => player.position,
    lage() {
      const p = player.position;
      const st = carCtl.state;
      const v = st === 'drive' ? carCtl.car?.speed : st === 'ride' ? carCtl.ride?.speed : st === 'fly' ? carCtl.plane?.speed : 0;
      const art = { foot: player.swimming ? 'schwimmt' : 'zu Fuß', drive: `Auto (${traffic.types[carCtl.car?.type]?.name || '?'})`, ride: 'Schneefahrzeug', fly: 'Flugzeug', ski: 'Ski', lift: 'Lift/Mitfahrt' }[st] || st;
      return {
        ort: world.rooms.inside?.name || stats.place().name || '–', x: Math.round(p.x), z: Math.round(p.z),
        blick: ['S', 'SO', 'O', 'NO', 'N', 'NW', 'W', 'SW'][Math.round(((tpCam.yaw + Math.PI) / (Math.PI / 4)) % 8 + 8) % 8],
        art, tempo: Math.round(Math.abs(v || 0) * 2.7) || 0, uhr: dayNight.clock, wetter: weather.icon || 'trocken',
        blende: fader.active, stufe: gfx.autoPct,
      };
    },
  },
  ziel: () => (settings.get('frameCap') === '30' ? 30 : 60),
  kopfzeilen: () => [
    `Version ${VERSION}`,
    `Gerät: ${navigator.userAgent}`,
    `Bildschirm ${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio}`,
  ],
  einst: () => ['renderScale', 'frameCap', 'autoScale', 'antialias', 'shadows', 'detail', 'groundCover', 'effects', 'viewDistance', 'nachtlicht', 'lichtBrems', 'lichtWeit', 'lichtGlanz', 'lichtStrahl', 'wasser', 'verdeckt', 'trafficDensity', 'npcDensity'].map((k) => `${k}=${settings.get(k)}`).join(', '),
});
// Testmodus: Feld am Rand für Messfahrten und „Stelle testen“ (messfahrt.js)
const messfahrt = new Messfahrt({
  protokoll, settings, renderer, tpCam, dayNight,
  lage: () => protokoll.ctx.lage(),
  pos: () => player.position,
  // '' = Test kann starten bzw. weiterlaufen
  bereit(laeuft) {
    const st = carCtl.state;
    if (survival.dead || survival.ragdolled) return 'Das geht erst wieder, wenn du stehst.';
    if (st !== 'foot' && st !== 'drive' && st !== 'ride') return 'Stellentest nur zu Fuß oder im stehenden Fahrzeug.';
    const v = st === 'drive' ? carCtl.car?.speed : st === 'ride' ? carCtl.ride?.speed : 0;
    if (!laeuft && Math.abs(v || 0) > 1) return 'Bitte zuerst anhalten.';
    return '';
  },
});
{ const r = fpsMeter.reset.bind(fpsMeter); fpsMeter.reset = () => { r(); protokoll.reset(); }; }
// Erkundung (für die große Karte; bleibt beim Neuladen erhalten)
const explore = new Exploration();
// Statistik und Erfolge, Handy-Nachrichten (phone.js kommt nach den Menüs), Schmuck und Feuerwerk nach Datum
const stats = new Stats({ world, player, carCtl, garage, skiing, skiScore, explore, weather, dayNight, survival });
const messages = new Messages({ stats, weather, dayNight, garage, skiScore, player, world });
apartment.news = () => messages.news();
{
  const spot = (type, name) => { const b = minimap.blips.find((q) => q.type === type); return b ? { x: b.x, z: b.z, name: name || b.name } : null; };
  SPOTS.home = spot('home', 'Deine Wohnung');
  SPOTS.diner = spot('food', 'Diner');
  SPOTS.workshop = spot('repair', 'Werkstatt');
  const v = world.ski?.view;
  if (v) SPOTS.viewpoint = { x: v.cx, z: v.cz, name: 'Aussichtspunkt' };
}
player.onSplash = carCtl.onSplash = (x, y, z, k) => { fx.splash(x, y, z, k); world.wasser.stoss(x, z, 0.5 + 0.5 * k, 0.12 + 0.08 * k, Math.min(1, 0.6 + k * 0.3)); };
player.onStroke = (x, y, z, k, vx, vz) => { fx.stroke(x, y, z, k, vx, vz); world.wasser.stoss(x, z, 0.4, 0.05 + 0.05 * k, 0.45 + 0.3 * k); };
player.onGlide = (x, z, v) => world.wasser.stoss(x, z, 0.5, 0.006 + 0.012 * v, 0.1 * v);
carCtl.onDrown = () => survival.flash('🌊 Dein Auto ist abgesoffen – ab ans Ufer oder zur nächsten Leiter!', 4);
traffic.damage.onExplode = (c) => {
  const p = player.position;
  if (c !== carCtl.car && c !== stats.car && Math.hypot(c.x - p.x, c.z - p.z) > 40) return;
  stats.count('wrecks');
  stats.emit('wreck', { at: stats.place(c.x, c.z) });
};
survival.onDie = (cause) => { stats.count('deaths'); if (cause !== 'plane') stats.emit('death', { cause }); };
garage.onSale = (value) => stats.emit('sale', { value, text: formatMoney(value) });
guns.onShots = () => messages.shot();
const festive = new Festive({
  scene, renderer, world, player, camera, dayNight, ambience, survival, stats, messages, weather,
  heal(text, cost) {
    if (!garage.spend(cost)) { survival.flash('Dafür reicht das Kleingeld nicht'); return; }
    survival.hp = Math.min(100, survival.hp + 60);
    survival.sinceHurt = 999;
    survival.flash(text);
  },
});
settings.watch('festive', (v) => festive.setMode(v));
// Sichtweite: Kamera-Fernebene, Nebel, Himmelskugel und Detailstufen des Umlands
settings.watch('viewDistance', (v) => {
  world.setViewDistance(v);
  camera.far = v + FERN;
  camera.updateProjectionMatrix();
  dayNight.setViewDistance(v, camera.far);
});
settings.watch('timeOfDay', (v) => dayNight.setHour(TIMES[v] ?? TIMES.evening));
// Menü markiert die Tageszeit, in der man sich gerade befindet, und zeigt die Uhrzeit
const todDef = SETTINGS.find((d) => d.id === 'timeOfDay');
todDef.current = () => {
  const h = dayNight.hour;
  return h >= 5 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'noon' : h >= 17 && h < 21 ? 'evening' : 'night';
};
todDef.status = () => dayNight.clock;

// Als PWA gibt es keinen Neu-laden-Knopf vom Browser
document.getElementById('btn-pagereload').addEventListener('click', () => location.reload());

let paused = false;
// Große Karte: Minimap antippen oder Taste M (pausiert das Spiel)
const bigMap = new BigMap({
  minimap, explore, player, carCtl, garage, navi, spawnPoint, survival,
  onOpen() {
    paused = true;
    engineAudio.setPaused(true);
    controls.reset();
    document.getElementById('hint').classList.add('hidden');
  },
  onClose() {
    if (menu.isOpen || garageMenu.isOpen || shopOpen()) return;
    paused = false;
    engineAudio.setPaused(false);
    clock.getDelta();
    fpsMeter.reset();
  },
});
const canOpenMap = () => overlay.classList.contains('hidden') && !survival.dead && !menu.isOpen && !garageMenu.isOpen && !shopOpen() && !phone.isOpen && !photo.isOpen;
{
  // Antippen der Minimap (Tippen, nicht Wischen)
  const mmEl = document.getElementById('minimap');
  let down = null;
  mmEl.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
  mmEl.addEventListener('pointerup', (e) => {
    const d = down;
    down = null;
    if (!d || d.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 14 || performance.now() - d.t > 600) return;
    if (canOpenMap()) bigMap.open();
  });
  mmEl.addEventListener('pointercancel', () => { down = null; });
}
const menu = new Menu(settings, {
  protokoll,
  onOpen() {
    paused = true;
    engineAudio.setPaused(true);
    controls.reset();
    document.getElementById('hint').classList.add('hidden');
  },
  onClose() {
    if (bigMap.isOpen || shopOpen() || phone.isOpen || photo.isOpen) return; // die große Karte bzw. ein Laden bleibt offen und pausiert weiter
    paused = false;
    engineAudio.setPaused(false);
    clock.getDelta(); // Pausenzeit nicht als Zeitsprung werten
    fpsMeter.reset(); // Pause nicht als langsames Bild zählen
  },
});
// Fahrzeug-Menü (pausiert ebenfalls)
const thumbs = new CarThumbs(renderer, traffic, () => drawScene());
const garageMenu = new GarageMenu({
  garage, thumbs, traffic, carCtl, survival, camera,
  onOpen() {
    paused = true;
    engineAudio.setPaused(true);
    controls.reset();
    document.getElementById('hint').classList.add('hidden');
  },
  onClose() {
    if (menu.isOpen || bigMap.isOpen) return;
    paused = false;
    engineAudio.setPaused(false);
    clock.getDelta();
    fpsMeter.reset();
  },
});
// Werkstätten: Rolltor, automatisches Ein-/Ausfahren, Menü (Reparatur, Upgrades, Verkauf) – das Spiel läuft weiter
// (die Hallen selbst sind eigene Räume über der Karte: halls.js – mit demselben Bausatz wie die Wohnung)
const halls = new Halls({
  renderer, scene, camera, world, traffic, dayNight, fx, sun, hemi, kit: apartment.K, lamps: apartment.lamps,
  audio: engineAudio, voiceVolume: () => settings.get('ambience') / 100, onSound: (name) => ambience.event(name),
});
// Tiefgarage unter der Wohnung: Einfahrt mit Rolltor, sechs Stellplätze, Aufzug
const tiefgarage = new Tiefgarage({
  renderer, scene, camera, world, traffic, garage, carCtl, player, survival, fader, tpCam, dayNight, sun, hemi,
  kit: apartment.K, lamps: apartment.lamps, apartment, onSound: (name) => ambience.event(name),
});
const shop = new Workshops({ scene, camera, world, traffic, carCtl, controls, survival, garage, tpCam, halls, fader });
shop.onSound = (name) => ambience.event(name);
const tuningMenu = new TuningMenu({ garage, traffic, shop, carCtl, survival });
// Waffenladen: Kaufmenü (pausiert ebenfalls)
const gunMenu = new GunShopMenu({
  garage, arsenal, survival,
  onOpen() {
    paused = true;
    engineAudio.setPaused(true);
    controls.reset();
    document.getElementById('hint').classList.add('hidden');
  },
  onClose() {
    if (menu.isOpen || bigMap.isOpen) return;
    paused = false;
    engineAudio.setPaused(false);
    clock.getDelta();
    fpsMeter.reset();
  },
});
// Sporthaus Firngrat: Ski kaufen (pausiert ebenfalls), Besitz gespeichert
const skiLocker = new SkiLocker();
const skiMenu = new SkiShopMenu({
  garage, locker: skiLocker,
  onOpen() {
    paused = true;
    engineAudio.setPaused(true);
    controls.reset();
    document.getElementById('hint').classList.add('hidden');
  },
  onClose() {
    if (menu.isOpen || bigMap.isOpen) return;
    paused = false;
    engineAudio.setPaused(false);
    clock.getDelta();
    fpsMeter.reset();
  },
});
function shopOpen() {
  return gunMenu.isOpen || skiMenu.isOpen;
}
// Punktgrößen von Lichtern hängen an der Bildhöhe (Fotos werden größer gezeichnet als das Spiel)
const preparePoints = () => {
  const h = renderer.domElement.height;
  dots.update(h, dayNight.lightDist);
  festive.prepare(h, dayNight.lightDist);
};
// Handy und Fotomodus (pausieren ebenfalls)
const pauseGame = () => {
  paused = true;
  engineAudio.setPaused(true);
  controls.reset();
  document.getElementById('hint').classList.add('hidden');
};
const resumeGame = () => {
  if (menu.isOpen || bigMap.isOpen) return;
  paused = false;
  engineAudio.setPaused(false);
  clock.getDelta();
  fpsMeter.reset();
};
const canUsePhone = () => canOpenMap() && !fader.active && !document.body.classList.contains('in-shop');
const photo = new PhotoMode({
  renderer, camera, world, player, carCtl, dayNight, weather, gfx, stats, survival,
  prepare: preparePoints, draw: () => drawScene(), canOpen: canUsePhone, onOpen: pauseGame, onClose: resumeGame,
  sound: (name) => phone.sound.play(name),
});
const studio = new CharStudio({ renderer, pmrem: dayNight.pmrem, player, draw: () => drawScene() }); // Handy-App „Charakter“
const phone = new Phone({
  messages, stats, weather, dayNight, navi, photo, garage, player, settings, ambience, studio,
  canOpen: canUsePhone, onOpen: pauseGame, onClose: resumeGame,
  openMap: () => bigMap.open(), openCars: () => garageMenu.open(),
});
apartment.onPc = () => phone.open('home', null, true); // Computer am Schreibtisch
photo.onPhoto = (p) => { phone.addPhoto(p); if (apartment.inside) apartment.hang(); };
apartment.photos = () => phone.photos; // die neuesten drei hängen in der Wohnung
stats.on((ev) => { if (ev.type === 'award') { phone.award(ev.award); player.happy(6); } });
// Im Skigebiet sind die gekauften Ski immer dabei: im Waffenrad wählen = anschnallen (auf Schnee, draußen)
const skiArea = { x: NaN, z: NaN, on: false };
function inSkiArea() {
  const p = player.position;
  if (!(Math.abs(p.x - skiArea.x) + Math.abs(p.z - skiArea.z) <= 2)) {
    skiArea.x = p.x;
    skiArea.z = p.z;
    skiArea.on = p.x < -1650 && world.snowAt(p.x, p.z).snow > 0.15;
  }
  return skiArea.on;
}
function strapOn(model) {
  if (carCtl.state !== 'foot' || survival.dead || survival.ragdolled) return;
  const p = player.position;
  if (world.interiorAt?.(p.x, p.z, p.y + 0.5)) return survival.flash('Ski draußen auf dem Schnee anschnallen');
  if (world.snowAt(p.x, p.z).snow < 0.3) return survival.flash('Hier liegt zu wenig Schnee zum Anschnallen');
  if (!player.onGround) return;
  skiLocker.select(model.id);
  carCtl.enterSki(model);
}
guns.skiWheel = { list: () => (skiLocker.data.owned.length && inSkiArea() ? skiLocker.list : []), pick: strapOn, icon: (m) => skiIcon(m) };
// Lifte: zu Fuß eingestiegen zeigen Sessel und Schlepplift die eigenen Ski an den Füßen
carCtl.skiCarry = () => (inSkiArea() ? skiLocker.active : null);
liftRider.gear = skiing.gear;
// App im Hintergrund -> automatisch pausieren
document.addEventListener('visibilitychange', () => {
  const started = overlay.classList.contains('hidden');
  if (document.hidden && started && !garageMenu.isOpen && !bigMap.isOpen && !shopOpen() && !phone.isOpen && !photo.isOpen) menu.open();
});
// Grafik-Neustart: iOS wirft den Grafikspeicher manchmal weg (App-Wechsel, wenig Speicher). three.js lädt
// danach fast alles selbst neu; die gemalten Fassaden und das Umgebungslicht müssen neu entstehen.
canvas.addEventListener('webglcontextrestored', () => {
  sparsam(renderer);
  world.cityGuard.repaint();
  dayNight.updateEnv();
  studio.lost();
  kartePruefen();
  setTimeout(drawScene, 50); // auch im Pausenmenü soll dahinter wieder ein Bild stehen
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => { world.cityGuard.check(); kartePruefen(); }, 700); });
/** Karten: vom System verworfene Bilder neu malen (sonst schwarze Flächen) */
function kartePruefen() {
  if (bigMap.isOpen) bigMap.pruefen(); // prüft auch die kleine Karte
  else minimap.pruefen();
}
window.addEventListener('keydown', (e) => {
  if (bigMap.isOpen && !menu.isOpen) {
    if (e.code === 'Escape' || e.code === 'KeyM') { if (!e.repeat) bigMap.close(); }
    else bigMap.key(e.code);
    return;
  }
  if (e.repeat) return;
  if (phone.isOpen && !menu.isOpen) { phone.key(e.code); return; }
  if (garageMenu.isOpen) {
    if (e.code === 'Escape' || e.code === 'KeyV') garageMenu.close();
    return;
  }
  if (gunMenu.isOpen) {
    if (e.code === 'Escape' || e.code === 'KeyE') gunMenu.close();
    return;
  }
  if (skiMenu.isOpen) {
    if (e.code === 'Escape' || e.code === 'KeyE') skiMenu.close();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') (menu.isOpen ? menu.close() : menu.open());
  else if (e.code === 'KeyV' && !menu.isOpen && overlay.classList.contains('hidden') && !survival.dead) garageMenu.open();
  else if (e.code === 'KeyM' && canOpenMap()) bigMap.open();
  else if (e.code === 'KeyH') phone.open();
  else if (e.code === 'KeyO') photo.open();
});

// ---------- Resize ----------
let baseFov = 62;
let fovKick = 0; // Launch Control: Sichtfeld weitet sich kurz beim Start
function onResize() {
  measureViewport(); // iOS-App: Seite so hoch wie der Bildschirm, damit iOS das Fenster vergrößert (viewport.js)
  const w = viewW();
  const h = viewH();
  gfx.resize();
  camera.aspect = w / h;
  // im Hochformat etwas weiteres Sichtfeld
  baseFov = w < h ? 78 : 62;
  camera.fov = baseFov + fovKick;
  camera.updateProjectionMatrix();
  minimap.layout();
  const vi = document.getElementById('view-info');
  if (vi) vi.textContent = viewInfo(); // nur in der iOS-App: Bildfläche gegen Bildschirm
}
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);
// iOS meldet die neue Größe nach dem Drehen manchmal erst verspätet
window.addEventListener('orientationchange', () => setTimeout(onResize, 350));
onResize();
// iOS-App: das Fenster wird ca. 0,5–1 s nach dem Start größer – falls das resize-Ereignis ausbleibt
setTimeout(onResize, 1200);
setTimeout(onResize, 3000);

// ---------- Start (Tippen auf den Ladebildschirm, sobald alles bereit ist) ----------
const hint = document.getElementById('hint');
async function startGame() {
  overlay.classList.add('hidden');
  setTimeout(() => overlay.classList.add('gone'), 700); // Bilder-Animation danach ganz abschalten
  setTimeout(() => hint.classList.add('hidden'), 6000);
  const el = document.documentElement;
  try {
    if (el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation?.lock?.('landscape');
  } catch {
    // iOS Safari & Desktop unterstützen das teilweise nicht – egal
  }
}

// ---------- Game Loop ----------
const clock = new THREE.Clock();
const clockEl = document.getElementById('clock');
let lastClock = '';
let lastWx = '';

let camFollow = 0; // 0..1, wie stark die Kamera im Auto mitschwenkt
const rideFocus = new THREE.Vector3();

/**
 * Schneewälle (Dorfstraße): das gefahrene Fahrzeug schiebt den Schnee beiseite, statt darin zu
 * verschwinden. Weggeschobener Schnee bremst etwas und stiebt zur Seite.
 */
function plowBanks() {
  const banks = world.ski?.banks;
  if (!banks) return;
  let v = null;
  let hl = 0;
  let hw = 0;
  let y = 0;
  if (carCtl.driving && carCtl.car) {
    v = carCtl.car;
    const t = traffic.types[v.type];
    hl = t.length / 2;
    hw = t.width / 2;
    y = (v.y || 0) + 0.12;
  } else if (carCtl.ride) {
    v = carCtl.ride;
    ({ hl, hw } = v.dims);
    y = v.y + 0.05;
  }
  if (!v) return;
  const ux = Math.sin(v.heading);
  const uz = Math.cos(v.heading);
  const moved = banks.plow(v.x, v.z, ux, uz, hl, hw, y);
  if (moved <= 0) return;
  const sp = Math.abs(v.speed);
  // ein Wall bremst ein Auto spürbar, eine Pistenraupe kaum
  const k = carCtl.ride?.kind === 'groomer' ? 0.01 : 0.05;
  v.speed *= Math.max(0.6, 1 - moved * k);
  // Schnee fliegt vom Fahrzeug weg zur Seite und etwas nach vorne
  let ox = banks.hitX - v.x;
  let oz = banks.hitZ - v.z;
  const along = ox * ux + oz * uz;
  ox -= ux * along;
  oz -= uz * along;
  const ol = Math.hypot(ox, oz) || 1;
  const push = 1.2 + sp * 0.35;
  fx.snowSpray(banks.hitX, banks.hitY, banks.hitZ, (ox / ol) * push + ux * sp * 0.3, (oz / ol) * push + uz * sp * 0.3, Math.min(8, 2 + Math.round(moved * 3)));
}

/** Bild zeichnen: in Räumen nur, was man auch sieht (rooms.js), Autos nur im Bild. */
function drawScene() {
  world.nachtlicht.wetter(weather);
  const narrow = world.preRender(camera);
  apartment.beforeDraw(camera);
  halls.beforeDraw(camera);
  tiefgarage.beforeDraw(camera);
  const own = world.rooms.inside;
  if (own?.hall) traffic.cull(camera, halls.frustum(camera)); // Werkstatt-Halle: nur das Auto auf der Bühne
  else if (!own?.detached) traffic.cull(camera, narrow); // in der Wohnung ist die Karte ganz weg
  autoLicht.update(camera);
  renderer.render(scene, camera);
  apartment.afterDraw();
  world.postRender();
}

let roomLightV = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Bildrate begrenzen (Einstellung): dieses Bild auslassen
  if (gfx.skip(now)) return;
  const realDt = Math.min(clock.getDelta(), 0.05);
  // pausiert: nichts berechnen und nichts zeichnen (das letzte Bild bleibt stehen)
  if (paused || photo.isOpen || studio.isOpen) { protokoll.reset(); messfahrt.abbruch('Test abgebrochen (Menü geöffnet).'); }
  if (photo.isOpen) { player.fig?.ohneKopf(false); photo.frame(realDt); return; } // (das Spiel steht, nur die Kamera bewegt sich)
  if (studio.isOpen) { player.fig?.ohneKopf(false); studio.frame(realDt); return; } // (Handy-App „Charakter“)
  if (paused) return;
  gfx.takt(now);
  const frameStart = performance.now();
  protokoll.beginn();
  messfahrt.beginn();
  // beim Tod kurz Zeitlupe
  const dt = realDt * survival.timeScale * guns.timeScale; // (Waffenrad offen: Zeitlupe)
  const input = survival.filter(controls.read());
  fader.update(realDt);
  if (fader.active || essen.fest || messfahrt.laeuft) { input.moveX = input.moveY = 0; input.jump = input.sprint = false; }
  if (messfahrt.laeuft) input.lookX = input.lookY = 0;

  // beim Zielen / im Zielfernrohr feiner umsehen
  { const k = guns.lookMul * fernrohr.lookMul; tpCam.rotate(input.lookX * k, input.lookY * k); }
  guns.pre(dt, input);

  if (carCtl.state === 'foot' && !survival.ragdolled && !survival.dead) {
    // Joystick ist relativ zur Kamera: oben = von der Kamera weg
    const { fx, fz, rx, rz } = tpCam.basis();
    const mx = rx * input.moveX - fx * input.moveY;
    const mz = rz * input.moveX - fz * input.moveY;
    const vy = player.velocity.y;
    const grounded = player.onGround;
    player.stick = -input.moveY; // Leiter: Joystick nach oben = hinauf, egal wohin die Kamera schaut
    player.update(dt, mx, mz, input.sprint, input.jump, world);
    survival.landed(vy, grounded);
  } else {
    player.standCar = null;
    if (player.hoch) player.lassLos();
  }
  survival.update(dt, realDt);
  protokoll.marke('Figur');
  // Einbrechen / Einsteigen / Fahren (im Auto steuert der Joystick das Auto)
  carCtl.update(dt, input);
  updateSkiResume(dt);
  skiFx.update(dt);
  skiScore.update(dt);
  shop.update(dt);
  halls.update(dt);
  tiefgarage.update(dt);
  rides.update(dt, camera.position);
  planes.update(dt, camera.position);
  const busy = carCtl.state !== 'foot';
  // auf Ski: Autos bremsen für einen wie für Fußgänger (Zusammenstöße rechnet skiing.js selbst)
  traffic.playerOnSkis = carCtl.state === 'ski';
  protokoll.marke('Fahrzeug/Räume');
  traffic.update(dt, player, npcs, camera, busy);
  protokoll.marke('Verkehr');
  plowBanks();
  // Heuballen: rollen/fliegen (Autos stoßen sie in traffic.update an, die Figur schiebt sie)
  bales.update(dt, player, carCtl.state === 'foot' && !survival.ragdolled && !survival.dead);

  // in Gebäuden rückt die Kamera näher heran (zu Fuß enger als im Auto)
  const roomDist = world.interiorAt(player.position.x, player.position.z, player.position.y);
  tpCam.indoor = roomDist && !drehkran.weit ? (carCtl.driving ? roomDist + 2.5 : roomDist) : 0;
  // Raumlicht für Figuren (sonst wären sie nachts in hellen Räumen fast schwarz)
  const roomT = apartment.inside ? apartment.roomLight : halls.active ? halls.roomLight : tiefgarage.active ? tiefgarage.roomLight : roomDist ? 0.1 + (dayNight.night ?? 0) * 0.4 : world.ski?.liftSys?.raumLicht(player.position, dayNight.night ?? 0, world.nightLights.licht.an) ?? 0;
  roomLightV += (roomT - roomLightV) * Math.min(1, dt * 3);
  setRoomLight(roomLightV);
  if (shop.camActive) {
    // Werkstatt: feste Einstellungen bei Ein-/Ausfahrt, in der Halle um das Auto kreisen
    shop.updateCamera(dt, input);
  } else if (carCtl.driving) {
    const car = carCtl.car;
    // Kamera schwenkt nur beim Fahren hinter das Auto – und setzt dabei langsam ein.
    // Im Stand kann man sich frei umsehen. Rückwärts schwenkt sie nach vorne (Blick in Fahrtrichtung).
    let followYaw = null;
    let want = 0;
    if (car.speed > 1) {
      // im Drift schaut die Kamera halb in Fahrtrichtung statt stur auf die Motorhaube
      followYaw = car.heading + Math.atan2(car.slip || 0, car.speed) * 0.5;
      want = Math.min(1, (car.speed - 1) / 6);
    } else if (car.speed < -1) {
      followYaw = car.heading + Math.PI;
      want = Math.min(1, (-car.speed - 1) / 3);
    }
    camFollow = want === 0 ? 0 : camFollow + (want - camFollow) * Math.min(1, dt * 0.8);
    tpCam.update(dt, player.position, followYaw, Math.min(3.5, Math.abs(car.speed) * 0.1) + carCtl.kick * 1.1, camFollow);
  } else if (carCtl.state === 'ride') {
    // Schneemobil / Pistenraupe: Kamera schwenkt beim Fahren hinter das Fahrzeug
    const r = carCtl.ride;
    let followYaw = null;
    let want = 0;
    if (r.speed > 0.8) {
      followYaw = r.heading + Math.atan2(r.slip, r.speed) * 0.5;
      want = Math.min(1, (r.speed - 0.8) / 4);
    } else if (r.speed < -0.8) {
      followYaw = r.heading + Math.PI;
      want = Math.min(1, (-r.speed - 0.8) / 3);
    }
    camFollow = want === 0 ? 0 : camFollow + (want - camFollow) * Math.min(1, dt * 0.8);
    rideFocus.set(r.x, r.y, r.z);
    tpCam.update(dt, rideFocus, followYaw, Math.min(2.5, Math.abs(r.speed) * 0.08), camFollow);
  } else if (carCtl.state === 'ski') {
    // Skifahren: hinter der Figur, Blick in Fahrtrichtung
    skiing.updateCamera(dt);
  } else if (carCtl.state === 'lift') {
    // im Lift: überall frei umsehen (Wischen), zwei Finger / Mausrad zoomen; die Kamera fährt mit
    if (fernrohr.active) fernrohr.zoom(input.zoom); else tpCam.zoom(input.zoom);
    const ich = !!carCtl.fahrt.ich; // Riesenrad: mit eigenen Augen aus der Gondel
    const leib = ich && !!carCtl.fahrt.koerper; // … im Kran sieht man dabei seine Arme und Beine
    player.object.visible = !ich || leib; tpCam.frei = ich;
    if (ich) carCtl.fahrt.kamera(camera, tpCam.yaw, tpCam.pitch);
    else tpCam.update(dt, carCtl.fahrt.focus);
    player.fig?.ohneKopf(leib, !leib || carCtl.fahrt.brust);
  } else if (carCtl.state === 'fly') {
    // Flugzeug: Verfolger- oder Cockpitkamera
    planeCam.update(dt, carCtl.plane, input.lookX, input.lookY);
  } else {
    tpCam.frei = false;
    // auf der Leiter schwenkt die Kamera hinter die Figur
    tpCam.schwimmt = player.swimming && !player.reachFor;
    if (player.ladder) tpCam.update(dt, survival.focus(), player.heading, 0, 0.7);
    else tpCam.update(dt, survival.focus());
    boarding.updateCamera(dt); // Ein-/Aussteigen am Jet
    // Kamera direkt am Kopf (enge Ecke): Figur ausblenden statt hineinzuschauen
    if (carCtl.state === 'foot') player.object.visible = !tpCam.tooClose || survival.ragdolled;
  }
  shop.postCamera(dt);
  tuningMenu.update();
  protokoll.marke('Kamera');
  apartment.update(dt);
  nature.update(dt);
  weather.update(dt);
  festive.update(dt);
  stats.update(dt);
  messages.update(dt, stats.air || skiing.skier.air || survival.ragdolled || survival.dead || fader.active);
  phone.update(realDt);
  daily.update(dt);
  airTraffic.update(dt);
  scenes.update(dt);
  hafenLeben.update(dt);
  drehkran.tick(dt, camera.position);
  stegLeben.update(dt);
  liftLeben.update(dt);
  ambience.update(dt);
  liftKlang.update(dt);
  player.face(dt, carCtl.state);
  const scopeFov = fernrohr.sichtfeld;
  if (scopeFov) player.object.visible = false;
  // Waffe: Zielen, Feuern, Haltung (nach der Kamera: geschossen wird dorthin, wo sie hinschaut)
  guns.update(dt, input);
  essen.update(dt, carCtl.state === 'foot' && !survival.ragdolled && !survival.dead);
  protokoll.marke('Umgebung');
  npcs.update(dt, player, camera, busy && carCtl.state !== 'ski');
  protokoll.marke('Passanten');
  combat.update(dt);
  garageMenu.update(dt);
  // Debug: feste Kamera (für Tests/Screenshots)
  const fc = window.__freeCam;
  if (fc) {
    camera.position.copy(fc.pos);
    camera.lookAt(fc.target);
  }
  protokoll.marke('Kampf/Menü');
  world.update(dt, camera.position);
  protokoll.marke('Welt laden');
  breakables.update(dt);
  world.signals.update(dt);
  fx.night = dayNight.night ?? 0;
  fx.update(dt);
  // Kamerawackeln bei Explosionen / harten Aufprallen
  if (fx.shakeAmp > 0.001) camera.position.add(fx.shakeOffset);
  // Launch-Kick: Sichtfeld weitet sich beim Start und geht langsam zurück
  // im Cockpit etwas weiteres Sichtfeld
  // Ski: Sichtfeld weitet sich mit dem Tempo (skiing.updateCamera)
  const kickT = carCtl.driving ? carCtl.kick * 10 : carCtl.state === 'fly' && planeCam.mode === 'cockpit' ? 10 : carCtl.state === 'ski' ? skiing.fovKick : carCtl.state === 'lift' && carCtl.fahrt.ich && carCtl.fahrt.koerper ? 10 : 0;
  if (kickT || fovKick) {
    fovKick += (kickT - fovKick) * Math.min(1, dt * 9);
    if (!kickT && fovKick < 0.02) fovKick = 0;
  }
  // Zielen zoomt etwas heran, das Zielfernrohr stark
  const fov = scopeFov || guns.fov(baseFov + fovKick);
  if (Math.abs(fov - camera.fov) > 0.005) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  // beim Fliegen in der Höhe etwas mehr Dunst (verdeckt das Ende der Sichtweite)
  const flyHaze = carCtl.state === 'fly' && !carCtl.plane.onGround ? 1 + 0.18 * Math.min(1, Math.max(0, (carCtl.plane.agl() - 40) / 160)) : 1;
  dayNight.fogMul += (flyHaze - dayNight.fogMul) * Math.min(1, dt * 0.8);
  // Tageszeit, Licht und Schattenkamera (folgt dem Spieler)
  dayNight.update(dt, player.position);
  dayNight.follow(camera.position);
  tiefgarage.light();
  halls.light(); // in der Werkstatt-Halle: deren Licht statt Sonne und Himmel
  preparePoints();
  navi.update(dt, player.position.x, player.position.z, carCtl.state !== 'foot');
  updateNaviHud();
  minimap.update(realDt);
  // Erkundung: rund um die Figur aufdecken (in der Luft weiter)
  explore.update(realDt, player.position.x, player.position.z, () => (halls.active || tiefgarage.active ? 0 : player.position.y - world.map.heightFn(player.position.x, player.position.z) - 4));
  const clockText = dayNight.clock;
  if (clockText !== lastClock) {
    lastClock = clockText;
    clockEl.textContent = clockText;
    clockEl.classList.toggle('night', dayNight.isNight);
  }
  if (weather.icon !== lastWx) { lastWx = weather.icon; clockEl.dataset.wx = lastWx; }

  protokoll.marke('Licht/Karte');
  drawScene();
  protokoll.marke('Zeichnen');
  fpsMeter.frame(frameStart);
  protokoll.bild();
  messfahrt.bild();
}

// ---------- Aufwärmen (hinter dem Ladebildschirm) ----------
// Alle Shader vorab übersetzen – auch für Dinge, die gerade unsichtbar sind (Innenräume, Effekte,
// ferne Detailstufen). Sonst ruckelt es, wenn sie zum ersten Mal ins Bild kommen.
async function compileShaders(p0, p1) {
  let mats;
  try {
    mats = [...renderer.compile(scene, camera)];
  } catch {
    return; // nicht schlimm – dann wird eben beim ersten Anblick übersetzt
  }
  // Die eigentliche Arbeit macht der Grafiktreiber erst beim ersten Gebrauch – hier gezielt anstoßen,
  // in Häppchen, damit der Ladebalken weiterläuft
  let t = performance.now();
  for (let i = 0; i < mats.length; i++) {
    try {
      renderer.properties.get(mats[i]).currentProgram?.getUniforms();
    } catch {
      // egal
    }
    if (performance.now() - t > 60) {
      fuelle(p0 + ((p1 - p0) * i) / mats.length);
      await breathe();
      t = performance.now();
    }
  }
}
// Geometrie und Texturen rund um den Startpunkt in die Grafikkarte laden: einmal rundum schauen
function primeAround() {
  const p = player.position;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    camera.position.set(p.x, p.y + 2.5, p.z);
    camera.lookAt(p.x + Math.sin(a), p.y + 2.3, p.z + Math.cos(a));
    world.update(0, camera.position);
    drawScene();
  }
}
await Promise.race([dressed, new Promise((r) => setTimeout(r, 12000))]); // sehr langsames Netz: nicht ewig warten
await loadStage(0.6, 'Grafik wird vorbereitet …');
await compileShaders(0.6, 0.8);
await loadStage(0.8);
if (!(abbruch?.n > 1)) primeAround(); // nach zwei Abbrüchen ohne Vorrat starten: dann ruckelt es anfangs etwas, braucht aber weniger auf einmal
// Die Aufwärm-Dreiecke (unsichtbar, nur damit die Shader schon übersetzt sind) haben ihren Zweck
// erfüllt – ab jetzt nicht mehr jedes Bild zeichnen
scene.traverse((o) => { if (o.userData.warmUp) o.visible = false; });
world.cityGuard.check(); // Fassadenbilder angekommen?
// Schadensmodell: jedes Automodell schon jetzt in Teile zerlegen (sonst hakt der erste Unfall je Modell)
for (const t of traffic.types) analyseType(t);
await loadStage(0.9, 'Letzte Vorbereitungen …');
minimap.prime(player.position.x, player.position.z, 350); // Karte rund um den Startpunkt
// das Spiel läuft kurz hinter dem Ladebildschirm an (Verkehr, Passanten, Gelände um den Startpunkt)
requestAnimationFrame(frame);
await new Promise((r) => setTimeout(r, 1200));
fuelle(1, 'Tippen zum Starten');
geladen();
overlay.classList.add('ready');
overlay.addEventListener('pointerdown', startGame, { once: true });

// für Debugging / Tests
window.__game = { protokoll, tiefgarage, liftKlang, essen, drehkran, hafenLeben, stegLeben, liftLeben, fernrohr, drawScene, studio, player, tpCam, world, controls, renderer, npcs, traffic, carCtl, rides, planes, planeCam, boarding, flightUI, dayNight, menu, settings, scene, camera, fx, survival, breakables, bales, setRoomLight, audio: engineAudio, garage, garageMenu, thumbs, minimap, bigMap, shop, tuningMenu, explore, halls, fpsMeter, gfx, arsenal, combat, playerTarget, plowBanks, navi, guns, gunMenu, skiing, skiControls, skiFx, skiScore, updateSkiResume, skiLocker, skiMenu, strapOn, inSkiArea, fader, apartment, outfits, ambience, nature, dots, daily, airTraffic, scenes, weather, stats, messages, phone, photo, festive, preparePoints };
