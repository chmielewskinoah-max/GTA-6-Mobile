// Verdichtet eine GLB für das Spiel: Punkte zusammenfassen, Zahlen runden (KHR_mesh_quantization), Meshopt-Kompression (EXT_meshopt_compression).
// Einmalig: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer   ·   Aufruf: node glb_packen.mjs <roh.glb> <ziel.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

const [, , ein, aus] = process.argv;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(ein);
await doc.transform(dedup(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10 }), prune({ keepLeaves: true }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(aus, doc);
console.log(`${ein} ${statSync(ein).size} → ${aus} ${statSync(aus).size} Bytes`);
