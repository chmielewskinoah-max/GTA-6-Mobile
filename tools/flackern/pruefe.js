#!/usr/bin/env node
// Flacker-Prüfung: meldet übereinanderliegende Flächen an einem Ort im Spiel.
//   node tools/flackern/pruefe.js "x,z[,Radius]" …            zeigt neue Fundstellen
//   node tools/flackern/pruefe.js --merken "x,z[,Radius]" …   merkt sich den jetzigen Stand (vor dem Umbau)
//   node tools/flackern/pruefe.js --selbsttest
// Braucht Playwright (NODE_PATH). THREE_DIR = Ordner mit three@0.170.0, sonst wird vom CDN geladen.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..'), BEKANNT = path.join(__dirname, 'bekannt.json');
const ARTEN = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json' };
const arg = process.argv.slice(2);
const merken = arg.includes('--merken'), selbst = arg.includes('--selbsttest');
const orte = arg.filter((s) => !s.startsWith('--')).map((s) => { const [x, z, r = 30] = s.split(',').map(Number); return { x, z, r }; });
if (selbst) orte.push({ x: 232, z: -22, r: 12 });
if (!orte.length || orte.some((o) => [o.x, o.z, o.r].some(Number.isNaN))) { console.log('Aufruf: node tools/flackern/pruefe.js [--merken] "x,z[,Radius]" …'); process.exit(2); }

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 640, height: 400 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'cdn.jsdelivr.net' && process.env.THREE_DIR) return route.fulfill({ body: fs.readFileSync(path.join(process.env.THREE_DIR, u.pathname.replace('/npm/three@0.170.0/', ''))), contentType: 'text/javascript' });
    if (u.hostname !== 'spiel.local') return route.continue();
    const p = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
    return fs.existsSync(p) ? route.fulfill({ body: fs.readFileSync(p), contentType: ARTEN[path.extname(p)] || 'application/octet-stream' }) : route.fulfill({ status: 404, body: '' });
  });
  const page = await ctx.newPage();
  await page.goto('http://spiel.local/');
  await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
  await page.evaluate(() => { document.getElementById('overlay')?.remove(); const s = window.__game.settings; s.set('trafficDensity', 0); s.set('npcDensity', 0); s.set('autoScale', false); s.set('detail', 'ultra'); });
  await page.addScriptTag({ path: path.join(__dirname, 'finde.js') });
  const bekannt = fs.existsSync(BEKANNT) ? new Set(JSON.parse(fs.readFileSync(BEKANNT))) : new Set();
  let neuGesamt = 0;
  for (const o of orte) {
    // hingehen, damit Gebäude und Innenräume in der Nähe geladen werden
    await page.evaluate(({ x, z }) => { const g = window.__game; g.player.position.set(x, g.world.groundHeight?.(x, z) ?? g.player.position.y, z); }, o);
    await page.waitForTimeout(6000);
    if (selbst) await page.evaluate(async ({ x, z }) => {
      const THREE = await import('three'), g = window.__game;
      const flaeche = (farbe, dx, dy) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: farbe })); m.position.set(x + dx, 50 + dy, z); m.name = 'selbsttest'; g.scene.add(m); };
      flaeche(0xff0000, 0, 0); flaeche(0x0000ff, 0.5, 0.002); // muss gemeldet werden
      flaeche(0x00ff00, 5, 0); flaeche(0xffff00, 5, 0.05);    // genug Abstand: nicht melden
    }, o);
    const e = await page.evaluate((o) => window.__flackern(o), o);
    if (selbst) {
      const t = e.funde.filter((f) => f.teile.includes('selbsttest'));
      const ok = t.length > 0 && t.every((f) => f.farben.join() === '#0000ff,#ff0000') && Math.abs(t.reduce((s, f) => s + f.flaeche, 0) - 3) < 0.05;
      console.log(ok ? 'Selbsttest bestanden' : `Selbsttest FEHLGESCHLAGEN ${JSON.stringify(t)}`);
      process.exitCode = ok ? 0 : 1;
      break;
    }
    const neu = e.funde.filter((f) => !bekannt.has(f.key));
    neuGesamt += neu.length;
    console.log(`\nOrt ${o.x},${o.z} (Radius ${o.r}): ${e.dreiecke} Dreiecke, ${e.funde.length} Fundstellen, davon ${neu.length} neu${e.abgebrochen ? ' (zu dicht, abgebrochen: Radius verkleinern)' : ''}`);
    for (const f of neu.slice(0, merken ? 0 : 20)) console.log(`  ${f.ort.join(' / ').padEnd(26)} ${f.flaeche.toFixed(2).padStart(7)} m²  Abstand ${(f.abstand * 1000).toFixed(0)} mm  ${f.farben.join(' / ')}  ${f.teile.join(' + ')}`);
    if (merken) for (const f of e.funde) bekannt.add(f.key);
  }
  if (merken) { fs.writeFileSync(BEKANNT, JSON.stringify([...bekannt].sort(), null, 0) + '\n'); console.log(`\nStand gemerkt (${bekannt.size} Stellen).`); }
  else if (!selbst) console.log(`\n${neuGesamt} neue Fundstellen.`);
  await browser.close();
})();
