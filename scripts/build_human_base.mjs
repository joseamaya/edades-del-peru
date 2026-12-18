import fs from 'fs';
import path from 'path';
import { launchChromium, withViteServer, cliArg } from './lib.mjs';

/**
 * Build the Caral worker GLB from pinned CC0 sources (Quaternius Universal Base
 * Characters + Universal Animation Library) plus project-authored cotton cloth
 * generated from the base body surface.
 *
 * Usage: node scripts/build_human_base.mjs [--out=src/assets/models/human_base.glb]
 *        node scripts/build_human_base.mjs --hero --out=src/assets/models/manco_capac_hero.glb
 *        node scripts/build_human_base.mjs --hero-female --out=review/hero_base_f_raw.glb  (heroine base: body only)
 *
 * Sources are fetched from the pinned mirror commit and verified by SHA-256.
 * The generated GLB owns one skeleton, the body/hair meshes and the worker
 * clips; tools and the carry bundle stay runtime attachments. The visible skin gets the art-direction
 * proportions (head/hands +12 %, waist/chest taper) before the garments are derived from it.
 */
const PIN = '1e83864f55ff8646e929ac9b73faa75df29161de';
const BASE = `https://raw.githubusercontent.com/Dallolz/moorfall-assets/${PIN}`;
const SOURCES = {
  base: {
    url: `${BASE}/characters/Superhero_Female.glb`,
    sha256: 'bfdb850a4b0725f19ec6f41b02203c2ae6ac76974ddf2ff270f92b63fea104b7',
  },
  hair: {
    url: `${BASE}/hair/Hair_Long.glb`,
    sha256: 'f8122525f83525c65fa6a6fb9869e6a4eb21045248c55e6e513646dbf9cb60de',
  },
  male: {
    url: `${BASE}/characters/Superhero_Male.glb`,
    sha256: '5011951317431872ba7d9310b3bd953a9387e68f83e35c6f091395b8a49dc3ee',
  },
  maleHair: {
    url: `${BASE}/hair/Hair_SimpleParted.glb`,
    sha256: '1f21aeef18109c81080cb01bbbe4ad80e95550ca3e89e51f762e6d6df1981c13',
  },
  ual1: {
    url: `${BASE}/animations/UAL1.glb`,
    sha256: '69591853d817488edaa8fd9bf8fc1d821eaeaf789f8627b3cd23b41c4ed67997',
  },
  ual2: {
    url: `${BASE}/animations/UAL2.glb`,
    sha256: '0815dd05531cae9bc313fc9c0ba81330bc72f8e19ec45f73738e74ddc5796a43',
  },
  // Project-authored clip (`scripts/blender/build_rifle_clip.py`): the recoil `Pistol_Shoot` lacks.
  project: {
    url: '/art-src/blender/exports/clips/rifle_shoot.glb',
    sha256: '6bd3f1a9555220cfac4a6c26ac8d761b38e14c363b20400a374e9b5b512e30b2',
  },
};
const CLIPS = [
  ['ual1', 'Idle_Loop'],
  ['ual1', 'Walk_Loop'],
  ['ual1', 'Jog_Fwd_Loop'],
  ['ual2', 'Farm_Harvest'],
  ['ual2', 'TreeChopping_Loop'],
  ['ual2', 'Walk_Carry_Loop'],
  ['ual1', 'Push_Loop'],
  ['ual1', 'Punch_Jab'],
  ['ual1', 'Pistol_Shoot'],
  // The rifleman's kick, built from Pistol_Shoot on the same skeleton.
  ['project', 'Rifle_Shoot'],
  // Combat and death states used by the ayllu/Ayar presentation; the generic UAL clips are CC0.
  ['ual2', 'Sword_Regular_A'],
  ['ual2', 'OverhandThrow'],
  ['ual1', 'Death01'],
  ['ual1', 'Hit_Chest'],
];
const heroFemale = process.argv.includes('--hero-female');
const hero = process.argv.includes('--hero') || heroFemale;
const HERO_CLIPS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sword_Regular_A', 'Death01', 'Hit_Chest'];
const outFile = path.resolve(cliArg('out', 'review/human_base_test.glb'));

const { base, close } = await withViteServer({ optimizeDeps: { noDiscovery: true } });
const browser = await launchChromium();
const page = await browser.newPage();
try {
  await page.goto(`${base}/?noloop=1`, { waitUntil: 'domcontentloaded' });
  const result = await page.evaluate(
    async ({ sources, clipsSpec, hero, heroFemale, heroClips }) => {
      const THREE = await import('/node_modules/three/build/three.module.js');
      const { GLTFLoader, GLTFExporter } = await import('/scripts/gltf_tools.mjs');
      const { HUMAN_HAIR, HUMAN_SKIN } = await import('/src/model/defs/people.ts');

      const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
      const load = async (entry, name) => {
        const response = await fetch(entry.url);
        if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
        const buffer = await response.arrayBuffer();
        const digest = hex(await crypto.subtle.digest('SHA-256', buffer));
        if (digest !== entry.sha256) throw new Error(`${name}: SHA-256 mismatch (${digest})`);
        return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, '', resolve, reject));
      };

      const [baseGltf, maleGltf, hairGltf, maleHairGltf, ual1, ual2, project] = await Promise.all([
        load(sources.base, 'base'),
        load(sources.male, 'male'),
        load(sources.hair, 'hair'),
        load(sources.maleHair, 'maleHair'),
        load(sources.ual1, 'ual1'),
        load(sources.ual2, 'ual2'),
        load(sources.project, 'project'),
      ]);

      const skinned = (root) => {
        const found = [];
        root.traverse((object) => {
          if (object.isSkinnedMesh) found.push(object);
        });
        return found;
      };
      const femaleMeshes = skinned(baseGltf.scene);
      const maleMeshes = skinned(maleGltf.scene);
      if (!femaleMeshes.length || !maleMeshes.length) throw new Error('base has no skinned mesh');
      const largest = (meshes) =>
        meshes.reduce((a, b) => (a.geometry.attributes.position.count > b.geometry.attributes.position.count ? a : b));
      const femaleBody = femaleMeshes.find((mesh) => mesh.name === 'Superhero_Female') ?? largest(femaleMeshes);
      const maleBody = largest(maleMeshes);
      const femaleEyes = femaleMeshes.find((mesh) => mesh.name === 'Eyes');
      const femaleBrows = femaleMeshes.find((mesh) => mesh.name === 'Eyebrows');
      const maleEyes = maleMeshes.find((mesh) => mesh.name === 'Face.001') ?? femaleEyes;
      const maleBrows =
        maleMeshes.find((mesh) => mesh.name === 'Face') ??
        maleMeshes.find((mesh) => mesh.material?.name === 'MI_Hair_1');
      const skeleton = femaleBody.skeleton;
      const boneIndex = new Map(skeleton.bones.map((bone, index) => [bone.name, index]));
      const bindMatrix = femaleBody.bindMatrix.clone();
      femaleBody.name = 'Body_f';
      if (femaleEyes) femaleEyes.name = 'Eyes_f';
      baseGltf.scene.updateMatrixWorld(true);
      maleGltf.scene.updateMatrixWorld(true);

      const rebind = (sourceMesh, name = sourceMesh.name) => {
        const remap = sourceMesh.skeleton.bones.map((bone) => boneIndex.get(bone.name));
        if (remap.some((index) => index === undefined)) {
          throw new Error(`${sourceMesh.name}: bone names do not match the base skeleton`);
        }
        const geometry = sourceMesh.geometry.clone();
        const skinIndex = geometry.getAttribute('skinIndex');
        if (!skinIndex) throw new Error(`${sourceMesh.name}: no skinIndex`);
        for (let i = 0; i < skinIndex.count; i++) {
          skinIndex.setX(i, remap[skinIndex.getX(i)]);
          skinIndex.setY(i, remap[skinIndex.getY(i)]);
          skinIndex.setZ(i, remap[skinIndex.getZ(i)]);
          skinIndex.setW(i, remap[skinIndex.getW(i)]);
        }
        skinIndex.needsUpdate = true;
        const mesh = new THREE.SkinnedMesh(geometry, sourceMesh.material.clone());
        mesh.name = name;
        mesh.bindMode = sourceMesh.bindMode;
        mesh.bind(skeleton, sourceMesh.bindMatrix);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        sourceMesh.updateWorldMatrix(true, false);
        sourceMesh.matrixWorld.decompose(mesh.position, mesh.quaternion, mesh.scale);
        baseGltf.scene.add(mesh);
        return mesh;
      };

      const femaleHairMesh = skinned(hairGltf.scene)[0];
      if (!femaleHairMesh) throw new Error('female hair has no skinned mesh');
      const femaleHair = rebind(femaleHairMesh, 'Hair_f');
      femaleHair.material.color.set(HUMAN_HAIR);
      const maleHairMesh = skinned(maleHairGltf.scene)[0];
      if (!maleHairMesh) throw new Error('male hair has no skinned mesh');
      const maleHair = rebind(maleHairMesh, 'Hair_m');
      maleHair.material.color.set(HUMAN_HAIR);
      const addedMaleBody = rebind(maleBody, 'Body_m');
      // The fingers follow the hand bone (a still, open hand) on both bodies. The male body rides the female
      // skeleton, whose knuckles sit ~9 cm inside his, so a curling clip turned his fingers around foreign
      // joints and flung them off the palm in strips; the female fist folded her fingers through the palm
      // and showed their inner faces as dark shards.
      for (const body of [femaleBody, addedMaleBody]) {
        const skinIndex = body.geometry.getAttribute('skinIndex');
        const handOf = (name) => (name.endsWith('_l') ? 'hand_l' : 'hand_r');
        const finger = /^(index|middle|ring|pinky|thumb)_/;
        for (let i = 0; i < skinIndex.count; i++) {
          for (let k = 0; k < 4; k++) {
            const name = skeleton.bones[skinIndex.getComponent(i, k)]?.name ?? '';
            if (finger.test(name)) skinIndex.setComponent(i, k, boneIndex.get(handOf(name)));
          }
        }
        skinIndex.needsUpdate = true;
      }
      if (maleEyes) rebind(maleEyes, 'Eyes_m');

      // Recolour the exposed skin to the shared darker Andean palette while
      // preserving the source shading and the dark facial features. The hip
      // mask still hides the CC0 underwear.
      const recolorBody = (bodyMesh) => {
        const bodyMaterial = bodyMesh.material.clone();
        bodyMesh.material = bodyMaterial;
        if (!bodyMaterial.map?.image) return;
        const image = bodyMaterial.map.image;
        const width = image.width;
        const height = image.height;
        const makeMask = () => {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#fff';
          return { canvas, ctx };
        };
        const hip = makeMask();
        const waist = makeMask();
        const faceMask = makeMask();
        const bodyMask = makeMask();
        const geometry = bodyMesh.geometry;
        const positions = geometry.getAttribute('position');
        const uvs = geometry.getAttribute('uv');
        const skinIndices = geometry.getAttribute('skinIndex');
        const skinWeights = geometry.getAttribute('skinWeight');
        const index = geometry.index;
        const triangles = index ? index.count / 3 : positions.count / 3;
        const faceBones = ['Head', 'neck_01'];
        // The upper arm too: below the short sleeve the source texture's light suit sleeve showed as a pale
        // band between the hem and the elbow.
        const bodyBones = [
          'hand_l',
          'hand_r',
          'upperarm_l',
          'upperarm_r',
          'lowerarm_l',
          'lowerarm_r',
          'thigh_l',
          'thigh_r',
          'calf_l',
          'calf_r',
          'foot_l',
          'foot_r',
          'ball_l',
          'ball_r',
        ];
        const faceJoints = new Set(faceBones.map((name) => boneIndex.get(name)).filter((v) => v !== undefined));
        const bodyJoints = new Set(bodyBones.map((name) => boneIndex.get(name)).filter((v) => v !== undefined));
        const flip = bodyMaterial.map.flipY ? (v) => 1 - v : (v) => v;
        const fill = (ctx, ia, ib, ic) => {
          ctx.beginPath();
          ctx.moveTo(uvs.getX(ia) * width, flip(uvs.getY(ia)) * height);
          ctx.lineTo(uvs.getX(ib) * width, flip(uvs.getY(ib)) * height);
          ctx.lineTo(uvs.getX(ic) * width, flip(uvs.getY(ic)) * height);
          ctx.closePath();
          ctx.fill();
        };
        const dominantJoint = (i) => {
          let best = 0;
          for (let k = 1; k < 4; k++) {
            if (skinWeights.getComponent(i, k) > skinWeights.getComponent(i, best)) best = k;
          }
          return skinIndices.getComponent(i, best);
        };
        for (let t = 0; t < triangles; t++) {
          const ia = index ? index.getX(t * 3) : t * 3;
          const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
          const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
          const isHip = [ia, ib, ic].every((i) => {
            const y = positions.getY(i);
            return y >= 0.62 && y <= 1.08 && Math.abs(positions.getX(i)) < 0.42 && Math.abs(positions.getZ(i)) < 0.32;
          });
          if (isHip) fill(hip.ctx, ia, ib, ic);
          // The waist between the tunic hem and the wrap, which a stride uncovers.
          const isWaist = [ia, ib, ic].every((i) => {
            const y = positions.getY(i);
            return y >= 0.9 && y <= 1.25 && Math.abs(positions.getX(i)) < 0.42 && Math.abs(positions.getZ(i)) < 0.32;
          });
          if (isWaist) fill(waist.ctx, ia, ib, ic);
          const jointsOf = [ia, ib, ic].map(dominantJoint);
          if (jointsOf.every((joint) => faceJoints.has(joint))) fill(faceMask.ctx, ia, ib, ic);
          if (jointsOf.every((joint) => bodyJoints.has(joint))) fill(bodyMask.ctx, ia, ib, ic);
        }
        const hipData = hip.ctx.getImageData(0, 0, width, height).data;
        const waistData = waist.ctx.getImageData(0, 0, width, height).data;
        const faceData = faceMask.ctx.getImageData(0, 0, width, height).data;
        const bodyData = bodyMask.ctx.getImageData(0, 0, width, height).data;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const imageData = ctx.getImageData(0, 0, width, height);
        const pixels = imageData.data;
        const target = HUMAN_SKIN.replace('#', '');
        const targetRgb = [
          parseInt(target.slice(0, 2), 16),
          parseInt(target.slice(2, 4), 16),
          parseInt(target.slice(4, 6), 16),
        ];
        for (let i = 0; i < pixels.length; i += 4) {
          const r = pixels[i];
          const g = pixels[i + 1];
          const b = pixels[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          if (hipData[i + 3] !== 0 && max < 80) {
            pixels[i] = 158;
            pixels[i + 1] = 112;
            pixels[i + 2] = 82;
          }
          const shade = 0.72 + 0.45 * ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);
          if (faceData[i + 3] !== 0) {
            // Keep the eyes, brows, mouth and grey sclera; tint only warm skin.
            const saturation = max === 0 ? 0 : (max - min) / max;
            const sclera = max > 190 && saturation < 0.1;
            if (max >= 60 && !sclera) {
              pixels[i] = Math.round(r * 0.15 + targetRgb[0] * shade * 0.85);
              pixels[i + 1] = Math.round(g * 0.15 + targetRgb[1] * shade * 0.85);
              pixels[i + 2] = Math.round(b * 0.15 + targetRgb[2] * shade * 0.85);
            }
          }
          // The source suit's black belt showed below the male tunic hem (blue in the sky-lit shadow): dark
          // waist pixels become skin.
          if (waistData[i + 3] !== 0 && hipData[i + 3] === 0 && max < 80) {
            pixels[i] = Math.round(targetRgb[0] * 0.8);
            pixels[i + 1] = Math.round(targetRgb[1] * 0.8);
            pixels[i + 2] = Math.round(targetRgb[2] * 0.8);
          }
          if (bodyData[i + 3] !== 0 && max >= 50) {
            // Exposed hands/forearms/legs: tint the whole surface (the source
            // body texture may paint light sleeves/leggings there), keeping shadows.
            pixels[i] = Math.round(r * 0.15 + targetRgb[0] * shade * 0.85);
            pixels[i + 1] = Math.round(g * 0.15 + targetRgb[1] * shade * 0.85);
            pixels[i + 2] = Math.round(b * 0.15 + targetRgb[2] * shade * 0.85);
          }
        }
        ctx.putImageData(imageData, 0, 0);
        const skin = new THREE.CanvasTexture(canvas);
        skin.colorSpace = THREE.SRGBColorSpace;
        skin.flipY = bodyMaterial.map.flipY;
        skin.needsUpdate = true;
        bodyMaterial.map = skin;
        bodyMaterial.needsUpdate = true;
      };
      recolorBody(femaleBody);
      recolorBody(addedMaleBody);

      // The source eyebrows are ~1.5k triangles of hair cards. Replace them with
      // two low-poly strips sampled from the same surface so they keep the face
      // readable without doubling the worker's shadow cost.
      const addEyebrows = (sourceBrows, name) => {
        if (!sourceBrows) return;
        const sourcePositions = sourceBrows.geometry.getAttribute('position');
        const headBone = boneIndex.get('Head');
        if (headBone === undefined) throw new Error('Head bone not found');
        const brow = (side) => {
          const points = [];
          for (let i = 0; i < sourcePositions.count; i++) {
            const x = sourcePositions.getX(i);
            if (side > 0 ? x >= 0 : x < 0) {
              points.push({ x, y: sourcePositions.getY(i), z: sourcePositions.getZ(i) });
            }
          }
          const minX = Math.min(...points.map((p) => p.x));
          const maxX = Math.max(...points.map((p) => p.x));
          const columns = 5;
          const positions = [];
          const normals = [];
          const skinIndex = [];
          const skinWeight = [];
          const indices = [];
          for (let c = 0; c < columns; c++) {
            const x0 = minX + ((maxX - minX) * c) / columns;
            const x1 = minX + ((maxX - minX) * (c + 1)) / columns;
            const column = points.filter((p) => p.x >= x0 && (c === columns - 1 ? p.x <= x1 : p.x < x1));
            const sample = column.length ? column : points;
            const y = sample.reduce((sum, p) => sum + p.y, 0) / sample.length;
            const z = Math.max(...sample.map((p) => p.z)) + 0.001;
            const x = (x0 + x1) / 2;
            for (const dy of [-0.006, 0.006]) {
              positions.push(x, y + dy, z);
              normals.push(0, 0, 1);
              skinIndex.push(headBone, 0, 0, 0);
              skinWeight.push(1, 0, 0, 0);
            }
            if (c > 0) {
              const a = (c - 1) * 2;
              const b = c * 2;
              indices.push(a, a + 1, b, a + 1, b + 1, b);
            }
          }
          return { positions, normals, skinIndex, skinWeight, indices };
        };
        const halves = [brow(1), brow(-1)];
        const positions = [];
        const normals = [];
        const skinIndex = [];
        const skinWeight = [];
        const indices = [];
        let offset = 0;
        for (const half of halves) {
          positions.push(...half.positions);
          normals.push(...half.normals);
          skinIndex.push(...half.skinIndex);
          skinWeight.push(...half.skinWeight);
          indices.push(...half.indices.map((index) => index + offset));
          offset += half.positions.length / 3;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
        geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
        geometry.setIndex(indices);
        geometry.computeBoundingSphere();
        const material = new THREE.MeshStandardMaterial({
          color: 0x2a1c12,
          roughness: 0.95,
          side: THREE.DoubleSide,
        });
        const brows = new THREE.SkinnedMesh(geometry, material);
        brows.name = name;
        brows.bind(skeleton, bindMatrix);
        brows.castShadow = true;
        brows.receiveShadow = true;
        brows.frustumCulled = false;
        baseGltf.scene.add(brows);
      };
      addEyebrows(femaleBrows, 'Eyebrows_f');
      addEyebrows(maleBrows, 'Eyebrows_m');
      femaleBrows?.removeFromParent();

      // Bake the art-direction proportions into the visible skin before the garments are derived from it.
      // The head and hands are +12 % around their bone pivots and the waist/chest get a gentle taper. Keep
      // the constants and bands in sync with `scripts/blender/bake_character_proportions.py`, the hero path;
      // doing it here keeps the worker's welded vertices (a Blender round-trip split them and grew the GLB
      // by 0.17 MB).
      const bakeProportions = (meshes) => {
        const head = skeleton.bones.find((bone) => bone.name === 'Head');
        const pelvis = skeleton.bones.find((bone) => bone.name === 'pelvis');
        const hands = ['hand_l', 'hand_r']
          .map((name) => skeleton.bones.find((bone) => bone.name === name))
          .filter(Boolean);
        if (!head || !pelvis) throw new Error('proportion pass: missing Head/pelvis');
        const taper = (t) => {
          if (t <= 0.25) return 1;
          if (t <= 0.45) return 1 + (0.97 - 1) * ((t - 0.25) / 0.2);
          if (t <= 0.75) return 0.97 + (1.04 - 0.97) * ((t - 0.45) / 0.3);
          return 1.04 + (1 - 1.04) * Math.min(1, (t - 0.75) / 0.25);
        };
        for (const mesh of meshes) {
          mesh.updateWorldMatrix(true, false);
          const position = mesh.geometry.getAttribute('position');
          const skinIndex = mesh.geometry.getAttribute('skinIndex');
          const skinWeight = mesh.geometry.getAttribute('skinWeight');
          if (!skinIndex || !skinWeight) continue;
          const pivot = (bone) => mesh.worldToLocal(bone.getWorldPosition(new THREE.Vector3()));
          const headPivot = pivot(head);
          const pelvisPivot = pivot(pelvis);
          // The fingers and thumb follow their hand: scaling only the palm's vertices pulled the palm away
          // from the fingers and tore the hand into loose strips.
          const handPivots = new Map();
          for (const hand of hands) {
            const handPivot = pivot(hand);
            hand.traverse((bone) => {
              if (bone.isBone) handPivots.set(bone.name, handPivot);
            });
          }
          const span = Math.max(1e-4, headPivot.y - pelvisPivot.y);
          for (let i = 0; i < position.count; i++) {
            let x = position.getX(i);
            let y = position.getY(i);
            let z = position.getZ(i);
            if (y > pelvisPivot.y && y < headPivot.y) {
              x = pelvisPivot.x + (x - pelvisPivot.x) * taper((y - pelvisPivot.y) / span);
            }
            let best = 0;
            for (let k = 1; k < 4; k++) {
              if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
            }
            const bone = skeleton.bones[skinIndex.getComponent(i, best)];
            if (bone === head) {
              x = headPivot.x + (x - headPivot.x) * 1.12;
              y = headPivot.y + (y - headPivot.y) * 1.12;
              z = headPivot.z + (z - headPivot.z) * 1.12;
            } else if (handPivots.has(bone?.name)) {
              const handPivot = handPivots.get(bone.name);
              x = handPivot.x + (x - handPivot.x) * 1.12;
              y = handPivot.y + (y - handPivot.y) * 1.12;
              z = handPivot.z + (z - handPivot.z) * 1.12;
            }
            position.setXYZ(i, x, y, z);
          }
          position.needsUpdate = true;
        }
      };
      if (!hero) {
        // The hero base intentionally stays unscaled: `bake_character_proportions.py` applies the same pass
        // once in Blender, so running it here too would double the head/hand scale and the taper.
        const proportionMeshes = [
          'Body_f',
          'Body_m',
          'Hair_f',
          'Hair_m',
          'Eyes_f',
          'Eyes_m',
          'Eyebrows_f',
          'Eyebrows_m',
        ]
          .map((name) => baseGltf.scene.getObjectByName(name))
          .filter((object) => object?.isSkinnedMesh);
        bakeProportions(proportionMeshes);
      }

      /**
       * Let a body-offset shell hang like cloth. Around the torso axis, every vertex of the front and back
       * is pushed out to the widest point of the shell within `HANG` metres above it (and one angular bin
       * either side), so the cloth falls from the chest over the under-bust, the cleavage and the waist,
       * and from the shoulder blades over the small of the back. Only the torso core (|x| < `CORE`) is
       * moved and sampled: the sleeves and the sides stay where they were, so the arms do not cut through
       * a widened side. Positions only ever move outward, so the body cannot poke through. Normals are
       * rebuilt smooth across the duplicated clip vertices.
       */
      const drapeShell = (p, n, indices, { bottomY, topY, frontOnly = false, minY = -Infinity }) => {
        const CORE = 0.16;
        const HANG = 0.3;
        const BINS = 48;
        const STEP = 0.02;
        const count = p.length / 3;
        let zMin = Infinity;
        let zMax = -Infinity;
        for (let i = 0; i < count; i++) {
          zMin = Math.min(zMin, p[i * 3 + 2]);
          zMax = Math.max(zMax, p[i * 3 + 2]);
        }
        const zc = (zMin + zMax) / 2;
        const rows = Math.ceil((topY - bottomY) / STEP) + 2;
        const grid = new Float32Array(BINS * rows);
        const cell = (i) => {
          const x = p[i * 3];
          const y = p[i * 3 + 1];
          const z = p[i * 3 + 2] - zc;
          const theta = Math.atan2(z, x);
          const bin = Math.floor(((theta + Math.PI) / (Math.PI * 2)) * BINS) % BINS;
          const row = Math.max(0, Math.min(rows - 1, Math.floor((y - bottomY) / STEP)));
          return { x, z, bin, row, r: Math.hypot(x, z) };
        };
        for (let i = 0; i < count; i++) {
          const c = cell(i);
          if (Math.abs(c.x) >= CORE) continue;
          grid[c.row * BINS + c.bin] = Math.max(grid[c.row * BINS + c.bin], c.r);
        }
        // The hang field per cell: the widest core point up to HANG above, and across three bins (22°)
        // either side, so the cloth bridges a cleft instead of dipping into it: the cleavage in front and,
        // at the back, the hem that dipped between the buttocks into a dark notch.
        const hangRows = Math.round(HANG / STEP);
        const span = 3;
        let field = new Float32Array(BINS * rows);
        for (let row = 0; row < rows; row++) {
          for (let bin = 0; bin < BINS; bin++) {
            let m = 0;
            for (let r2 = row; r2 <= Math.min(rows - 1, row + hangRows); r2++) {
              for (let d = -span; d <= span; d++) m = Math.max(m, grid[r2 * BINS + ((bin + d + BINS) % BINS)]);
            }
            field[row * BINS + bin] = m;
          }
        }
        // Blur it, or the 2 cm rows and the angular bins show as terraces in the shading.
        for (let pass = 0; pass < 3; pass++) {
          const next = new Float32Array(field.length);
          for (let row = 0; row < rows; row++) {
            for (let bin = 0; bin < BINS; bin++) {
              let sum = 0;
              let weight = 0;
              for (let dr = -1; dr <= 1; dr++) {
                const r2 = row + dr;
                if (r2 < 0 || r2 >= rows) continue;
                for (let d = -1; d <= 1; d++) {
                  const v = field[r2 * BINS + ((bin + d + BINS) % BINS)];
                  if (v <= 0) continue;
                  const w = (dr === 0 ? 2 : 1) * (d === 0 ? 2 : 1);
                  sum += v * w;
                  weight += w;
                }
              }
              next[row * BINS + bin] = weight ? sum / weight : 0;
            }
          }
          field = next;
        }
        // Bilinear sample of the field at a continuous angle and height.
        const sample = (theta, y) => {
          const fb = ((theta + Math.PI) / (Math.PI * 2)) * BINS - 0.5;
          const fr = Math.max(0, Math.min(rows - 1.001, (y - bottomY) / STEP - 0.5));
          const b0 = Math.floor(fb);
          const r0 = Math.floor(fr);
          const tb = fb - b0;
          const tr = fr - r0;
          const at = (row, bin) => field[row * BINS + ((bin + BINS) % BINS)];
          const top = at(r0, b0) * (1 - tb) + at(r0, b0 + 1) * tb;
          const bottom = at(r0 + 1, b0) * (1 - tb) + at(r0 + 1, b0 + 1) * tb;
          return top * (1 - tr) + bottom * tr;
        };
        for (let i = 0; i < count; i++) {
          const c = cell(i);
          if (c.r < 1e-4) continue;
          // Full hang inside the core, fading out to the sleeves; eased in across the sides too, so the
          // side seam keeps the body's line.
          const core = Math.max(0, Math.min(1, (CORE + 0.04 - Math.abs(c.x)) / 0.08));
          const front = Math.min(1, Math.abs(c.z) / c.r / 0.6);
          // `frontOnly` (the hero) leaves the back on the body shell, under the rigid mantle; `minY` keeps the
          // hang above the crotch so the long hem does not fill the gap between the legs. Both ease over 5 cm.
          const facing = frontOnly ? Math.max(0, Math.min(1, c.z / c.r / 0.3)) : 1;
          const above = Math.max(0, Math.min(1, (p[i * 3 + 1] - minY) / 0.05));
          const target = Math.max(c.r, sample(Math.atan2(c.z, c.x), p[i * 3 + 1]));
          const r = c.r + (target - c.r) * core * front * facing * above;
          p[i * 3] = (c.x / c.r) * r;
          p[i * 3 + 2] = zc + (c.z / c.r) * r;
        }
        // Smooth normals: the clip duplicates vertices per triangle, so accumulate by position.
        const key = (i) => `${p[i * 3].toFixed(4)},${p[i * 3 + 1].toFixed(4)},${p[i * 3 + 2].toFixed(4)}`;
        const sums = new Map();
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        const c = new THREE.Vector3();
        for (let t = 0; t < indices.length; t += 3) {
          const [ia, ib, ic] = [indices[t], indices[t + 1], indices[t + 2]];
          a.fromArray(p, ia * 3);
          b.fromArray(p, ib * 3);
          c.fromArray(p, ic * 3);
          const face = new THREE.Vector3().subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b));
          for (const i of [ia, ib, ic]) {
            const k = key(i);
            const sum = sums.get(k) ?? new THREE.Vector3();
            sums.set(k, sum.add(face));
          }
        }
        for (let i = 0; i < count; i++) {
          const sum = sums.get(key(i));
          if (!sum || sum.lengthSq() < 1e-12) continue;
          const normal = sum.clone().normalize();
          // Keep the source winding: flip if the rebuilt normal disagrees with the body's.
          const dot = normal.x * n[i * 3] + normal.y * n[i * 3 + 1] + normal.z * n[i * 3 + 2];
          if (dot < 0) normal.negate();
          n[i * 3] = normal.x;
          n[i * 3 + 1] = normal.y;
          n[i * 3 + 2] = normal.z;
        }
      };

      /**
       * Pulls the open edges of a body-derived shell (neck, sleeves, hem) down to `gap` above the body they
       * were offset from and smooths each edge loop. Keep `gap` above the body's decimation error (~2 cm):
       * the shipped body is simplified after the tunic is derived from it, and at 6 mm it poked through
       * every tucked edge as dark teeth. The clipped edges followed the body triangles and, standing
       * a full offset off the skin, read as torn cloth with a lip; a skirt crossing the hem showed through it as
       * shards. Tucked, the edge meets the (cloth-painted) body and slips under the next garment.
       */
      const tuckBorders = (p, n, under, indices, gap) => {
        const count = p.length / 3;
        const key = (i) =>
          `${Math.round(under[i * 3] * 1e4)},${Math.round(under[i * 3 + 1] * 1e4)},${Math.round(under[i * 3 + 2] * 1e4)}`;
        const keys = Array.from({ length: count }, (_, i) => key(i));
        const edges = new Map();
        for (let t = 0; t < indices.length; t += 3) {
          for (let e = 0; e < 3; e++) {
            const a = keys[indices[t + e]];
            const b = keys[indices[t + ((e + 1) % 3)]];
            if (a === b) continue;
            const k = a < b ? `${a}|${b}` : `${b}|${a}`;
            edges.set(k, (edges.get(k) ?? 0) + 1);
          }
        }
        const neighbours = new Map();
        for (const [k, uses] of edges) {
          if (uses !== 1) continue;
          const [a, b] = k.split('|');
          if (!neighbours.has(a)) neighbours.set(a, []);
          if (!neighbours.has(b)) neighbours.set(b, []);
          neighbours.get(a).push(b);
          neighbours.get(b).push(a);
        }
        const verts = new Map();
        for (let i = 0; i < count; i++) {
          if (!neighbours.has(keys[i])) continue;
          if (!verts.has(keys[i])) verts.set(keys[i], []);
          verts.get(keys[i]).push(i);
        }
        const position = new Map();
        for (const [k, list] of verts) {
          const i = list[0];
          position.set(k, [
            under[i * 3] + n[i * 3] * gap,
            under[i * 3 + 1] + n[i * 3 + 1] * gap,
            under[i * 3 + 2] + n[i * 3 + 2] * gap,
          ]);
        }
        for (let pass = 0; pass < 3; pass++) {
          const next = new Map();
          for (const [k, pos] of position) {
            const ring = neighbours.get(k).filter((other) => position.has(other));
            if (ring.length !== 2) {
              next.set(k, pos);
              continue;
            }
            const a = position.get(ring[0]);
            const b = position.get(ring[1]);
            next.set(
              k,
              pos.map((value, axis) => value * 0.5 + (a[axis] + b[axis]) * 0.25),
            );
          }
          for (const [k, pos] of next) position.set(k, pos);
        }
        // The rows behind the edge ease toward the body over `FADE`: with only the edge tucked, the next
        // row still hung at the full drape and stood up as flaps round the neckline.
        const FADE = 0.05;
        const edgePoints = [...verts.values()].map((list) => list[0]);
        for (let i = 0; i < count; i++) {
          if (verts.has(keys[i])) continue;
          let nearest = Infinity;
          for (const e of edgePoints) {
            const d = Math.hypot(
              under[i * 3] - under[e * 3],
              under[i * 3 + 1] - under[e * 3 + 1],
              under[i * 3 + 2] - under[e * 3 + 2],
            );
            if (d < nearest) nearest = d;
          }
          if (nearest >= FADE) continue;
          const w = (1 - nearest / FADE) ** 2;
          for (let axis = 0; axis < 3; axis++) {
            const tucked = under[i * 3 + axis] + n[i * 3 + axis] * gap;
            p[i * 3 + axis] += (tucked - p[i * 3 + axis]) * w;
          }
        }
        for (const [k, list] of verts) {
          const pos = position.get(k);
          for (const i of list) {
            p[i * 3] = pos[0];
            p[i * 3 + 1] = pos[1];
            p[i * 3 + 2] = pos[2];
          }
        }
        // Relax the band behind the edge: the clipped cut leaves slivers whose inner corners sit at uneven
        // tuck weights, and with only the edge loop smoothed they stood out as saw teeth along the male
        // sleeves. The edge stays where it is; the cloth within `FADE` of it moves toward its neighbours.
        const adjacency = new Map();
        for (let t = 0; t < indices.length; t += 3) {
          for (let e = 0; e < 3; e++) {
            const a = keys[indices[t + e]];
            const b = keys[indices[t + ((e + 1) % 3)]];
            if (a === b) continue;
            if (!adjacency.has(a)) adjacency.set(a, new Set());
            if (!adjacency.has(b)) adjacency.set(b, new Set());
            adjacency.get(a).add(b);
            adjacency.get(b).add(a);
          }
        }
        const firstOf = new Map();
        const band = new Set();
        for (let i = 0; i < count; i++) {
          if (!firstOf.has(keys[i])) firstOf.set(keys[i], i);
          if (verts.has(keys[i])) continue;
          for (const e of edgePoints) {
            if (
              Math.hypot(
                under[i * 3] - under[e * 3],
                under[i * 3 + 1] - under[e * 3 + 1],
                under[i * 3 + 2] - under[e * 3 + 2],
              ) < FADE
            ) {
              band.add(keys[i]);
              break;
            }
          }
        }
        for (let pass = 0; pass < 4; pass++) {
          const next = new Map();
          for (const k of band) {
            const ring = [...(adjacency.get(k) ?? [])];
            if (!ring.length) continue;
            const i = firstOf.get(k);
            const avg = [0, 0, 0];
            for (const other of ring) {
              const j = firstOf.get(other);
              for (let axis = 0; axis < 3; axis++) avg[axis] += p[j * 3 + axis] / ring.length;
            }
            next.set(
              k,
              [0, 1, 2].map((axis) => p[i * 3 + axis] * 0.5 + avg[axis] * 0.5),
            );
          }
          for (let i = 0; i < count; i++) {
            const pos = next.get(keys[i]);
            if (!pos) continue;
            p[i * 3] = pos[0];
            p[i * 3 + 1] = pos[1];
            p[i * 3 + 2] = pos[2];
          }
        }
      };

      // A short-sleeved cotton tunic derived from the body surface: same skin weights,
      // slightly offset along the normals, with the arms and neck excluded. `drape` lets the front and back
      // fall straight from the chest and the shoulder blades, as woven cotton does, instead of following
      // every hollow of the body: the plain offset shell read as a painted bodysuit. `drape` is `true` or the
      // hero's `{ frontOnly, minY }` limits.
      const makeTunic = (
        sourceBody,
        {
          topY = 1.48,
          bottomY = 0.88,
          sideX = 0.22,
          offset = 0.03,
          drape = true,
          sleeve = 0.15,
          tuck = 0,
          neck = null,
          sleeveBand = false,
        } = {},
      ) => {
        const geometry = sourceBody.geometry;
        const positions = geometry.getAttribute('position');
        const normals = geometry.getAttribute('normal');
        const uvs = geometry.getAttribute('uv');
        const skinIndex = geometry.getAttribute('skinIndex');
        const skinWeight = geometry.getAttribute('skinWeight');
        const index = geometry.index;
        const triangles = index ? index.count / 3 : positions.count / 3;

        const vertex = (i) => ({
          x: positions.getX(i),
          y: positions.getY(i),
          z: positions.getZ(i),
          nx: normals.getX(i),
          ny: normals.getY(i),
          nz: normals.getZ(i),
          u: uvs.getX(i),
          v: uvs.getY(i),
          si: [0, 1, 2, 3].map((j) => skinIndex.getComponent(i, j)),
          sw: [0, 1, 2, 3].map((j) => skinWeight.getComponent(i, j)),
        });
        const lerp = (a, b, t) => ({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: a.z + (b.z - a.z) * t,
          nx: a.nx + (b.nx - a.nx) * t,
          ny: a.ny + (b.ny - a.ny) * t,
          nz: a.nz + (b.nz - a.nz) * t,
          u: a.u + (b.u - a.u) * t,
          v: a.v + (b.v - a.v) * t,
          si: a.si.slice(),
          sw: a.sw.slice(),
        });
        const clip = (poly, nx, ny, nz, d) => clipBy(poly, (v) => nx * v.x + ny * v.y + nz * v.z + d);
        // Keeps the part of the polygon where `f <= 0`, cutting each edge where `f` crosses zero (linearly
        // interpolated, which is exact for a plane and close enough for the neck cylinder).
        const clipBy = (poly, f) => {
          const out = [];
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i];
            const b = poly[(i + 1) % poly.length];
            const da = f(a);
            const db = f(b);
            const insideA = da <= 0;
            const insideB = db <= 0;
            if (insideA) out.push(a);
            if (insideA !== insideB && Math.abs(da - db) > 1e-8) out.push(lerp(a, b, da / (da - db)));
          }
          return out;
        };

        const p = [];
        const n = [];
        const uv = [];
        const si = [];
        const sw = [];
        const indices = [];
        // The body point under each shell vertex, for `tuck`.
        const under = [];
        const planes = [
          [0, 1, 0, -topY],
          [0, -1, 0, bottomY],
          [0, 0, 1, -sideX],
          [0, 0, -1, -sideX],
        ];
        /**
         * The sleeve ends `sleeve` metres down the upper arm, cut square to the bone. The old cut was a
         * vertical plane at |x| = sideX through the sloping bind-pose arm: a long oblique ellipse whose
         * sliver triangles straddled the shoulder and the upper-arm weights and tore into shards once
         * posed. The plane only cuts the arm's own triangles (the arm bones carry most of their weight), so
         * it cannot slice the torso it passes behind; the outer x plane still bounds the stray rest.
         */
        const bindInverse = sourceBody.bindMatrixInverse;
        const bonePosition = (name) => {
          const i = sourceBody.skeleton.bones.findIndex((bone) => bone.name === name);
          if (i < 0) throw new Error(`bone ${name} not found`);
          const world = sourceBody.skeleton.boneInverses[i].clone().invert();
          return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(bindInverse, world));
        };
        const armSides = ['l', 'r'].map((side) => {
          const shoulder = bonePosition(`upperarm_${side}`);
          const elbow = bonePosition(`lowerarm_${side}`);
          const axis = elbow.clone().sub(shoulder).normalize();
          const cut = shoulder.clone().addScaledVector(axis, sleeve);
          const bones = new Set();
          sourceBody.skeleton.bones
            .find((bone) => bone.name === `upperarm_${side}`)
            .traverse((bone) => {
              const i = sourceBody.skeleton.bones.indexOf(bone);
              if (i >= 0) bones.add(i);
            });
          return { plane: [axis.x, axis.y, axis.z, -axis.dot(cut)], bones, x: Math.sign(shoulder.x), shoulder, axis };
        });
        const outerX = sideX + 0.25;
        // How far from the arm's axis the sleeve cut reaches: past the upper arm's surface, short of the chest.
        const SLEEVE_REACH = 0.09;
        /**
         * `neck: { rx, rz, front, above, below }`: a round neckline instead of the flat `topY` cut. An elliptic cylinder
         * around the neck bone, pushed `front` metres forward, removes the cloth inside it, so the edge runs
         * round the base of the neck where the shoulders rise into it; `topY` then only trims the head. The
         * flat cut at 1.48 m crossed the male chest below the shoulders and left a straight line there. The
         * cylinder only reaches `below` under the neck bone; `above` is a safety trim well over the shoulders.
         */
        const neckBone = neck ? bonePosition('neck_01') : null;
        const neckCut = neckBone
          ? // Inside the cylinder and above the neckline's base: unbounded below, the cylinder also cut a
            // slit down the hollow of the spine and a V between the pectorals.
            (v) =>
              Math.min(
                1 - ((v.x - neckBone.x) / neck.rx) ** 2 - ((v.z - neckBone.z - neck.front) / neck.rz) ** 2,
                (v.y - (neckBone.y - neck.below)) / 0.05,
              )
          : null;
        // The neck and head themselves go by their skin weights, not by a height: the male trapezius rises
        // well above the female's, so a flat trim low enough to clear her jaw cut his shoulders off.
        const headBones = new Set();
        if (neckBone) {
          sourceBody.skeleton.bones
            .find((bone) => bone.name === 'neck_01')
            .traverse((bone) => {
              const i = sourceBody.skeleton.bones.indexOf(bone);
              if (i >= 0) headBones.add(i);
            });
          planes[0][3] = -(neckBone.y + neck.above);
        }
        for (let t = 0; t < triangles; t++) {
          const ia = index ? index.getX(t * 3) : t * 3;
          const ib = index ? index.getX(t * 3 + 1) : t * 3 + 1;
          const ic = index ? index.getX(t * 3 + 2) : t * 3 + 2;
          let poly = [vertex(ia), vertex(ib), vertex(ic)];
          const triPlanes = [...planes, [1, 0, 0, -outerX], [-1, 0, 0, -outerX]];
          for (const [nx, ny, nz, d] of triPlanes) {
            poly = clip(poly, nx, ny, nz, d);
            if (poly.length < 3) break;
          }
          // The sleeve ends where the arm crosses its plane, within `SLEEVE_REACH` of the arm's axis: one
          // continuous cut for every triangle, whatever its weights. Gated by arm weight, the arm's
          // triangles were cut and their torso-weighted neighbours were not, and the seam between the two
          // ran along the sleeve's edge as saw teeth. Under the arm the cut curves into the side as an
          // armhole, which the arm hides.
          for (const arm of armSides) {
            if (poly.length < 3) break;
            if (!poly.some((v) => Math.sign(v.x) === arm.x && Math.abs(v.x) > 0.06)) continue;
            poly = clipBy(poly, (v) => {
              const rel = new THREE.Vector3(v.x, v.y, v.z).sub(arm.shoulder);
              const along = rel.dot(arm.axis);
              const fromAxis = rel.addScaledVector(arm.axis, -along).length();
              const [nx, ny, nz, d] = arm.plane;
              // Kept where f <= 0: before the plane, or clear of the arm.
              return Math.min(nx * v.x + ny * v.y + nz * v.z + d, SLEEVE_REACH - fromAxis);
            });
          }
          if (poly.length < 3) continue;
          if (headBones.size) {
            const onHead =
              poly.reduce(
                (sum, v) => sum + v.si.reduce((w, bone, k) => w + (headBones.has(bone) ? v.sw[k] : 0), 0),
                0,
              ) / poly.length;
            if (onHead >= 0.5) continue;
          }
          if (neckCut && poly.length >= 3) poly = clipBy(poly, neckCut);
          if (poly.length < 3) continue;
          const base = p.length / 3;
          for (const v of poly) {
            under.push(v.x, v.y, v.z);
            p.push(v.x + v.nx * offset, v.y + v.ny * offset, v.z + v.nz * offset);
            n.push(v.nx, v.ny, v.nz);
            uv.push(v.u, v.v);
            si.push(...v.si);
            sw.push(...v.sw);
          }
          for (let i = 1; i < poly.length - 1; i++) indices.push(base, base + i, base + i + 1);
        }
        // The drape grid spans the cloth actually kept: with the neckline, that is above the old 1.48 m top,
        // and the rows over it were all clamped into the top one and stood up as spikes.
        const drapeTop = neckBone ? neckBone.y + neck.above : topY;
        if (drape) drapeShell(p, n, indices, { bottomY, topY: drapeTop, ...(drape === true ? {} : drape) });
        if (tuck > 0) tuckBorders(p, n, under, indices, tuck);
        if (sleeveBand) {
          // A woven border round each sleeve opening: a short band just over the cut, following the
          // sleeve's outline angle by angle. It gives the opening a finished edge instead of the cut cloth's
          // paper-thin, ragged line, as the bordered openings of Andean tunics have.
          const BAND_SEGMENTS = 24;
          for (const arm of armSides) {
            const cutAlong = sleeve;
            const side = new THREE.Vector3(1, 0, 0).cross(arm.axis);
            if (side.lengthSq() < 1e-6) side.set(0, 0, 1);
            side.normalize();
            const other = arm.axis.clone().cross(side).normalize();
            const reach = new Array(BAND_SEGMENTS).fill(0);
            const nearest = new Array(BAND_SEGMENTS).fill(-1);
            const rel = new THREE.Vector3();
            for (let i = 0; i < p.length / 3; i++) {
              rel.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).sub(arm.shoulder);
              const along = rel.dot(arm.axis);
              if (Math.abs(along - cutAlong) > 0.03) continue;
              const x = rel.dot(side);
              const y = rel.dot(other);
              const r = Math.hypot(x, y);
              if (r > SLEEVE_REACH + 0.04) continue;
              const k =
                Math.round(((Math.atan2(y, x) / (Math.PI * 2)) * BAND_SEGMENTS + BAND_SEGMENTS) % BAND_SEGMENTS) %
                BAND_SEGMENTS;
              if (r > reach[k]) {
                reach[k] = r;
                nearest[k] = i;
              }
            }
            if (nearest.some((i) => i < 0)) continue;
            const base = p.length / 3;
            for (const [offset, grow] of [
              [-0.02, 0.003],
              [-0.008, 0.008],
              [0.016, 0.009],
              [0.026, 0.002],
            ]) {
              for (let k = 0; k < BAND_SEGMENTS; k++) {
                const a = (k / BAND_SEGMENTS) * Math.PI * 2;
                const r = reach[k] + grow;
                const point = arm.shoulder
                  .clone()
                  .addScaledVector(arm.axis, cutAlong + offset)
                  .addScaledVector(side, Math.cos(a) * r)
                  .addScaledVector(other, Math.sin(a) * r);
                const j = nearest[k];
                p.push(point.x, point.y, point.z);
                under.push(point.x, point.y, point.z);
                n.push(
                  Math.cos(a) * side.x + Math.sin(a) * other.x,
                  Math.cos(a) * side.y + Math.sin(a) * other.y,
                  Math.cos(a) * side.z + Math.sin(a) * other.z,
                );
                uv.push(k / BAND_SEGMENTS, offset);
                si.push(si[j * 4], si[j * 4 + 1], si[j * 4 + 2], si[j * 4 + 3]);
                sw.push(sw[j * 4], sw[j * 4 + 1], sw[j * 4 + 2], sw[j * 4 + 3]);
              }
            }
            for (let row = 0; row < 3; row++) {
              for (let k = 0; k < BAND_SEGMENTS; k++) {
                const q = base + row * BAND_SEGMENTS + k;
                const r = base + row * BAND_SEGMENTS + ((k + 1) % BAND_SEGMENTS);
                indices.push(q, r, q + BAND_SEGMENTS, r, r + BAND_SEGMENTS, q + BAND_SEGMENTS);
              }
            }
          }
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        out.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        out.setIndex(indices);
        out.computeBoundingSphere();
        return out;
      };

      const makeTube = ({ topY, bottomY, topRx, topRz, bottomRx, bottomRz, segments, rings }) => {
        const p = [];
        const uv = [];
        const si = [];
        const sw = [];
        const indices = [];
        const pelvis = boneIndex.get('pelvis');
        const thighL = boneIndex.get('thigh_l');
        const thighR = boneIndex.get('thigh_r');
        if (pelvis === undefined || thighL === undefined || thighR === undefined) {
          throw new Error('hip bones not found');
        }
        for (let r = 0; r < rings; r++) {
          const t = r / (rings - 1);
          const y = topY + (bottomY - topY) * t;
          const rx = topRx + (bottomRx - topRx) * t;
          const rz = topRz + (bottomRz - topRz) * t;
          for (let s = 0; s < segments; s++) {
            const a = (s / segments) * Math.PI * 2;
            const fold = 1 + 0.02 * Math.sin(a * 7 + r * 0.9) + 0.008 * Math.sin(a * 3 - r * 1.7);
            const x = Math.cos(a) * rx * fold;
            const z = Math.sin(a) * rz * fold;
            p.push(x, y, z);
            uv.push((s / segments) * 2, t * 1.5);
            const lower = Math.min(1, Math.max(0, (topY - y) / (topY - bottomY)));
            const thigh = x >= 0 ? thighL : thighR;
            si.push(pelvis, thigh, 0, 0);
            sw.push(1 - lower * 0.55, lower * 0.55, 0, 0);
          }
        }
        for (let r = 0; r < rings - 1; r++) {
          for (let s = 0; s < segments; s++) {
            const a = r * segments + s;
            const b = r * segments + ((s + 1) % segments);
            const c = (r + 1) * segments + s;
            const d = (r + 1) * segments + ((s + 1) % segments);
            indices.push(a, b, c, b, d, c);
          }
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        out.setIndex(indices);
        out.computeVertexNormals();
        out.computeBoundingSphere();
        return out;
      };

      /**
       * A skirt or wrap that hangs from the hips like cloth instead of the stiff cone `makeTube` makes.
       *
       * - Fitted: each ring follows this body's outline at its height (arms and hands left out), angle by
       *   angle, plus `ease` (above the shipped body's ~2 cm decimation error), and never narrows below the
       *   ring above it, so the cloth falls from the widest
       *   point of the hips over the thighs instead of standing off them as a lampshade.
       * - Pleats: vertical folds that deepen toward the hem, so the light draws the cloth.
       * - A turned hem: the last ring folds back up inside by `hem`, so the edge has a body instead of a
       *   paper-thin line.
       * - Weights: the pelvis at the waist, easing toward the thighs at the hem; left and right blend across
       *   the front and back instead of switching at the centre, where the old tube creased on every stride.
       */
      const makeSkirt = (
        sourceBody,
        {
          topY,
          bottomY,
          rings = 11,
          segments = 56,
          ease = 0.03,
          hemEase = 0.075,
          pleats = 14,
          depth = 0.014,
          hem = 0.02,
          legWeight = 0.72,
        },
      ) => {
        const geometry = sourceBody.geometry;
        const positions = geometry.getAttribute('position');
        const skinIndex = geometry.getAttribute('skinIndex');
        const skinWeight = geometry.getAttribute('skinWeight');
        const names = skeleton.bones.map((bone) => bone.name);
        const limb = /arm|hand|thumb|index|middle|ring|pinky/i;
        const torsoVertex = [];
        for (let i = 0; i < positions.count; i++) {
          let best = 0;
          for (let j = 1; j < 4; j++) if (skinWeight.getComponent(i, j) > skinWeight.getComponent(i, best)) best = j;
          torsoVertex.push(!limb.test(names[skinIndex.getComponent(i, best)] ?? ''));
        }
        // The ring centre: the middle of the hips' front-to-back extent at the waist.
        let zMin = Infinity;
        let zMax = -Infinity;
        for (let i = 0; i < positions.count; i++) {
          if (!torsoVertex[i] || Math.abs(positions.getY(i) - topY) > 0.03) continue;
          zMin = Math.min(zMin, positions.getZ(i));
          zMax = Math.max(zMax, positions.getZ(i));
        }
        const cz = Number.isFinite(zMin) ? (zMin + zMax) / 2 : 0;
        const reachAt = (y) => {
          const reach = new Array(segments).fill(0);
          for (let i = 0; i < positions.count; i++) {
            // A tall window, reaching further down than up: the decimated body is sparse, and the ring has
            // to clear everything between it and the next ring below.
            const dy = positions.getY(i) - y;
            if (!torsoVertex[i] || dy > 0.03 || dy < -0.06) continue;
            const x = positions.getX(i);
            const z = positions.getZ(i) - cz;
            const bin = Math.round(((Math.atan2(z, x) / (Math.PI * 2)) * segments + segments) % segments) % segments;
            reach[bin] = Math.max(reach[bin], Math.hypot(x, z));
          }
          // Empty bins (the gap between the legs) take their neighbours' reach; then two smoothing passes.
          for (let pass = 0; pass < segments && reach.some((r) => r === 0); pass++) {
            for (let k = 0; k < segments; k++) {
              if (reach[k] > 0) continue;
              const l = reach[(k + segments - 1) % segments];
              const r = reach[(k + 1) % segments];
              if (l > 0 || r > 0) reach[k] = Math.max(l, r);
            }
          }
          for (let pass = 0; pass < 2; pass++) {
            const prev = reach.slice();
            for (let k = 0; k < segments; k++) {
              reach[k] = Math.max(
                prev[k],
                (prev[(k + segments - 1) % segments] + 2 * prev[k] + prev[(k + 1) % segments]) / 4,
              );
            }
          }
          return reach;
        };
        const thighL = boneIndex.get('thigh_l');
        const thighR = boneIndex.get('thigh_r');
        const pelvis = boneIndex.get('pelvis');
        if (pelvis === undefined || thighL === undefined || thighR === undefined)
          throw new Error('hip bones not found');
        const p = [];
        const uv = [];
        const si = [];
        const sw = [];
        const indices = [];
        let above = null;
        const ringRadii = [];
        for (let r = 0; r < rings; r++) {
          const t = r / (rings - 1);
          const y = topY + (bottomY - topY) * t;
          const reach = reachAt(y);
          const radii = reach.map((d, k) => {
            const fitted = d + ease + (hemEase - ease) * t;
            return above ? Math.max(fitted, above[k] + 0.002) : fitted;
          });
          above = radii;
          ringRadii.push(radii);
        }
        const pushVertex = (x, y, z, u, v, lower) => {
          // Left/right thigh blend across the front and back, over ±8 cm.
          const side = Math.min(1, Math.max(0, (x + 0.08) / 0.16));
          const leg = lower * legWeight;
          si.push(pelvis, thighL, thighR, 0);
          sw.push(1 - leg, leg * side, leg * (1 - side), 0);
          p.push(x, y, z);
          uv.push(u, v);
        };
        for (let r = 0; r < rings; r++) {
          const t = r / (rings - 1);
          const y = topY + (bottomY - topY) * t;
          for (let k = 0; k < segments; k++) {
            const a = (k / segments) * Math.PI * 2;
            // Pleats start flat at the waistband and deepen toward the hem.
            const fold = 1 + (depth / 0.3) * t * Math.sin(a * pleats + 0.6 * Math.sin(a * 3));
            const radius = ringRadii[r][k] * fold;
            pushVertex(Math.cos(a) * radius, y, cz + Math.sin(a) * radius, (k / segments) * 2, t * 1.5, t);
          }
        }
        // The turned hem: one more ring, folded up inside the last. It starts from its own copy of the bottom
        // ring: sharing those vertices averaged the skirt's outward normals with the fold's inward ones, and
        // the hem shaded as dark and light teeth.
        if (hem > 0) {
          const last = (rings - 1) * segments;
          for (let k = 0; k < segments; k++) {
            const i = last + k;
            pushVertex(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], uv[i * 2], uv[i * 2 + 1], 1);
          }
          for (let k = 0; k < segments; k++) {
            const a = (k / segments) * Math.PI * 2;
            const fold = 1 + (depth / 0.3) * Math.sin(a * pleats + 0.6 * Math.sin(a * 3));
            const radius = ringRadii[rings - 1][k] * fold - 0.006;
            pushVertex(
              Math.cos(a) * radius,
              bottomY + hem,
              cz + Math.sin(a) * radius,
              (k / segments) * 2,
              1.5 + hem,
              1,
            );
          }
        }
        const total = rings + (hem > 0 ? 2 : 0);
        for (let r = 0; r < total - 1; r++) {
          if (hem > 0 && r === rings - 1) continue; // The bottom ring and its copy are one edge, not a band.
          for (let k = 0; k < segments; k++) {
            const a = r * segments + k;
            const b = r * segments + ((k + 1) % segments);
            const c = (r + 1) * segments + k;
            const d = (r + 1) * segments + ((k + 1) % segments);
            indices.push(a, b, c, b, d, c);
          }
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        out.setIndex(indices);
        out.computeVertexNormals();
        out.computeBoundingSphere();
        return out;
      };

      /**
       * A cloth sash fitted over the tunic and the lower garment's waist: each ring follows the outline of
       * the tunic's vertices at its height and of the lower garment's top ring, plus `margin`, and every
       * vertex takes the skin weights of the nearest tunic vertex, so the sash moves with the cloth it binds.
       * The old free tube stood 5–7 cm off the draped waist, showed its dark inside and, with its lower ring
       * weighted to the thighs, dipped into a point over the groin on every stride.
       */
      const makeSash = (tunic, lower, { topY = 0.985, bottomY = 0.925, segments = 32, margin = 0.008 } = {}) => {
        const tp = tunic.getAttribute('position');
        const legBones = new Set(
          skeleton.bones
            .filter((bone) => /^(thigh|calf|foot|ball)_/.test(bone.name))
            .map((bone) => boneIndex.get(bone.name)),
        );
        const ti = tunic.getAttribute('skinIndex');
        const tw = tunic.getAttribute('skinWeight');
        const p = [];
        const uv = [];
        const si = [];
        const sw = [];
        const indices = [];
        // The band, plus a lip at each edge turned in onto the cloth, so the open tube does not show its
        // dark inside from the game camera.
        const ringRows = [
          { y: topY + 0.006, margin: -0.006 },
          { y: topY, margin },
          { y: (topY + bottomY) / 2, margin },
          { y: bottomY, margin },
          { y: bottomY - 0.006, margin: -0.006 },
        ];
        const rings = ringRows.length;
        for (let r = 0; r < rings; r++) {
          const t = r / (rings - 1);
          const { y, margin: ringMargin } = ringRows[r];
          const points = [];
          for (let i = 0; i < tp.count; i++) {
            if (Math.abs(tp.getY(i) - y) <= 0.012) points.push([tp.getX(i), tp.getZ(i)]);
          }
          for (let k = 0; k < 24; k++) {
            const a = (k / 24) * Math.PI * 2;
            points.push([Math.cos(a) * lower.rx * 1.03, Math.sin(a) * lower.rz * 1.03]);
          }
          let minX = Infinity;
          let maxX = -Infinity;
          let minZ = Infinity;
          let maxZ = -Infinity;
          for (const [x, z] of points) {
            minX = Math.min(minX, x);
            maxX = Math.max(maxX, x);
            minZ = Math.min(minZ, z);
            maxZ = Math.max(maxZ, z);
          }
          const cx = (minX + maxX) / 2;
          const cz = (minZ + maxZ) / 2;
          // The outline angle by angle (the widest point in each sector, smoothed), not an ellipse: the
          // draped tunic is flat in front, and an ellipse holding it stood off the sides and showed the gap.
          const reach = new Array(segments).fill(0);
          for (const [x, z] of points) {
            const a = Math.atan2(z - cz, x - cx);
            const k = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / ((Math.PI * 2) / segments)) % segments;
            const r = Math.hypot(x - cx, z - cz);
            for (const dk of [-1, 0, 1]) {
              const j = (k + dk + segments) % segments;
              reach[j] = Math.max(reach[j], r);
            }
          }
          for (let pass = 0; pass < 2; pass++) {
            const prev = reach.slice();
            for (let k = 0; k < segments; k++) {
              reach[k] = Math.max(
                prev[k],
                (prev[(k + segments - 1) % segments] + prev[k] * 2 + prev[(k + 1) % segments]) / 4,
              );
            }
          }
          for (let k = 0; k < segments; k++) {
            const a = (k / segments) * Math.PI * 2;
            const x = cx + Math.cos(a) * (reach[k] + ringMargin);
            const z = cz + Math.sin(a) * (reach[k] + ringMargin);
            p.push(x, y, z);
            uv.push(k / segments, t);
            let best = 0;
            let bestD = Infinity;
            for (let i = 0; i < tp.count; i++) {
              const d = (tp.getX(i) - x) ** 2 + (tp.getY(i) - y) ** 2 + (tp.getZ(i) - z) ** 2;
              if (d < bestD) {
                bestD = d;
                best = i;
              }
            }
            // Without the leg bones: the draped front near the groin carries thigh weight, which bent the
            // sash into a point. What is left is renormalised.
            const bones = [ti.getX(best), ti.getY(best), ti.getZ(best), ti.getW(best)];
            const weights = [tw.getX(best), tw.getY(best), tw.getZ(best), tw.getW(best)].map((w, k) =>
              legBones.has(bones[k]) ? 0 : w,
            );
            const total = weights.reduce((a, b) => a + b, 0);
            si.push(...(total > 0 ? bones : [boneIndex.get('pelvis'), 0, 0, 0]));
            sw.push(...(total > 0 ? weights.map((w) => w / total) : [1, 0, 0, 0]));
          }
        }
        for (let r = 0; r < rings - 1; r++) {
          for (let k = 0; k < segments; k++) {
            const a = r * segments + k;
            const b = r * segments + ((k + 1) % segments);
            const c = (r + 1) * segments + k;
            const d = (r + 1) * segments + ((k + 1) % segments);
            indices.push(a, b, c, b, d, c);
          }
        }
        const out = new THREE.BufferGeometry();
        out.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
        out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
        out.setIndex(indices);
        out.computeVertexNormals();
        out.computeBoundingSphere();
        return out;
      };

      const weaveCanvas = document.createElement('canvas');
      weaveCanvas.width = weaveCanvas.height = 256;
      const weaveCtx = weaveCanvas.getContext('2d');
      weaveCtx.fillStyle = '#cdbb95';
      weaveCtx.fillRect(0, 0, 256, 256);
      weaveCtx.globalAlpha = 0.16;
      weaveCtx.strokeStyle = '#8d7a58';
      for (let i = 0; i < 256; i += 4) {
        weaveCtx.beginPath();
        weaveCtx.moveTo(i, 0);
        weaveCtx.lineTo(i, 256);
        weaveCtx.stroke();
        weaveCtx.beginPath();
        weaveCtx.moveTo(0, i);
        weaveCtx.lineTo(256, i);
        weaveCtx.stroke();
      }
      weaveCtx.globalAlpha = 1;
      const weave = new THREE.CanvasTexture(weaveCanvas);
      weave.colorSpace = THREE.SRGBColorSpace;
      weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
      weave.repeat.set(4, 4);
      const cotton = new THREE.MeshStandardMaterial({
        map: weave,
        color: 0xffffff,
        roughness: 0.96,
        metalness: 0,
        side: THREE.DoubleSide,
      });
      const sash = new THREE.MeshStandardMaterial({ color: 0x5f442c, roughness: 0.95, side: THREE.DoubleSide });

      const addSkinned = (geometry, material, name, bind = bindMatrix) => {
        const mesh = new THREE.SkinnedMesh(geometry, material);
        mesh.name = name;
        mesh.bind(skeleton, bind);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        baseGltf.scene.add(mesh);
        return mesh;
      };
      // A round neckline a little wider than the neck and scooped forward (see `makeTunic`).
      const WORKER_NECK = { rx: 0.105, rz: 0.095, front: 0.025, above: 0.12, below: 0.06 };
      // The hem ends under the sash, tucked: lower, it crossed the skirt and showed through it as shards.
      const tunicF = addSkinned(
        makeTunic(femaleBody, { bottomY: 0.93, tuck: 0.02, neck: WORKER_NECK, sleeveBand: true }),
        cotton,
        'attire_tunic_f',
      );
      const tunicM = addSkinned(
        makeTunic(addedMaleBody, { sideX: 0.3, bottomY: 0.93, tuck: 0.02, neck: WORKER_NECK, sleeveBand: true }),
        cotton,
        'attire_tunic_m',
        maleBody.bindMatrix,
      );
      if (hero) {
        // The hero's uncu is longer than the worker's: a second silhouette layer under the mantle.
        tunicM.removeFromParent();
        addSkinned(
          // The hero's long uncu hangs in front only and above the crotch: a full hang filled the upper back
          // through the rigid mantle and, below the crotch, pushed the inner thighs out into a bulge between
          // the legs. The back and the hem below 0.9 m keep the body-following shell.
          makeTunic(addedMaleBody, {
            topY: 1.48,
            bottomY: 0.68,
            sideX: 0.34,
            offset: 0.04,
            drape: { frontOnly: true, minY: 0.9 },
          }),
          cotton.clone(),
          'attire_tunic_m',
          maleBody.bindMatrix,
        );
      }
      const skirtF = addSkinned(
        makeSkirt(femaleBody, { topY: 0.97, bottomY: 0.42, rings: 16, hemEase: 0.11, legWeight: 0.85 }),
        cotton,
        'attire_skirt_f',
      );
      const cottonChasqui = cotton.clone();
      cottonChasqui.color.setHex(0xe8d8b8);
      const chasquiSkirtF = addSkinned(
        // It starts under the chasqui's belt (she wears no sash), so the body paint covers the hips up to it.
        makeSkirt(femaleBody, { topY: 0.99, bottomY: 0.5, rings: 15, hemEase: 0.06 }),
        cottonChasqui,
        'attire_skirt_chasqui_f',
      );
      const wrapM = addSkinned(
        // A short wrap: it needs the most room at the hem, where the forward thigh cut through the old
        // tube on every stride.
        makeSkirt(addedMaleBody, { topY: 0.97, bottomY: 0.6, rings: 12, hemEase: 0.06, pleats: 12 }),
        cotton,
        'attire_wrap_m',
        maleBody.bindMatrix,
      );
      const sashChasqui = new THREE.MeshStandardMaterial({
        color: 0x8a3b2a,
        roughness: 0.95,
        side: THREE.DoubleSide,
      });
      const chasquiBelt = addSkinned(
        makeTube({
          topY: 1.04,
          bottomY: 1.0,
          topRx: 0.27,
          topRz: 0.21,
          bottomRx: 0.28,
          bottomRz: 0.22,
          segments: 32,
          rings: 2,
        }),
        sashChasqui,
        'attire_belt_chasqui',
      );
      // One sash per body, fitted to its own tunic over the skirt (f) or the wrap (m).
      // The male-only hero keeps the one `attire_sash`, fitted to its own long uncu.
      const heroTunic = hero ? baseGltf.scene.getObjectByName('attire_tunic_m') : null;
      const belt = heroTunic
        ? addSkinned(makeSash(heroTunic.geometry, { rx: 0.235, rz: 0.18 }), sash, 'attire_sash', maleBody.bindMatrix)
        : addSkinned(makeSash(tunicF.geometry, { rx: 0.23, rz: 0.17 }), sash, 'attire_sash');
      if (!hero) {
        addSkinned(makeSash(tunicM.geometry, { rx: 0.235, rz: 0.18 }), sash, 'attire_sash_m', maleBody.bindMatrix);
      }
      const byName = (gltf, name) => gltf.animations.find((clip) => clip.name === name);
      let animations = [];
      const gltfBySource = { ual1, ual2, project };
      for (const [source, name] of clipsSpec) {
        const gltf = gltfBySource[source];
        // A Blender export names its single action `Animation`; the pipeline owns the clip name.
        const clip = source === 'project' ? gltf?.animations[0] : gltf ? byName(gltf, name) : undefined;
        if (!clip) throw new Error(`missing clip ${name} in ${source}`);
        if (source === 'project') clip.name = name;
        animations.push(clip);
      }

      if (heroFemale) {
        // Heroine base for scripts/blender/hero_sheet/: the female body, hair, eyes and brows only (no
        // garments; the sheet pipeline adds its own) and the hero clips.
        const keep = new Set(['Body_f', 'Hair_f', 'Eyes_f', 'Eyebrows_f']);
        for (const mesh of skinned(baseGltf.scene)) if (!keep.has(mesh.name)) mesh.removeFromParent();
        animations = animations.filter((clip) => heroClips.includes(clip.name));
        if (!skinned(baseGltf.scene).some((mesh) => mesh.name === 'Body_f') || animations.length !== 6) {
          throw new Error(`heroine filter: ${skinned(baseGltf.scene).length} meshes / ${animations.length} clips`);
        }
      } else if (hero) {
        // Male-only Tambotoco hero: drop the female body/garments and the clips a hero never plays.
        for (const name of [
          'Body_f',
          'Hair_f',
          'Eyes_f',
          'Eyebrows_f',
          'attire_tunic_f',
          'attire_skirt_f',
          'attire_skirt_chasqui_f',
          'attire_belt_chasqui',
        ]) {
          baseGltf.scene.getObjectByName(name)?.removeFromParent();
        }
        animations = animations.filter((clip) => heroClips.includes(clip.name));
        if (skinned(baseGltf.scene).length !== 7 || animations.length !== 6) {
          throw new Error(`hero filter: ${skinned(baseGltf.scene).length} meshes / ${animations.length} clips`);
        }
      }

      const bounds = new THREE.Box3().setFromObject(baseGltf.scene);
      const size = new THREE.Vector3();
      bounds.getSize(size);
      const exporter = new GLTFExporter();
      const glb = await exporter.parseAsync(baseGltf.scene, {
        binary: true,
        animations,
        onlyVisible: false,
      });
      const bytes = new Uint8Array(glb);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return {
        base64: btoa(binary),
        size: bytes.length,
        height: size.y,
        width: size.x,
        depth: size.z,
        meshes: skinned(baseGltf.scene).length,
        animations: animations.map((clip) => clip.name),
        baseClips: femaleMeshes.length,
        customMeshes: [
          tunicF.name,
          tunicM.name,
          skirtF.name,
          chasquiSkirtF.name,
          wrapM.name,
          belt.name,
          chasquiBelt.name,
        ],
        hairMaterial: femaleHair.material.name,
        boneCount: skeleton.bones.length,
      };
    },
    { sources: SOURCES, clipsSpec: CLIPS, hero, heroFemale, heroClips: HERO_CLIPS },
  );

  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, Buffer.from(result.base64, 'base64'));
  delete result.base64;
  console.log(JSON.stringify(result, null, 2));
  console.log(`wrote ${outFile}`);
} finally {
  await browser.close();
  await close();
}
