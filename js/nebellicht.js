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
