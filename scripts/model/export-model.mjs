import * as T from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { readFileSync, writeFileSync } from 'node:fs';
globalThis.FileReader = class {
  async readAsArrayBuffer(b) {
    this.result = await b.arrayBuffer();
    this.onloadend();
  }
};
import { character } from '../../src/model/model.js';
const { model, pose } = character(
  readFileSync('assets/sculpt.bin', 'base64'),
  () => new T.Texture(),
);
const nodes = [];
model.traverse((o) => {
  if (o.isBone) nodes.push(o);
  if (!o.isMesh) return;
  const mat = o.material,
    uv = o.geometry.attributes.uv;
  if (uv) for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  o.material = new T.MeshStandardMaterial({
    name: mat.name,
    vertexColors: mat.vertexColors,
    roughness: mat.name === 'Calyx' ? 0.44 : 0.34,
    side: mat.side,
  });
});
const times = Array.from({ length: 1729 }, (_, i) => i / 30);
const tracks = [];
for (const o of nodes)
  for (const prop of ['position', 'quaternion', 'scale']) tracks.push({ o, prop, values: [] });
for (let t of times) {
  pose(t);
  for (let tr of tracks) tr.values.push(...tr.o[tr.prop].toArray());
}
const moving = [];
for (let { o, prop, values } of tracks) {
  const n = prop === 'quaternion' ? 4 : 3;
  if (values.every((a, i) => a === values[i % n])) continue;
  const K = n === 4 ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
  if (n === 4)
    for (let i = 4; i < values.length; i += 4) {
      let dot = 0;
      for (let k = 0; k < 4; k++) dot += values[i + k] * values[i + k - 4];
      if (dot < 0) for (let k = 0; k < 4; k++) values[i + k] *= -1;
    }
  moving.push(new K(o.name + '.' + prop, times, values));
}
pose(0, false);
model.updateMatrixWorld(true);
const clip = new T.AnimationClip('Tomato Groove', 57.6, moving);
const out = await new GLTFExporter().parseAsync(model, { binary: true, animations: [clip] });
const input = Buffer.from(out),
  end = input.readUInt32LE(12) + 20;
const json = JSON.parse(input.subarray(20, end).toString());
let bin = input.subarray(end + 8);
json.images = [];
json.textures = [];
for (let name of ['face', 'body']) {
  const jpg = readFileSync('assets/' + (name === 'face' ? 'lift' : name) + '.jpg');
  const m = json.materials.find((m) => m.name === name);
  m.pbrMetallicRoughness.baseColorTexture = { index: json.textures.length };
  json.textures.push({ source: json.images.length });
  json.images.push({ bufferView: json.bufferViews.length, mimeType: 'image/jpeg' });
  json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: jpg.length });
  bin = Buffer.concat([bin, jpg, Buffer.alloc((4 - (jpg.length % 4)) % 4)]);
}
json.buffers[0].byteLength = bin.length;
let desc = Buffer.from(JSON.stringify(json));
desc = Buffer.concat([desc, Buffer.alloc((4 - (desc.length % 4)) % 4, 32)]);
const header = Buffer.from(input.subarray(0, 20)),
  chunk = Buffer.from(input.subarray(end, end + 8));
chunk.writeUInt32LE(bin.length);
header.writeUInt32LE(desc.length, 12);
header.writeUInt32LE(desc.length + bin.length + 28, 8);
writeFileSync('media/models/Tomato Man.glb', Buffer.concat([header, desc, chunk, bin]));
console.log(json.images.length, json.nodes.length, json.animations[0].channels.length);
