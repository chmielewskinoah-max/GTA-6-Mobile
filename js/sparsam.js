// Schneller zeichnen, ohne dass man einen Unterschied sieht. Vor allem für iPad und iPhone: Ihre Grafikchips
// rechnen das Bild in kleinen Kacheln und müssen jede Unterbrechung (Nachladen mitten im Bild) teuer bezahlen.
//
//  - Knochen als Uniforms: three.js lädt die Gelenke jeder Figur als kleine Textur hoch, und zwar mitten im
//    Schatten- und im Hauptbild. Bei 30 Figuren wurde das Bild 30-mal unterbrochen und die ganze Schattenkarte
//    (4096 × 4096) jedes Mal aus- und wieder eingelagert. Als Uniforms fällt das ganz weg.
//  - Schattenkarte als echte Tiefentextur: ein Viertel des Speichers (keine Farbe, 16 statt 24 Bit). Die Grafikkarte
//    vergleicht und mischt selbst: 4 statt 16 Abfragen je Bildpunkt bei gleichem Ergebnis (PCFSoft, 3 × 3 Punkte).
//  - Schattenbild in zwei Schritten: erst alles hochladen (bewegte Autos, Boote, Bäume), dann am Stück zeichnen.
//  - gemeinsame Ecken: Netze ohne Verzeichnis (jedes Dreieck mit drei eigenen Ecken) bekommen eines.
//
// Kann ein Gerät etwas davon nicht (kurzer Test beim Start), bleibt es dort bei der Art von three.js.

import * as THREE from 'three';

const KNOCHEN = 32; // höchste Zahl an Gelenken je Figur

function knochen(gl) {
  if (gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) < 512) return false;
  THREE.ShaderChunk.skinning_pars_vertex = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform mat4 boneTexture[ ${KNOCHEN} ];
	mat4 getBoneMatrix( const in float i ) { return boneTexture[ int( i + 0.5 ) ]; }
#endif`;
  // three.js übergibt skeleton.boneTexture an die Uniform gleichen Namens – hier ist es das Feld mit den Matrizen
  const P = THREE.Skeleton.prototype;
  P.computeBoneTexture = function () {
    if (this.bones.length > KNOCHEN) console.warn('sparsam.js: zu viele Gelenke', this.bones.length);
    this.boneTexture = this.boneMatrices;
    return this;
  };
  P.dispose = function () { this.boneTexture = null; };
  return true;
}

/** Kann die Grafikkarte Tiefen selbst vergleichen und dabei weich mischen? (kleiner Test mit 2 × 1 Punkten) */
function tiefeOk(gl) {
  const weg = [];
  try {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }');
    const fs = sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; precision highp sampler2DShadow; uniform sampler2DShadow t[1]; out vec4 o; void main() { o = vec4(texture(t[0], vec3(0.25, 0.5, 0.5)), texture(t[0], vec3(0.5, 0.5, 0.5)), texture(t[0], vec3(0.75, 0.5, 0.5)), 1.0); }');
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    const tex = (min) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, min], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const fd = gl.createFramebuffer();
    const fc = gl.createFramebuffer();
    gl.activeTexture(gl.TEXTURE0);
    const bild = tex(gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fc);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bild, 0);
    const tiefe = tex(gl.LINEAR);
    weg.push(() => { gl.deleteProgram(pr); gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteTexture(bild); gl.deleteTexture(tiefe); gl.deleteFramebuffer(fd); gl.deleteFramebuffer(fc); });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, 2, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    // links nah (0,2), rechts fern (0,8) – ohne Farbe, wie später die Schattenkarte
    gl.bindFramebuffer(gl.FRAMEBUFFER, fd);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tiefe, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
    gl.depthMask(true);
    gl.enable(gl.SCISSOR_TEST);
    for (const [x, d] of [[0, 0.2], [1, 0.8]]) { gl.scissor(x, 0, 1, 1); gl.clearDepth(d); gl.clear(gl.DEPTH_BUFFER_BIT); }
    gl.disable(gl.SCISSOR_TEST);
    gl.clearDepth(1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fc);
    gl.viewport(0, 0, 1, 1);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    gl.useProgram(pr);
    gl.uniform1iv(gl.getUniformLocation(pr, 't[0]'), [0]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const px = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return !gl.getError() && px[0] < 8 && Math.abs(px[1] - 128) < 40 && px[2] > 247;
  } catch {
    return false;
  } finally {
    weg.forEach((f) => f());
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
}

function schattenShader() {
  const C = THREE.ShaderChunk;
  const src = C.shadowmap_pars_fragment;
  const neu = src.replace('uniform sampler2D directionalShadowMap[', 'uniform highp sampler2DShadow directionalShadowMap[')
    .replace('float getShadow( sampler2D shadowMap', `
	// wie PCFSoft (3 × 3 Punkte, weich verschoben), aber je vier Punkte in einer Abfrage
	float getShadow( highp sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		if ( shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0 ) {
			vec2 t = shadowCoord.xy * shadowMapSize + 0.5;
			vec2 f = fract( t );
			vec2 m = t - f;
			vec2 w0 = 2.0 - f, w1 = 1.0 + f;
			vec2 a = ( m - 1.0 + 1.0 / w0 ) / shadowMapSize, b = ( m + 1.0 + f / w1 ) / shadowMapSize;
			shadow = ( w0.y * ( w0.x * texture( shadowMap, vec3( a, shadowCoord.z ) ) + w1.x * texture( shadowMap, vec3( b.x, a.y, shadowCoord.z ) ) )
				+ w1.y * ( w0.x * texture( shadowMap, vec3( a.x, b.y, shadowCoord.z ) ) + w1.x * texture( shadowMap, vec3( b, shadowCoord.z ) ) ) ) / 9.0;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}

	float getShadow( sampler2D shadowMap`);
  if (neu.split('sampler2DShadow').length !== 3) return false; // andere Fassung von three.js
  C.shadowmap_pars_fragment = neu;
  return true;
}

/**
 * Schattenbild am Stück: three.js darf wie immer durch die Szene gehen und Daten hochladen, das Zeichnen wird dabei
 * nur gemerkt und danach ohne Unterbrechung nachgeholt.
 */
const _pv = new THREE.Matrix4();
const _kegel = new THREE.Frustum();
function amStueck(renderer, S) {
  const basis = S.render;
  const ziele = []; // Schattenkarten, die in diesem Bild neu gezeichnet werden
  const liste = [];
  let n = 0;
  return (lights, scene, camera) => {
    const zeichne = renderer.renderBufferDirect;
    const clear = renderer.clear;
    ziele.length = n = 0;
    renderer.clear = () => { ziele.push(renderer.getRenderTarget()); };
    renderer.renderBufferDirect = (cam, _s, geo, mat, obj, group) => {
      const e = liste[n] || (liste[n] = {});
      n++;
      e.ziel = ziele.length - 1; e.cam = cam; e.geo = geo; e.mat = mat; e.side = mat.side; e.obj = obj; e.group = group;
    };
    try {
      basis.call(S, lights, scene, camera);
    } finally {
      renderer.renderBufferDirect = zeichne;
      renderer.clear = clear;
    }
    if (!ziele.length) return;
    const vorher = renderer.getRenderTarget();
    let z = -1;
    const weiter = (bis) => { while (z < bis) { renderer.setRenderTarget(ziele[++z]); renderer.clear(); } };
    let kam = null;
    for (let i = 0; i < n; i++) {
      const e = liste[i];
      weiter(e.ziel);
      e.mat.side = e.side; // das Tiefen-Material wird geteilt
      const p = e.obj.userData.portionen;
      if (p) { // große Kacheln: nur die Teile im Bereich der Schattenkarte (portionen.js)
        if (kam !== e.cam) { kam = e.cam; _kegel.setFromProjectionMatrix(_pv.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)); }
        p.imSchatten(renderer, _kegel.planes, () => renderer.renderBufferDirect(e.cam, null, e.geo, e.mat, e.obj, e.group));
      } else renderer.renderBufferDirect(e.cam, null, e.geo, e.mat, e.obj, e.group);
      e.geo = e.obj = e.group = null;
    }
    weiter(ziele.length - 1);
    renderer.setRenderTarget(vorher);
  };
}

/** Schattenkarten nur mit Tiefe: vor dem Schattenbild anlegen, danach die Tiefe zum Lesen einsetzen */
function schattenKarten(renderer) {
  const S = renderer.shadowMap;
  if (S.sparsam) return;
  S.sparsam = true;
  const gl = renderer.getContext();
  const basis = amStueck(renderer, S);
  S.render = function (lights, scene, camera) {
    if (S.enabled && (S.autoUpdate || S.needsUpdate)) {
      for (const l of lights) {
        const s = l.shadow;
        if (s.map && !s.map.farbe) { s.map.dispose(); s.map = null; }
        if (!s.map) {
          const { x: w, y: h } = s.mapSize;
          const tiefe = new THREE.DepthTexture(w, h, THREE.UnsignedShortType);
          tiefe.compareFunction = THREE.LessEqualCompare;
          tiefe.minFilter = tiefe.magFilter = THREE.LinearFilter;
          const m = s.map = new THREE.WebGLRenderTarget(w, h, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: tiefe });
          m.farbe = m.texture;
          const dispose = m.dispose;
          m.dispose = function () { m.texture = m.farbe; dispose.call(m); };
          s.camera.updateProjectionMatrix();
        }
        s.map.texture = s.map.farbe;
      }
    }
    basis(lights, scene, camera);
    for (const l of lights) {
      const m = l.shadow.map;
      if (!m?.farbe) continue;
      const P = renderer.properties;
      const fb = P.get(m).__webglFramebuffer;
      if (fb && m.fb !== fb) { // neu angelegt: die Farbe wird nicht gebraucht
        m.fb = fb;
        const st = renderer.state;
        st.bindFramebuffer(gl.FRAMEBUFFER, fb);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
        gl.drawBuffers([gl.NONE]);
        st.bindTexture(gl.TEXTURE_2D, P.get(m.farbe).__webglTexture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, null);
        st.unbindTexture();
        renderer.setRenderTarget(renderer.getRenderTarget());
      }
      m.texture = m.depthTexture;
    }
  };
}

let tiefe = null;

/** Gleich nach dem Anlegen des Renderers aufrufen und noch einmal nach einem Grafik-Neustart */
export function sparsam(renderer) {
  const gl = renderer.getContext();
  if (tiefe === null) {
    const k = knochen(gl);
    tiefe = tiefeOk(gl) && schattenShader();
    renderer.resetState();
    renderer.userData = { ...renderer.userData, sparsam: { knochen: k, tiefe } };
  }
  if (tiefe) schattenKarten(renderer);
}

// ---------------------------------------------------------------- gemeinsame Ecken

/**
 * Netz ohne Verzeichnis: gleiche Ecken zusammenlegen (alle Werte müssen genau übereinstimmen, am Aussehen
 * ändert sich nichts). alle = false sucht nur innerhalb jedes Vierecks (sehr schnell, für die großen Netze),
 * true im ganzen Netz (Figuren, Autos, Bäume).
 */
export function teileEcken(geo, alle = false) {
  if (!geo || geo.index || geo.isInstancedBufferGeometry || Object.keys(geo.morphAttributes).length) return geo;
  const A = Object.values(geo.attributes);
  if (A.some((a) => a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute)) return geo;
  const n = geo.attributes.position.count;
  if (n < 24 || n % 3) return geo;
  const roh = A.map((a) => { // als ganze Zahlen vergleichen, wo es geht
    const b = a.array;
    return { a: b.BYTES_PER_ELEMENT === 4 ? new Int32Array(b.buffer, b.byteOffset, b.length) : b, s: a.itemSize };
  });
  const gleich = (i, j) => {
    for (const { a, s } of roh) for (let k = 0; k < s; k++) if (a[i * s + k] !== a[j * s + k]) return false;
    return true;
  };
  const index = new Uint32Array(n);
  const erst = new Uint32Array(n); // neue Ecke → alte Ecke
  let m = 0;
  if (alle) {
    let H = 1024;
    while (H < n * 2) H *= 2;
    const T = new Int32Array(H).fill(-1);
    for (let i = 0; i < n; i++) {
      let h = 17;
      for (const { a, s } of roh) for (let k = 0; k < s; k++) h = Math.imul(h ^ a[i * s + k], 0x9e3779b1) ^ (h >>> 13);
      h = (h ^ (h >>> 16)) & (H - 1);
      while (T[h] >= 0 && !gleich(erst[T[h]], i)) h = (h + 1) & (H - 1);
      if (T[h] < 0) { T[h] = m; erst[m++] = i; }
      index[i] = T[h];
    }
  } else {
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) {
        let hit = -1;
        if (i) for (let j = 0; j < 3 && hit < 0; j++) if (gleich(i - 3 + j, i + k)) hit = index[i - 3 + j];
        if (hit < 0) { erst[m] = i + k; hit = m++; }
        index[i + k] = hit;
      }
    }
  }
  if (m > n * 0.9) return geo; // lohnt nicht
  for (const name of Object.keys(geo.attributes)) {
    const a = geo.attributes[name];
    const s = a.itemSize;
    const neu = new a.array.constructor(m * s);
    for (let i = 0; i < m; i++) for (let k = 0; k < s; k++) neu[i * s + k] = a.array[erst[i] * s + k];
    const b = new THREE.BufferAttribute(neu, s, a.normalized);
    b.usage = a.usage;
    geo.setAttribute(name, b);
  }
  geo.setIndex(new THREE.BufferAttribute(m < 65535 ? new Uint16Array(index) : index, 1));
  return geo;
}
