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
  caral: '36ec7f5844486dd763a7aa81a9c0c64f8c2076bafe2dae55822d11c896f75e93',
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
  // Carved the Moche river north of the huacas (historical-fidelity pass).
  moche: '4bb4b09f38277905b817068ebed62b0240bd69b843a955742bb80fea9667ea15',
  tambotoco: 'c445e4a92f3d59b21a072b4e765883722ade14c508271aae142d0f7a511576ee',
  wari: '35ca5939afa2c3e02c600fe32a5b0ea7e54addffc7afaeebd6b91daaa492d301',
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
