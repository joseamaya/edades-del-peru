import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { ARICA_HEIGHTMAP } from '../src/model/defs/aricaHeightmap';
import { CARAL_HEIGHTMAP } from '../src/model/defs/caralHeightmap';
import { CHANCA_HEIGHTMAP } from '../src/model/defs/chancaHeightmap';
import { CHAVIN_HEIGHTMAP } from '../src/model/defs/chavinHeightmap';
import { CHIMU_HEIGHTMAP } from '../src/model/defs/chimuHeightmap';
import { INDEPENDENCE_HEIGHTMAP } from '../src/model/defs/independenceHeightmap';
import { JUNTA_HEIGHTMAP } from '../src/model/defs/juntaHeightmap';
import { MOCHE_HEIGHTMAP } from '../src/model/defs/mocheHeightmap';
import { QUIPAIPAN_HEIGHTMAP } from '../src/model/defs/quipaipanHeightmap';
import { TAMBOTOCO_HEIGHTMAP } from '../src/model/defs/tambotocoHeightmap';
import { WARI_HEIGHTMAP } from '../src/model/defs/wariHeightmap';
import { YAHUAR_HEIGHTMAP } from '../src/model/defs/yahuarHeightmap';

/** SHA-256 of the Float32Array bytes at the migration commit; pins the lossless decode. */
const EXPECTED: Record<string, string> = {
  // The plaza of June 1880 on 320 m: the Morro sheer to the sea, its long back, the two forts and the Azapa.
  arica: '1a1e5d17657f2ec5cbd1c5e2dfe06043ae9d211e216a0d28385d2b22db3cfd8c',
  // Fractal relief and droplet erosion on the foothills and lomas (scripts/terrain_lib.py); the city
  // terrace, the fords, the beach and the quarries keep their authored shape. The Supe's channel breathes
  // in width and its low water snakes between alternate cobble bars.
  caral: 'acb21139e046e1f459ae0cdd2457533a5ab77b5832087ef5205376cd03ce4193',
  chanca: 'bbd8d0534a82fdd249b139ee0451b439cdc691cf0b23765bc8ac877bed207a14',
  // The Huachecsa is a narrow stream carved through to the Mosna, under steep Conchucos slopes without andenes
  // (no Formative agricultural terraces are documented at Chavín). Fractal relief and droplet erosion on the
  // valley sides; the terrace, the rivers, the ford, the quarries and the canal keep their authored shape.
  chavin: 'd9e46502931f25324053bf8052ba9d6ef41ce7a0964a2eaa9d0aa6dca8ba1323',
  // Rebuilt natively on 320 m: Garcilaso's four valleys with their rivers and fords, the desert between them, the
  // hill of Paramonga and the plain of Chan Chan.
  chimu: '0e96dd5fe7b36d94a7196a143d3631516b5cf72a01c705d4440e6a8593b171fa',
  // Mirrored east-west so Cusco and Sangarará lie north-west of Tinta (historical-fidelity pass).
  // Rebuilt natively on 320 m: the pampa of Junín with its lake, the ravine of Corpahuaico and the pampa of Quinua
  // under the Condorcunca.
  // The lake of Reyes in its border of morass (Miller).
  independence: 'c338baf1ce936de15e10e5a0bbfd2f23c4d4cbd99486bc1f9c4b1ae14c2f281c',
  // Rebuilt natively on 320 m: the Cusco, La Apacheta, the pass and one river with its three fords and its marsh.
  junta: 'eb0284c5fa72cf593c686907180aac581b3a7e19744c8c7d9bb2c153de1b5a7b',
  // Relief and erosion on Cerro Blanco and the foothills, a gently sloping beach on a curving shore; the
  // terraces, the river with its ford, the quebrada and the Recuay camp keep their heights.
  moche: '96094d2c7857fe357fe5543cee4cbb5bd5962d46d486284a055002b9e822a104',
  // Rebuilt natively on 320 m: the army's road, the stream and the sierra, the Cotabamba with its ford and
  // narrow bridge round Huanacu-pampa, the ravine, and the Cusco valley with Quiuipay.
  quipaipan: 'ede107d1f0e1abe16a184d61925681f8e44e82dc32a61c19ea09d4a7c30568da',
  // Rebuilt on the 320 m transect: the cave in the south-west, the valley in the north-east. The
  // acequia's trace falls all the way from the stream to the fields.
  tambotoco: '6324ca0533057406d94c8213cede35be47330134e4278c8510402324d23dde12',
  // Fractal relief and droplet erosion on the puna rims; the pads, the routes, the canal and the quarries keep
  // their authored shape, and the quebradas' beds stay above the water (no pond between capital and Conchopata).
  wari: 'af693ed149bdcaea3da7f97c6582c2233a1dc23a3d54b6ecd51c7a38b133b2aa',
  // The west of the pampa comes down on one bank instead of two rectangular terraces with a pit between them,
  // and the notch between Carmenca and the upper town is an open vale.
  yahuar: '33779067eb48992c16db74cb35e5d304aed367d4cf71dd298fb8339377056e8a',
};

const FIELDS: Record<string, Float32Array> = {
  arica: ARICA_HEIGHTMAP,
  caral: CARAL_HEIGHTMAP,
  chanca: CHANCA_HEIGHTMAP,
  chavin: CHAVIN_HEIGHTMAP,
  chimu: CHIMU_HEIGHTMAP,
  independence: INDEPENDENCE_HEIGHTMAP,
  junta: JUNTA_HEIGHTMAP,
  moche: MOCHE_HEIGHTMAP,
  quipaipan: QUIPAIPAN_HEIGHTMAP,
  tambotoco: TAMBOTOCO_HEIGHTMAP,
  wari: WARI_HEIGHTMAP,
  yahuar: YAHUAR_HEIGHTMAP,
};

describe('authored heightmap identity', () => {
  it('keeps every decoded field bit-identical to the pre-encoding data', () => {
    for (const [name, field] of Object.entries(FIELDS)) {
      const bytes = new Uint8Array(field.buffer, field.byteOffset, field.byteLength);
      expect(createHash('sha256').update(bytes).digest('hex'), name).toBe(EXPECTED[name]);
    }
  });
});
