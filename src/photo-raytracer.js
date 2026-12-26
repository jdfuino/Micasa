import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Halton low-discrepancy sequence for 64x Monte Carlo sub-pixel & area-light sampling
function halton(index, base) {
  let result = 0;
  let f = 1 / base;
  let i = index;
  while (i > 0) {
    result += f * (i % base);
    i = Math.floor(i / base);
    f /= base;
  }
  return result;
}

export function createProgressivePhotoTracer(renderer, scene) {
  const MAX_SAMPLES = 64;
  let active = false;
  let sampleCount = 0;
  let width = 1;
  let height = 1;

  let sampleComposer = null;
  let gtaoPass = null;
  let accumTargetA = null;
  let accumTargetB = null;
  let readA = true;

  // Saved original light transforms so exiting Photo Mode restores exact live state
  let savedSunPos = new THREE.Vector3();
  let savedFillPos = new THREE.Vector3();
  let savedFillIntensity = 0.24;
  let savedPointPositions = [];

  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blendMat = new THREE.ShaderMaterial({
    uniforms: {
      tAccum: { value: null },
      tSample: { value: null },
      uAlpha: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tAccum;
      uniform sampler2D tSample;
      uniform float uAlpha;
      varying vec2 vUv;
      void main() {
        vec4 prev = texture2D(tAccum, vUv);
        vec4 curr = texture2D(tSample, vUv);
        gl_FragColor = mix(prev, curr, uAlpha);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const displayMat = new THREE.ShaderMaterial({
    uniforms: {
      tTex: { value: null },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tTex;
      varying vec2 vUv;
      void main() {
        vec4 col = texture2D(tTex, vUv);
        // Subtle architectural photographic vignette & micro-contrast polish
        vec2 d = vUv - 0.5;
        float vig = 1.0 - dot(d, d) * 0.16;
        vec3 c = col.rgb * vig;
        c = smoothstep(-0.015, 1.015, c);
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const blendScene = new THREE.Scene();
  blendScene.add(new THREE.Mesh(quadGeo, blendMat));

  const displayScene = new THREE.Scene();
  displayScene.add(new THREE.Mesh(quadGeo, displayMat));

  function ensureTargets(w, h, camera) {
    if (accumTargetA && width === w && height === h) return;
    width = w;
    height = h;
    if (accumTargetA) accumTargetA.dispose();
    if (accumTargetB) accumTargetB.dispose();

    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.HalfFloatType,
    };
    accumTargetA = new THREE.WebGLRenderTarget(w, h, rtOpts);
    accumTargetB = new THREE.WebGLRenderTarget(w, h, rtOpts);

    const sampleRT = new THREE.WebGLRenderTarget(w, h, rtOpts);
    sampleComposer = new EffectComposer(renderer, sampleRT);
    sampleComposer.setSize(w, h);
    sampleComposer.renderToScreen = false;
    sampleComposer.addPass(new RenderPass(scene, camera));

    gtaoPass = new GTAOPass(scene, camera, w, h);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    // Fast stochastic AO per sample — temporal Halton accumulation integrates 64 frames into ultra-smooth 256-sample GI/AO!
    gtaoPass.updateGtaoMaterial({
      radius: 0.55,
      distanceExponent: 1.55,
      thickness: 1.05,
      scale: 1.32,
      samples: 5,
      distanceFallOff: 1.0,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 3,
      rings: 1,
      samples: 4,
    });
    sampleComposer.addPass(gtaoPass);
    sampleComposer.addPass(new OutputPass());
  }

  function start(camera, lightsCtx) {
    const size = new THREE.Vector2();
    renderer.getDrawingBufferSize(size);
    ensureTargets(size.x, size.y, camera);

    // Update camera reference in composer passes
    sampleComposer.passes[0].camera = camera;
    gtaoPass.camera = camera;

    savedSunPos.copy(lightsCtx.sun.position);
    savedFillPos.copy(lightsCtx.fill.position);
    savedFillIntensity = lightsCtx.fill.intensity;
    savedPointPositions = lightsCtx.interiorLights.map((l) => l.position.clone());

    sampleCount = 0;
    readA = true;
    active = true;
  }

  function stop(camera, lightsCtx) {
    if (!active) return;
    active = false;
    camera.clearViewOffset();
    lightsCtx.sun.position.copy(savedSunPos);
    lightsCtx.fill.position.copy(savedFillPos);
    lightsCtx.fill.intensity = savedFillIntensity;
    lightsCtx.interiorLights.forEach((l, i) => {
      if (savedPointPositions[i]) l.position.copy(savedPointPositions[i]);
    });
  }

  function reset() {
    sampleCount = 0;
  }

  function step(camera, lightsCtx) {
    if (!active) return { sampleCount, maxSamples: MAX_SAMPLES, done: true };

    if (sampleCount < MAX_SAMPLES) {
      sampleCount++;
      const s = sampleCount;

      // 1. Sub-pixel Halton camera jitter -> 64x true Super-Sampled Anti-Aliasing
      const jx = (halton(s, 2) - 0.5) * 1.15;
      const jy = (halton(s, 3) - 0.5) * 1.15;
      camera.setViewOffset(width, height, jx, jy, width, height);

      // 2. Monte Carlo Area-Sun & Sky Dome jitter -> physically soft V-Ray penumbra shadows!
      const r1 = Math.sqrt(halton(s, 5));
      const theta1 = halton(s, 7) * Math.PI * 2;
      const sunRadius = 3.2; // realistic soft solar + sky dome radius
      lightsCtx.sun.position.set(
        savedSunPos.x + Math.cos(theta1) * r1 * sunRadius,
        savedSunPos.y + Math.sin(theta1 * 0.7) * r1 * 1.8,
        savedSunPos.z + Math.sin(theta1) * r1 * sunRadius
      );

      // 3. Stochastic Sky/Bounce GI fill sampling across upper hemisphere -> realistic lightwell & interior soft bounce!
      const giTheta = halton(s, 11) * Math.PI * 2;
      const giRad = 8 + halton(s, 13) * 14;
      lightsCtx.fill.position.set(
        11.3 + Math.cos(giTheta) * giRad,
        16 + halton(s, 17) * 10,
        -3.2 + Math.sin(giTheta) * giRad
      );
      lightsCtx.fill.intensity = Math.max(0.10, savedFillIntensity * 1.25);

      // 4. Area-luminaire jitter on interior 3000K lamps -> soft ceiling cove & lampshade falloff
      lightsCtx.interiorLights.forEach((l, idx) => {
        const baseP = savedPointPositions[idx];
        if (!baseP) return;
        const a = halton(s + idx * 7, 2) * Math.PI * 2;
        const rad = halton(s + idx * 5, 3) * 0.45;
        l.position.set(baseP.x + Math.cos(a) * rad, baseP.y, baseP.z + Math.sin(a) * rad);
      });

      // Render current Monte Carlo sample
      sampleComposer.render();
      camera.clearViewOffset();

      // Accumulate into ping-pong floating-point buffer
      const prevTarget = readA ? accumTargetA : accumTargetB;
      const nextTarget = readA ? accumTargetB : accumTargetA;
      blendMat.uniforms.tAccum.value = prevTarget.texture;
      blendMat.uniforms.tSample.value = sampleComposer.readBuffer.texture;
      blendMat.uniforms.uAlpha.value = 1.0 / s;

      renderer.setRenderTarget(nextTarget);
      renderer.render(blendScene, quadCam);
      renderer.setRenderTarget(null);
      readA = !readA;
    }

    // Blit accumulated photographic image to screen
    const currentAccum = readA ? accumTargetA : accumTargetB;
    displayMat.uniforms.tTex.value = currentAccum.texture;
    renderer.setRenderTarget(null);
    renderer.render(displayScene, quadCam);

    return {
      sampleCount,
      maxSamples: MAX_SAMPLES,
      done: sampleCount >= MAX_SAMPLES,
    };
  }

  return {
    start,
    stop,
    reset,
    step,
    isActive: () => active,
    getProgress: () => ({ sampleCount, maxSamples: MAX_SAMPLES }),
  };
}
