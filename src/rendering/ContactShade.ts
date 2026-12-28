import * as THREE from 'three';
import type { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Metres around a point that can shade it: a wall's foot, an eave, a doorway. Not whole streets. */
const RADIUS = 2.2;
/** How much of the found occlusion is applied. */
const STRENGTH = 0.85;
/** The shade is soft, so a fraction of the resolution is enough; at full size it cost 20 ms on an Intel UHD 770. */
const RESOLUTION = 0.4;

/**
 * Soft shade where things meet: walls and ground, eaves, courtyard corners. It reads the depth the render pass
 * already wrote (a depth texture on the composer's targets), so it never draws the scene again, and it darkens
 * the frame in place instead of copying it to the other target first.
 */
export class ContactShade extends GTAOPass {
  private readonly blendQuad: FullScreenQuad;

  constructor(composer: EffectComposer, scene: THREE.Scene, camera: THREE.Camera) {
    super(scene, camera, 1, 1);
    const targets = [composer.renderTarget1, composer.renderTarget2];
    for (const target of targets) {
      target.depthTexture = new THREE.DepthTexture(target.width, target.height, THREE.UnsignedIntType);
    }
    // No normal buffer: the shader derives the normals from depth.
    this.setGBuffer(targets[0].depthTexture!, undefined as unknown as THREE.Texture);
    this.output = GTAOPass.OUTPUT.Off; // the base class only builds the shade map; `render` applies it
    this.needsSwap = false;
    this.blendMaterial.uniforms.intensity.value = STRENGTH;
    this.blendQuad = new FullScreenQuad(this.blendMaterial);
    this.updateGtaoMaterial({ radius: RADIUS, samples: 6 });
    this.updatePdMaterial({ samples: 6 });
  }

  override setSize(width: number, height: number): void {
    super.setSize(Math.max(1, Math.round(width * RESOLUTION)), Math.max(1, Math.round(height * RESOLUTION)));
  }

  override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ): void {
    // The composer swaps its two targets; the scene's depth is in the one just drawn.
    this.gtaoMaterial.uniforms.tDepth.value = readBuffer.depthTexture;
    this.pdMaterial.uniforms.tDepth.value = readBuffer.depthTexture;
    super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    this.blendMaterial.uniforms.tDiffuse.value = this.pdRenderTarget.texture;
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(readBuffer);
    this.blendQuad.render(renderer);
    renderer.autoClear = autoClear;
  }

  override dispose(): void {
    super.dispose();
    this.blendMaterial.dispose();
    this.blendQuad.dispose();
  }
}
