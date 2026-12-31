// Klare Abdeckungen (Scheinwerferkuppeln) im selben Netz wie die Scheiben: das Attribut aKlar (1 = klar) macht aus dem getönten
// Scheibenglas durchsichtiges Glas, das nur am Rand spiegelt. Geometrien ohne das Attribut bekommen vom Grafiktreiber 0 = Scheibe.

export function klarGlas(mat) {
  const vorher = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    vorher.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aKlar;\nvarying float vKlar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKlar = aKlar;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vKlar;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  if (vKlar > 0.5) {
    float kgR = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    diffuseColor.rgb = vec3(0.9);
    diffuseColor.a = 0.07 + 0.5 * kgR * kgR * kgR;
  }`);
  };
  mat.customProgramCacheKey = () => `${key}-klar`;
  return mat;
}
