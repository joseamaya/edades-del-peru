import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { PNG } from 'pngjs';
import { cliArg } from './lib.mjs';

/**
 * `build_human_base.mjs` tints the skin only inside the triangles that use it. The margin round each piece of the
 * texture kept the source's pale skin, and the mipmaps drew it as a light line on the nape, the wrists and the ankles.
 * Every texel no triangle uses takes the colour of the nearest one in use. Geometry and clips are not re-encoded.
 *
 * Usage: node scripts/bleed_skin_margin.mjs [--file=src/assets/models/human_base.glb]
 */
const MARGIN = 24;
const file = cliArg('file', 'src/assets/models/human_base.glb');
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const root = (await io.read(file)).getRoot();

function covered(texture, width, height) {
  const mask = new Uint8Array(width * height);
  for (const mesh of root.listMeshes())
    for (const primitive of mesh.listPrimitives()) {
      if (primitive.getMaterial()?.getBaseColorTexture() !== texture) continue;
      const uv = primitive.getAttribute('TEXCOORD_0');
      const index = primitive.getIndices();
      const count = index ? index.getCount() : uv.getCount();
      const corner = (i) => {
        const [u, v] = uv.getElement(index ? index.getScalar(i) : i, []);
        return [u * width - 0.5, v * height - 0.5];
      };
      for (let t = 0; t < count; t += 3) {
        const [a, b, c] = [corner(t), corner(t + 1), corner(t + 2)];
        const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (!area) continue;
        const span = (k, size) => [
          Math.max(0, Math.floor(Math.min(a[k], b[k], c[k]))),
          Math.min(size - 1, Math.ceil(Math.max(a[k], b[k], c[k]))),
        ];
        const [x0, x1] = span(0, width);
        const [y0, y1] = span(1, height);
        for (let y = y0; y <= y1; y++)
          for (let x = x0; x <= x1; x++) {
            const side = (p, q) => ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / area;
            if (side(a, b) >= 0 && side(b, c) >= 0 && side(c, a) >= 0) mask[y * width + x] = 1;
          }
      }
    }
  return mask;
}

function bleed({ data, width, height }, mask) {
  let edge = [];
  for (let i = 0; i < mask.length; i++) if (mask[i]) edge.push(i);
  for (let step = 0; step < MARGIN; step++) {
    const next = [];
    for (const i of edge) {
      const x = i % width;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width]) {
        if (j < 0 || j >= width * height || mask[j]) continue;
        mask[j] = 1;
        data.copyWithin(j * 4, i * 4, i * 4 + 4);
        next.push(j);
      }
    }
    edge = next;
  }
}

const glb = fs.readFileSync(file);
const jsonLength = glb.readUInt32LE(12);
const json = JSON.parse(glb.subarray(20, 20 + jsonLength).toString('utf8'));
const bin = glb.subarray(28 + jsonLength);
const replaced = new Map();
const textures = root.listTextures();
for (const material of root.listMaterials()) {
  if (!/^MI_Superhero_/.test(material.getName())) continue;
  const texture = material.getBaseColorTexture();
  const image = Buffer.from(texture.getImage());
  // The stored view is padded past the end of the picture.
  const png = PNG.sync.read(image.subarray(0, image.lastIndexOf('IEND') + 8));
  bleed(png, covered(texture, png.width, png.height));
  const view = json.images[textures.indexOf(texture)].bufferView;
  replaced.set(view, PNG.sync.write(png, { colorType: 2, deflateLevel: 9 }));
}

// Same views in the same order; only the images change length.
const chunks = [];
let offset = 0;
const main = json.bufferViews
  .map((view, i) => ({ view, i, at: view.extensions?.EXT_meshopt_compression ?? view }))
  .filter(({ at }) => at.buffer === 0)
  .sort((a, b) => (a.at.byteOffset ?? 0) - (b.at.byteOffset ?? 0));
for (const { at, i } of main) {
  const start = at.byteOffset ?? 0;
  const bytes = replaced.get(i) ?? bin.subarray(start, start + at.byteLength);
  const padding = Buffer.alloc((4 - (bytes.length % 4)) % 4);
  at.byteOffset = offset;
  at.byteLength = bytes.length;
  chunks.push(bytes, padding);
  offset += bytes.length + padding.length;
}
json.buffers[0].byteLength = offset;
let text = Buffer.from(JSON.stringify(json));
text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(20);
head.write('glTF', 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + text.length + offset, 8);
head.writeUInt32LE(text.length, 12);
head.write('JSON', 16);
const binHead = Buffer.alloc(8);
binHead.writeUInt32LE(offset, 0);
binHead.write('BIN\0', 4);
fs.writeFileSync(file, Buffer.concat([head, text, binHead, ...chunks]));
console.log(`${file}: ${glb.length} -> ${28 + text.length + offset} bytes, ${replaced.size} skins`);
