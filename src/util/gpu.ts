/** Heuristic: is this WebGL renderer a software rasterizer (no GPU)? */
export function isSoftwareRenderer(name: string): boolean {
  const s = name.toLowerCase();
  return (
    s.includes('swiftshader') ||
    s.includes('llvmpipe') ||
    s.includes('softpipe') ||
    s.includes('software rasterizer') ||
    s.includes('microsoft basic render')
  );
}

/** Best-effort renderer string (unmasked when the debug extension is available). */
export function gpuRendererName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info') as { UNMASKED_RENDERER_WEBGL: number } | null;
  const raw = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  return typeof raw === 'string' ? raw : '';
}

export function detectSoftwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return isSoftwareRenderer(gpuRendererName(gl));
}

/**
 * A rough class of the GPU behind a WebGL renderer string, enough to pick a starting quality:
 * `entry` the basic Intel HD/UHD parts the game's low preset is tuned for, `integrated` the stronger
 * integrated parts (Iris Xe, Arc integrated, Radeon integrated, Apple M) and the GeForce MX, `discrete`
 * desktop and gaming GPUs. A masked or unfamiliar string is `unknown`.
 */
export type GpuTier = 'software' | 'mobile' | 'entry' | 'integrated' | 'discrete' | 'unknown';

export function gpuTier(name: string): GpuTier {
  const s = name.toLowerCase();
  if (!s) return 'unknown';
  if (isSoftwareRenderer(s)) return 'software';
  if (/adreno|mali|powervr|apple a\d/.test(s)) return 'mobile';
  // NVIDIA: the MX line is a laptop entry part; the rest are discrete.
  if (/geforce mx|\bmx\s?\d{3}\b/.test(s)) return 'integrated';
  if (/nvidia|geforce|quadro|\brtx\b|\bgtx\b|tesla/.test(s)) return 'discrete';
  // AMD: the RX / Pro / FirePro / Instinct lines are discrete; "Radeon Graphics", Vega and the 6x0M-7x0M parts
  // are integrated.
  if (/radeon\s*(\(tm\)\s*)?(rx|pro)|firepro|instinct/.test(s)) return 'discrete';
  if (/radeon|vega|amd/.test(s)) return 'integrated';
  // Intel: Arc A/B-series cards are discrete; Arc integrated, Iris and Xe are the stronger integrated parts;
  // HD, UHD and the bare "Intel(R) Graphics" Mesa names (UHD 7x0 on Raptor/Alder Lake) are entry.
  if (/arc\S*\s*(\(tm\)\s*)?[ab]\d{3}/.test(s)) return 'discrete';
  if (/iris|\bxe\b|arc/.test(s)) return 'integrated';
  if (/intel/.test(s)) return 'entry';
  if (/apple m\d/.test(s)) return 'integrated';
  return 'unknown';
}

/** The starting quality for a GPU the player has not chosen a preset for (`GameSettings.qualityChosen`). */
export function suggestedQuality(name: string): 'high' | 'medium' | 'low' {
  const tier = gpuTier(name);
  if (tier === 'software' || tier === 'mobile' || tier === 'entry') return 'low';
  if (tier === 'integrated') return 'medium';
  // Discrete, and masked strings as before: the governor still steps down a slow machine.
  return 'high';
}
