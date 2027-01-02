import * as THREE from 'three';
import { isNaturalLook } from './naturalLook';
import { FOW_DIM_GLSL } from './fowGlsl';
import { buildRiverFlowMap, RIVER_FLOW_SIZE } from './riverFlow';
import type { RiverWaterStyle } from '../model/defs/sites';

/**
 * Water with Gerstner waves, fresnel, sun glints, shore foam
 * and specular reflection. Dedicated ShaderMaterial.
 */

/**
 * Resolution of the refraction source relative to the drawing buffer. The pass re-renders the whole scene
 * (same draw calls), so only its fill cost shrinks: half resolution saves ~12 % of the campaign frame.
 * The water samples it as a normalized-UV distortion and a background mix, and the captures disagree with
 * the full-resolution frame on 0.03 % of pixels (mean 0.04/255), so half is visually free (#460).
 */
const REFRACTION_SCALE = 0.5;
/** How far the open sea goes on past the middle of a coastal map, in map sizes: as far as the terrain's apron. */
const SEA_REACH = 4.7;

/**
 * Carry the sheet's seaward (west) edge to the horizon, and its two ends with it: it stopped 300 m out, and from a
 * raised camera the sea ended in a wedge over the apron. Only the outermost vertices move.
 */
export function stretchSea(geo: THREE.BufferGeometry, half: number, reach: number): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const west = x < -half + 0.01;
    if (west) pos.setX(i, -reach);
    if (Math.abs(z) > half - 0.01 && x < -half / 2.5) pos.setZ(i, Math.sign(z) * reach);
  }
  pos.needsUpdate = true;
}

export class Water {
  /** Share of the region's aerial fog applied to the water (a pale sky tint washes dark water out). */
  private fogScale = 1;
  private baseLevel = 0;
  /** Share of the screen-space refraction (a hazy, sunlit bed makes dark water read pale). */
  private refractionScale = 1;
  mesh: THREE.Mesh;
  private uniforms: Record<string, THREE.IUniform>;
  private depthTexture: THREE.DataTexture;
  /** Downstream direction (RG) and channel mask (B) of a flowing river, or a 1x1 empty map. */
  private flowTexture: THREE.DataTexture;
  /** Scene colour with the water hidden, sampled for screen-space refraction. */
  readonly refractionRT: THREE.WebGLRenderTarget;
  /** Waterline x sampled along z, as given to the shader (null: no authored coast). */
  private readonly coastX: readonly number[] | null;
  refractionEnabled = false;

  constructor(
    scene: THREE.Scene,
    heightMap: Float32Array,
    size: number,
    waterLevel = 2.2,
    inland = false,
    /** Waterline x sampled along z (world metres); west of it is sea that must not follow the seasons. */
    coastX: readonly number[] | null = null,
    /** Grid segments per side; 128 default, a low-detail inland scene can pass 64. */
    gridSegments = 128,
  ) {
    const n = Math.round(Math.sqrt(heightMap.length));
    // Half floats, not bytes: 8 bits over 45 m stored the ground in 18 cm steps, so the waterline (where the
    // surface meets the bed) ran in stair steps along every gentle beach. Half floats are filterable in WebGL2.
    const depthData = new Uint16Array(n * n);
    for (let i = 0; i < heightMap.length; i++) {
      depthData[i] = THREE.DataUtils.toHalfFloat(Math.max(0, Math.min(1, heightMap[i] / 45)));
    }
    this.depthTexture = new THREE.DataTexture(depthData, n, n, THREE.RedFormat, THREE.HalfFloatType);
    this.depthTexture.magFilter = THREE.LinearFilter;
    this.depthTexture.minFilter = THREE.LinearFilter;
    this.depthTexture.needsUpdate = true;

    // Placeholder: `Game` sizes it from the drawing buffer right after construction (Water.setSize).
    this.refractionRT = new THREE.WebGLRenderTarget(1024, 1024);

    // One texel per coastline sample (x in world metres, sampled along z). The sea west of it keeps
    // its level while the river follows the flood and the drought.
    const coast = coastX && coastX.length > 1 ? coastX : null;
    this.coastX = coast;
    const coastTexture = new THREE.DataTexture(
      new Float32Array(coast ?? [0]),
      Math.max(1, coast?.length ?? 1),
      1,
      THREE.RedFormat,
      THREE.FloatType,
    );
    if (coast) {
      // Nearest: float textures are not guaranteed to offer linear filtering without an extension.
      // The coastline samples are 2 m apart and the shader ramps the mask over 3 m, so steps are fine.
      coastTexture.magFilter = THREE.NearestFilter;
      coastTexture.minFilter = THREE.NearestFilter;
      coastTexture.needsUpdate = true;
    }

    this.flowTexture = new THREE.DataTexture(new Float32Array([0, 0, 0, 1]), 1, 1, THREE.RGBAFormat, THREE.FloatType);
    this.flowTexture.needsUpdate = true;

    // On coastal maps the water extends beyond the map (sea/horizon).
    // On inland maps (andes/altiplano/jungle) it covers only the map (lakes and rivers).
    const span = inland ? size : size * 2.5;
    const geo = new THREE.PlaneGeometry(span, span, gridSegments, gridSegments);
    geo.rotateX(-Math.PI / 2);
    if (!inland) stretchSea(geo, span / 2, size * SEA_REACH);

    this.uniforms = {
      time: { value: 0 },
      sunDir: { value: new THREE.Vector3(0.5, 0.7, 0.4).normalize() },
      sunColor: { value: new THREE.Color(0xfff2dd) },
      depthColor: { value: new THREE.Color(0x0a3a5a) },
      shallowColor: { value: new THREE.Color(0x1a8a9a) },
      foamColor: { value: new THREE.Color(0xffffff) },
      waveHeight: { value: 0.7 },
      isDay: { value: 1.0 },
      depthMap: { value: this.depthTexture },
      waterLevel: { value: waterLevel },
      coastMap: { value: coastTexture },
      useCoast: { value: coast ? 1 : 0 },
      mapSize: { value: size },
      /** Visual offset of the inland water (the river); the sea ignores it. */
      inlandOffset: { value: 0 },
      depthScale: { value: inland ? 1 : 0.4 },
      fogColor: { value: new THREE.Color(0.8, 0.85, 0.9) },
      fogDensity: { value: 0.0 },
      refractionMap: { value: this.refractionRT.texture },
      refractionStrength: { value: 0.012 },
      refractionAmount: { value: 0.0 },
      sheen: { value: 0.7 },
      foamAmount: { value: 0.55 },
      surf: { value: 0 },
      fowMap: { value: null as THREE.Texture | null },
      fowEnabled: { value: 0 },
      flowMap: { value: this.flowTexture },
      useRiver: { value: 0 },
      riverDeep: { value: new THREE.Color(0x2c463f) },
      riverShallow: { value: new THREE.Color(0x76866a) },
      naturalWater: { value: isNaturalLook() ? 1 : 0 },
      riverSpeed: { value: 1 },
      flowSize: { value: 1 },
      seaDetail: { value: 0 },
      // 0 on low quality: the sea keeps its look but drops the wind-ripple normals (`setLowDetail`).
      waterDetail: { value: 1 },
      /** Where the river meets the sea (x, z) and whether it has a silt plume (z of the vector: 1 on). */
      riverMouth: { value: new THREE.Vector3(0, 0, 0) },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        uniform float time;
        uniform float waveHeight;
        uniform float waterLevel;
        uniform float inlandOffset;
        uniform sampler2D coastMap;
        uniform float useCoast;
        uniform float mapSize;
        uniform sampler2D depthMap;
        uniform float depthScale;
        uniform sampler2D flowMap;
        uniform float useRiver;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying float vWave;
        varying float vLevel;
        varying vec2 vScreen;
        varying float vSea;
        varying vec2 vLocal;
        varying float vCalm;
        varying float vCoastDist;
        uniform float seaDetail;
        void main() {
          vUv = uv;
          vec3 p = position;
          vLocal = position.xz;
          // A river runs calm: the sea's swell would roll across it as broad pale blotches. Past the coast its
          // channel fades into the swell over 30 m instead of running on as a flat stripe through the waves.
          vec2 groundXZ = (modelMatrix * vec4(position, 1.0)).xz;
          vec2 flowUv = groundXZ / mapSize;
          float coastHere = texture2D(coastMap, vec2(clamp(flowUv.y, 0.0, 1.0), 0.5)).r;
          vCoastDist = mix(1e4, groundXZ.x - coastHere, useCoast);
          float riverV = useRiver * texture2D(flowMap, clamp(flowUv, 0.0, 1.0)).b
            * mix(1.0, 1.0 - smoothstep(0.0, 30.0, -vCoastDist), step(0.001, seaDetail));
          float w1 = sin(p.x * 0.12 + time * 1.1) * cos(p.z * 0.09 - time * 0.9);
          float w2 = sin(p.x * 0.24 - time * 1.7 + 2.0) * sin(p.z * 0.2 + time * 1.3);
          float w3 = sin((p.x + p.z) * 0.05 + time * 0.5) * 1.4;
          float disp = (w1 * 0.7 + w2 * 0.35 + w3 * 0.2) * waveHeight;
          // Shallow water calms down: a ford or a sandbar 0.3 m under the surface would otherwise break the
          // surface in every trough and show as dry ground cutting the river (the Mantaro ford in Breña).
          vec2 duv = vec2((uv.x - 0.5) / depthScale + 0.5, (0.5 - uv.y) / depthScale + 0.5);
          // Past the map the bed keeps the map edge's depth and sinks away over a few metres, instead of
          // dropping to 0 at the edge (a straight seam in the sea, parallel to the coast).
          vec2 outsideUv = max(vec2(0.0), max(-duv, duv - 1.0));
          float inDepthMap = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
          float bedFade = mix(inDepthMap, 1.0 - smoothstep(0.0, 0.08, length(outsideUv)), step(0.001, seaDetail));
          float bedH = texture2D(depthMap, clamp(duv, 0.0, 1.0)).r * 45.0 * bedFade;
          float calm = smoothstep(0.1, 1.6, waterLevel - bedH);
          vCalm = calm * (1.0 - 0.95 * riverV);
          p.y += disp * vCalm;
          vWave = w1 + w2;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          // The sea stays put: only inland water (east of the authored coastline) follows the season.
          vec2 muv = wp.xz / mapSize;
          float inMap = step(0.0, muv.x) * step(muv.x, 1.0) * step(0.0, muv.y) * step(muv.y, 1.0);
          float coast = texture2D(coastMap, vec2(clamp(muv.y, 0.0, 1.0), 0.5)).r;
          float inland = mix(1.0, inMap * smoothstep(coast + 1.0, coast + 4.0, wp.x), useCoast);
          wp.y += inlandOffset * inland;
          vSea = useCoast * (1.0 - inland);
          vLevel = waterLevel + inlandOffset * inland;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
          vScreen = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float time;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform vec3 depthColor;
        uniform vec3 shallowColor;
        uniform float sheen;
        uniform float foamAmount;
        uniform float surf;
        uniform vec3 foamColor;
        uniform float isDay;
        uniform sampler2D depthMap;
        uniform float depthScale;
        uniform vec3 fogColor;
        uniform float fogDensity;
        uniform sampler2D refractionMap;
        uniform float refractionStrength;
        uniform float refractionAmount;
        uniform sampler2D fowMap;
        uniform float fowEnabled;
        uniform float mapSize;
        uniform sampler2D flowMap;
        uniform float useRiver;
        uniform vec3 riverDeep;
        uniform vec3 riverShallow;
        uniform float riverSpeed;
        uniform float flowSize;
        uniform float seaDetail;
        uniform float waterDetail;
        uniform vec3 riverMouth;
        uniform float naturalWater;
        uniform float waveHeight;
        varying vec3 vWorldPos;
        varying vec2 vUv;
        varying float vWave;
        varying float vLevel;
        varying vec2 vScreen;
        varying float vSea;
        varying vec2 vLocal;
        varying float vCalm;
        varying float vCoastDist;

        ${FOW_DIM_GLSL}

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        // Ripples of a flowing river in its own frame (x downstream, y across): stretched along the flow and
        // carried downstream, two octaves at different speeds so the pattern never repeats as one block.
        float riverRipple(vec2 q, float t) {
          return noise(vec2(q.x * 0.55 - t, q.y * 2.2)) * 0.6 + noise(vec2(q.x * 1.3 - t * 1.7, q.y * 4.6 + 3.1)) * 0.4;
        }

        void main() {
          vec3 N = normalize(cross(dFdx(vWorldPos), dFdy(vWorldPos)));
          // River coordinates (arc length, offset across, mask), interpolated by hand from the four
          // nearest float texels; the same weights give their slopes across the cell.
          vec2 fp = clamp(vWorldPos.xz / mapSize, 0.0, 1.0) * flowSize - 0.5;
          vec2 fi = floor(fp);
          vec2 ff = fp - fi;
          float fmax = flowSize - 1.0;
          // A map without a river skips the four float fetches (the sea and lagoons of most maps).
          vec4 f00 = vec4(0.0);
          vec4 f10 = vec4(0.0);
          vec4 f01 = vec4(0.0);
          vec4 f11 = vec4(0.0);
          if (useRiver > 0.5) {
            f00 = texture2D(flowMap, (clamp(fi, 0.0, fmax) + 0.5) / flowSize);
            f10 = texture2D(flowMap, (clamp(fi + vec2(1.0, 0.0), 0.0, fmax) + 0.5) / flowSize);
            f01 = texture2D(flowMap, (clamp(fi + vec2(0.0, 1.0), 0.0, fmax) + 0.5) / flowSize);
            f11 = texture2D(flowMap, (clamp(fi + vec2(1.0, 1.0), 0.0, fmax) + 0.5) / flowSize);
          }
          vec4 flowS = mix(mix(f00, f10, ff.x), mix(f01, f11, ff.x), ff.y);
          // The river's own look runs past the coastline and fades into the sea over 30 m (an estuary), instead
          // of stopping at the waterline in a straight seam.
          float estuary = 1.0 - smoothstep(0.0, 30.0, -vCoastDist);
          if (naturalWater > 0.5) estuary = 1.0 - smoothstep(0.0, 75.0, -vCoastDist);
          float river = useRiver * flowS.b * mix(1.0 - vSea, mix(1.0, estuary, vSea), step(0.001, seaDetail));
          if (seaDetail > 0.0 && waterDetail > 0.5) {
            // The swell's own slope (the vertex displacement, differentiated) plus two octaves of wind ripples:
            // the 6 m grid's flat facets read as pale and dark polygons.
            vec2 q = vLocal;
            float a1 = q.x * 0.12 + time * 1.1;
            float b1 = q.y * 0.09 - time * 0.9;
            float a2 = q.x * 0.24 - time * 1.7 + 2.0;
            float b2 = q.y * 0.2 + time * 1.3;
            float e3 = (q.x + q.y) * 0.05 + time * 0.5;
            float amp = waveHeight * vCalm;
            float dhdx = (0.7 * 0.12 * cos(a1) * cos(b1) + 0.35 * 0.24 * cos(a2) * sin(b2) + 0.2 * 1.4 * 0.05 * cos(e3)) * amp;
            float dhdz = (-0.7 * 0.09 * sin(a1) * sin(b1) + 0.35 * 0.2 * sin(a2) * cos(b2) + 0.2 * 1.4 * 0.05 * cos(e3)) * amp;
            vec2 wq = vWorldPos.xz;
            vec2 drift = vec2(time * 0.35, time * 0.22);
            float r0 = noise(wq * 0.5 + drift);
            float rx = noise(wq * 0.5 + drift + vec2(0.08, 0.0)) - r0;
            float rz = noise(wq * 0.5 + drift + vec2(0.0, 0.08)) - r0;
            float s0 = noise(wq * 1.4 - drift * 1.6 + 7.0);
            float sx = noise(wq * 1.4 - drift * 1.6 + 7.0 + vec2(0.08, 0.0)) - s0;
            float sz = noise(wq * 1.4 - drift * 1.6 + 7.0 + vec2(0.0, 0.08)) - s0;
            vec2 ripple = vec2(rx, rz) * 0.9 + vec2(sx, sz) * 0.55;
            vec3 seaN = normalize(vec3(-dhdx - ripple.x, 1.0, -dhdz - ripple.y));
            N = normalize(mix(N, seaN, seaDetail * (1.0 - river)));
          }
          vec2 rq = flowS.rg;
          float rt = time * riverSpeed * 0.55;
          float rh = 0.0;
          if (river > 0.001) {
            // d(s, t)/dx and d(s, t)/dz inside the cell, per metre.
            float texel = mapSize / flowSize;
            vec2 dX = mix(f10.rg - f00.rg, f11.rg - f01.rg, ff.y) / texel;
            vec2 dZ = mix(f01.rg - f00.rg, f11.rg - f10.rg, ff.x) / texel;
            // Ripple slope in river coordinates, carried to the world by the chain rule.
            rh = riverRipple(rq, rt);
            float hs = (riverRipple(rq + vec2(0.35, 0.0), rt) - rh) / 0.35;
            float ht = (riverRipple(rq + vec2(0.0, 0.12), rt) - rh) / 0.12;
            // Where the nearest centreline jumps (across a tight bend), the river coordinates tear between two
            // texels and the chain rule turns that into a wall of slope: drop the ripple there instead.
            float seamless = 1.0 - smoothstep(4.0, 10.0, max(length(dX), length(dZ)));
            vec2 gw = vec2(hs * dX.x + ht * dX.y, hs * dZ.x + ht * dZ.y) * 0.3 * seamless;
            N = normalize(mix(N, normalize(vec3(-gw.x, 1.0, -gw.y)), river));
          }
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

          // real depth from the terrain heightmap (the plane is 4x the map)
          vec2 duv = vec2((vUv.x - 0.5) / depthScale + 0.5, (0.5 - vUv.y) / depthScale + 0.5);
          float inMap = step(0.0, duv.x) * step(duv.x, 1.0) * step(0.0, duv.y) * step(duv.y, 1.0);
          vec2 outsideUv = max(vec2(0.0), max(-duv, duv - 1.0));
          float landH = texture2D(depthMap, clamp(duv, 0.0, 1.0)).r * 45.0
            * mix(inMap, 1.0 - smoothstep(0.0, 0.08, length(outsideUv)), step(0.001, seaDetail));
          float depth = vLevel - landH;
          // do not draw water over solid land (avoids covering the terrain)
          if (inMap > 0.5 && depth < 0.05) discard;
          float deep = smoothstep(0.4, 2.2, depth);
          // Natural water: the bed is uneven, so the depth the eye reads wanders and no colour ends on a line.
          float seen = depth;
          float patchy = 0.5;
          if (naturalWater > 0.5) {
            patchy = noise(vWorldPos.xz * 0.16 + 11.0) * 0.6 + noise(vWorldPos.xz * 0.55 + 3.0) * 0.4;
            seen = max(0.0, depth * (0.7 + 0.6 * patchy));
            deep = smoothstep(0.2, 3.2, seen);
          }

          float ripple = noise(vUv * 40.0 + time * 0.6) * 0.5 + noise(vUv * 90.0 - time * 0.8) * 0.3;
          vec3 base = mix(shallowColor, depthColor, deep);
          // River: silty olive water, paler over the shallow cobbles and darker down the thalweg.
          vec3 riverBase = mix(riverShallow, riverDeep, smoothstep(0.15, 1.1, depth));
          // Natural water: a longer ramp (a ford shades into the pool below it), over a wet, dark margin.
          if (naturalWater > 0.5) {
            riverBase = mix(riverShallow, riverDeep, smoothstep(0.1, 1.7, seen));
            riverBase = mix(riverShallow * 0.62, riverBase, smoothstep(0.03, 0.3, seen));
          }
          // Still inland water on a river map (lagoons, marsh pools behind the beach) is the valley's water, not
          // the sea's: the sea's pale shallow tone made them read as ice.
          float inlandStill = useRiver * (1.0 - vSea) * (1.0 - river) * step(0.001, seaDetail);
          // A still pool is dark peaty water from a few centimetres in, not a pale shallow rim.
          vec3 poolBase = mix(riverShallow, riverDeep * 0.8, smoothstep(0.02, 0.35, depth));
          base = mix(base, riverBase, river);
          base = mix(base, poolBase, inlandStill);
          // The river's silt plume spreads into the sea off its mouth.
          if (riverMouth.z > 0.5) {
            float md = distance(vWorldPos.xz, riverMouth.xy);
            float plume = vSea * exp(-md * md / (2.0 * 24.0 * 24.0)) * (0.55 + 0.45 * noise(vWorldPos.xz * 0.06 + time * 0.03));
            base = mix(base, mix(riverShallow, riverDeep, 0.55), plume * (0.6 + 0.3 * naturalWater));
          }
          base *= 0.85 + 0.15 * mix(ripple, rh, river);

          // lighting
          vec3 L = normalize(sunDir);
          float diff = max(dot(N, L), 0.0);
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 180.0) * 3.2;
          vec3 col = base * (0.25 + diff * 0.75);
          col += sunColor * spec * isDay;
          col += sunColor * pow(max(dot(N, H), 0.0), 24.0) * sheen * isDay;

          // foam on the coast (very shallow depth) and wave crests
          float shoreFoam = (1.0 - smoothstep(0.15, 0.55, depth)) * 0.35;
          float waveFoam = smoothstep(0.55, 0.95, abs(vWave)) * 0.3 * (1.0 - river);
          // Whitecaps break into flecks on the crests, not broad pale bands along the swell.
          float fleck = noise(vWorldPos.xz * 0.9 + time * 0.25) * 0.65 + noise(vWorldPos.xz * 2.3 - time * 0.4) * 0.35;
          waveFoam *= mix(1.0, smoothstep(0.6, 0.8, fleck) * 0.8, seaDetail);
          // Riffles: white streaks where the river runs fast over shallow cobbles (the fords, the bar tails).
          // A broad noise gate breaks them into patches, so the bank is not lined with one white band.
          float riffleGate = smoothstep(0.45, 0.75, noise(vWorldPos.xz * 0.09 + 5.0));
          float riffle = river * smoothstep(0.68, 0.9, rh) * (1.0 - smoothstep(0.12, 0.45, depth)) * riffleGate * 0.45;
          shoreFoam = mix(shoreFoam, shoreFoam * 0.35 * riffleGate, river);
          // Still water has no surf or whitecaps: the foam ring round each marsh pool read as ice.
          shoreFoam *= 1.0 - inlandStill;
          waveFoam *= 1.0 - inlandStill;
          // Surf on a sea beach: crests run in over the shallow shelf and wash up as a white swash line.
          float surfZone = (1.0 - smoothstep(0.1, 0.95, depth)) * vSea * surf;
          float surfPhase = depth * 13.0 + time * 1.3 + noise(vWorldPos.xz * 0.12) * 2.5;
          float crest = smoothstep(0.72, 0.97, sin(surfPhase) * 0.5 + 0.5);
          float swash = (1.0 - smoothstep(0.05, 0.3, depth)) * (0.55 + 0.45 * sin(time * 0.9 + vWorldPos.z * 0.08));
          float surfFoam = surfZone * (crest * 0.9 + swash * 0.8) * (0.7 + 0.3 * ripple);
          // Natural water: the swash breaks into tongues along the beach instead of one unbroken white line.
          if (naturalWater > 0.5) {
            float tongue = noise(vec2(vWorldPos.z * 0.22, time * 0.12)) * 0.6 + noise(vWorldPos.xz * 0.7 - time * 0.15) * 0.4;
            surfFoam *= 0.18 + 0.82 * smoothstep(0.38, 0.68, tongue);
            shoreFoam *= smoothstep(0.35, 0.7, tongue);
          }
          float foam = clamp(shoreFoam + waveFoam + surfFoam + riffle, 0.0, 1.0);
          col = mix(col, foamColor, foam * foamAmount);

          // screen-space refraction of the scene behind the surface (seabed)
          if (refractionAmount > 0.001) {
            vec2 ruv = clamp(vScreen + N.xz * refractionStrength, 0.003, 0.997);
            vec3 refr = texture2D(refractionMap, ruv).rgb;
            // On the detailed sea the bed shows only through shallow water: past ~1.5 m the refraction picked
            // up the dark terrain apron beyond the map edge as a straight seam in open water.
            float seeBed = mix(1.0, 1.0 - smoothstep(0.3, 1.5, depth), seaDetail * vSea);
            col = mix(col, refr, refractionAmount * (1.0 - fresnel) * seeBed);
          }

          // fresnel toward the sky color (attenuated so it does not whiten the water)
          vec3 skyCol = mix(vec3(0.1, 0.15, 0.25), vec3(0.4, 0.58, 0.72), isDay);
          // A silty river gives back a greyer sky than the sea does.
          if (naturalWater > 0.5) skyCol = mix(skyCol, vec3(dot(skyCol, vec3(0.3333))), 0.35 + 0.4 * river);
          col = mix(col, skyCol, fresnel * 0.35);

          // distance fog (avoids "pop" on the horizon)
          float wdist = distance(cameraPosition, vWorldPos);
          float wfog = 1.0 - exp(-fogDensity * fogDensity * wdist * wdist * 2.2);
          col = mix(col, fogColor, clamp(wfog, 0.0, 0.9));

          // Fog of war, with the same zones as the terrain: unexplored water is black, not a bright band.
          float fw = fowEnabled > 0.5 ? texture2D(fowMap, vWorldPos.xz / mapSize).r : 1.0;
          col *= fowDim(fw);

          // A shallow river lets its bed show at its edges, and so does a marsh pool: its wet rim fades into
          // the ground instead of ending in an opaque line.
          float alpha = mix(0.96, mix(0.62, 0.95, smoothstep(0.05, 0.7, depth)), river);
          if (naturalWater > 0.5) alpha = mix(alpha, mix(0.4, 0.95, smoothstep(0.05, 0.9, seen)), river);
          alpha = mix(alpha, mix(0.45, 0.94, smoothstep(0.02, 0.4, depth)), inlandStill);
          // The open sea is opaque: at 0.96 the terrain mesh's edge (x = 0) showed through as a straight seam.
          alpha = mix(alpha, 1.0, seaDetail * vSea * (1.0 - river));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    // the terrain is in 0..size coords; the plane must align with it
    this.mesh.position.set(size / 2, waterLevel, size / 2);
    this.baseLevel = waterLevel;
    scene.add(this.mesh);
  }

  /** Sea level: the inland water follows the seasons, the sea does not. */
  get seaLevel(): number {
    return this.baseLevel;
  }

  /** Per-site water colours and the strength of the broad sun sheen (a high sun washes dark water out). */
  setPalette(palette: {
    deep: string;
    shallow: string;
    sheen: number;
    foam: number;
    fog: number;
    refraction: number;
    surf?: number;
    seaDetail?: number;
    river?: RiverWaterStyle;
  }): void {
    this.uniforms.refractionAmount.value *= palette.refraction / this.refractionScale;
    this.refractionScale = palette.refraction;
    this.uniforms.fogDensity.value *= palette.fog / this.fogScale;
    this.fogScale = palette.fog;
    (this.uniforms.depthColor.value as THREE.Color).set(palette.deep);
    (this.uniforms.shallowColor.value as THREE.Color).set(palette.shallow);
    this.uniforms.sheen.value = palette.sheen;
    this.uniforms.foamAmount.value = palette.foam;
    this.uniforms.surf!.value = palette.surf ?? 0;
    this.uniforms.seaDetail!.value = palette.seaDetail ?? 0;
    if (palette.river) this.setRiver(palette.river);
  }

  /**
   * The shallow and deep colours of the map's fresh water, for water drawn outside this mesh: the river's own where
   * the site has one, since its palette is then the sea's.
   */
  colors(): { shallow: THREE.Color; deep: THREE.Color } {
    const river = this.uniforms.useRiver!.value > 0;
    return {
      shallow: (this.uniforms[river ? 'riverShallow' : 'shallowColor']!.value as THREE.Color).clone(),
      deep: (this.uniforms[river ? 'riverDeep' : 'depthColor']!.value as THREE.Color).clone(),
    };
  }

  /** A flowing river: its flow map, its own colours and its ripple speed (the sea keeps its waves). */
  private setRiver(river: RiverWaterStyle): void {
    const size = this.uniforms.mapSize!.value as number;
    this.flowTexture.dispose();
    this.flowTexture = new THREE.DataTexture(
      buildRiverFlowMap(river.path, river.halfWidth, size, river.tributaries),
      RIVER_FLOW_SIZE,
      RIVER_FLOW_SIZE,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    // Float textures are not filterable everywhere: the shader interpolates the four texels itself.
    this.flowTexture.magFilter = THREE.NearestFilter;
    this.flowTexture.minFilter = THREE.NearestFilter;
    this.flowTexture.needsUpdate = true;
    this.uniforms.flowMap!.value = this.flowTexture;
    this.uniforms.useRiver!.value = 1;
    (this.uniforms.riverDeep!.value as THREE.Color).set(river.deep);
    (this.uniforms.riverShallow!.value as THREE.Color).set(river.shallow);
    this.uniforms.riverSpeed!.value = river.speed;
    this.uniforms.flowSize!.value = RIVER_FLOW_SIZE;
    // The silt plume belongs to the detailed sea (Caral first); other river maps keep their sea as it was.
    const mouth = (this.uniforms.seaDetail!.value as number) > 0 ? riverMouth(river.path, this.coastX, size) : null;
    (this.uniforms.riverMouth!.value as THREE.Vector3).set(mouth?.[0] ?? 0, mouth?.[1] ?? 0, mouth ? 1 : 0);
  }

  /** Fog of war, shared with the terrain so unexplored water is not a bright band in the dark. */
  setFow(texture: THREE.Texture, enabled: boolean): void {
    this.uniforms.fowMap!.value = texture;
    this.uniforms.fowEnabled!.value = enabled ? 1 : 0;
  }

  /**
   * Visual-only drop of the water surface (m1's drought: the river shrinks to a thread between exposed
   * banks). Gameplay water (pathing, isWater) is unchanged.
   */
  setLevelOffset(offset: number): void {
    // The mesh and the sea stay at `baseLevel`; the shader applies the offset to the inland water only.
    this.uniforms.inlandOffset.value = offset;
  }

  setSunDir(dir: THREE.Vector3): void {
    this.uniforms.sunDir.value.copy(dir);
  }

  setDayFactor(day: number): void {
    this.uniforms.isDay.value = day;
  }

  /** Region atmosphere: fog colour + aerial-perspective density for the water. */
  setFog(color: string, density: number): void {
    (this.uniforms.fogColor.value as THREE.Color).set(color);
    this.uniforms.fogDensity.value = density * this.fogScale;
  }

  /** Low quality keeps the water's colours and foam but drops the detailed sea's wind-ripple normals. */
  setLowDetail(low: boolean): void {
    this.uniforms.waterDetail!.value = low ? 0 : 1;
  }

  /** Enable or disable screen-space refraction (samples `refractionRT`). */
  setRefraction(on: boolean): void {
    this.refractionEnabled = on;
    this.uniforms.refractionAmount.value = on ? 0.5 * this.refractionScale : 0;
  }

  setSize(width: number, height: number): void {
    this.refractionRT.setSize(
      Math.max(1, Math.floor(width * REFRACTION_SCALE)),
      Math.max(1, Math.floor(height * REFRACTION_SCALE)),
    );
  }

  update(time: number): void {
    this.uniforms.time.value = time;
  }

  /** Water height for the surface at a map point. */
  getHeightAt(x: number, z: number): number {
    void x;
    void z;
    return 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.depthTexture.dispose();
    (this.uniforms.coastMap?.value as THREE.DataTexture | undefined)?.dispose();
    this.flowTexture.dispose();
    this.refractionRT.dispose();
  }
}

/**
 * Where a river meets the sea: the first point of its path (it flows from the first point to the last) that
 * reaches the authored waterline. Null when there is no coast or the river never reaches it.
 */
export function riverMouth(
  path: readonly (readonly [number, number])[],
  coastX: readonly number[] | null,
  size: number,
): [number, number] | null {
  if (!coastX || coastX.length < 2) return null;
  for (const [x, z] of path) {
    // The shader samples the coast texture at z / size across its texels (nearest).
    const i = Math.min(coastX.length - 1, Math.max(0, Math.floor((z / size) * coastX.length)));
    if (x <= coastX[i]) return [x, z];
  }
  return null;
}
