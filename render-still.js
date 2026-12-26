import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildHouseV3 } from './house-v3.js';
import { createDropShadowTexture } from './textures.js';

function initAndRender() {
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view') || 'overview';

  const W = document.documentElement.clientWidth || 1920;
  const H = document.documentElement.clientHeight || 1080;

  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.90;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xddd6cb);

  // Indoor IBL specular reflections
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.34;

  // Seamless warm studio cyclorama ground plane right under the maquette pedestal (Y_BASE = 2.15)
  const bgPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({ color: 0xdad3c7, roughness: 0.96, metalness: 0.0 })
  );
  bgPlane.rotation.x = -Math.PI * 0.5;
  bgPlane.position.set(11.3, 2.14, -3.2);
  bgPlane.receiveShadow = true;
  scene.add(bgPlane);

  // Soft wrap-around studio softbox drop-shadow halo beneath the architectural plinth!
  const dropShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(26.6, 10.6),
    new THREE.MeshBasicMaterial({
      map: createDropShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  dropShadow.rotation.x = -Math.PI * 0.5;
  dropShadow.position.set(11.3, 2.145, -3.05);
  scene.add(dropShadow);

  // Build exact v3 house using preloaded photographic wood & marble assets
  const house = buildHouseV3({
    cutaway: true,
    photoImgs: {
      walnut: document.getElementById('tex-walnut'),
      madera: document.getElementById('tex-madera'),
      stone: document.getElementById('tex-stone'),
      granite: document.getElementById('tex-granite'),
    },
  });
  scene.add(house);

  // Studio Global Illumination Simulation: Warm Sky Dome + Key Sun + Overhead Softbox
  const hemi = new THREE.HemisphereLight(0xfff9ef, 0x8f8374, 0.30);
  scene.add(hemi);

  // Primary warm sunlight (soft shadows across rooms & pergola slats)
  const sun = new THREE.DirectionalLight(0xffe8c8, 1.48);
  sun.position.set(27, 25, 13);
  sun.target.position.set(11.3, 3.0, -3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 75;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.00035;
  sun.shadow.radius = 3.2;
  scene.add(sun);
  scene.add(sun.target);

  // Secondary studio softbox light (adds soft secondary shadow gradient like Corona/V-Ray dome)
  const softbox = new THREE.DirectionalLight(0xfff6eb, 0.52);
  softbox.position.set(-10, 28, 16);
  softbox.target.position.set(11.3, 3.0, -3.2);
  softbox.castShadow = true;
  softbox.shadow.mapSize.set(1024, 1024);
  softbox.shadow.camera.near = 5;
  softbox.shadow.camera.far = 75;
  softbox.shadow.camera.left = -22;
  softbox.shadow.camera.right = 22;
  softbox.shadow.camera.top = 14;
  softbox.shadow.camera.bottom = -14;
  softbox.shadow.bias = -0.0005;
  softbox.shadow.radius = 5.0;
  scene.add(softbox);
  scene.add(softbox.target);

  // Subtle cool rear fill
  const fill = new THREE.DirectionalLight(0xe4eeff, 0.20);
  fill.position.set(-16, 14, -18);
  scene.add(fill);

  // Warm 3000K interior room accents
  const warmSpots = [
    [1.2, 4.7, -4.6, 0.65],
    [1.9, 4.7, -1.8, 0.80],
    [4.0, 5.1, -4.8, 0.95],
    [4.9, 4.7, -1.2, 0.55],
    [7.1, 4.7, -4.8, 0.75],
    [8.0, 4.7, -1.3, 0.65],
    [12.0, 4.7, -1.9, 0.85],
    [14.7, 4.7, -4.3, 0.60],
    [14.7, 4.7, -1.8, 0.75],
    [17.3, 4.7, -3.2, 0.90],
  ];
  for (const [lx, ly, lz, intensity] of warmSpots) {
    const pl = new THREE.PointLight(0xffd29a, intensity, 7.2, 1.8);
    pl.position.set(lx, ly, lz);
    scene.add(pl);
  }

  let camera;
  if (view === 'top') {
    const aspect = W / H;
    const frustumW = 24.8;
    const frustumH = frustumW / aspect;
    camera = new THREE.OrthographicCamera(
      -frustumW / 2, frustumW / 2,
      frustumH / 2, -frustumH / 2,
      0.1, 100
    );
    camera.position.set(11.3, 30, -3.205);
    camera.up.set(0, 0, -1);
    camera.lookAt(11.3, 3.05, -3.205);
  } else {
    camera = new THREE.PerspectiveCamera(31, W / H, 0.1, 150);
    if (view === 'overview') {
      // Exact camera angle matching user's reference cutaway photograph!
      camera.position.set(11.3, 21.6, 12.2);
      camera.lookAt(11.3, 3.05, -3.15);
    } else if (view === 'rear') {
      camera.position.set(5.2, 13.6, 5.2);
      camera.lookAt(5.0, 3.15, -3.2);
    } else if (view === 'social') {
      camera.position.set(16.6, 13.8, 5.5);
      camera.lookAt(16.2, 3.15, -3.2);
    }
  }

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  if (view !== 'top') {
    const gtaoPass = new GTAOPass(scene, camera, W, H);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.updateGtaoMaterial({
      radius: 0.52,
      distanceExponent: 1.5,
      thickness: 1.1,
      scale: 1.45,
      samples: 10,
      distanceFallOff: 1.0,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 4,
      rings: 2,
      samples: 8,
    });
    composer.addPass(gtaoPass);
  }

  composer.addPass(new OutputPass());
  composer.render();
  window.__RENDER_DONE = true;
}

if (document.readyState === 'complete') {
  initAndRender();
} else {
  window.addEventListener('load', initAndRender);
}
