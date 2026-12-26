import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createMaterials, scaledMat } from './textures.js';

export function buildHouseV3(options = {}) {
  const { cutaway = true, photoImgs = {} } = options;
  const mat = createMaterials(photoImgs);
  const root = new THREE.Group();
  root.name = 'CasaAbuelaV3';

  const Y0 = 3.05;
  const WH = cutaway ? 1.95 : 2.90;

  function box(w, h, d, material, x, y, z, cast = true, receive = true) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }

  function rbox(w, h, d, radius, material, x, y, z, cast = true, receive = true) {
    const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
    const geo = new RoundedBoxGeometry(w, h, d, 4, r);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    return mesh;
  }

  function rect(x0, x1, y0, y1, z0, z1, material, cast = true, receive = true) {
    return box(
      x1 - x0,
      y1 - y0,
      z1 - z0,
      material,
      (x0 + x1) * 0.5,
      (y0 + y1) * 0.5,
      (z0 + z1) * 0.5,
      cast,
      receive
    );
  }

  function floorSlab(x0, x1, y0, y1, z0, z1, baseMat, tileMeters = 1.25) {
    const m = scaledMat(baseMat, x1 - x0, z1 - z0, tileMeters);
    return rect(x0, x1, y0, y1, z0, z1, m, false, true);
  }

  function addWallX(xStart, xEnd, zCenter, thickness, openings = [], wallMat = mat.wallPlaster, height = WH) {
    const z0 = zCenter - thickness * 0.5;
    const z1 = zCenter + thickness * 0.5;
    const sorted = [...openings].sort((a, b) => a.x0 - b.x0);
    let cur = xStart;

    for (const op of sorted) {
      if (op.x0 > cur + 0.005) {
        root.add(rect(cur, op.x0, Y0, Y0 + height, z0, z1, wallMat));
        if (cutaway) root.add(rect(cur, op.x0, Y0 + height - 0.02, Y0 + height + 0.006, z0 - 0.004, z1 + 0.004, mat.wallCutTop, false, true));
      }
      if (op.y0 > Y0 + 0.01) {
        root.add(rect(op.x0, op.x1, Y0, op.y0, z0, z1, wallMat));
      }
      if (op.y1 < Y0 + height - 0.01) {
        root.add(rect(op.x0, op.x1, op.y1, Y0 + height, z0, z1, wallMat));
        if (cutaway) root.add(rect(op.x0, op.x1, Y0 + height - 0.02, Y0 + height + 0.006, z0 - 0.004, z1 + 0.004, mat.wallCutTop, false, true));
      }
      if (op.type === 'window' || op.type === 'frosted') {
        const ft = 0.04;
        root.add(rect(op.x0, op.x1, op.y0, op.y0 + ft, z0 - 0.01, z1 + 0.01, mat.blackMetal));
        root.add(rect(op.x0, op.x1, op.y1 - ft, op.y1, z0 - 0.01, z1 + 0.01, mat.blackMetal));
        root.add(rect(op.x0, op.x0 + ft, op.y0, op.y1, z0 - 0.01, z1 + 0.01, mat.blackMetal));
        root.add(rect(op.x1 - ft, op.x1, op.y0, op.y1, z0 - 0.01, z1 + 0.01, mat.blackMetal));
        const gMat = op.type === 'frosted' ? mat.linenCream : mat.glassClear;
        root.add(rect(op.x0 + ft, op.x1 - ft, op.y0 + ft, op.y1 - ft, zCenter - 0.008, zCenter + 0.008, gMat, false, false));
      } else if (op.type === 'open_frame') {
        const ft = 0.035;
        const fMat = op.doorMat || mat.oakWood;
        root.add(rect(op.x0, op.x0 + ft, op.y0, op.y1, z0 - 0.012, z1 + 0.012, fMat));
        root.add(rect(op.x1 - ft, op.x1, op.y0, op.y1, z0 - 0.012, z1 + 0.012, fMat));
        root.add(rect(op.x0, op.x1, op.y1 - ft, op.y1, z0 - 0.012, z1 + 0.012, fMat));
      } else if (op.type === 'door') {
        const ft = 0.035;
        root.add(rect(op.x0, op.x0 + ft, op.y0, op.y1, z0 - 0.012, z1 + 0.012, mat.oakWood));
        root.add(rect(op.x1 - ft, op.x1, op.y0, op.y1, z0 - 0.012, z1 + 0.012, mat.oakWood));
        root.add(rect(op.x0, op.x1, op.y1 - ft, op.y1, z0 - 0.012, z1 + 0.012, mat.oakWood));
        const leafW = op.x1 - op.x0 - ft * 2;
        const leafG = new THREE.Group();
        const hingeX = op.swingRight ? op.x1 - ft : op.x0 + ft;
        leafG.position.set(hingeX, Y0, zCenter);
        leafG.rotation.y = op.swingAngle ?? (op.swingRight ? -0.95 : 0.95);
        const dir = op.swingRight ? -1 : 1;
        leafG.add(box(leafW, op.y1 - op.y0 - ft, 0.042, op.doorMat || mat.oakWood, dir * leafW * 0.5, (op.y1 - op.y0 - ft) * 0.5, 0));
        root.add(leafG);
      }
      cur = op.x1;
    }

    if (cur < xEnd - 0.005) {
      root.add(rect(cur, xEnd, Y0, Y0 + height, z0, z1, wallMat));
      if (cutaway) root.add(rect(cur, xEnd, Y0 + height - 0.02, Y0 + height + 0.006, z0 - 0.004, z1 + 0.004, mat.wallCutTop, false, true));
    }
  }

  function addWallZ(zStart, zEnd, xCenter, thickness, openings = [], wallMat = mat.wallPlaster, height = WH) {
    const x0 = xCenter - thickness * 0.5;
    const x1 = xCenter + thickness * 0.5;
    const sorted = [...openings].sort((a, b) => a.z0 - b.z0);
    let cur = zStart;

    for (const op of sorted) {
      if (op.z0 > cur + 0.005) {
        root.add(rect(x0, x1, Y0, Y0 + height, cur, op.z0, wallMat));
        if (cutaway) root.add(rect(x0 - 0.004, x1 + 0.004, Y0 + height - 0.02, Y0 + height + 0.006, cur, op.z0, mat.wallCutTop, false, true));
      }
      if (op.y0 > Y0 + 0.01) {
        root.add(rect(x0, x1, Y0, op.y0, op.z0, op.z1, wallMat));
      }
      if (op.y1 < Y0 + height - 0.01) {
        root.add(rect(x0, x1, op.y1, Y0 + height, op.z0, op.z1, wallMat));
        if (cutaway) root.add(rect(x0 - 0.004, x1 + 0.004, Y0 + height - 0.02, Y0 + height + 0.006, op.z0, op.z1, mat.wallCutTop, false, true));
      }
      if (op.type === 'window' || op.type === 'frosted') {
        const ft = 0.04;
        root.add(rect(x0 - 0.01, x1 + 0.01, op.y0, op.y0 + ft, op.z0, op.z1, mat.blackMetal));
        root.add(rect(x0 - 0.01, x1 + 0.01, op.y1 - ft, op.y1, op.z0, op.z1, mat.blackMetal));
        root.add(rect(x0 - 0.01, x1 + 0.01, op.y0, op.y1, op.z0, op.z0 + ft, mat.blackMetal));
        root.add(rect(x0 - 0.01, x1 + 0.01, op.y0, op.y1, op.z1 - ft, op.z1, mat.blackMetal));
        const gMat = op.type === 'frosted' ? mat.linenCream : mat.glassClear;
        root.add(rect(xCenter - 0.008, xCenter + 0.008, op.y0 + ft, op.y1 - ft, op.z0 + ft, op.z1 - ft, gMat, false, false));
      } else if (op.type === 'open_frame') {
        const ft = 0.035;
        const fMat = op.doorMat || mat.oakWood;
        root.add(rect(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z0, op.z0 + ft, fMat));
        root.add(rect(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z1 - ft, op.z1, fMat));
        root.add(rect(x0 - 0.012, x1 + 0.012, op.y1 - ft, op.y1, op.z0, op.z1, fMat));
      } else if (op.type === 'door') {
        const ft = 0.035;
        root.add(rect(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z0, op.z0 + ft, mat.oakWood));
        root.add(rect(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z1 - ft, op.z1, mat.oakWood));
        root.add(rect(x0 - 0.012, x1 + 0.012, op.y1 - ft, op.y1, op.z0, op.z1, mat.oakWood));
        const leafW = op.z1 - op.z0 - ft * 2;
        const leafG = new THREE.Group();
        const hingeZ = op.swingNeg ? op.z1 - ft : op.z0 + ft;
        leafG.position.set(xCenter, Y0, hingeZ);
        leafG.rotation.y = op.swingAngle ?? -0.95;
        const dir = op.swingNeg ? -1 : 1;
        leafG.add(box(0.042, op.y1 - op.y0 - ft, leafW, op.doorMat || mat.oakWood, 0, (op.y1 - op.y0 - ft) * 0.5, dir * leafW * 0.5));
        root.add(leafG);
      }
      cur = op.z1;
    }

    if (cur < zEnd - 0.005) {
      root.add(rect(x0, x1, Y0, Y0 + height, cur, zEnd, wallMat));
      if (cutaway) root.add(rect(x0 - 0.004, x1 + 0.004, Y0 + height - 0.02, Y0 + height + 0.006, cur, zEnd, mat.wallCutTop, false, true));
    }
  }

  function addFlutedSlatsX(x0, x1, y0, y1, zFace, skipRanges = []) {
    const sorted = [...skipRanges].sort((a, b) => a[0] - b[0]);
    let cur = x0;
    for (const [s0, s1] of sorted) {
      if (s0 > cur + 0.005) root.add(rect(cur, s0, y0, y1, zFace - 0.01, zFace + 0.01, mat.darkStone));
      cur = s1;
    }
    if (cur < x1 - 0.005) root.add(rect(cur, x1, y0, y1, zFace - 0.01, zFace + 0.01, mat.darkStone));
    for (let x = x0 + 0.02; x <= x1 - 0.02; x += 0.065) {
      if (sorted.some(([s0, s1]) => x + 0.036 >= s0 && x <= s1)) continue;
      root.add(rect(x, x + 0.036, y0, y1, zFace - 0.022, zFace + 0.022, mat.walnut));
    }
  }

  function addFlutedSlatsZ(z0, z1, y0, y1, xFace, skipRanges = []) {
    const sorted = [...skipRanges].sort((a, b) => a[0] - b[0]);
    let cur = z0;
    for (const [s0, s1] of sorted) {
      if (s0 > cur + 0.005) root.add(rect(xFace - 0.01, xFace + 0.01, y0, y1, cur, s0, mat.darkStone));
      cur = s1;
    }
    if (cur < z1 - 0.005) root.add(rect(xFace - 0.01, xFace + 0.01, y0, y1, cur, z1, mat.darkStone));
    for (let z = z0 + 0.02; z <= z1 - 0.02; z += 0.065) {
      if (sorted.some(([s0, s1]) => z + 0.036 >= s0 && z <= s1)) continue;
      root.add(rect(xFace - 0.022, xFace + 0.022, y0, y1, z, z + 0.036, mat.walnut));
    }
  }

  // =========================================================
  // 1. BASE ARCHITECTURAL MAQUETTE PLINTH & FLOOR SLABS
  // =========================================================
  const Y_BASE = cutaway ? 2.15 : 0.0;
  // Crisp white studio architectural plinth matching reference image
  root.add(rect(-0.50, 23.10, Y_BASE, Y_BASE + 0.24, -6.90, 0.50, mat.wallCutTop, true, true));
  root.add(rect(0.15, 22.44, Y_BASE + 0.24, Y_BASE + 0.27, -6.26, -0.15, mat.floorLowerLevel, false, true));
  root.add(rect(0.00, 0.15, Y_BASE + 0.24, Y0, -6.41, 0.00, mat.outerPlinth, true, true));
  root.add(rect(0.00, 22.59, Y_BASE + 0.24, Y0, -6.41, -6.26, mat.outerPlinth, true, true));
  root.add(rect(0.00, 22.59, Y_BASE + 0.24, Y0, -0.15, 0.00, mat.outerPlinth, true, true));
  root.add(rect(22.44, 22.59, Y_BASE + 0.24, Y0, -3.51, 0.00, mat.outerPlinth, true, true));
  root.add(rect(21.34, 22.59, Y_BASE + 0.24, Y0, -6.41, -3.51, mat.outerPlinth, true, true));

  // Tragaluz lower-level shaft + lush indoor garden visible below
  root.add(rect(2.43, 2.55, Y_BASE + 0.24, Y0, -6.26, -3.36, mat.wallPlaster, false, true));
  root.add(rect(5.52, 5.64, Y_BASE + 0.24, Y0, -6.26, -3.36, mat.wallPlaster, false, true));
  root.add(rect(2.49, 5.58, Y_BASE + 0.24, Y0, -3.42, -3.30, mat.wallPlaster, false, true));
  addBotanicalCluster(root, mat, 3.85, Y_BASE + 0.27, -5.05, 1.35, 22);
  addBotanicalCluster(root, mat, 4.65, Y_BASE + 0.27, -4.45, 0.95, 14);

  // World-scaled photographic floor slabs (Herringbone Oak 1.55m repeat, Travertine 1.35m repeat, Terracotta 1.5m repeat)
  root.add(floorSlab(0.15, 2.49, 2.88, Y0, -6.26, -3.36, mat.bathStone, 1.35));
  root.add(floorSlab(0.15, 3.85, 2.88, Y0, -3.36, -0.15, mat.floorOak, 1.55));
  root.add(floorSlab(3.85, 6.00, 2.88, Y0, -3.36, -2.22, mat.floorTravertine, 1.35));
  root.add(floorSlab(3.85, 6.00, 2.88, Y0, -2.22, -0.15, mat.floorOak, 1.55));
  root.add(floorSlab(5.58, 8.85, 2.88, Y0, -6.26, -3.62, mat.floorOak, 1.55));
  root.add(floorSlab(8.85, 10.05, 2.88, Y0, -6.26, -3.62, mat.floorTravertine, 1.35));
  root.add(floorSlab(5.58, 6.00, 2.88, Y0, -3.62, -3.36, mat.floorTravertine, 1.35));
  root.add(floorSlab(6.00, 10.05, 2.88, Y0, -3.62, -2.40, mat.floorTravertine, 1.35));
  root.add(floorSlab(6.00, 10.05, 2.88, Y0, -2.40, -0.15, mat.floorOak, 1.55));
  root.add(floorSlab(10.05, 13.65, 2.88, Y0, -3.51, -0.15, mat.floorTravertine, 1.35));
  root.add(floorSlab(13.65, 15.75, 2.88, Y0, -6.26, -3.46, mat.bathStone, 1.35));
  root.add(floorSlab(13.65, 15.75, 2.88, Y0, -3.46, -0.15, mat.floorTravertine, 1.35));
  root.add(floorSlab(15.75, 18.85, 2.88, Y0, -6.26, -0.15, mat.floorTravertine, 1.35));
  root.add(floorSlab(18.85, 21.34, 2.95, 3.10, -6.26, -3.51, mat.floorTerracotta, 1.50));
  root.add(floorSlab(18.85, 22.44, 2.95, 3.10, -3.51, -0.15, mat.floorTerracotta, 1.50));

  // =========================================================
  // 2. OUTER PARTY WALLS (100% BLIND)
  // =========================================================
  addWallZ(-6.41, 0.00, 0.075, 0.15, []);
  addWallX(0.00, 21.34, -6.335, 0.15, []);
  addWallX(0.00, 18.85, -0.075, 0.15, []);
  addWallX(18.85, 22.59, -0.075, 0.15, [], mat.wallPlaster, cutaway ? 1.45 : 1.85);

  // =========================================================
  // 3. EXACT INTERIOR PARTITIONS & OPENINGS
  // =========================================================
  addWallZ(-6.26, -3.36, 2.49, 0.12, [
    { z0: -5.85, z1: -3.85, y0: Y0 + 1.35, y1: Y0 + 1.85, type: 'frosted' },
  ]);
  addWallX(0.15, 3.85, -3.36, 0.12, [
    { x0: 1.20, x1: 2.05, y0: Y0, y1: Y0 + 1.85, type: 'door', swingRight: false, swingAngle: 1.05 },
    { x0: 2.68, x1: 3.70, y0: Y0 + 0.72, y1: Y0 + 1.85, type: 'window' },
  ]);
  addGlassRailingX(root, mat, 3.85, 5.58, Y0, -3.36);

  // Lush hanging greenery along the Tragaluz top wall & gallery edge (matching reference!)
  root.add(rect(2.58, 5.48, Y0 - 0.18, Y0 + 0.08, -6.25, -5.96, mat.concrete));
  for (let px = 2.80; px <= 5.30; px += 0.36) {
    addCascadingVines(root, mat, px, Y0 + 0.08, -6.02, 1.05, 1);
  }
  root.add(rect(3.98, 5.45, Y0 + 0.68, Y0 + 0.94, -3.56, -3.38, mat.concrete));
  for (let px = 4.14; px <= 5.30; px += 0.32) {
    addCascadingVines(root, mat, px, Y0 + 0.94, -3.48, 0.75, -1);
  }

  addWallZ(-3.36, -0.15, 3.85, 0.12, [
    { z0: -3.26, z1: -2.36, y0: Y0, y1: Y0 + 1.85, type: 'door', swingNeg: false, swingAngle: -1.48 },
  ]);

  addGlazedPartitionX(root, mat, 3.85, 6.00, Y0, -2.22, Math.min(WH, 1.92));
  addWallZ(-2.40, -0.15, 6.00, 0.12, []);

  addWallZ(-6.26, -3.36, 5.58, 0.12, [
    { z0: -5.82, z1: -4.12, y0: Y0 + 0.72, y1: Y0 + 1.85, type: 'window' },
  ]);
  addWallZ(-6.26, -3.62, 8.85, 0.12, []);
  addWallX(5.58, 8.85, -3.62, 0.12, [
    { x0: 7.28, x1: 8.18, y0: Y0, y1: Y0 + 1.85, type: 'door', swingRight: true, swingAngle: -1.48 },
  ]);

  addWallX(6.00, 10.05, -2.40, 0.12, [
    { x0: 6.30, x1: 8.65, y0: Y0 + 1.48, y1: Y0 + 1.88, type: 'frosted' },
    { x0: 9.02, x1: 9.92, y0: Y0, y1: Y0 + 1.85, type: 'door', swingRight: true, swingAngle: 1.48 },
  ]);
  addWallZ(-2.40, -0.15, 10.05, 0.12, []);

  // =========================================================
  // 4. STRAIGHT WOODEN STAIRCASE VOID (X=10.05..13.65, Z=-6.26..-3.51)
  // =========================================================
  const numSteps = 11;
  for (let i = 0; i < numSteps; i++) {
    const sx0 = 10.05 + i * 0.27;
    const sx1 = sx0 + 0.29;
    const sy = Y0 - i * 0.085;
    if (sy > Y_BASE + 0.28) {
      root.add(rect(sx0, sx1, sy - 0.05, sy, -6.26, -5.44, mat.walnut));
      // Risers in warm cream
      root.add(rect(sx1 - 0.02, sx1, sy - 0.13, sy - 0.05, -6.26, -5.44, mat.creamCabinet));
    }
  }
  // Lower landing wood floor inside stairwell
  root.add(floorSlab(10.05, 13.65, Y_BASE + 0.26, Y_BASE + 0.30, -6.26, -3.51, mat.floorOak, 1.4));
  addGlassRailingZ(root, mat, -5.42, -3.51, Y0, 10.05);
  addGlassRailingX(root, mat, 10.05, 13.65, Y0, -3.51);
  addSlopedStairRailingX(root, mat, 10.05, Y0, 13.00, Y0 - 10 * 0.085, -5.42);

  // =========================================================
  // 5. PHYSICAL 3D FLUTED WALNUT CUBE: LAVADO + BAÑO 2
  // =========================================================
  addWallZ(-6.26, -3.46, 13.65, 0.12, [], mat.wallPlaster);
  addWallX(13.65, 15.75, -5.06, 0.10, [], mat.wallPlaster);
  addWallZ(-6.26, -3.46, 15.75, 0.12, [
    { z0: -5.94, z1: -5.14, y0: Y0, y1: Y0 + 1.85, type: 'open_frame', doorMat: mat.walnut },
  ], mat.walnut);
  addFlutedSlatsZ(-6.24, -3.48, Y0, Y0 + WH - 0.02, 15.81, [[-5.96, -5.12]]);
  addStaticBarnDoorZ(root, box, mat, 15.865, Y0, -6.02, -4.18, -5.20, -4.36);

  addWallX(13.65, 15.75, -3.46, 0.12, [
    { x0: 14.78, x1: 15.58, y0: Y0, y1: Y0 + 1.85, type: 'open_frame', doorMat: mat.walnut },
  ], mat.walnut);
  addFlutedSlatsX(13.67, 15.73, Y0, Y0 + WH - 0.02, -3.40, [[14.76, 15.60]]);
  addStaticBarnDoorX(root, box, mat, -3.345, Y0, 13.78, 15.64, 13.98, 14.82);

  // =========================================================
  // 6. SLIDING GLASS WALL & FRONT TERRACE RAILING
  // =========================================================
  addSlidingTerraceWallZ(root, mat, -6.26, -0.15, Y0, 18.85, WH);
  addIronSlatRailingZ(root, mat, -6.26, -3.51, 3.10, 21.34);
  addIronSlatRailingX(root, mat, 21.34, 22.50, 3.10, -3.51);
  addIronSlatRailingZ(root, mat, -3.51, -0.15, 3.10, 22.48);

  // =========================================================
  // 7. ARCHVIZ OPEN-TOP CLOSETS, SCULPTED BEDS & FURNITURE
  // =========================================================

  // --- A. BAÑO PRINCIPAL (X: 0.15..2.49, Z: -6.26..-3.36) ---
  // Stone wall cladding inside master bath
  root.add(floorSlab(0.15, 0.17, Y0, Y0 + WH - 0.03, -6.26, -3.36, mat.bathStone, 1.2));
  root.add(floorSlab(0.15, 2.45, Y0, Y0 + WH - 0.03, -6.26, -6.24, mat.bathStone, 1.2));
  root.add(rect(0.18, 0.72, Y0 + 0.32, Y0 + 0.82, -5.22, -3.56, mat.walnut));
  root.add(rect(0.17, 0.74, Y0 + 0.82, Y0 + 0.87, -5.24, -3.54, mat.quartzCream));
  for (const bz of [-4.80, -3.96]) {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.12, 28), mat.ceramicWhite);
    basin.position.set(0.46, Y0 + 0.93, bz);
    basin.castShadow = true;
    root.add(basin);
    root.add(rect(0.18, 0.30, Y0 + 1.00, Y0 + 1.03, bz - 0.02, bz + 0.02, mat.brassMetal));
    root.add(rect(0.16, 0.175, Y0 + 1.08, Y0 + 1.82, bz - 0.30, bz + 0.30, mat.warmGlow, false, false));
    root.add(rect(0.175, 0.19, Y0 + 1.11, Y0 + 1.79, bz - 0.27, bz + 0.27, mat.mirror));
  }
  root.add(rect(1.22, 2.43, Y0, Y0 + 0.03, -6.24, -5.22, scaledMat(mat.bathStone, 1.2, 1.0, 0.9)));
  root.add(rect(1.22, 2.15, Y0 + 0.03, Y0 + 1.90, -5.22, -5.20, mat.glassClear, false, false));
  root.add(rect(1.20, 1.23, Y0 + 0.03, Y0 + 1.90, -5.23, -5.19, mat.blackMetal));
  const shHead = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24), mat.brassMetal);
  shHead.position.set(1.85, Y0 + 1.78, -5.90);
  root.add(shHead);
  root.add(rect(1.65, 2.43, Y0, Y0 + 1.15, -4.95, -4.83, mat.bathStone));
  addToilet(root, mat, 2.08, Y0, -4.45, 0);

  // --- B. HABITACIÓN PRINCIPAL (X: 0.15..3.85, Z: -3.36..-0.15) ---
  addSculptedBed(root, rbox, box, mat, 0.22, Y0, -1.78, 2.04, 1.78, 'x+', true);
  addWallArtX(root, box, mat, 0.17, Y0 + 1.38, -1.78, 0.95, 0.62);
  // Open-top cutaway wardrobe with hanging clothes along Z=-0.15 wall (X=1.35..3.65)
  addOpenWardrobe(root, rbox, box, mat, 1.35, 3.65, Y0, -0.72, -0.17, 'z-');
  addSculptedArmchair(root, rbox, mat, 3.25, Y0, -1.45, -2.55);

  // --- C. ESTUDIO / HOME OFFICE (X: 3.85..6.00, Z: -2.22..-0.15) ---
  root.add(rbox(1.62, 0.05, 0.62, 0.015, mat.walnut, 4.92, Y0 + 0.74, -0.49));
  root.add(rect(4.15, 4.21, Y0, Y0 + 0.72, -0.76, -0.22, mat.blackMetal));
  root.add(rect(5.63, 5.69, Y0, Y0 + 0.72, -0.76, -0.22, mat.blackMetal));
  root.add(rbox(0.42, 0.02, 0.26, 0.008, mat.blackMetal, 4.92, Y0 + 0.775, -0.46));
  addWarmLamp(root, mat, 4.32, Y0 + 0.76, -0.42, 0.26);
  addSculptedChair(root, rbox, box, mat, 4.92, Y0, -1.08, 0);
  // Open bookcase with books along left wall X=3.92
  addBookcase(root, box, mat, 3.93, 4.26, Y0, -2.06, -1.04);
  addBotanicalCluster(root, mat, 5.66, Y0, -1.88, 0.56, 12);

  // --- D. HABITACIÓN 2 (X: 5.58..8.85, Z: -6.26..-3.62) ---
  addSculptedBed(root, rbox, box, mat, 6.68, Y0, -6.18, 1.88, 1.50, 'z+', true);
  // Open-top cutaway wardrobe along right wall X=8.22..8.78
  addOpenWardrobe(root, rbox, box, mat, 8.22, 8.78, Y0, -6.18, -4.52, 'x-');

  // --- E. RECIBIDOR (X: 8.85..10.05, Z: -6.26..-3.62) --- (despejado)

  // --- F. HABITACIÓN 3 (X: 6.00..10.05, Z: -2.40..-0.15) ---
  addOpenWardrobe(root, rbox, box, mat, 6.07, 6.64, Y0, -2.28, -0.22, 'x+');
  addSculptedBed(root, rbox, box, mat, 6.66, Y0, -0.90, 1.90, 1.30, 'x+', false);
  root.add(rbox(1.04, 0.05, 0.54, 0.015, mat.oakWood, 9.42, Y0 + 0.74, -0.45));
  addSculptedChair(root, rbox, box, mat, 9.42, Y0, -0.98, 0);

  // --- G. COCINA ABIERTA + ISLA (X: 10.05..13.65, Z: -3.51..-0.15) ---
  root.add(rect(10.12, 13.60, Y0, Y0 + 0.88, -0.78, -0.17, mat.creamCabinet));
  root.add(rect(10.12, 13.62, Y0 + 0.88, Y0 + 0.92, -0.80, -0.17, mat.quartzCream));
  root.add(rect(10.12, 10.74, Y0, Y0 + 0.88, -2.28, -0.78, mat.creamCabinet));
  root.add(rect(10.12, 10.76, Y0 + 0.88, Y0 + 0.92, -2.30, -0.78, mat.quartzCream));
  root.add(rect(10.12, 10.76, Y0, Y0 + 1.88, -2.30, -1.62, mat.creamCabinet));
  root.add(rect(10.74, 10.775, Y0 + 0.68, Y0 + 1.46, -2.22, -1.70, mat.darkStone));
  // Induction cooktop with 4 burner rings + undermount sink + gooseneck faucet
  root.add(rect(11.55, 12.28, Y0 + 0.92, Y0 + 0.935, -0.68, -0.26, mat.darkStone));
  root.add(rect(12.62, 13.25, Y0 + 0.90, Y0 + 0.928, -0.65, -0.28, mat.chromeSteel));
  root.add(rect(12.92, 12.96, Y0 + 0.92, Y0 + 1.18, -0.26, -0.22, mat.blackMetal));
  // Waterfall Veined Quartz & Walnut Island + 3 Curved Oak Barstools + cutting board
  root.add(rect(11.35, 13.35, Y0, Y0 + 0.88, -2.38, -1.60, mat.walnut));
  root.add(rect(11.32, 13.38, Y0 + 0.88, Y0 + 0.93, -2.48, -1.58, mat.quartzCream));
  root.add(rect(11.32, 11.38, Y0, Y0 + 0.92, -2.48, -1.58, mat.quartzCream));
  root.add(rect(13.32, 13.38, Y0, Y0 + 0.92, -2.48, -1.58, mat.quartzCream));
  root.add(rbox(0.38, 0.025, 0.26, 0.01, mat.oakWood, 11.85, Y0 + 0.94, -1.98));
  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.08, 24), mat.walnut);
  fruitBowl.position.set(12.65, Y0 + 0.97, -2.02);
  root.add(fruitBowl);
  for (const bx of [11.70, 12.35, 13.00]) {
    addSculptedBarstool(root, rbox, box, mat, bx, Y0, -2.74);
  }

  // --- H. CUARTO DE LAVADO (X: 13.65..15.75, Z: -6.26..-5.06) ---
  // Walnut counter shelf over front-load white washer with dark glass circular drum (matching reference!)
  root.add(rect(13.72, 15.15, Y0 + 0.89, Y0 + 0.94, -6.22, -5.50, mat.walnut));
  root.add(rbox(0.64, 0.86, 0.64, 0.03, mat.ceramicWhite, 14.76, Y0 + 0.44, -5.85));
  const drumRing = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 28), mat.blackMetal);
  drumRing.rotation.x = Math.PI * 0.5;
  drumRing.position.set(14.76, Y0 + 0.46, -5.52);
  root.add(drumRing);
  const drumGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24), mat.tvScreen);
  drumGlass.rotation.x = Math.PI * 0.5;
  drumGlass.position.set(14.76, Y0 + 0.46, -5.515);
  root.add(drumGlass);
  // Slatted walnut storage cabinet beside washer
  root.add(rect(13.72, 14.40, Y0, Y0 + 0.89, -6.22, -5.52, mat.flutedWalnut));

  // --- I. BAÑO 2 (X: 13.65..15.75, Z: -5.06..-3.46) ---
  root.add(rect(13.72, 14.62, Y0, Y0 + 0.03, -5.00, -3.54, scaledMat(mat.bathStone, 0.9, 1.4, 1.0)));
  root.add(rect(14.60, 14.62, Y0 + 0.03, Y0 + 1.88, -5.00, -4.12, mat.glassClear, false, false));
  addToilet(root, mat, 15.08, Y0, -4.75, Math.PI * 0.5);
  root.add(rect(15.18, 15.68, Y0 + 0.38, Y0 + 0.84, -4.35, -3.60, mat.walnut));
  root.add(rect(15.17, 15.69, Y0 + 0.84, Y0 + 0.88, -4.37, -3.58, mat.quartzCream));
  const b2sink = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.10, 24), mat.ceramicWhite);
  b2sink.position.set(15.44, Y0 + 0.93, -3.98);
  root.add(b2sink);

  // --- J. COMEDOR (X: 13.65..15.75, Z: -3.46..-0.15) ---
  // Rich photographic oak table + 6 curved upholstered chairs + decorative centerpiece
  root.add(rbox(1.04, 0.055, 1.86, 0.02, mat.oakWood, 14.70, Y0 + 0.74, -1.75));
  for (const lx of [14.30, 15.10]) {
    for (const lz of [-2.52, -0.98]) {
      root.add(box(0.06, 0.72, 0.06, mat.walnut, lx, Y0 + 0.36, lz));
    }
  }
  for (const cz of [-2.35, -1.75, -1.15]) {
    addSculptedChair(root, rbox, box, mat, 13.94, Y0, cz, Math.PI * 0.5);
    addSculptedChair(root, rbox, box, mat, 15.46, Y0, cz, -Math.PI * 0.5);
  }
  addWarmLamp(root, mat, 14.70, Y0 + 0.77, -1.50, 0.22);
  addBotanicalCluster(root, mat, 14.70, Y0 + 0.77, -1.98, 0.28, 7);

  // --- K. SALA PRINCIPAL (X: 15.75..18.85, Z: -6.26..-0.15) ---
  // Physical 3D fluted walnut TV feature panels flanking cream plaster TV niche (just like reference!)
  addFlutedSlatsX(15.88, 16.55, Y0, Y0 + WH - 0.02, -6.22);
  addFlutedSlatsX(18.08, 18.75, Y0, Y0 + WH - 0.02, -6.22);
  root.add(rbox(2.75, 0.28, 0.42, 0.02, mat.walnut, 17.32, Y0 + 0.42, -6.02));
  root.add(rbox(1.42, 0.82, 0.04, 0.01, mat.tvScreen, 17.32, Y0 + 1.35, -6.20));
  // Chunky woven jute rug with darker border frame
  root.add(rect(16.00, 18.50, Y0, Y0 + 0.014, -4.72, -0.90, mat.linenTaupe, false, true));
  root.add(rect(16.05, 18.45, Y0 + 0.004, Y0 + 0.022, -4.67, -0.95, scaledMat(mat.rugJute, 2.4, 3.7, 1.0), false, true));
  // Plush organic L-shaped sectional sofa
  addSculptedSectionalSofa(root, rbox, mat, 16.12, Y0 + 0.02, -1.75);
  // Round travertine coffee table with books, tray & ceramic vase
  const cTable = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.055, 36), mat.quartzCream);
  cTable.position.set(17.55, Y0 + 0.37, -3.22);
  cTable.castShadow = true;
  root.add(cTable);
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.34, 24), mat.quartzCream);
  cBase.position.set(17.55, Y0 + 0.17, -3.22);
  root.add(cBase);
  root.add(rbox(0.26, 0.04, 0.19, 0.008, mat.walnut, 17.42, Y0 + 0.42, -3.28));
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 18), mat.ceramicWhite);
  vase.position.set(17.68, Y0 + 0.49, -3.14);
  root.add(vase);
  addBotanicalCluster(root, mat, 18.45, Y0, -5.75, 0.85, 16);

  // --- L. TERRAZA FRONTAL AL AIRE LIBRE (X: 18.85..22.44, Z: -6.26..-0.15) ---
  // Warm oak slatted pergola matching reference!
  const pergY = Y0 + (cutaway ? 1.94 : 2.52);
  root.add(rect(18.85, 20.88, pergY, pergY + 0.11, -6.26, -6.16, mat.oakWood));
  root.add(rect(18.85, 20.88, pergY, pergY + 0.11, -0.25, -0.15, mat.oakWood));
  root.add(rect(20.80, 20.90, pergY, pergY + 0.11, -6.26, -0.15, mat.oakWood));
  root.add(rect(19.82, 19.90, pergY + 0.06, pergY + 0.13, -6.26, -0.15, mat.oakWood));
  for (let px = 18.96; px <= 20.76; px += 0.145) {
    root.add(rect(px, px + 0.055, pergY + 0.01, pergY + 0.09, -6.18, -0.22, mat.oakWood));
  }
  // Detailed Parrillera / Stainless BBQ Grill station along top wall (X=19.00..21.20)
  root.add(rect(19.00, 21.20, 3.10, 3.96, -6.25, -5.58, mat.concrete));
  addFlutedSlatsX(19.08, 21.12, 3.12, 3.93, -5.57);
  root.add(rect(18.98, 21.22, 3.96, 4.02, -6.26, -5.54, mat.quartzCream));
  // Stainless BBQ hood + lid handle + dark control panel
  root.add(rbox(0.86, 0.36, 0.52, 0.05, mat.chromeSteel, 20.10, 4.20, -5.90));
  root.add(rect(19.70, 20.50, 4.02, 4.12, -5.66, -5.61, mat.blackMetal));
  root.add(rect(19.82, 20.38, 4.24, 4.27, -5.61, -5.57, mat.chromeSteel));

  // Lush raised concrete planters along bottom & front-notch corner
  root.add(rect(18.95, 22.36, 3.10, 3.68, -0.78, -0.16, mat.concrete));
  root.add(rect(19.03, 22.28, 3.64, 3.69, -0.70, -0.22, mat.soil));
  for (let px = 19.25; px <= 22.10; px += 0.45) {
    addBotanicalCluster(root, mat, px, 3.69, -0.46, 0.88, 16);
  }
  // Planter along top-right notch edge (just like reference!)
  root.add(rect(20.92, 21.32, 3.10, 3.65, -5.45, -3.60, mat.concrete));
  for (let pz = -5.20; pz <= -3.85; pz += 0.45) {
    addBotanicalCluster(root, mat, 21.12, 3.65, pz, 0.78, 14);
  }

  // Outdoor teak & cream linen lounge chairs + stone table
  addSculptedLoungeChair(root, rbox, box, mat, 20.88, 3.10, -2.55, -0.55);
  addSculptedLoungeChair(root, rbox, box, mat, 21.75, 3.10, -1.65, -2.20);
  const outT = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.05, 28), mat.oakWood);
  outT.position.set(21.08, 3.48, -1.72);
  outT.castShadow = true;
  root.add(outT);
  const outB = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.36, 20), mat.oakWood);
  outB.position.set(21.08, 3.28, -1.72);
  root.add(outB);

  return root;
}

// =========================================================
// PHOTOREALISTIC ARCHVIZ FURNITURE & BOTANICAL ASSEMBLIES
// =========================================================
function boxMesh(w, h, d, material, x, y, z, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

// Open-top cutaway wardrobe showing oak interior, shelves, chrome rail & hanging garments!
function addOpenWardrobe(root, rbox, box, mat, x0, x1, y, z0, z1, face) {
  const wh = 1.88;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const t = 0.035;

  // Outer carcass walls (open at top so cutaway reveals clothes & shelving inside!)
  root.add(box(w, wh, t, mat.oakWood, cx, y + wh * 0.5, z0 + t * 0.5));
  root.add(box(w, wh, t, mat.oakWood, cx, y + wh * 0.5, z1 - t * 0.5));
  root.add(box(t, wh, d, mat.oakWood, x0 + t * 0.5, y + wh * 0.5, cz));
  root.add(box(t, wh, d, mat.oakWood, x1 - t * 0.5, y + wh * 0.5, cz));
  // Lower drawer chest on one third + open hanging rod across the remaining two thirds (visible from above!)
  const horizontal = w >= d;
  if (horizontal) {
    const shelfW = Math.min(0.48, w * 0.28);
    root.add(box(shelfW, 1.48, d - t * 2, mat.oakWood, x0 + t + shelfW * 0.5, y + 0.74, cz));
    // Folded sweater stacks on open top shelf of side compartment
    root.add(rbox(shelfW * 0.75, 0.12, d * 0.65, 0.03, mat.linenCream, x0 + t + shelfW * 0.5, y + 1.54, cz));
    root.add(rbox(shelfW * 0.72, 0.11, d * 0.62, 0.03, mat.linenTaupe, x0 + t + shelfW * 0.5, y + 1.65, cz));

    const hangStart = x0 + t + shelfW + 0.06;
    const hangEnd = x1 - t - 0.06;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, hangEnd - hangStart + 0.08, 12), mat.chromeSteel);
    rod.rotation.z = Math.PI * 0.5;
    rod.position.set((hangStart + hangEnd) * 0.5, y + 1.62, cz);
    root.add(rod);
    const garmentMats = [mat.linenCream, mat.clothOat, mat.linenTaupe, mat.clothCharcoal, mat.linenBeige, mat.linenSage];
    let idx = 0;
    for (let gx = hangStart + 0.04; gx <= hangEnd - 0.04; gx += 0.075) {
      const gm = garmentMats[idx % garmentMats.length];
      const gMesh = rbox(0.056, 0.85 + (idx % 3) * 0.06, d * 0.74, 0.022, gm, gx, y + 1.18, cz);
      gMesh.rotation.y = ((idx % 3) - 1) * 0.06;
      root.add(gMesh);
      idx++;
    }
  } else {
    const shelfD = Math.min(0.48, d * 0.28);
    root.add(box(w - t * 2, 1.48, shelfD, mat.oakWood, cx, y + 0.74, z0 + t + shelfD * 0.5));
    root.add(rbox(w * 0.65, 0.12, shelfD * 0.75, 0.03, mat.linenCream, cx, y + 1.54, z0 + t + shelfD * 0.5));
    root.add(rbox(w * 0.62, 0.11, shelfD * 0.72, 0.03, mat.linenTaupe, cx, y + 1.65, z0 + t + shelfD * 0.5));

    const hangStart = z0 + t + shelfD + 0.06;
    const hangEnd = z1 - t - 0.06;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, hangEnd - hangStart + 0.08, 12), mat.chromeSteel);
    rod.rotation.x = Math.PI * 0.5;
    rod.position.set(cx, y + 1.62, (hangStart + hangEnd) * 0.5);
    root.add(rod);
    const garmentMats = [mat.linenCream, mat.clothOat, mat.linenTaupe, mat.clothCharcoal, mat.linenBeige, mat.linenSage];
    let idx = 0;
    for (let gz = hangStart + 0.04; gz <= hangEnd - 0.04; gz += 0.075) {
      const gm = garmentMats[idx % garmentMats.length];
      const gMesh = rbox(w * 0.74, 0.85 + (idx % 3) * 0.06, 0.056, 0.022, gm, cx, y + 1.18, gz);
      gMesh.rotation.y = ((idx % 3) - 1) * 0.06;
      root.add(gMesh);
      idx++;
    }
  }
}

function addBookcase(root, box, mat, x0, x1, y, z0, z1) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  root.add(box(0.03, 1.78, d, mat.walnut, x0 + 0.015, y + 0.89, cz));
  for (const sy of [0.04, 0.52, 1.00, 1.46, 1.76]) {
    root.add(box(w, 0.03, d, mat.walnut, cx, y + sy, cz));
  }
  const bookCols = [mat.linenCream, mat.linenTaupe, mat.clothCharcoal, mat.linenSage];
  let b = 0;
  for (const sy of [0.54, 1.02, 1.48]) {
    for (let bz = z0 + 0.12; bz <= z1 - 0.18; bz += 0.06) {
      if ((b % 5) !== 3) {
        root.add(box(0.20, 0.22 + (b % 3) * 0.03, 0.042, bookCols[b % bookCols.length], cx, y + sy + 0.12, bz));
      }
      b++;
    }
  }
}

function addSculptedBed(root, rbox, box, mat, hx, y, hz, len, width, dir = 'x+', bothNightstands = true) {
  const g = new THREE.Group();
  g.position.set(hx, y, hz);
  if (dir === 'z+') g.rotation.y = -Math.PI * 0.5;
  if (dir === 'x-') g.rotation.y = Math.PI;

  // Soft woven area rug underneath bed
  const rugW = bothNightstands ? width + 0.76 : width + 0.14;
  const rugL = bothNightstands ? len + 0.45 : len + 0.16;
  g.add(box(rugL, 0.016, rugW, scaledMat(mat.rugJute, rugL, rugW, 0.9), rugL * 0.5 + 0.05, 0.008, 0, false, true));

  // Rounded upholstered headboard + walnut backing frame
  g.add(box(0.04, 1.10, width + 0.16, mat.walnut, 0.02, 0.55, 0));
  g.add(rbox(0.11, 1.04, width + 0.10, 0.04, mat.linenTaupe, 0.08, 0.52, 0));

  // Upholstered bed base + plump rounded mattress
  g.add(rbox(len, 0.24, width + 0.06, 0.04, mat.linenTaupe, len * 0.5 + 0.10, 0.13, 0));
  g.add(rbox(len - 0.05, 0.22, width - 0.02, 0.06, mat.linenCream, len * 0.5 + 0.10, 0.34, 0));

  // Organic multi-fold puffy duvet (overlapping rounded billows so it looks soft, never boxy!)
  g.add(rbox(len * 0.64, 0.23, width + 0.06, 0.08, mat.linenBeige, len * 0.67, 0.37, 0));
  g.add(rbox(0.22, 0.10, width + 0.05, 0.05, mat.linenCream, len * 0.37, 0.46, 0)); // folded sheet cuff!
  // Draped textured throw blanket across foot of bed
  g.add(rbox(len * 0.30, 0.245, width + 0.09, 0.06, mat.linenTaupe, len * 0.84, 0.375, 0));

  // Plump angled pillows
  for (const sign of [-1, 1]) {
    const pz = sign * width * 0.24;
    const p1 = rbox(0.32, 0.15, width * 0.41, 0.06, mat.linenCream, 0.29, 0.50, pz);
    p1.rotation.z = -0.18;
    p1.rotation.y = sign * 0.04;
    g.add(p1);
    const p2 = rbox(0.24, 0.13, width * 0.31, 0.05, mat.linenBeige, 0.48, 0.48, pz);
    p2.rotation.z = -0.12;
    g.add(p2);
  }

  // Nightstands + warm glowing lamps
  const sides = bothNightstands ? [-(width * 0.5 + 0.28), width * 0.5 + 0.28] : [-(width * 0.5 + 0.28)];
  for (const pz of sides) {
    g.add(rbox(0.42, 0.38, 0.42, 0.02, mat.walnut, 0.25, 0.20, pz));
    addWarmLamp(g, mat, 0.25, 0.39, pz, 0.26);
  }
  root.add(g);
}

function addStaticBarnDoorX(root, box, mat, zDoor, y0, trackX0, trackX1, doorX0, doorX1) {
  const dw = doorX1 - doorX0;
  const cx = (doorX0 + doorX1) * 0.5;
  const h = 1.88;
  root.add(box(dw - 0.02, h - 0.04, 0.030, mat.oakWood, cx, y0 + h * 0.5, zDoor));
  root.add(box(0.085, h - 0.02, 0.044, mat.walnut, doorX0 + 0.0425, y0 + h * 0.5, zDoor));
  root.add(box(0.085, h - 0.02, 0.044, mat.walnut, doorX1 - 0.0425, y0 + h * 0.5, zDoor));
  root.add(box(dw, 0.08, 0.044, mat.walnut, cx, y0 + 0.06, zDoor));
  root.add(box(dw, 0.08, 0.044, mat.walnut, cx, y0 + 1.00, zDoor));
  root.add(box(dw, 0.07, 0.044, mat.walnut, cx, y0 + h - 0.02, zDoor));
  root.add(box(trackX1 - trackX0, 0.046, 0.010, mat.blackMetal, (trackX0 + trackX1) * 0.5, y0 + 1.92, zDoor + 0.028));
  for (const hx of [doorX0 + 0.11, doorX1 - 0.11]) {
    root.add(box(0.038, 0.24, 0.008, mat.blackMetal, hx, y0 + 1.84, zDoor + 0.027));
  }
}

function addStaticBarnDoorZ(root, box, mat, xDoor, y0, trackZ0, trackZ1, doorZ0, doorZ1) {
  const dw = doorZ1 - doorZ0;
  const cz = (doorZ0 + doorZ1) * 0.5;
  const h = 1.88;
  root.add(box(0.030, h - 0.04, dw - 0.02, mat.oakWood, xDoor, y0 + h * 0.5, cz));
  root.add(box(0.044, h - 0.02, 0.085, mat.walnut, xDoor, y0 + h * 0.5, doorZ0 + 0.0425));
  root.add(box(0.044, h - 0.02, 0.085, mat.walnut, xDoor, y0 + h * 0.5, doorZ1 - 0.0425));
  root.add(box(0.044, 0.08, dw, mat.walnut, xDoor, y0 + 0.06, cz));
  root.add(box(0.044, 0.08, dw, mat.walnut, xDoor, y0 + 1.00, cz));
  root.add(box(0.044, 0.07, dw, mat.walnut, xDoor, y0 + h - 0.02, cz));
  root.add(box(0.010, 0.046, trackZ1 - trackZ0, mat.blackMetal, xDoor + 0.028, y0 + 1.92, (trackZ0 + trackZ1) * 0.5));
  for (const hz of [doorZ0 + 0.11, doorZ1 - 0.11]) {
    root.add(box(0.008, 0.24, 0.038, mat.blackMetal, xDoor + 0.027, y0 + 1.84, hz));
  }
}

function addSculptedSectionalSofa(root, rbox, mat, x0, y, zCenter) {
  // Plush multi-cushion L-sectional sofa with rounded bouclé cushions
  // Main 3-seat bench cushions
  for (let i = 0; i < 3; i++) {
    root.add(rbox(0.72, 0.28, 0.92, 0.07, mat.linenCream, x0 + 0.38 + i * 0.72, y + 0.22, zCenter + 0.46));
  }
  // Chaise lounge extension
  root.add(rbox(0.88, 0.28, 1.52, 0.07, mat.linenCream, x0 + 0.45, y + 0.22, zCenter - 0.74));
  // Soft rounded backrests & armrests
  root.add(rbox(2.22, 0.46, 0.22, 0.07, mat.linenBeige, x0 + 1.11, y + 0.46, zCenter + 0.84));
  root.add(rbox(0.22, 0.46, 2.38, 0.07, mat.linenBeige, x0 + 0.10, y + 0.46, zCenter - 0.24));
  root.add(rbox(0.20, 0.38, 0.92, 0.06, mat.linenBeige, x0 + 2.18, y + 0.40, zCenter + 0.46));
  // Angled plush throw pillows
  const pPositions = [
    [x0 + 0.42, zCenter + 0.64, 0.25, mat.linenTaupe],
    [x0 + 0.95, zCenter + 0.67, -0.08, mat.linenCream],
    [x0 + 1.55, zCenter + 0.66, 0.12, mat.linenSage],
    [x0 + 1.96, zCenter + 0.62, -0.22, mat.linenTaupe],
    [x0 + 0.32, zCenter - 0.30, 0.18, mat.linenCream],
  ];
  for (const [px, pz, rot, pm] of pPositions) {
    const pil = rbox(0.34, 0.28, 0.14, 0.05, pm, px, y + 0.48, pz);
    pil.rotation.y = rot;
    pil.rotation.x = -0.15;
    root.add(pil);
  }
}

function addSculptedChair(root, rbox, box, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.add(rbox(0.45, 0.07, 0.44, 0.03, mat.linenBeige, 0, 0.45, 0));
  g.add(rbox(0.46, 0.32, 0.08, 0.035, mat.linenTaupe, 0, 0.64, 0.18));
  for (const lx of [-0.18, 0.18]) {
    for (const lz of [-0.17, 0.17]) {
      g.add(box(0.032, 0.44, 0.032, mat.walnut, lx, 0.22, lz));
    }
  }
  root.add(g);
}

function addSculptedBarstool(root, rbox, box, mat, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(rbox(0.38, 0.07, 0.36, 0.03, mat.linenTaupe, 0, 0.66, 0));
  g.add(rbox(0.38, 0.18, 0.06, 0.025, mat.walnut, 0, 0.78, -0.15));
  for (const lx of [-0.15, 0.15]) {
    for (const lz of [-0.14, 0.14]) {
      g.add(box(0.03, 0.65, 0.03, mat.oakWood, lx, 0.325, lz));
    }
  }
  root.add(g);
}

function addSculptedArmchair(root, rbox, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.add(rbox(0.70, 0.26, 0.68, 0.06, mat.linenCream, 0, 0.24, 0));
  g.add(rbox(0.70, 0.42, 0.16, 0.06, mat.linenBeige, 0, 0.50, -0.26));
  g.add(rbox(0.13, 0.34, 0.68, 0.05, mat.linenBeige, -0.29, 0.41, 0));
  g.add(rbox(0.13, 0.34, 0.68, 0.05, mat.linenBeige, 0.29, 0.41, 0));
  root.add(g);
}

function addSculptedLoungeChair(root, rbox, box, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.add(box(0.74, 0.07, 0.74, mat.oakWood, 0, 0.28, 0));
  g.add(rbox(0.68, 0.13, 0.68, 0.04, mat.linenCream, 0, 0.38, 0));
  const back = rbox(0.68, 0.38, 0.13, 0.04, mat.linenCream, 0, 0.56, -0.27);
  back.rotation.x = -0.18;
  g.add(back);
  for (const lx of [-0.33, 0.33]) {
    g.add(box(0.05, 0.34, 0.70, mat.oakWood, lx, 0.17, 0));
  }
  root.add(g);
}

function addWarmLamp(parent, mat, x, y, z, h = 0.26) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 16), mat.brassMetal);
  base.position.set(x, y + 0.04, z);
  parent.add(base);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, h * 0.52, 20), mat.warmGlow);
  shade.position.set(x, y + h * 0.52, z);
  parent.add(shade);
}

function addWallArtX(root, box, mat, x, y, z, w, h) {
  root.add(box(0.03, h + 0.06, w + 0.06, mat.oakWood, x, y, z));
  root.add(box(0.036, h, w, mat.artCanvas, x + 0.005, y, z));
}

function addGlassRailingX(root, mat, x0, x1, y0, zCenter) {
  root.add(boxMesh(x1 - x0, 0.038, 0.038, mat.blackMetal, (x0 + x1) * 0.5, y0 + 1.02, zCenter));
  root.add(boxMesh(x1 - x0, 0.045, 0.038, mat.blackMetal, (x0 + x1) * 0.5, y0 + 0.022, zCenter));
  root.add(boxMesh(x1 - x0, 0.96, 0.015, mat.glassClear, (x0 + x1) * 0.5, y0 + 0.52, zCenter, false));
  const posts = Math.max(2, Math.round((x1 - x0) / 1.15) + 1);
  for (let i = 0; i < posts; i++) {
    const px = x0 + (i / (posts - 1)) * (x1 - x0);
    root.add(boxMesh(0.032, 1.03, 0.032, mat.blackMetal, px, y0 + 0.515, zCenter));
  }
}

function addGlassRailingZ(root, mat, z0, z1, y0, xCenter) {
  root.add(boxMesh(0.038, 0.038, z1 - z0, mat.blackMetal, xCenter, y0 + 1.02, (z0 + z1) * 0.5));
  root.add(boxMesh(0.038, 0.045, z1 - z0, mat.blackMetal, xCenter, y0 + 0.022, (z0 + z1) * 0.5));
  root.add(boxMesh(0.015, 0.96, z1 - z0, mat.glassClear, xCenter, y0 + 0.52, (z0 + z1) * 0.5, false));
  const posts = Math.max(2, Math.round((z1 - z0) / 1.15) + 1);
  for (let i = 0; i < posts; i++) {
    const pz = z0 + (i / (posts - 1)) * (z1 - z0);
    root.add(boxMesh(0.032, 1.03, 0.032, mat.blackMetal, xCenter, y0 + 0.515, pz));
  }
}

function addSlopedStairRailingX(root, mat, xTop, yTop, xBot, yBot, zCenter) {
  const dx = xBot - xTop;
  const dy = yBot - yTop;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const railH = 1.02;

  const stringer = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.18, 0.042), mat.blackMetal);
  stringer.position.set((xTop + xBot) * 0.5, (yTop + yBot) * 0.5 - 0.10, zCenter);
  stringer.rotation.z = angle;
  root.add(stringer);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.038, 0.038), mat.blackMetal);
  topRail.position.set((xTop + xBot) * 0.5, (yTop + yBot) * 0.5 + railH, zCenter);
  topRail.rotation.z = angle;
  root.add(topRail);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.040, 0.036), mat.blackMetal);
  botRail.position.set((xTop + xBot) * 0.5, (yTop + yBot) * 0.5 + 0.02, zCenter);
  botRail.rotation.z = angle;
  root.add(botRail);

  const glassShape = new THREE.Shape();
  glassShape.moveTo(xTop, yTop + 0.03);
  glassShape.lineTo(xBot, yBot + 0.03);
  glassShape.lineTo(xBot, yBot + railH - 0.01);
  glassShape.lineTo(xTop, yTop + railH - 0.01);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: 0.014, bevelEnabled: false });
  glassGeo.translate(0, 0, zCenter - 0.007);
  root.add(new THREE.Mesh(glassGeo, mat.glassClear));

  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const px = xTop + dx * t;
    const py = yTop + dy * t;
    root.add(boxMesh(0.032, railH + 0.04, 0.032, mat.blackMetal, px, py + railH * 0.5, zCenter));
  }
}

// Vertical iron bar terrace railing matching reference image
function addIronSlatRailingZ(root, mat, z0, z1, y0, xCenter) {
  root.add(boxMesh(0.04, 0.04, z1 - z0, mat.blackMetal, xCenter, y0 + 1.05, (z0 + z1) * 0.5));
  root.add(boxMesh(0.04, 0.04, z1 - z0, mat.blackMetal, xCenter, y0 + 0.06, (z0 + z1) * 0.5));
  for (let pz = z0; pz <= z1; pz += 0.12) {
    root.add(boxMesh(0.02, 1.04, 0.02, mat.blackMetal, xCenter, y0 + 0.53, pz));
  }
}

function addIronSlatRailingX(root, mat, x0, x1, y0, zCenter) {
  root.add(boxMesh(x1 - x0, 0.04, 0.04, mat.blackMetal, (x0 + x1) * 0.5, y0 + 1.05, zCenter));
  root.add(boxMesh(x1 - x0, 0.04, 0.04, mat.blackMetal, (x0 + x1) * 0.5, y0 + 0.06, zCenter));
  for (let px = x0; px <= x1; px += 0.12) {
    root.add(boxMesh(0.02, 1.04, 0.02, mat.blackMetal, px, y0 + 0.53, zCenter));
  }
}

function addGlazedPartitionX(root, mat, x0, x1, y0, zCenter, wh) {
  const h = Math.min(wh, 1.92);
  root.add(boxMesh(x1 - x0, 0.045, 0.045, mat.blackMetal, (x0 + x1) * 0.5, y0 + h, zCenter));
  root.add(boxMesh(x1 - x0, 0.035, 0.045, mat.blackMetal, (x0 + x1) * 0.5, y0 + 0.018, zCenter));
  root.add(boxMesh(1.10, h, 0.015, mat.glassClear, x0 + 0.55, y0 + h * 0.5, zCenter, false));
  for (const px of [x0 + 0.02, x0 + 0.56, x0 + 1.10, x1 - 0.02]) {
    root.add(boxMesh(0.035, h, 0.045, mat.blackMetal, px, y0 + h * 0.5, zCenter));
  }
}

function addSlidingTerraceWallZ(root, mat, z0, z1, y0, xCenter, wh) {
  const h = Math.min(wh, 1.94);
  root.add(boxMesh(0.08, 0.06, z1 - z0, mat.blackMetal, xCenter, y0 + h, (z0 + z1) * 0.5));
  root.add(boxMesh(0.08, 0.03, z1 - z0, mat.blackMetal, xCenter, y0 + 0.015, (z0 + z1) * 0.5));
  const panelLen = 1.65;
  root.add(boxMesh(0.02, h, panelLen, mat.glassClear, xCenter, y0 + h * 0.5, z0 + panelLen * 0.5, false));
  root.add(boxMesh(0.02, h, panelLen, mat.glassClear, xCenter, y0 + h * 0.5, z1 - panelLen * 0.5, false));
  for (const pz of [z0 + 0.03, z0 + panelLen * 0.5, z0 + panelLen, z1 - panelLen, z1 - panelLen * 0.5, z1 - 0.03]) {
    root.add(boxMesh(0.055, h, 0.045, mat.blackMetal, xCenter, y0 + h * 0.5, pz));
  }
}

function addToilet(root, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.34, 20), mat.ceramicWhite);
  bowl.position.set(0, 0.24, 0.06);
  bowl.castShadow = true;
  g.add(bowl);
  g.add(boxMesh(0.36, 0.42, 0.15, mat.ceramicWhite, 0, 0.48, -0.19));
  root.add(g);
}

// Shared organic botanical leaf blade geometry (curved heart/monstera-shaped blade)
let _leafGeo = null;
function getLeafGeometry() {
  if (_leafGeo) return _leafGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.16, 0.12, 0.20, 0.38, 0.0, 0.58);
  shape.bezierCurveTo(-0.20, 0.38, -0.16, 0.12, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 8);
  // Arch the leaf gracefully along Y/Z
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const ly = pos.getY(i);
    const lx = pos.getX(i);
    pos.setZ(i, -Math.pow(ly, 1.8) * 0.38 - Math.abs(lx) * 0.08);
  }
  geo.computeVertexNormals();
  _leafGeo = geo;
  return geo;
}

function addBotanicalCluster(root, mat, x, y, z, scale = 1.0, count = 16) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const leafGeo = getLeafGeometry();
  const mats = [mat.foliage, mat.foliageLight, mat.foliageDeep];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.31;
    const ring = (i % 3) / 3;
    const leaf = new THREE.Mesh(leafGeo, mats[i % 3]);
    const s = scale * (0.75 + (i % 4) * 0.16);
    leaf.scale.set(s, s * 1.15, s);
    leaf.position.set(Math.cos(ang) * 0.06 * scale, (0.08 + ring * 0.18) * scale, Math.sin(ang) * 0.06 * scale);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = ang;
    leaf.rotation.x = 0.38 + ring * 0.55;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    g.add(leaf);
  }
  root.add(g);
}

function addCascadingVines(root, mat, x, y, z, scale = 1.0, zDir = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const leafGeo = getLeafGeometry();
  const mats = [mat.foliage, mat.foliageLight, mat.foliageDeep];
  // Dense organic foliage bush hugging the planter lip (no floating grid dots!)
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + (i % 3) * 0.2;
    const leaf = new THREE.Mesh(leafGeo, mats[i % 3]);
    const s = scale * (0.52 + (i % 3) * 0.14);
    leaf.scale.set(s, s, s);
    leaf.position.set(Math.cos(ang) * 0.05 * scale, 0.04 * scale, Math.sin(ang) * 0.04 * scale);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = ang;
    leaf.rotation.x = 0.45 + (i % 3) * 0.25;
    leaf.castShadow = true;
    g.add(leaf);
  }
  // Natural overlapping trailing leaves draping vertically down the wall face
  for (let k = 0; k < 5; k++) {
    const leaf = new THREE.Mesh(leafGeo, mats[k % 3]);
    const s = scale * (0.52 - k * 0.05);
    leaf.scale.set(s, s * 1.15, s);
    leaf.position.set(((k % 3) - 1) * 0.06 * scale, -0.06 * scale - k * 0.11 * scale, zDir * 0.04 * scale);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = (zDir > 0 ? 0 : Math.PI) + ((k % 3) - 1) * 0.35;
    leaf.rotation.x = 1.48;
    leaf.castShadow = true;
    g.add(leaf);
  }
  root.add(g);
}

function addStaticBarnDoorX(root, box, mat, zDoor, y0, trackX0, trackX1, doorX0, doorX1) {
  const dw = doorX1 - doorX0;
  const cx = (doorX0 + doorX1) * 0.5;
  const h = 1.88;
  root.add(box(dw - 0.02, h - 0.04, 0.030, mat.oakWood, cx, y0 + h * 0.5, zDoor));
  root.add(box(0.085, h - 0.02, 0.044, mat.walnut, doorX0 + 0.0425, y0 + h * 0.5, zDoor));
  root.add(box(0.085, h - 0.02, 0.044, mat.walnut, doorX1 - 0.0425, y0 + h * 0.5, zDoor));
  root.add(box(dw, 0.08, 0.044, mat.walnut, cx, y0 + 0.06, zDoor));
  root.add(box(dw, 0.08, 0.044, mat.walnut, cx, y0 + 1.00, zDoor));
  root.add(box(dw, 0.07, 0.044, mat.walnut, cx, y0 + h - 0.02, zDoor));
  root.add(box(trackX1 - trackX0, 0.046, 0.010, mat.blackMetal, (trackX0 + trackX1) * 0.5, y0 + 1.92, zDoor + 0.028));
  for (const hx of [doorX0 + 0.11, doorX1 - 0.11]) {
    root.add(box(0.038, 0.24, 0.008, mat.blackMetal, hx, y0 + 1.84, zDoor + 0.027));
  }
}

function addStaticBarnDoorZ(root, box, mat, xDoor, y0, trackZ0, trackZ1, doorZ0, doorZ1) {
  const dw = doorZ1 - doorZ0;
  const cz = (doorZ0 + doorZ1) * 0.5;
  const h = 1.88;
  root.add(box(0.030, h - 0.04, dw - 0.02, mat.oakWood, xDoor, y0 + h * 0.5, cz));
  root.add(box(0.044, h - 0.02, 0.085, mat.walnut, xDoor, y0 + h * 0.5, doorZ0 + 0.0425));
  root.add(box(0.044, h - 0.02, 0.085, mat.walnut, xDoor, y0 + h * 0.5, doorZ1 - 0.0425));
  root.add(box(0.044, 0.08, dw, mat.walnut, xDoor, y0 + 0.06, cz));
  root.add(box(0.044, 0.08, dw, mat.walnut, xDoor, y0 + 1.00, cz));
  root.add(box(0.044, 0.07, dw, mat.walnut, xDoor, y0 + h - 0.02, cz));
  root.add(box(0.010, 0.046, trackZ1 - trackZ0, mat.blackMetal, xDoor + 0.028, y0 + 1.92, (trackZ0 + trackZ1) * 0.5));
  for (const hz of [doorZ0 + 0.11, doorZ1 - 0.11]) {
    root.add(box(0.008, 0.24, 0.038, mat.blackMetal, xDoor + 0.027, y0 + 1.84, hz));
  }
}
