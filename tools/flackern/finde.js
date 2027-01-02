// Läuft im Browser: sucht in der Nähe eines Orts Dreiecke, die fast in derselben Ebene liegen,
// in dieselbe Richtung zeigen, sich überdecken und verschieden aussehen (→ Z-Fighting).
window.__flackern = ({ x, z, r }) => {
  const g = window.__game;
  const NAH = 0.008, WEIT = 0.025, GROSS = 4, MIN = 0.02, TEIL = 0.001; // Abstand (m), ab GROSS m² gilt WEIT, kleinste gemeldete Fläche je Stelle, kleinstes Dreieck (m²)
  g.scene.updateMatrixWorld(true);
  const V = g.camera.position.constructor, M = g.camera.matrixWorld.constructor;
  const a = new V(), b = new V(), c = new V(), m = new M(), mi = new M(), mitte = new V();
  const T = [];
  const name = (o) => { const l = []; for (; o && o !== g.scene; o = o.parent) if (o.name) l.unshift(o.name); return l.join('/'); };
  g.scene.traverseVisible((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.vehicle) return;
    const geo = o.geometry, pos = geo.attributes.position;
    if (!pos) return;
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const idx = geo.index, col = geo.attributes.color;
    const ende = Math.min(idx ? idx.count : pos.count, geo.drawRange.start + geo.drawRange.count);
    for (let inst = 0, n = o.isInstancedMesh ? o.count : 1; inst < n; inst++) {
      m.copy(o.matrixWorld);
      if (o.isInstancedMesh) { o.getMatrixAt(inst, mi); m.multiply(mi); }
      mitte.copy(geo.boundingSphere.center).applyMatrix4(m);
      if (Math.hypot(mitte.x - x, mitte.z - z) > r + geo.boundingSphere.radius * m.getMaxScaleOnAxis()) continue;
      for (const gr of geo.groups.length && Array.isArray(o.material) ? geo.groups : [{ start: 0, count: ende, materialIndex: 0 }]) {
        const mat = mats[gr.materialIndex];
        // durchsichtige Scheine und absichtlich vorgezogene Beläge flackern nicht
        if (!mat || !mat.visible || !mat.depthWrite || !mat.depthTest || mat.transparent || mat.isShaderMaterial) continue;
        const versatz = mat.polygonOffset ? `${mat.polygonOffsetFactor},${mat.polygonOffsetUnits}` : '';
        for (let i = gr.start; i + 2 < Math.min(ende, gr.start + gr.count); i += 3) {
          const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
          a.fromBufferAttribute(pos, i0).applyMatrix4(m); b.fromBufferAttribute(pos, i1).applyMatrix4(m); c.fromBufferAttribute(pos, i2).applyMatrix4(m);
          if (Math.min(a.x, b.x, c.x) > x + r || Math.max(a.x, b.x, c.x) < x - r || Math.min(a.z, b.z, c.z) > z + r || Math.max(a.z, b.z, c.z) < z - r) continue;
          const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const l = Math.hypot(nx, ny, nz);
          if (l < 2 * TEIL) continue;
          let s = 1 / l;
          if (mat.side === 1) s = -s; // BackSide
          if (mat.side === 2 && (nx * 1.7 + ny * 2.9 + nz) < 0) s = -s; // DoubleSide: eine Richtung festlegen
          nx *= s; ny *= s; nz *= s;
          if (ny < -0.9 && a.y < 0.5) continue; // Unterseite am Boden sieht niemand
          let cr = mat.color?.r ?? 1, cg = mat.color?.g ?? 1, cb = mat.color?.b ?? 1;
          if (mat.vertexColors && col) { cr *= (col.getX(i0) + col.getX(i1) + col.getX(i2)) / 3; cg *= (col.getY(i0) + col.getY(i1) + col.getY(i2)) / 3; cb *= (col.getZ(i0) + col.getZ(i1) + col.getZ(i2)) / 3; }
          T.push({ p: [[a.x, a.y, a.z], [b.x, b.y, b.z], [c.x, c.y, c.z]], n: [nx, ny, nz], d: nx * a.x + ny * a.y + nz * a.z,
            f: [cr, cg, cb], map: mat.map?.uuid || '', versatz, name: name(o) || `${o.type} ${mat.type}` });
        }
      }
    }
  });
  // nach Richtung sortieren, dann nach Lage der Ebene
  const K = new Map();
  for (const t of T) { const k = t.n.map((v) => Math.round(v * 50)).join(); (K.get(k) || K.set(k, []).get(k)).push(t); }
  const flaeche = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  const schnitt = (P, Q) => { // Sutherland–Hodgman, beide gegen den Uhrzeigersinn
    for (let i = 0; i < 3 && P.length; i++) {
      const [ax, ay] = Q[i], [bx, by] = Q[(i + 1) % 3], aus = [];
      const innen = (p) => (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
      for (let j = 0; j < P.length; j++) {
        const p = P[j], q = P[(j + 1) % P.length], ip = innen(p), iq = innen(q);
        if (ip >= 0) aus.push(p);
        if ((ip >= 0) !== (iq >= 0)) { const s = ip / (ip - iq); aus.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); }
      }
      P = aus;
    }
    return P;
  };
  const funde = new Map();
  let paare = 0;
  for (const L of K.values()) {
    const n = L[0].n;
    const achse = Math.abs(n[0]) > Math.abs(n[1]) ? (Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2) : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2;
    const u = (achse + 1) % 3, w = (achse + 2) % 3;
    for (const t of L) {
      t.q = t.p.map((p) => [p[u], p[w]]);
      if (flaeche(t.q) < 0) t.q.reverse();
      t.u0 = Math.min(...t.q.map((p) => p[0])); t.u1 = Math.max(...t.q.map((p) => p[0]));
      t.w0 = Math.min(...t.q.map((p) => p[1])); t.w1 = Math.max(...t.q.map((p) => p[1]));
    }
    // räumlich in 4-m-Kacheln, damit nicht jedes Dreieck mit jedem verglichen wird
    const K2 = new Map();
    L.forEach((t, i) => { for (let p = Math.floor(t.u0 / 4); p <= Math.floor(t.u1 / 4); p++) for (let q = Math.floor(t.w0 / 4); q <= Math.floor(t.w1 / 4); q++) { const k = `${p},${q}`; (K2.get(k) || K2.set(k, []).get(k)).push(i); } });
    for (const [k, ids] of K2) {
      const [kp, kq] = k.split(',').map(Number);
      for (let i = 0; i < ids.length && paare < 3e6; i++) for (let j = i + 1; j < ids.length; j++) {
        const s = L[ids[i]], t = L[ids[j]];
        const o0 = Math.max(s.u0, t.u0), p0 = Math.max(s.w0, t.w0);
        if (o0 >= Math.min(s.u1, t.u1) || p0 >= Math.min(s.w1, t.w1)) continue;
        if (Math.floor(o0 / 4) !== kp || Math.floor(p0 / 4) !== kq) continue; // jedes Paar nur einmal
        if (s.versatz !== t.versatz) continue;
        if (s.map === t.map && Math.hypot(s.f[0] - t.f[0], s.f[1] - t.f[1], s.f[2] - t.f[2]) < 0.03) continue;
        paare++;
        const I = schnitt(s.q, t.q);
        if (I.length < 3) continue;
        const A = Math.abs(flaeche(I)) / Math.abs(n[achse]);
        if (A < TEIL) continue;
        // Abstand der beiden Ebenen mitten in der Überdeckung
        const cu = I.reduce((v, p) => v + p[0], 0) / I.length, cw = I.reduce((v, p) => v + p[1], 0) / I.length;
        const hoehe = (e) => (e.d - e.n[u] * cu - e.n[w] * cw) / e.n[achse];
        const ab = Math.abs(hoehe(s) - hoehe(t)) * Math.abs(n[achse]);
        if (ab > (A > GROSS ? WEIT : NAH)) continue;
        const P = [0, 0, 0]; P[u] = cu; P[w] = cw; P[achse] = hoehe(s);
        if (Math.hypot(P[0] - x, P[2] - z) > r) continue;
        const hex = (f) => '#' + f.map((v) => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('');
        const farben = [hex(s.f), hex(t.f)].sort();
        const key = `${Math.round(P[0] / 3)},${Math.round(P[1] / 2)},${Math.round(P[2] / 3)} ${farben.join(' ')}`;
        const f = funde.get(key) || funde.set(key, { key, flaeche: 0, abstand: ab, ort: P.map((v) => +v.toFixed(2)), farben, teile: [...new Set([s.name, t.name])] }).get(key);
        f.flaeche += A; f.abstand = Math.min(f.abstand, ab);
      }
    }
  }
  return { dreiecke: T.length, abgebrochen: paare >= 3e6, funde: [...funde.values()].filter((f) => f.flaeche >= MIN).sort((p, q) => q.flaeche - p.flaeche) };
};
