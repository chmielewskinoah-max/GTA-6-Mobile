import * as THREE from 'three';

// Lichtflecke, Scheinwerferkegel und Leuchtpunkte werden auf das Bild addiert. Der übliche Nebel mischt
// die helle Nebelfarbe hinein – addiert ergäbe das weiße Punkte im Dunst. Für diese Materialien blendet
// der Nebel das Licht deshalb nur aus.

THREE.ShaderChunk.fog_fragment = `#ifdef NEBEL_LICHT
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      gl_FragColor.rgb *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      gl_FragColor.rgb *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
#else
${THREE.ShaderChunk.fog_fragment}
#endif`;

/** Addierendes Material: im Nebel dunkler werden statt weiß */
export function imNebel(mat) {
  mat.defines = { ...mat.defines, NEBEL_LICHT: '' };
  return mat;
}

// Am Ende der Sichtweite muss der Boden immer weiter reichen als das, was darauf steht – sonst schweben Bäume und
// Häuser in der Luft. Das Gelände wird in 200-m-Kacheln gezeigt, sicher vorhanden ist es im Umkreis Sichtweite + 120 m
// (world.js). Alles andere endet deshalb rundherum bei Sichtweite + 100 m: Ecken dahinter rücken hinter die Bildtiefe.
// Der Umkreis steckt in der Bildtiefe der Kamera (Sichtweite + FERN, siehe main.js); kleine Kameras (Vorschaubilder) sind ausgenommen.
export const FERN = 160;
export const RAND = 100;
/** GLSL: gl_Position hinter die Bildtiefe schieben, wenn der Punkt p (Kameraraum) zu weit weg ist */
export const fernrand = (p) => `{
    float fr = projectionMatrix[3][2] / (projectionMatrix[2][2] + 1.0) - ${(FERN - RAND).toFixed(1)};
    vec3 fh = viewMatrix[1].xyz;
    float fa = length(${p}.xyz - fh * dot(${p}.xyz, fh)) - fr;
    if (fr > 300.0 && fa > 0.0) gl_Position.z = gl_Position.w - fa * (projectionMatrix[2][2] + 1.0);
  }`;

THREE.ShaderChunk.fog_vertex = `${THREE.ShaderChunk.fog_vertex}
#if defined( USE_FOG ) && !defined( BODEN )
  ${fernrand('mvPosition')}
#endif`;

/** Material für den Boden: reicht bis zum Ende der Sicht */
export function alsBoden(mat) {
  mat.defines = { ...mat.defines, BODEN: '' };
  return mat;
}
