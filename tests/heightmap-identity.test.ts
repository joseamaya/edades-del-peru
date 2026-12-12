import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { ARICA_HEIGHTMAP } from '../src/model/defs/aricaHeightmap';
import { CARAL_HEIGHTMAP } from '../src/model/defs/caralHeightmap';
import { CHANCA_HEIGHTMAP } from '../src/model/defs/chancaHeightmap';
import { CHAVIN_HEIGHTMAP } from '../src/model/defs/chavinHeightmap';
import { CHIMU_HEIGHTMAP } from '../src/model/defs/chimuHeightmap';
import { COLONIAL_HEIGHTMAP } from '../src/model/defs/colonialHeightmap';
import { INDEPENDENCE_HEIGHTMAP } from '../src/model/defs/independenceHeightmap';
import { JUNTA_HEIGHTMAP } from '../src/model/defs/juntaHeightmap';
import { LIMA_HEIGHTMAP } from '../src/model/defs/limaHeightmap';
import { MOCHE_HEIGHTMAP } from '../src/model/defs/mocheHeightmap';
import { TAMBOTOCO_HEIGHTMAP } from '../src/model/defs/tambotocoHeightmap';
import { WARI_HEIGHTMAP } from '../src/model/defs/wariHeightmap';

/** SHA-256 of the Float32Array bytes at the migration commit; pins the lossless decode. */
const EXPECTED: Record<string, string> = {
  // Regenerated with the Morro de Arica plateau (historical-fidelity pass).
  arica: '4505c702fb6056e71cd45eda69a9fc74ac4f919f5f2df99f7ffc74272896fdb6',
  // The sea floor shelves off the beach (a shallow surf band) instead of dropping at the waterline.
  caral: '3de875310bc40e6a53ea40de1bc46c95c1e410d96611271a34938541f909a1b2',
  chanca: 'bbd8d0534a82fdd249b139ee0451b439cdc691cf0b23765bc8ac877bed207a14',
  // The Huachecsa is a narrow stream carved through to the Mosna, under steep Conchucos slopes with andenes.
  chavin: '807acccf8e32b1fbaa6f019559e21e02f6b2d201069085777bc8703ebef464c8',
  chimu: 'df2c5758cfb17b96c242c1bac96b3269de9505136a027da0f07faf591e317040',
  // Mirrored east-west so Cusco and Sangarará lie north-west of Tinta (historical-fidelity pass).
  colonial: 'c80b84e5dbf062b8f4a7bda9763cbdb63513416efb8e80f729cc89b798133023',
  // Mirrored north-south so Ayacucho lies south-east of Junín (historical-fidelity pass).
  independence: '1ec3c83cccbced4eb472a914d71b205ab5d25bb1c62d30e573a65cee90feed06',
  junta: 'af3bfeab230456b3516c21bf18ef046ac830a909651737e64f971a2abde9a03b',
  lima: 'beeb821b5c170a3a3526d2b81817d7a8ed1751365b3a99b7909a206473d26e74',
  // Carved the Moche river north of the huacas and repainted the valley fan, the clay bank and the terraces.
  moche: '2a5af0810697a26b2b9fc86f599c5ccc904bb8134157fe00e5140a5d91d24ead',
  tambotoco: 'c445e4a92f3d59b21a072b4e765883722ade14c508271aae142d0f7a511576ee',
  wari: 'e2e1e0664425cd6a6048a78f56bc178b2705ca40bbf6fdcff81da1f1c6d7ad5d',
};

const FIELDS: Record<string, Float32Array> = {
  arica: ARICA_HEIGHTMAP,
  caral: CARAL_HEIGHTMAP,
  chanca: CHANCA_HEIGHTMAP,
  chavin: CHAVIN_HEIGHTMAP,
  chimu: CHIMU_HEIGHTMAP,
  colonial: COLONIAL_HEIGHTMAP,
  independence: INDEPENDENCE_HEIGHTMAP,
  junta: JUNTA_HEIGHTMAP,
  lima: LIMA_HEIGHTMAP,
  moche: MOCHE_HEIGHTMAP,
  tambotoco: TAMBOTOCO_HEIGHTMAP,
  wari: WARI_HEIGHTMAP,
};

describe('authored heightmap identity', () => {
  it('keeps every decoded field bit-identical to the pre-encoding data', () => {
    for (const [name, field] of Object.entries(FIELDS)) {
      const bytes = new Uint8Array(field.buffer, field.byteOffset, field.byteLength);
      expect(createHash('sha256').update(bytes).digest('hex'), name).toBe(EXPECTED[name]);
    }
  });
});
