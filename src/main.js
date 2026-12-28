import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ROOMS, FLOOR_Y, TERRACE_Y, EYE_HEIGHT, COLLIDERS_AFTER, COLLIDERS_BEFORE, COLLIDERS_GROUND_FLOOR } from './rooms-data.js';
import { loadPhotoImages, createMaterialsController } from './materials-manager.js';
import { buildWalkableHouse } from './house-walkable.js';
import { loadBeforeModel } from './before-loader.js';
import { createMinimap } from './minimap.js';
import { createProgressivePhotoTracer } from './photo-raytracer.js';

function bootstrap() {
  const container = document.getElementById('viewport-container');

  // 1. WebGL2 Renderer (with graceful error banner if opened in a WebGL-disabled webview)
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
  } catch (err) {
    const sub = document.querySelector('.welcome-sub');
    if (sub) {
      sub.innerHTML = '<strong style="color:#fca5a5">Aviso:</strong> Este visor interno tiene WebGL desactivado. Abre <strong>http://127.0.0.1:5173/</strong> directamente en <strong>Google Chrome</strong> o <strong>Safari</strong> para recorrer la casa en 3D.';
    }
    return;
  }
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe8f4);

  // Sky Gradient Dome for windows, terrace & skylights
  const skyGeo = new THREE.SphereGeometry(95, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x6ea6db) },
      uHorizonColor: { value: new THREE.Color(0xf4eee4) },
      uBottomColor: { value: new THREE.Color(0xcbc2b4) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos - vec3(11.3, 3.0, -3.2)).y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.0, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(11.3, 3.0, -3.2);
  scene.add(skyDome);

  // Surrounding urban ground plane so looking over the terrace looks clean
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc3, roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), groundMat);
  ground.rotation.x = -Math.PI * 0.5;
  ground.position.set(11.3, -0.06, -3.2);
  ground.receiveShadow = true;
  scene.add(ground);

  // IBL Environment reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.36;

  // 2. Photographic Textures (already loaded in DOM when bootstrap runs on window.load)
  const photoImgs = {
    walnut: document.getElementById('tex-walnut'),
    madera: document.getElementById('tex-madera'),
    stone: document.getElementById('tex-stone'),
    granite: document.getElementById('tex-granite'),
  };
  const matCtrl = createMaterialsController(photoImgs);
  const houseAfter = buildWalkableHouse(matCtrl);
  scene.add(houseAfter.root);

  // Lazy/Background preload of SketchUp "Antes" model
  let beforeModel = null;
  let beforeLoading = null;
  function ensureBeforeLoaded() {
    if (beforeModel) return Promise.resolve(beforeModel);
    if (!beforeLoading) {
      beforeLoading = loadBeforeModel()
        .then((obj) => {
          beforeModel = obj;
          beforeModel.visible = state.viewState === 'before';
          scene.add(beforeModel);
          return obj;
        })
        .catch((err) => {
          console.warn('Could not load Before OBJ:', err);
          return null;
        });
    }
    return beforeLoading;
  }
  // Load SketchUp "Antes" model on-demand when clicking Antes (avoids blocking initial FPS on laptops!)

  // 3. Global Dynamic Lights (Mañana / Atardecer / Noche)
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x9b8f80, 0.42);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d6, 1.85);
  sun.position.set(29, 25, 11);
  sun.target.position.set(11.3, 3.1, -3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.near = 4;
  sun.shadow.camera.far = 75;
  sun.shadow.camera.left = -22;
  sun.shadow.camera.right = 22;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  sun.shadow.bias = -0.00035;
  sun.shadow.radius = 2.6;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xe4eeff, 0.24);
  fill.position.set(-16, 14, -18);
  scene.add(fill);

  const lightsCtx = {
    sun,
    fill,
    hemi,
    interiorLights: houseAfter.interiorLights,
  };

  function applyTimeOfDay(mode) {
    state.timeOfDay = mode;
    if (mode === 'morning') {
      skyMat.uniforms.uTopColor.value.setHex(0x69a4dc);
      skyMat.uniforms.uHorizonColor.value.setHex(0xf4efe7);
      skyMat.uniforms.uBottomColor.value.setHex(0xcfc6b8);
      groundMat.color.setHex(0xd6cfc3);
      sun.color.setHex(0xfff3de);
      sun.intensity = 1.85;
      sun.position.set(28, 26, 11);
      hemi.color.setHex(0xfffaf2);
      hemi.groundColor.setHex(0x9b8f80);
      hemi.intensity = 0.44;
      fill.intensity = 0.24;
      scene.environmentIntensity = 0.36;
      renderer.toneMappingExposure = 0.95;
      houseAfter.emissiveMat.emissiveIntensity = 1.1;
      houseAfter.interiorLights.forEach((l) => {
        l.intensity = l.userData.baseWeight * 0.48;
      });
    } else if (mode === 'sunset') {
      skyMat.uniforms.uTopColor.value.setHex(0x4c5d8a);
      skyMat.uniforms.uHorizonColor.value.setHex(0xf2a66b);
      skyMat.uniforms.uBottomColor.value.setHex(0x9e7d64);
      groundMat.color.setHex(0xb89e88);
      sun.color.setHex(0xffa95e);
      sun.intensity = 2.05;
      sun.position.set(36, 11, 7); // Low golden sunbeams pouring deep through terrace & pergola!
      hemi.color.setHex(0xffd7b0);
      hemi.groundColor.setHex(0x705846);
      hemi.intensity = 0.34;
      fill.intensity = 0.14;
      scene.environmentIntensity = 0.28;
      renderer.toneMappingExposure = 0.94;
      houseAfter.emissiveMat.emissiveIntensity = 1.9;
      houseAfter.interiorLights.forEach((l) => {
        l.intensity = l.userData.baseWeight * 1.15;
      });
    } else if (mode === 'night') {
      skyMat.uniforms.uTopColor.value.setHex(0x0d1324);
      skyMat.uniforms.uHorizonColor.value.setHex(0x1f2b44);
      skyMat.uniforms.uBottomColor.value.setHex(0x151821);
      groundMat.color.setHex(0x282a30);
      sun.color.setHex(0x7da2d6); // Subtle moonlight
      sun.intensity = 0.22;
      sun.position.set(20, 26, -12);
      hemi.color.setHex(0x3a4c70);
      hemi.groundColor.setHex(0x1f1b17);
      hemi.intensity = 0.16;
      fill.intensity = 0.05;
      scene.environmentIntensity = 0.12;
      renderer.toneMappingExposure = 0.98;
      houseAfter.emissiveMat.emissiveIntensity = 2.8;
      houseAfter.interiorLights.forEach((l) => {
        l.intensity = l.userData.baseWeight * 2.15;
      });
    }
    if (photoTracer.isActive()) {
      photoTracer.stop(activeCamera(), lightsCtx);
      photoTracer.start(activeCamera(), lightsCtx);
    }
    renderer.shadowMap.needsUpdate = true;
  }

  // 4. Cameras: First-Person Camera + Dollhouse Orbit Camera
  const fpsCamera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.08, 220);
  fpsCamera.rotation.order = 'YXZ';

  const orbitCamera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.2, 240);
  orbitCamera.position.set(11.3, 21.6, 12.4);
  const orbitControls = new OrbitControls(orbitCamera, renderer.domElement);
  orbitControls.target.set(11.3, 3.1, -3.15);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.07;
  orbitControls.maxPolarAngle = Math.PI * 0.48;
  orbitControls.minDistance = 5;
  orbitControls.maxDistance = 42;
  orbitControls.enabled = false;

  const state = {
    started: false,
    camMode: 'fps',       // 'fps' | 'dollhouse'
    viewState: 'after',   // 'after' | 'before'
    timeOfDay: 'morning',
    showLabels: false,
    yaw: 0,
    pitch: 0,
    keys: {},
    joyVec: { x: 0, y: 0 },
    glide: null,          // { fromPos, toPos, fromYaw, toYaw, fromPitch, toPitch, t, dur }
    activeRoomId: 'sala',
  };

  function activeCamera() {
    return state.camMode === 'dollhouse' ? orbitCamera : fpsCamera;
  }

  // Set initial camera inside Sala Principal looking toward Front Terrace
  function setCameraPoseInstant(posArr, lookArr) {
    fpsCamera.position.set(posArr[0], posArr[1], posArr[2]);
    const dummy = new THREE.PerspectiveCamera();
    dummy.rotation.order = 'YXZ';
    dummy.position.copy(fpsCamera.position);
    dummy.lookAt(lookArr[0], lookArr[1], lookArr[2]);
    state.yaw = dummy.rotation.y;
    state.pitch = THREE.MathUtils.clamp(dummy.rotation.x, -1.2, 1.1);
    fpsCamera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
  }
  setCameraPoseInstant(ROOMS[0].camPos, ROOMS[0].camLook);

  // Smooth Camera Glide to Room or Minimap Coordinate
  function glideToPose(posArr, lookArr) {
    if (photoTracer.isActive()) exitRaytraceMode();
    if (state.camMode === 'dollhouse') switchCamMode('fps');

    const dummy = new THREE.PerspectiveCamera();
    dummy.rotation.order = 'YXZ';
    dummy.position.set(posArr[0], posArr[1], posArr[2]);
    dummy.lookAt(lookArr[0], lookArr[1], lookArr[2]);

    // Shortest angular delta for yaw
    let targetYaw = dummy.rotation.y;
    let diff = ((targetYaw - state.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    targetYaw = state.yaw + diff;

    state.glide = {
      fromPos: fpsCamera.position.clone(),
      toPos: new THREE.Vector3(posArr[0], posArr[1], posArr[2]),
      fromYaw: state.yaw,
      toYaw: targetYaw,
      fromPitch: state.pitch,
      toPitch: THREE.MathUtils.clamp(dummy.rotation.x, -1.1, 1.0),
      t: 0,
      dur: 0.58,
    };
  }

  function floorHeightAt(x, z = -3.0, curEyeY = FLOOR_Y + EYE_HEIGHT) {
    // Walkable straight staircase flight (X=10.05..12.85, Z=-6.26..-5.40)
    if (x >= 10.02 && x <= 13.05 && z <= -5.38 && z >= -6.28) {
      const t = THREE.MathUtils.clamp((x - 10.05) / (12.85 - 10.05), 0, 1);
      return FLOOR_Y - t * (FLOOR_Y - 0.08);
    }
    // Ground-floor Recibidor when already downstairs
    if (curEyeY < 2.15 + EYE_HEIGHT && x >= 10.0 && x <= 13.7 && z >= -6.28 && z <= -3.45) {
      return 0.08;
    }
    if (state.viewState === 'before') {
      return x > 10.05 ? 3.25 : 3.05;
    }
    return x > 18.85 ? TERRACE_Y : FLOOR_Y;
  }

  // 5. Sliding Circle-vs-AABB Collision Physics
  const PLAYER_R = 0.20;
  function collidesAt(nx, nz) {
    const isDownstairs = fpsCamera.position.y < 2.15 + EYE_HEIGHT;
    let boxes;
    if (isDownstairs && state.viewState === 'after') {
      boxes = COLLIDERS_GROUND_FLOOR;
    } else if (state.viewState === 'before') {
      boxes = COLLIDERS_BEFORE;
    } else {
      boxes = COLLIDERS_AFTER;
    }
    for (let i = 0; i < boxes.length; i++) {
      const [x0, x1, z0, z1] = boxes[i];
      const cx = Math.max(x0, Math.min(nx, x1));
      const cz = Math.max(z0, Math.min(nz, z1));
      const dx = nx - cx;
      const dz = nz - cz;
      if (dx * dx + dz * dz < PLAYER_R * PLAYER_R) {
        return true;
      }
    }
    return false;
  }

  function movePlayer(dx, dz) {
    const curX = fpsCamera.position.x;
    const curZ = fpsCamera.position.z;
    let nextX = curX;
    let nextZ = curZ;
    if (!collidesAt(curX + dx, curZ)) nextX = curX + dx;
    if (!collidesAt(nextX, curZ + dz)) nextZ = curZ + dz;
    fpsCamera.position.x = nextX;
    fpsCamera.position.z = nextZ;
  }

  // 6. Keyboard, Mouse Drag, Pointer-Lock, Double-Click-to-Walk & Mobile Touch Controls
  window.addEventListener('keydown', (e) => {
    state.keys[e.code] = true;
    if (e.code === 'KeyF' && state.started) {
      toggleZenMode();
    } else if (e.code === 'Escape' && document.body.classList.contains('zen-mode')) {
      setZenMode(false);
    }
  });
  window.addEventListener('keyup', (e) => {
    state.keys[e.code] = false;
  });

  let isDragging = false;
  let prevMouse = { x: 0, y: 0 };

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (state.camMode !== 'fps' || photoTracer.isActive()) return;
    if (document.pointerLockElement === renderer.domElement) return;
    isDragging = true;
    prevMouse = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('mousemove', (e) => {
    if (state.camMode !== 'fps' || photoTracer.isActive()) return;
    if (document.pointerLockElement === renderer.domElement) {
      state.yaw -= e.movementX * 0.0022;
      state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * 0.0022, -1.25, 1.15);
      fpsCamera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
      return;
    }
    if (!isDragging) return;
    const dx = e.clientX - prevMouse.x;
    const dy = e.clientY - prevMouse.y;
    prevMouse = { x: e.clientX, y: e.clientY };
    state.yaw += dx * 0.0032;
    state.pitch = THREE.MathUtils.clamp(state.pitch + dy * 0.0032, -1.25, 1.15);
    fpsCamera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
  });

  window.addEventListener('mouseup', () => {
    isDragging = false;
  });

  // Pointer Lock toggle button
  const btnPointerLock = document.getElementById('btn-pointer-lock');
  const crosshair = document.getElementById('crosshair');
  btnPointerLock.addEventListener('click', () => {
    if (state.camMode !== 'fps') switchCamMode('fps');
    if (photoTracer.isActive()) exitRaytraceMode();
    if (document.pointerLockElement === renderer.domElement) {
      document.exitPointerLock();
    } else {
      renderer.domElement.requestPointerLock?.();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === renderer.domElement;
    btnPointerLock.classList.toggle('active', locked);
    crosshair.classList.toggle('hidden', !locked);
  });

  // Double-click floor to walk smoothly to clicked point
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (state.camMode !== 'fps' || photoTracer.isActive()) return;
    ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, fpsCamera);
    const targetRoot = state.viewState === 'before' && beforeModel ? beforeModel : houseAfter.root;
    const hits = raycaster.intersectObject(targetRoot, true);
    for (const h of hits) {
      if (h.point.y >= 2.95 && h.point.y <= 3.40) {
        const tx = h.point.x;
        const tz = h.point.z;
        if (!collidesAt(tx, tz)) {
          const ty = floorHeightAt(tx, tz, fpsCamera.position.y) + EYE_HEIGHT;
          const lookAhead = [
            tx - Math.sin(state.yaw) * 2.0,
            ty - 0.1,
            tz - Math.cos(state.yaw) * 2.0,
          ];
          glideToPose([tx, ty, tz], lookAhead);
        }
        break;
      }
    }
  });

  // Touch drag to look (outside joystick)
  let lookTouchId = null;
  let prevTouch = { x: 0, y: 0 };
  renderer.domElement.addEventListener('touchstart', (e) => {
    if (state.camMode !== 'fps' || photoTracer.isActive()) return;
    const t = e.changedTouches[0];
    lookTouchId = t.identifier;
    prevTouch = { x: t.clientX, y: t.clientY };
  }, { passive: true });

  renderer.domElement.addEventListener('touchmove', (e) => {
    if (state.camMode !== 'fps' || lookTouchId === null || photoTracer.isActive()) return;
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) {
        const dx = t.clientX - prevTouch.x;
        const dy = t.clientY - prevTouch.y;
        prevTouch = { x: t.clientX, y: t.clientY };
        state.yaw += dx * 0.004;
        state.pitch = THREE.MathUtils.clamp(state.pitch + dy * 0.004, -1.2, 1.1);
        fpsCamera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener('touchend', (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === lookTouchId) lookTouchId = null;
    }
  }, { passive: true });

  // Mobile Virtual Thumb Joystick
  const joyBase = document.getElementById('joystick-base');
  const joyKnob = document.getElementById('joystick-knob');
  let joyActive = false;
  function updateJoystick(clientX, clientY) {
    const r = joyBase.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.5;
    const maxR = 30;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    state.joyVec.x = dx / maxR;
    state.joyVec.y = dy / maxR;
  }
  joyBase.addEventListener('touchstart', (e) => {
    e.stopPropagation();
    joyActive = true;
    updateJoystick(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  joyBase.addEventListener('touchmove', (e) => {
    if (!joyActive) return;
    e.stopPropagation();
    updateJoystick(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  joyBase.addEventListener('touchend', () => {
    joyActive = false;
    joyKnob.style.transform = 'translate(0px, 0px)';
    state.joyVec = { x: 0, y: 0 };
  });

  // 7. Build Room Teleport Dock & Floating 3D Measurement Pins
  const roomsDock = document.getElementById('rooms-dock');
  const labelsLayer = document.getElementById('labels-layer');
  const detailCard = document.getElementById('room-detail-card');
  let selectedDetailRoom = ROOMS[0];

  const pinElements = [];
  ROOMS.forEach((room) => {
    const btn = document.createElement('button');
    btn.className = 'dock-btn' + (room.id === 'sala' ? ' active' : '');
    btn.dataset.roomId = room.id;
    btn.textContent = room.shortName;
    btn.addEventListener('click', () => {
      glideToPose(room.camPos, room.camLook);
    });
    roomsDock.appendChild(btn);

    const pin = document.createElement('div');
    pin.className = 'room-pin';
    pin.innerHTML = `<span>${room.shortName}</span><em>${room.area}</em>`;
    pin.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedDetailRoom = room;
      document.getElementById('detail-title').textContent = room.name;
      document.getElementById('detail-area').textContent = room.area;
      document.getElementById('detail-dims').textContent = room.dims;
      document.getElementById('detail-notes').textContent = room.notes;
      detailCard.classList.remove('hidden');
    });
    labelsLayer.appendChild(pin);
    pinElements.push({ room, el: pin, worldPos: new THREE.Vector3(...room.labelPos) });
  });

  document.getElementById('btn-close-detail').addEventListener('click', () => {
    detailCard.classList.add('hidden');
  });
  document.getElementById('btn-detail-go').addEventListener('click', () => {
    detailCard.classList.add('hidden');
    glideToPose(selectedDetailRoom.camPos, selectedDetailRoom.camLook);
  });

  // 8. Interactive 2D Minimap
  const minimapCanvas = document.getElementById('minimap-canvas');
  const minimap = createMinimap(minimapCanvas, (wx, wz) => {
    const ty = floorHeightAt(wx, wz, fpsCamera.position.y) + EYE_HEIGHT;
    const look = [
      wx - Math.sin(state.yaw) * 2.5,
      ty - 0.1,
      wz - Math.cos(state.yaw) * 2.5,
    ];
    glideToPose([wx, ty, wz], look);
  });

  const btnMinimapCollapse = document.getElementById('btn-minimap-collapse');
  btnMinimapCollapse.addEventListener('click', () => {
    const hidden = minimapCanvas.classList.toggle('hidden');
    btnMinimapCollapse.textContent = hidden ? '+' : '–';
  });

  // 9. Camera Mode Switch (First Person <-> 3D Maquette Dollhouse)
  const btnCamFps = document.getElementById('btn-cam-fps');
  const btnCamDollhouse = document.getElementById('btn-cam-dollhouse');

  function switchCamMode(mode) {
    if (photoTracer.isActive()) exitRaytraceMode();
    if (document.pointerLockElement) document.exitPointerLock();
    state.camMode = mode;
    const isDoll = mode === 'dollhouse';
    btnCamFps.classList.toggle('active', !isDoll);
    btnCamDollhouse.classList.toggle('active', isDoll);
    orbitControls.enabled = isDoll;
    houseAfter.setDollhouseMode(isDoll);
    if (isDoll) {
      orbitCamera.position.set(11.3, 21.6, 12.4);
      orbitControls.target.set(11.3, 3.1, -3.15);
      orbitControls.update();
    }
    renderer.shadowMap.needsUpdate = true;
  }
  btnCamFps.addEventListener('click', () => switchCamMode('fps'));
  btnCamDollhouse.addEventListener('click', () => switchCamMode('dollhouse'));

  // 10. Before vs. After Comparator
  const btnModeAfter = document.getElementById('btn-mode-after');
  const btnModeBefore = document.getElementById('btn-mode-before');
  const loadingToast = document.getElementById('loading-toast');

  async function switchBeforeAfter(targetState) {
    if (photoTracer.isActive()) exitRaytraceMode();
    const isBefore = targetState === 'before';
    btnModeAfter.classList.toggle('active', !isBefore);
    btnModeBefore.classList.toggle('active', isBefore);
    if (isBefore && !beforeModel) {
      loadingToast.classList.remove('hidden');
      await ensureBeforeLoaded();
      loadingToast.classList.add('hidden');
    }
    state.viewState = targetState;
    houseAfter.root.visible = !isBefore;
    if (beforeModel) beforeModel.visible = isBefore;
    labelsLayer.classList.toggle('hidden', isBefore || !state.showLabels);
    // Snap eye height immediately to Before/After slab elevation
    fpsCamera.position.y = floorHeightAt(fpsCamera.position.x, fpsCamera.position.z, fpsCamera.position.y) + EYE_HEIGHT;
    renderer.shadowMap.needsUpdate = true;
  }
  btnModeAfter.addEventListener('click', () => switchBeforeAfter('after'));
  btnModeBefore.addEventListener('click', () => switchBeforeAfter('before'));

  // 11. Dynamic Lighting Buttons
  document.querySelectorAll('.time-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.time-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      applyTimeOfDay(btn.dataset.time);
    });
  });

  // 12. Toggle Labels & Finishes Drawer
  const btnToggleLabels = document.getElementById('btn-toggle-labels');
  btnToggleLabels.addEventListener('click', () => {
    state.showLabels = !state.showLabels;
    btnToggleLabels.classList.toggle('active', state.showLabels);
    labelsLayer.classList.toggle('hidden', !state.showLabels || state.viewState === 'before');
  });

  const finishesPanel = document.getElementById('finishes-panel');
  const btnToggleFinishes = document.getElementById('btn-toggle-finishes');
  btnToggleFinishes.addEventListener('click', () => {
    const open = finishesPanel.classList.toggle('hidden') === false;
    btnToggleFinishes.classList.toggle('active', open);
  });
  document.getElementById('btn-close-finishes').addEventListener('click', () => {
    finishesPanel.classList.add('hidden');
    btnToggleFinishes.classList.remove('active');
  });

  document.querySelectorAll('.swatch-grid').forEach((grid) => {
    const target = grid.dataset.target;
    grid.querySelectorAll('.swatch-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        grid.querySelectorAll('.swatch-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const val = btn.dataset.val;
        if (target === 'socialFloor') matCtrl.setSocialFloor(val);
        else if (target === 'bedroomFloor') matCtrl.setBedroomFloor(val);
        else if (target === 'wallPaint') matCtrl.setWallPaint(val);
        else if (target === 'kitchenStyle') matCtrl.setKitchenStyle(val);
        if (photoTracer.isActive()) photoTracer.reset();
      });
    });
  });

  // 13. Progressive Photo Raytracing Mode & PNG Capture
  const photoTracer = createProgressivePhotoTracer(renderer, scene);
  const rtBanner = document.getElementById('raytrace-banner');
  const rtStatusText = document.getElementById('rt-status-text');
  const rtBarFill = document.getElementById('rt-bar-fill');
  const btnRaytrace = document.getElementById('btn-raytrace');

  function enterRaytraceMode() {
    if (document.pointerLockElement) document.exitPointerLock();
    houseAfter.interiorLights.forEach((l) => { l.visible = true; });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.shadowMap.autoUpdate = true;
    photoTracer.start(activeCamera(), lightsCtx);
    rtBanner.classList.remove('hidden');
    btnRaytrace.classList.add('active');
  }

  function exitRaytraceMode() {
    photoTracer.stop(activeCamera(), lightsCtx);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    rtBanner.classList.add('hidden');
    btnRaytrace.classList.remove('active');
  }

  btnRaytrace.addEventListener('click', () => {
    if (photoTracer.isActive()) exitRaytraceMode();
    else enterRaytraceMode();
  });
  document.getElementById('btn-rt-exit').addEventListener('click', exitRaytraceMode);

  function downloadScreenshot() {
    const link = document.createElement('a');
    const suffix = photoTracer.isActive() ? 'Raytracing_HD' : state.viewState.toUpperCase();
    link.download = `Mi_Proxima_Casa_3D_${suffix}_${Date.now()}.png`;
    link.href = renderer.domElement.toDataURL('image/png');
    link.click();
  }
  document.getElementById('btn-screenshot').addEventListener('click', downloadScreenshot);
  document.getElementById('btn-rt-save').addEventListener('click', downloadScreenshot);

  // Welcome Modal & Help Button
  const welcomeModal = document.getElementById('welcome-modal');
  function revealHUD() {
    state.started = true;
    welcomeModal.classList.add('hidden');
    document.getElementById('top-hud').classList.remove('hud-hidden');
    document.getElementById('minimap-card').classList.remove('hud-hidden');
    document.getElementById('rooms-dock').classList.remove('hud-hidden');
    document.getElementById('mobile-joystick').classList.remove('hud-hidden');
  }
  document.getElementById('btn-start-fps').addEventListener('click', () => {
    revealHUD();
    switchCamMode('fps');
  });
  document.getElementById('btn-start-dollhouse').addEventListener('click', () => {
    revealHUD();
    switchCamMode('dollhouse');
  });
  document.getElementById('btn-help').addEventListener('click', () => {
    welcomeModal.classList.remove('hidden');
  });

  // Zen / Fullscreen Mode (hides HUD bars on mobile & desktop, requests browser fullscreen when supported)
  const btnFullscreen = document.getElementById('btn-fullscreen');
  const btnExitZen = document.getElementById('btn-exit-zen');

  function setZenMode(enabled) {
    document.body.classList.toggle('zen-mode', enabled);
    btnFullscreen.classList.toggle('active', enabled);
    btnExitZen.classList.toggle('hidden', !enabled);
    if (enabled) {
      finishesPanel.classList.add('hidden');
      btnToggleFinishes.classList.remove('active');
      detailCard.classList.add('hidden');
      const el = document.documentElement;
      if (el.requestFullscreen && !document.fullscreenElement) {
        el.requestFullscreen().catch(() => {});
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function toggleZenMode() {
    setZenMode(!document.body.classList.contains('zen-mode'));
  }

  btnFullscreen.addEventListener('click', toggleZenMode);
  btnExitZen.addEventListener('click', () => setZenMode(false));

  // Resize Handler
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    fpsCamera.aspect = w / h;
    fpsCamera.updateProjectionMatrix();
    orbitCamera.aspect = w / h;
    orbitCamera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (photoTracer.isActive()) exitRaytraceMode();
  });

  // Detect Current Room & Update HUD + 3D Labels
  const hudRoomEl = document.getElementById('hud-current-room');
  const projVec = new THREE.Vector3();

  function updateRoomAwareness() {
    const px = fpsCamera.position.x;
    const pz = fpsCamera.position.z;
    const py = fpsCamera.position.y;
    let found = null;
    if (py < 2.15 + EYE_HEIGHT) {
      found = ROOMS.find((r) => r.id === 'planta_baja');
    } else {
      for (const r of ROOMS) {
        if (r.id === 'planta_baja') continue;
        const b = r.bounds;
        if (px >= b.x0 && px <= b.x1 && pz >= b.z0 && pz <= b.z1) {
          found = r;
          break;
        }
      }
    }
    if (found && found.id !== state.activeRoomId) {
      state.activeRoomId = found.id;
      hudRoomEl.textContent = `${found.name} · ${found.area}`;
      roomsDock.querySelectorAll('.dock-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.roomId === found.id);
      });
    }
    return found ? found.shortName : '';
  }

  function updateFloatingPins(cam) {
    if (!state.showLabels || state.viewState === 'before') return;
    const hw = window.innerWidth * 0.5;
    const hh = window.innerHeight * 0.5;
    for (const item of pinElements) {
      projVec.copy(item.worldPos);
      const dist = cam.position.distanceTo(projVec);
      projVec.project(cam);
      const maxDist = state.camMode === 'dollhouse' ? 45 : 10.5;
      if (projVec.z > 1.0 || dist > maxDist) {
        item.el.style.display = 'none';
        continue;
      }
      const sx = projVec.x * hw + hw;
      const sy = -projVec.y * hh + hh;
      if (sx < 30 || sx > window.innerWidth - 30 || sy < 65 || sy > window.innerHeight - 60) {
        item.el.style.display = 'none';
        continue;
      }
      item.el.style.display = 'flex';
      item.el.style.left = `${sx}px`;
      item.el.style.top = `${sy}px`;
    }
  }

  // Support URL deep-links (e.g. ?enter=1&room=cocina&time=sunset&state=before&raytrace=1)
  const q = new URLSearchParams(window.location.search);
  applyTimeOfDay(q.get('time') || 'morning');
  if (q.get('time')) {
    document.querySelectorAll('.time-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.time === q.get('time'));
    });
  }
  if (q.get('room')) {
    const r = ROOMS.find((item) => item.id === q.get('room'));
    if (r) setCameraPoseInstant(r.camPos, r.camLook);
  }
  if (q.get('enter') === '1') {
    revealHUD();
    switchCamMode(q.get('cam') === 'dollhouse' ? 'dollhouse' : 'fps');
    if (q.get('cx') && q.get('tx')) {
      const cp = [parseFloat(q.get('cx')), parseFloat(q.get('cy')), parseFloat(q.get('cz'))];
      const tp = [parseFloat(q.get('tx')), parseFloat(q.get('ty')), parseFloat(q.get('tz'))];
      if (q.get('cam') === 'dollhouse') {
        orbitCamera.position.set(cp[0], cp[1], cp[2]);
        orbitControls.target.set(tp[0], tp[1], tp[2]);
        orbitControls.update();
      } else {
        setCameraPoseInstant(cp, tp);
      }
    }
    if (q.get('state') === 'before') {
      switchBeforeAfter('before');
    }
    if (q.get('raytrace') === '1') {
      enterRaytraceMode();
    }
  }

  let lastTime = performance.now();
  let lastHudKey = '';

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min((now - lastTime) * 0.001, 0.08);
    lastTime = now;

    // If Progressive Raytracing Photo Mode is active, accumulate Monte Carlo samples!
    if (photoTracer.isActive()) {
      const prog = photoTracer.step(activeCamera(), lightsCtx);
      const pct = Math.round((prog.sampleCount / prog.maxSamples) * 100);
      rtBarFill.style.width = `${pct}%`;
      rtStatusText.textContent = prog.done
        ? `✓ Render Raytracing finalizado (${prog.maxSamples} muestras · Sombras suaves + 64× AA)`
        : `Trazando rayos e iluminación suave: ${prog.sampleCount} / ${prog.maxSamples} muestras...`;
      return;
    }

    if (state.camMode === 'dollhouse') {
      orbitControls.update();
    } else if (state.glide) {
      // Smooth glide interpolation
      const g = state.glide;
      g.t += dt / g.dur;
      const k = g.t >= 1 ? 1 : 1 - Math.pow(1 - g.t, 3);
      fpsCamera.position.lerpVectors(g.fromPos, g.toPos, k);
      state.yaw = THREE.MathUtils.lerp(g.fromYaw, g.toYaw, k);
      state.pitch = THREE.MathUtils.lerp(g.fromPitch, g.toPitch, k);
      fpsCamera.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
      if (g.t >= 1) state.glide = null;
    } else if (state.started) {
      // WASD / Arrow / Mobile Joystick FPS Walking
      let forward = 0;
      let strafe = 0;
      if (state.keys['KeyW'] || state.keys['ArrowUp']) forward += 1;
      if (state.keys['KeyS'] || state.keys['ArrowDown']) forward -= 1;
      if (state.keys['KeyD'] || state.keys['ArrowRight']) strafe += 1;
      if (state.keys['KeyA'] || state.keys['ArrowLeft']) strafe -= 1;

      forward -= state.joyVec.y;
      strafe += state.joyVec.x;

      if (Math.abs(forward) > 0.01 || Math.abs(strafe) > 0.01) {
        const len = Math.hypot(forward, strafe);
        if (len > 1) {
          forward /= len;
          strafe /= len;
        }
        const speed = (state.keys['ShiftLeft'] || state.keys['ShiftRight']) ? 5.2 : 3.3;
        const sinY = Math.sin(state.yaw);
        const cosY = Math.cos(state.yaw);
        const dx = (-sinY * forward + cosY * strafe) * speed * dt;
        const dz = (-cosY * forward - sinY * strafe) * speed * dt;
        movePlayer(dx, dz);
      }
      // Smoothly adapt eye height to floor slab / terrace step / staircase flight
      const targetY = floorHeightAt(fpsCamera.position.x, fpsCamera.position.z, fpsCamera.position.y) + EYE_HEIGHT;
      fpsCamera.position.y = THREE.MathUtils.lerp(fpsCamera.position.y, targetY, Math.min(1, dt * 12));
    }

    const cam = activeCamera();
    const hudKey = `${cam.position.x.toFixed(2)},${cam.position.y.toFixed(2)},${cam.position.z.toFixed(2)},${state.yaw.toFixed(3)},${state.pitch.toFixed(3)},${state.camMode},${state.viewState},${state.showLabels}`;
    if (hudKey !== lastHudKey) {
      lastHudKey = hudKey;
      const curRoomShort = updateRoomAwareness();
      updateFloatingPins(cam);
      minimap.render(fpsCamera.position, state.yaw, state.viewState === 'before', curRoomShort);

      // Keep only the 2 nearest PointLights enabled in FPS mode (cuts fragment shader load by >60% on integrated GPUs!)
      const lights = houseAfter.interiorLights;
      if (state.camMode === 'dollhouse') {
        lights.forEach((l, i) => { l.visible = i < 4; });
      } else {
        let best1 = -1, best2 = -1, d1 = Infinity, d2 = Infinity;
        for (let i = 0; i < lights.length; i++) {
          const d = lights[i].position.distanceToSquared(cam.position);
          if (d < d1) { d2 = d1; best2 = best1; d1 = d; best1 = i; }
          else if (d < d2) { d2 = d; best2 = i; }
        }
        for (let i = 0; i < lights.length; i++) {
          lights[i].visible = (i === best1 || i === best2);
        }
      }
    }

    renderer.render(scene, cam);
  }

  // Render initial frame immediately and start 60 FPS loop
  const firstCam = activeCamera();
  firstCam.updateMatrixWorld();
  const firstRoomShort = updateRoomAwareness();
  updateFloatingPins(firstCam);
  minimap.render(fpsCamera.position, state.yaw, state.viewState === 'before', firstRoomShort);
  if (!photoTracer.isActive()) {
    renderer.render(scene, firstCam);
  }

  requestAnimationFrame(animate);
}

if (document.readyState === 'complete') {
  bootstrap();
} else {
  window.addEventListener('load', bootstrap);
}
