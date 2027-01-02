// Nasse Fahrbahnen: ein gemeinsamer Regler für alle Straßen und Gehwege. Der Zusatz steckt im
// vorhandenen Material-Shader und kostet bei trockenem Wetter nur eine Abfrage.
//  - Nässe macht den Belag dunkler und glatter (Himmel, Lichter spiegeln sich)
//  - in Senken bilden sich Pfützen, in denen es bei Regen Kringel zieht

export const WET = {
  wet: { value: 0 },     // 0 trocken … 1 nass
  rain: { value: 0 },    // Tropfenkringel in Pfützen
  time: { value: 0 },
};

/** puddles: Anteil der Fläche, der zur Pfütze werden kann (0 = nur nass). macro: große helle und dunkle Bereiche (gegen Kachelmuster). */
export function wetSurface(mat, { puddles = 1, dark = 0.55, gloss = 0.36, macro = 0 } = {}) {
  mat.defines = { ...mat.defines, NASS: '' }; // Spiegelstreifen der Lichter (nachtlicht.js)
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uWet = WET.wet;
    sh.uniforms.uWetRain = WET.rain;
    sh.uniforms.uWetTime = WET.time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWetP = (modelMatrix * wp).xyz;
      }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
      varying vec3 vWetP;
      uniform float uWet, uWetRain, uWetTime;
      float wetPud = 0.0;
      float wetH(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
      float wetN(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(wetH(i), wetH(i + vec2(1.0, 0.0)), f.x), mix(wetH(i + vec2(0.0, 1.0)), wetH(i + vec2(1.0, 1.0)), f.x), f.y);
      }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${macro ? `diffuseColor.rgb *= 1.0 + ${macro.toFixed(2)} * (wetN(vWetP.xz * 0.043) * 0.6 + wetN(vWetP.xz * 0.17 + 3.0) * 0.4 - 0.5) * 2.0;` : ''}
      if (uWet > 0.002) {
        float n = wetN(vWetP.xz * 0.31) * 0.65 + wetN(vWetP.xz * 1.07 + 7.0) * 0.35;
        // Pfützen wachsen mit der Nässe
        wetPud = ${puddles.toFixed(2)} * smoothstep(0.70, 0.78, n + 0.13 * uWet) * uWet;
        diffuseColor.rgb *= mix(1.0, ${dark.toFixed(2)}, uWet * (0.75 + 0.25 * n)) * (1.0 - 0.45 * wetPud);
        // aus der Ferne sind Pfützen nur noch feucht: sonst glitzern sie von oben als harte weiße Splitter
        float glatt = mix(0.045, 0.42, smoothstep(22.0, 120.0, length(vViewPosition)));
        roughnessFactor = mix(roughnessFactor, mix(${gloss.toFixed(2)} + 0.25 * n, glatt, wetPud), uWet);
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if (wetPud > 0.2 && uWetRain > 0.05) {
        // Kringel: je Zelle ein Tropfen, der sich ausbreitet (nur nah an der Kamera)
        float near = 1.0 - smoothstep(9.0, 20.0, length(vViewPosition));
        if (near > 0.0) {
          vec2 g = vWetP.xz * 2.6;
          vec2 c = floor(g);
          float h = wetH(c);
          float t = fract(uWetTime * (0.9 + h * 0.7) + h * 9.0);
          vec2 d = fract(g) - 0.5 - (vec2(wetH(c + 3.7), wetH(c + 9.1)) - 0.5) * 0.4;
          float r = length(d) + 1e-4;
          float w = sin((r - t * 0.42) * 46.0) * exp(-abs(r - t * 0.42) * 20.0) * (1.0 - t) * step(h, uWetRain);
          vec3 up = normalize((viewMatrix * vec4(d.x / r, 0.0, d.y / r, 0.0)).xyz);
          normal = normalize(normal + up * w * 0.5 * near * wetPud);
        }
      }`);
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => `wet${puddles}|${dark}|${gloss}|${macro}|${key ? key() : ''}`;
  return mat;
}
