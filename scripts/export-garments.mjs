import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { garmentIds, garmentMesh } from '../src/garments/mesh.mjs';

const output = process.argv[2] ?? 'models';
await mkdir(output, { recursive: true });
for (const id of garmentIds) {
  const { positions, normals, colors } = garmentMesh(id);
  const attributes = [positions, normals, colors];
  const views = [];
  let offset = 0;
  for (const attribute of attributes) {
    views.push({ buffer: 0, byteOffset: offset, byteLength: attribute.byteLength, target: 34962 });
    offset += attribute.byteLength;
  }
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  positions.forEach((value, i) => {
    const axis = i % 3;
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  });
  const glTF = {
    asset: { version: '2.0', generator: 'Pressing Suivi' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: id, mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, material: 0, mode: 4 }] }],
    materials: [{ doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9 } }],
    buffers: [{ byteLength: offset }],
    bufferViews: views,
    accessors: attributes.map((attribute, index) => ({
      bufferView: index, componentType: 5126, count: attribute.length / 3, type: 'VEC3',
      ...(index === 0 ? { min, max } : {}),
    })),
  };
  const json = Buffer.from(JSON.stringify(glTF), 'utf-8');
  const paddedJson = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)]);
  const binary = Buffer.concat(attributes.map(array => Buffer.from(array.buffer, array.byteOffset, array.byteLength)));
  function header(length, kind) {
    const chunk = Buffer.alloc(8);
    chunk.writeUInt32LE(length);
    chunk.writeUInt32LE(kind, 4);
    return chunk;
  }
  const file = Buffer.alloc(12);
  file.write('glTF');
  file.writeUInt32LE(2, 4);
  file.writeUInt32LE(28 + paddedJson.length + binary.length, 8);
  await writeFile(join(output, id + '.glb'), Buffer.concat([
    file, header(paddedJson.length, 0x4e4f534a), paddedJson, header(binary.length, 0x004e4942), binary,
  ]));
}
