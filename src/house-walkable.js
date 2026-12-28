import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scaledMat } from '../textures.js';

export function buildWalkableHouse(matCtrl) {
  const { mat, registerSocialFloor, registerBedroomFloor } = matCtrl;
  const root = new THREE.Group();
  root.name = 'CasaAbuelaWalkableV3';

  const lowerGroup = new THREE.Group();
  const upperGroup = new THREE.Group();      // Hidden in Dollhouse cutaway mode
  const cutCapsGroup = new THREE.Group();    // Shown ONLY in Dollhouse cutaway mode
  root.add(lowerGroup, upperGroup, cutCapsGroup);

  const Y0 = 3.05;
  const H_CUT = 1.95; // 5.00m
  const H_FULL = 2.90; // 5.95m

  function box(w, h, d, material, x, y, z, cast = true, receive = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }

  function rbox(w, h, d, radius, material, x, y, z, cast = true, receive = true) {
    const r = Math.min(radius, w * 0.45, h * 0.45, d * 0.45);
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }

  function rectTo(group, x0, x1, y0, y1, z0, z1, material, cast = true, receive = true) {
    if (y1 <= y0 + 0.002 || x1 <= x0 + 0.002 || z1 <= z0 + 0.002) return null;
    const m = box(x1 - x0, y1 - y0, z1 - z0, material, (x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5, cast, receive);
    group.add(m);
    return m;
  }

  // Split any vertical wall box automatically at Y_CUT = Y0 + H_CUT so Dollhouse mode slices cleanly!
  function addSplitBox(x0, x1, y0, y1, z0, z1, material, addCap = true) {
    const yCut = Y0 + H_CUT;
    if (y0 < yCut) {
      const top1 = Math.min(y1, yCut);
      rectTo(lowerGroup, x0, x1, y0, top1, z0, z1, material);
      if (addCap && y1 >= yCut - 0.02) {
        rectTo(cutCapsGroup, x0 - 0.003, x1 + 0.003, yCut - 0.015, yCut + 0.006, z0 - 0.003, z1 + 0.003, mat.wallCutTop, false, true);
      }
    }
    if (y1 > yCut) {
      const bot2 = Math.max(y0, yCut);
      rectTo(upperGroup, x0, x1, bot2, y1, z0, z1, material);
    }
  }

  function addWallX(xStart, xEnd, zCenter, thickness, openings = [], wallMat = mat.wallPlaster, height = H_FULL) {
    const z0 = zCenter - thickness * 0.5;
    const z1 = zCenter + thickness * 0.5;
    const sorted = [...openings].sort((a, b) => a.x0 - b.x0);
    let cur = xStart;

    for (const op of sorted) {
      if (op.x0 > cur + 0.005) {
        addSplitBox(cur, op.x0, Y0, Y0 + height, z0, z1, wallMat);
      }
      if (op.y0 > Y0 + 0.01) {
        addSplitBox(op.x0, op.x1, Y0, op.y0, z0, z1, wallMat, false);
      }
      if (op.y1 < Y0 + height - 0.01) {
        addSplitBox(op.x0, op.x1, op.y1, Y0 + height, z0, z1, wallMat);
      }
      if (op.type === 'window' || op.type === 'frosted') {
        const ft = 0.04;
        const grp = op.y0 >= Y0 + H_CUT ? upperGroup : lowerGroup;
        rectTo(grp, op.x0, op.x1, op.y0, op.y0 + ft, z0 - 0.01, z1 + 0.01, mat.blackMetal);
        rectTo(op.y1 > Y0 + H_CUT ? upperGroup : grp, op.x0, op.x1, op.y1 - ft, op.y1, z0 - 0.01, z1 + 0.01, mat.blackMetal);
        addSplitBox(op.x0, op.x0 + ft, op.y0, op.y1, z0 - 0.01, z1 + 0.01, mat.blackMetal, false);
        addSplitBox(op.x1 - ft, op.x1, op.y0, op.y1, z0 - 0.01, z1 + 0.01, mat.blackMetal, false);
        const gMat = op.type === 'frosted' ? mat.linenCream : mat.glassClear;
        addSplitBox(op.x0 + ft, op.x1 - ft, op.y0 + ft, op.y1 - ft, zCenter - 0.008, zCenter + 0.008, gMat, false);
      } else if (op.type === 'open_frame') {
        const ft = 0.035;
        const fMat = op.doorMat || mat.oakWood;
        addSplitBox(op.x0, op.x0 + ft, op.y0, op.y1, z0 - 0.012, z1 + 0.012, fMat, false);
        addSplitBox(op.x1 - ft, op.x1, op.y0, op.y1, z0 - 0.012, z1 + 0.012, fMat, false);
        rectTo(upperGroup, op.x0, op.x1, op.y1 - ft, op.y1, z0 - 0.012, z1 + 0.012, fMat);
      } else if (op.type === 'door') {
        const ft = 0.035;
        addSplitBox(op.x0, op.x0 + ft, op.y0, op.y1, z0 - 0.012, z1 + 0.012, mat.oakWood, false);
        addSplitBox(op.x1 - ft, op.x1, op.y0, op.y1, z0 - 0.012, z1 + 0.012, mat.oakWood, false);
        rectTo(upperGroup, op.x0, op.x1, op.y1 - ft, op.y1, z0 - 0.012, z1 + 0.012, mat.oakWood);
        const leafW = op.x1 - op.x0 - ft * 2;
        const hingeX = op.swingRight ? op.x1 - ft : op.x0 + ft;
        const dir = op.swingRight ? -1 : 1;
        const angle = op.swingAngle ?? (op.swingRight ? -1.35 : 1.35);

        const leafLow = new THREE.Group();
        leafLow.position.set(hingeX, Y0, zCenter);
        leafLow.rotation.y = angle;
        const lowH = Math.min(H_CUT - 0.05, op.y1 - op.y0 - ft);
        leafLow.add(box(leafW, lowH, 0.042, op.doorMat || mat.oakWood, dir * leafW * 0.5, lowH * 0.5, 0));
        lowerGroup.add(leafLow);

        if (op.y1 - op.y0 - ft > lowH) {
          const leafUp = new THREE.Group();
          leafUp.position.set(hingeX, Y0, zCenter);
          leafUp.rotation.y = angle;
          const remH = op.y1 - op.y0 - ft - lowH;
          leafUp.add(box(leafW, remH, 0.042, op.doorMat || mat.oakWood, dir * leafW * 0.5, lowH + remH * 0.5, 0));
          upperGroup.add(leafUp);
        }
      }
      cur = op.x1;
    }

    if (cur < xEnd - 0.005) {
      addSplitBox(cur, xEnd, Y0, Y0 + height, z0, z1, wallMat);
    }
  }

  function addWallZ(zStart, zEnd, xCenter, thickness, openings = [], wallMat = mat.wallPlaster, height = H_FULL) {
    const x0 = xCenter - thickness * 0.5;
    const x1 = xCenter + thickness * 0.5;
    const sorted = [...openings].sort((a, b) => a.z0 - b.z0);
    let cur = zStart;

    for (const op of sorted) {
      if (op.z0 > cur + 0.005) {
        addSplitBox(x0, x1, Y0, Y0 + height, cur, op.z0, wallMat);
      }
      if (op.y0 > Y0 + 0.01) {
        addSplitBox(x0, x1, Y0, op.y0, op.z0, op.z1, wallMat, false);
      }
      if (op.y1 < Y0 + height - 0.01) {
        addSplitBox(x0, x1, op.y1, Y0 + height, op.z0, op.z1, wallMat);
      }
      if (op.type === 'window' || op.type === 'frosted') {
        const ft = 0.04;
        const grp = op.y0 >= Y0 + H_CUT ? upperGroup : lowerGroup;
        rectTo(grp, x0 - 0.01, x1 + 0.01, op.y0, op.y0 + ft, op.z0, op.z1, mat.blackMetal);
        rectTo(op.y1 > Y0 + H_CUT ? upperGroup : grp, x0 - 0.01, x1 + 0.01, op.y1 - ft, op.y1, op.z0, op.z1, mat.blackMetal);
        addSplitBox(x0 - 0.01, x1 + 0.01, op.y0, op.y1, op.z0, op.z0 + ft, mat.blackMetal, false);
        addSplitBox(x0 - 0.01, x1 + 0.01, op.y0, op.y1, op.z1 - ft, op.z1, mat.blackMetal, false);
        const gMat = op.type === 'frosted' ? mat.linenCream : mat.glassClear;
        addSplitBox(xCenter - 0.008, xCenter + 0.008, op.y0 + ft, op.y1 - ft, op.z0 + ft, op.z1 - ft, gMat, false);
      } else if (op.type === 'open_frame') {
        const ft = 0.035;
        const fMat = op.doorMat || mat.oakWood;
        addSplitBox(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z0, op.z0 + ft, fMat, false);
        addSplitBox(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z1 - ft, op.z1, fMat, false);
        rectTo(upperGroup, x0 - 0.012, x1 + 0.012, op.y1 - ft, op.y1, op.z0, op.z1, fMat);
      } else if (op.type === 'door') {
        const ft = 0.035;
        addSplitBox(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z0, op.z0 + ft, mat.oakWood, false);
        addSplitBox(x0 - 0.012, x1 + 0.012, op.y0, op.y1, op.z1 - ft, op.z1, mat.oakWood, false);
        rectTo(upperGroup, x0 - 0.012, x1 + 0.012, op.y1 - ft, op.y1, op.z0, op.z1, mat.oakWood);
        const leafW = op.z1 - op.z0 - ft * 2;
        const hingeZ = op.swingNeg ? op.z1 - ft : op.z0 + ft;
        const dir = op.swingNeg ? -1 : 1;
        const angle = op.swingAngle ?? -1.35;
        const lowH = Math.min(H_CUT - 0.05, op.y1 - op.y0 - ft);

        const leafLow = new THREE.Group();
        leafLow.position.set(xCenter, Y0, hingeZ);
        leafLow.rotation.y = angle;
        leafLow.add(box(0.042, lowH, leafW, op.doorMat || mat.oakWood, 0, lowH * 0.5, dir * leafW * 0.5));
        lowerGroup.add(leafLow);

        if (op.y1 - op.y0 - ft > lowH) {
          const leafUp = new THREE.Group();
          leafUp.position.set(xCenter, Y0, hingeZ);
          leafUp.rotation.y = angle;
          const remH = op.y1 - op.y0 - ft - lowH;
          leafUp.add(box(0.042, remH, leafW, op.doorMat || mat.oakWood, 0, lowH + remH * 0.5, dir * leafW * 0.5));
          upperGroup.add(leafUp);
        }
      }
      cur = op.z1;
    }

    if (cur < zEnd - 0.005) {
      addSplitBox(x0, x1, Y0, Y0 + height, cur, zEnd, wallMat);
    }
  }

  function addFlutedSlatsX(x0, x1, zFace, skipRanges = [], openTopY = Y0 + 2.25) {
    const sorted = [...skipRanges].sort((a, b) => a[0] - b[0]);
    let cur = x0;
    for (const [s0, s1] of sorted) {
      if (s0 > cur + 0.005) {
        addSplitBox(cur, s0, Y0, Y0 + H_FULL - 0.02, zFace - 0.01, zFace + 0.01, mat.darkStone, false);
      }
      if (openTopY < Y0 + H_FULL - 0.03) {
        rectTo(upperGroup, s0, s1, openTopY, Y0 + H_FULL - 0.02, zFace - 0.01, zFace + 0.01, mat.darkStone);
      }
      cur = s1;
    }
    if (cur < x1 - 0.005) {
      addSplitBox(cur, x1, Y0, Y0 + H_FULL - 0.02, zFace - 0.01, zFace + 0.01, mat.darkStone, false);
    }
    for (let x = x0 + 0.02; x <= x1 - 0.02; x += 0.065) {
      const inSkip = sorted.some(([s0, s1]) => x + 0.036 >= s0 && x <= s1);
      if (inSkip) {
        if (openTopY < Y0 + H_FULL - 0.03) {
          rectTo(upperGroup, x, x + 0.036, openTopY, Y0 + H_FULL - 0.02, zFace - 0.022, zFace + 0.022, mat.walnut);
        }
      } else {
        addSplitBox(x, x + 0.036, Y0, Y0 + H_FULL - 0.02, zFace - 0.022, zFace + 0.022, mat.walnut, false);
      }
    }
  }

  function addFlutedSlatsZ(z0, z1, xFace, skipRanges = [], openTopY = Y0 + 2.25) {
    const sorted = [...skipRanges].sort((a, b) => a[0] - b[0]);
    let cur = z0;
    for (const [s0, s1] of sorted) {
      if (s0 > cur + 0.005) {
        addSplitBox(xFace - 0.01, xFace + 0.01, Y0, Y0 + H_FULL - 0.02, cur, s0, mat.darkStone, false);
      }
      if (openTopY < Y0 + H_FULL - 0.03) {
        rectTo(upperGroup, xFace - 0.01, xFace + 0.01, openTopY, Y0 + H_FULL - 0.02, s0, s1, mat.darkStone);
      }
      cur = s1;
    }
    if (cur < z1 - 0.005) {
      addSplitBox(xFace - 0.01, xFace + 0.01, Y0, Y0 + H_FULL - 0.02, cur, z1, mat.darkStone, false);
    }
    for (let z = z0 + 0.02; z <= z1 - 0.02; z += 0.065) {
      const inSkip = sorted.some(([s0, s1]) => z + 0.036 >= s0 && z <= s1);
      if (inSkip) {
        if (openTopY < Y0 + H_FULL - 0.03) {
          rectTo(upperGroup, xFace - 0.022, xFace + 0.022, openTopY, Y0 + H_FULL - 0.02, z, z + 0.036, mat.walnut);
        }
      } else {
        addSplitBox(xFace - 0.022, xFace + 0.022, Y0, Y0 + H_FULL - 0.02, z, z + 0.036, mat.walnut, false);
      }
    }
  }

  // =========================================================
  // 1. FULL 1ST-FLOOR EXTERIOR BASE & SHAFTS (Y = 0.00 .. 3.05 m)
  // =========================================================
  rectTo(lowerGroup, -1.2, 29.0, -0.05, 0.02, -8.0, 1.8, mat.outerPlinth, false, true);
  rectTo(lowerGroup, 0.15, 22.44, 0.02, 0.08, -6.26, -0.15, mat.floorLowerLevel, false, true);
  // First-floor outer shell + green carport roof at front (X=22.59..28.00) matching real house context!
  rectTo(lowerGroup, 0.00, 0.15, 0.02, Y0, -6.41, 0.00, mat.outerPlinth);
  rectTo(lowerGroup, 0.00, 22.59, 0.02, Y0, -6.41, -6.26, mat.outerPlinth);
  rectTo(lowerGroup, 0.00, 22.59, 0.02, Y0, -0.15, 0.00, mat.outerPlinth);
  rectTo(lowerGroup, 22.44, 22.59, 0.02, Y0, -3.51, 0.00, mat.outerPlinth);
  rectTo(lowerGroup, 21.34, 22.59, 0.02, Y0, -6.41, -3.51, mat.outerPlinth);
  // Front carport porch roof below terrace (gives realistic street view when standing on Front Terrace!)
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: 0x263829, roughness: 0.65, metalness: 0.2 });
  rectTo(lowerGroup, 22.59, 27.90, 2.55, 2.68, -6.41, 0.00, greenRoofMat);

  // Tragaluz lower-level shaft walls + indoor garden at ground floor
  rectTo(lowerGroup, 2.43, 2.55, 0.08, Y0, -6.26, -3.36, mat.wallPlaster);
  rectTo(lowerGroup, 5.52, 5.64, 0.08, Y0, -6.26, -3.36, mat.wallPlaster);
  rectTo(lowerGroup, 2.49, 5.58, 0.08, Y0, -3.42, -3.30, mat.wallPlaster);
  addBotanicalCluster(lowerGroup, mat, 3.85, 0.08, -5.05, 1.55, 20);
  addBotanicalCluster(lowerGroup, mat, 4.65, 0.08, -4.45, 1.15, 14);

  // =========================================================
  // 1B. GROUND-FLOOR RECIBIDOR / PATIO DE SERVICIO (Y = 0.08 .. 3.05 m) — Exact SketchUp layout
  // =========================================================
  const Y_P1 = 0.08;
  // Wall X=10.05 (with small window under high stairs)
  rectTo(lowerGroup, 9.99, 10.11, Y_P1, Y0, -6.26, -3.51, mat.wallPlaster);
  // Wall X=13.65 (front side): real sliding glass door & transom louvers connecting toward front living area!
  rectTo(lowerGroup, 13.59, 13.71, Y_P1, Y0, -6.26, -5.45, mat.wallPlaster);
  rectTo(lowerGroup, 13.59, 13.71, Y_P1 + 2.25, Y0, -5.45, -3.51, mat.wallPlaster);
  rectTo(lowerGroup, 13.62, 13.68, Y_P1, Y_P1 + 2.25, -5.45, -3.51, mat.glassClear, false, false);
  rectTo(lowerGroup, 13.60, 13.70, Y_P1 + 2.22, Y_P1 + 2.27, -5.45, -3.51, mat.blackMetal);
  rectTo(lowerGroup, 13.60, 13.70, Y_P1, Y_P1 + 2.25, -4.48, -4.44, mat.blackMetal);

  // Wall Z=-3.51 (interior wall): Tank + Table + Pet Wash Tub (Batea) + Window + Real Entry Doorway near X=10.25..11.05
  rectTo(lowerGroup, 10.05, 10.25, Y_P1, Y0, -3.57, -3.45, mat.wallPlaster);
  rectTo(lowerGroup, 10.25, 11.05, Y_P1 + 2.18, Y0, -3.57, -3.45, mat.wallPlaster); // Doorway header
  rectTo(lowerGroup, 11.05, 13.65, Y_P1, Y0, -3.57, -3.45, mat.wallPlaster);
  // Interior window above white table (X=11.95..12.85)
  rectTo(lowerGroup, 11.95, 12.85, Y_P1 + 1.15, Y_P1 + 1.85, -3.58, -3.44, mat.blackMetal);
  rectTo(lowerGroup, 11.99, 12.81, Y_P1 + 1.19, Y_P1 + 1.81, -3.55, -3.47, mat.glassClear, false, false);
  // White table + Pet Wash Basin (Batea) along Z=-3.82 (water tank removed for clear stair access!)
  rectTo(lowerGroup, 11.90, 12.82, Y_P1 + 0.72, Y_P1 + 0.78, -4.12, -3.57, mat.ceramicWhite);
  rectTo(lowerGroup, 12.76, 12.82, Y_P1, Y_P1 + 0.72, -4.12, -3.57, mat.ceramicWhite);
  rectTo(lowerGroup, 11.32, 11.90, Y_P1, Y_P1 + 0.78, -4.12, -3.57, mat.ceramicWhite);
  rectTo(lowerGroup, 11.40, 11.82, Y_P1 + 0.76, Y_P1 + 0.80, -4.04, -3.65, mat.walnut); // Pet wash basin interior

  // =========================================================
  // 2. REGISTERED CUSTOMIZABLE FLOOR SLABS (Y = 2.88 .. 3.05 m)
  // =========================================================
  function addBedFloor(x0, x1, z0, z1) {
    rectTo(lowerGroup, x0, x1, 2.88, Y0, z0, z1, registerBedroomFloor(x1 - x0, z1 - z0), false, true);
  }
  function addSocFloor(x0, x1, z0, z1) {
    rectTo(lowerGroup, x0, x1, 2.88, Y0, z0, z1, registerSocialFloor(x1 - x0, z1 - z0), false, true);
  }

  rectTo(lowerGroup, 0.15, 2.49, 2.88, Y0, -6.26, -3.36, scaledMat(mat.bathStone, 2.34, 2.90, 1.35), false, true);
  addBedFloor(0.15, 3.85, -3.36, -0.15);
  addSocFloor(3.85, 6.00, -3.36, -2.22);
  addBedFloor(3.85, 6.00, -2.22, -0.15);
  addBedFloor(5.58, 8.85, -6.26, -3.62);
  addSocFloor(8.85, 10.05, -6.26, -3.62);
  addSocFloor(5.58, 6.00, -3.62, -3.36);
  addSocFloor(6.00, 10.05, -3.62, -2.40);
  addBedFloor(6.00, 10.05, -2.40, -0.15);
  addSocFloor(10.05, 13.65, -3.51, -0.15);
  rectTo(lowerGroup, 13.65, 15.75, 2.88, Y0, -6.26, -3.46, scaledMat(mat.bathStone, 2.10, 2.80, 1.35), false, true);
  addSocFloor(13.65, 15.75, -3.46, -0.15);
  addSocFloor(15.75, 18.85, -6.26, -0.15);
  rectTo(lowerGroup, 18.85, 21.34, 2.95, 3.10, -6.26, -3.51, scaledMat(mat.floorTerracotta, 2.49, 2.75, 1.5), false, true);
  rectTo(lowerGroup, 18.85, 22.44, 2.95, 3.10, -3.51, -0.15, scaledMat(mat.floorTerracotta, 3.59, 3.36, 1.5), false, true);

  // =========================================================
  // 3. ARCHITECTURAL CEILINGS, LED COVES & RAISED SKYLIGHTS (upperGroup)
  // =========================================================
  const YC = Y0 + H_FULL; // 5.95m
  // Ceiling slabs around Tragaluz (2.49..5.58, -6.26..-3.36) and Hab3 Skylight (7.30..8.70, -1.65..-0.95)
  rectTo(upperGroup, 0.00, 2.49, YC, YC + 0.16, -6.41, 0.00, mat.wallPlaster);
  rectTo(upperGroup, 2.49, 5.58, YC, YC + 0.16, -3.36, 0.00, mat.wallPlaster);
  rectTo(upperGroup, 5.58, 18.92, YC, YC + 0.16, -6.41, -1.65, mat.wallPlaster);
  rectTo(upperGroup, 5.58, 7.30, YC, YC + 0.16, -1.65, -0.95, mat.wallPlaster);
  rectTo(upperGroup, 8.70, 18.92, YC, YC + 0.16, -1.65, -0.95, mat.wallPlaster);
  rectTo(upperGroup, 5.58, 18.92, YC, YC + 0.16, -0.95, 0.00, mat.wallPlaster);

  // Habitación 3 Solar Skylight Curb & Translucent Diffuser
  rectTo(upperGroup, 7.26, 8.74, YC + 0.16, YC + 0.42, -1.69, -1.63, mat.wallPlaster);
  rectTo(upperGroup, 7.26, 8.74, YC + 0.16, YC + 0.42, -0.97, -0.91, mat.wallPlaster);
  rectTo(upperGroup, 7.26, 7.32, YC + 0.16, YC + 0.42, -1.65, -0.95, mat.wallPlaster);
  rectTo(upperGroup, 8.68, 8.74, YC + 0.16, YC + 0.42, -1.65, -0.95, mat.wallPlaster);
  rectTo(upperGroup, 7.24, 8.76, YC + 0.42, YC + 0.46, -1.71, -0.89, mat.glassClear, false, false);

  // Tragaluz Raised Translucent Skylight with Overhang + Angled Anti-Rain Ventilation Louvers!
  rectTo(upperGroup, 2.42, 5.65, YC, YC + 0.20, -6.34, -6.22, mat.wallPlaster);
  rectTo(upperGroup, 2.42, 5.65, YC, YC + 0.20, -3.40, -3.28, mat.wallPlaster);
  rectTo(upperGroup, 2.42, 2.54, YC, YC + 0.20, -6.26, -3.36, mat.wallPlaster);
  rectTo(upperGroup, 5.53, 5.65, YC, YC + 0.20, -6.26, -3.36, mat.wallPlaster);
  // Anti-rain louvers (40cm ventilated band YC+0.20 .. YC+0.62)
  for (let ly = YC + 0.25; ly <= YC + 0.58; ly += 0.08) {
    rectTo(upperGroup, 2.45, 5.62, ly, ly + 0.025, -6.30, -6.24, mat.blackMetal);
    rectTo(upperGroup, 2.45, 5.62, ly, ly + 0.025, -3.38, -3.32, mat.blackMetal);
    rectTo(upperGroup, 2.45, 2.51, ly, ly + 0.025, -6.26, -3.36, mat.blackMetal);
    rectTo(upperGroup, 5.56, 5.62, ly, ly + 0.025, -6.26, -3.36, mat.blackMetal);
  }
  // Overhanging translucent polycarbonate/glass skylight roof (45cm overhang on all sides!)
  rectTo(upperGroup, 2.05, 6.02, YC + 0.62, YC + 0.67, -6.70, -2.92, mat.glassClear, false, false);
  rectTo(upperGroup, 2.05, 6.02, YC + 0.60, YC + 0.65, -6.70, -6.64, mat.blackMetal);
  rectTo(upperGroup, 2.05, 6.02, YC + 0.60, YC + 0.65, -2.98, -2.92, mat.blackMetal);

  // Warm Architectural LED Cove Strips in Ceilings (Sala, Master, Cocina)
  rectTo(upperGroup, 15.90, 18.70, YC - 0.04, YC - 0.01, -6.18, -6.12, mat.warmGlow, false, false);
  rectTo(upperGroup, 15.90, 18.70, YC - 0.04, YC - 0.01, -0.28, -0.22, mat.warmGlow, false, false);
  rectTo(upperGroup, 0.30, 3.70, YC - 0.04, YC - 0.01, -3.26, -3.21, mat.warmGlow, false, false);
  rectTo(upperGroup, 0.30, 3.70, YC - 0.04, YC - 0.01, -0.26, -0.21, mat.warmGlow, false, false);

  // Kitchen upper cabinets + 3 warm pendant lights over island + 2 pendants over dining table
  rectTo(upperGroup, 10.78, 13.60, Y0 + 1.48, Y0 + 2.42, -0.56, -0.17, mat.creamCabinet);
  rectTo(upperGroup, 10.80, 13.58, Y0 + 1.45, Y0 + 1.48, -0.54, -0.48, mat.warmGlow, false, false);
  for (const px of [11.75, 12.35, 12.95]) {
    rectTo(upperGroup, px - 0.008, px + 0.008, Y0 + 1.82, YC, -2.03, -2.01, mat.blackMetal);
    const pend = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.22, 16), mat.brassMetal);
    pend.position.set(px, Y0 + 1.75, -2.02);
    upperGroup.add(pend);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), mat.warmGlow);
    bulb.position.set(px, Y0 + 1.63, -2.02);
    upperGroup.add(bulb);
  }
  for (const pz of [-2.15, -1.35]) {
    rectTo(upperGroup, 14.69, 14.71, Y0 + 1.78, YC, pz - 0.008, pz + 0.008, mat.blackMetal);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat.linenCream);
    dome.position.set(14.70, Y0 + 1.68, pz);
    upperGroup.add(dome);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), mat.warmGlow);
    glow.position.set(14.70, Y0 + 1.65, pz);
    upperGroup.add(glow);
  }

  // =========================================================
  // 4. WALLS, DOORS & WINDOWS (Exact v3 Coordinates)
  // =========================================================
  addWallZ(-6.41, 0.00, 0.075, 0.15, []);
  addWallX(0.00, 21.34, -6.335, 0.15, [], mat.wallPlaster, H_FULL);
  addWallX(0.00, 18.85, -0.075, 0.15, [], mat.wallPlaster, H_FULL);
  // Terrace side garden wall (1.85m high)
  rectTo(lowerGroup, 18.85, 22.59, Y0, Y0 + 1.85, -0.15, 0.00, mat.wallPlaster);

  addWallZ(-6.26, -3.36, 2.49, 0.12, [
    { z0: -5.85, z1: -3.85, y0: Y0 + 1.85, y1: Y0 + 2.48, type: 'frosted' },
  ]);
  addWallX(0.15, 3.85, -3.36, 0.12, [
    { x0: 1.18, x1: 2.08, y0: Y0, y1: Y0 + 2.25, type: 'door', swingRight: false, swingAngle: 1.38 },
    { x0: 2.68, x1: 3.70, y0: Y0 + 0.85, y1: Y0 + 2.35, type: 'window' },
  ]);
  addGlassRailingX(lowerGroup, mat, 3.85, 5.58, Y0, -3.36);

  // Tragaluz greenery
  rectTo(lowerGroup, 2.58, 5.48, Y0 - 0.18, Y0 + 0.08, -6.25, -5.96, mat.concrete);
  for (let px = 2.80; px <= 5.30; px += 0.36) {
    addCascadingVines(lowerGroup, mat, px, Y0 + 0.08, -6.02, 1.05, 1);
  }
  rectTo(lowerGroup, 3.98, 5.45, Y0 + 0.68, Y0 + 0.94, -3.56, -3.38, mat.concrete);
  for (let px = 4.14; px <= 5.30; px += 0.32) {
    addCascadingVines(lowerGroup, mat, px, Y0 + 0.94, -3.48, 0.75, -1);
  }

  // Master Bedroom right wall (90 cm door swinging INWARD into Master)
  addWallZ(-3.36, -0.15, 3.85, 0.12, [
    { z0: -3.26, z1: -2.36, y0: Y0, y1: Y0 + 2.25, type: 'door', swingNeg: false, swingAngle: -1.48 },
  ]);

  // Estudio glazed partition moved to Z=-2.22 (1.10 m clear Galería!)
  addGlazedPartitionX(lowerGroup, upperGroup, mat, 3.85, 6.00, Y0, -2.22);
  addWallZ(-2.40, -0.15, 6.00, 0.12, []);

  // Habitación 2 (Z=-6.26..-3.62 -> 2.58 m clear width; 90 cm door swinging INWARD!)
  addWallZ(-6.26, -3.36, 5.58, 0.12, [
    { z0: -5.82, z1: -4.12, y0: Y0 + 0.85, y1: Y0 + 2.35, type: 'window' },
  ]);
  addWallZ(-6.26, -3.62, 8.85, 0.12, []);
  addWallX(5.58, 8.85, -3.62, 0.12, [
    { x0: 7.28, x1: 8.18, y0: Y0, y1: Y0 + 2.25, type: 'door', swingRight: true, swingAngle: -1.48 },
  ]);

  // Habitación 3 (Z=-2.40..-0.15 -> 2.19 m clear width; 90 cm door swinging INWARD!)
  addWallX(6.00, 10.05, -2.40, 0.12, [
    { x0: 6.30, x1: 8.65, y0: Y0 + 2.05, y1: Y0 + 2.55, type: 'frosted' },
    { x0: 9.02, x1: 9.92, y0: Y0, y1: Y0 + 2.25, type: 'door', swingRight: true, swingAngle: 1.48 },
  ]);
  addWallZ(-2.40, -0.15, 10.05, 0.12, []);

  // Straight Wooden Staircase (11 treads ending at X=12.85 leaving a comfortable 80 cm bottom landing before X=13.65!)
  for (let i = 0; i < 11; i++) {
    const sx0 = 10.05 + i * 0.255;
    const sx1 = sx0 + 0.275;
    const sy = Y0 - i * 0.255;
    rectTo(lowerGroup, sx0, sx1, sy - 0.06, sy, -6.26, -5.44, mat.walnut);
    rectTo(lowerGroup, sx1 - 0.02, sx1, sy - 0.255, sy - 0.06, -6.26, -5.44, mat.creamCabinet);
  }
  // Open tempered-glass & black-steel railings + sloped stair railing with stringer down to P1
  addGlassRailingZ(lowerGroup, mat, -5.42, -3.51, Y0, 10.05);
  addGlassRailingX(lowerGroup, mat, 10.05, 13.65, Y0, -3.51);
  // Sloped glass & black-steel railing + stringer attached directly along the stair flight down to P1!
  addSlopedStairRailingX(lowerGroup, mat, 10.05, Y0, 12.85, Y0 - 10 * 0.255, -5.42);

  // Fluted Walnut Cube (Lavado + Baño 2) with Space-Saving Sliding Barn Doors (Puertas Corredizas Tipo Granero)
  addWallZ(-6.26, -3.46, 13.65, 0.12, [], mat.wallPlaster);
  addWallX(13.65, 15.75, -5.06, 0.10, [], mat.wallPlaster);
  addWallZ(-6.26, -3.46, 15.75, 0.12, [
    { z0: -5.94, z1: -5.14, y0: Y0, y1: Y0 + 2.20, type: 'open_frame', doorMat: mat.walnut },
  ], mat.walnut);
  addFlutedSlatsZ(-6.24, -3.48, 15.81, [[-5.96, -5.12]], Y0 + 2.20);
  // Sliding Barn Door for Lavado (along X=15.865 face): track Z=-6.02..-4.18, leaf slid open to Z=-5.20..-4.36
  addSlidingBarnDoorZ(lowerGroup, upperGroup, cutCapsGroup, box, mat, 15.865, Y0, -6.02, -4.18, -5.20, -4.36, -1);

  addWallX(13.65, 15.75, -3.45, 0.10, [
    { x0: 14.78, x1: 15.58, y0: Y0, y1: Y0 + 2.20, type: 'open_frame', doorMat: mat.walnut },
  ], mat.walnut);
  addFlutedSlatsX(13.67, 15.73, -3.40, [[14.76, 15.60]], Y0 + 2.20);
  // Sliding Barn Door for Baño 2 (along Z=-3.345 face): track X=13.78..15.64, leaf slid open to X=13.98..14.82
  addSlidingBarnDoorX(lowerGroup, upperGroup, cutCapsGroup, box, mat, -3.345, Y0, 13.78, 15.64, 13.98, 14.82, 1);

  // Full-width sliding glass wall (Sala -> Terraza)
  addSlidingTerraceWallZ(lowerGroup, upperGroup, mat, -6.26, -0.15, Y0, 18.85);
  addIronSlatRailingZ(lowerGroup, mat, -6.26, -3.51, 3.10, 21.34);
  addIronSlatRailingX(lowerGroup, mat, 21.34, 22.50, 3.10, -3.51);
  addIronSlatRailingZ(lowerGroup, mat, -3.51, -0.15, 3.10, 22.48);

  // =========================================================
  // 5. BESPOKE FURNITURE & INTERIOR LAMPS
  // =========================================================
  // Baño Principal (sculpted vessel sinks, curved brass faucets, complete shower & one-piece toilet)
  addSplitBox(0.15, 0.17, Y0, Y0 + H_FULL - 0.03, -6.26, -3.36, scaledMat(mat.bathStone, 2.9, 2.8, 1.2), false);
  addSplitBox(0.15, 2.45, Y0, Y0 + H_FULL - 0.03, -6.26, -6.24, scaledMat(mat.bathStone, 2.3, 2.8, 1.2), false);
  rectTo(lowerGroup, 0.18, 0.72, Y0 + 0.32, Y0 + 0.82, -5.22, -3.56, mat.walnut);
  rectTo(lowerGroup, 0.17, 0.74, Y0 + 0.82, Y0 + 0.87, -5.24, -3.54, mat.quartzCream);
  for (const bz of [-4.80, -3.96]) {
    addVesselSinkAndFaucet(lowerGroup, mat, 0.48, Y0 + 0.87, bz, 0.19, 0.11, 'x+');
    rectTo(lowerGroup, 0.16, 0.175, Y0 + 1.08, Y0 + 1.88, bz - 0.30, bz + 0.30, mat.warmGlow, false, false);
    rectTo(lowerGroup, 0.175, 0.19, Y0 + 1.11, Y0 + 1.85, bz - 0.27, bz + 0.27, mat.mirror);
  }
  rectTo(lowerGroup, 1.22, 2.43, Y0, Y0 + 0.03, -6.24, -5.22, scaledMat(mat.bathStone, 1.2, 1.0, 0.9));
  rectTo(lowerGroup, 1.32, 2.32, Y0 + 0.028, Y0 + 0.034, -6.14, -6.06, mat.chromeSteel, false, false); // linear drain
  addSplitBox(1.22, 2.15, Y0 + 0.03, Y0 + 2.15, -5.22, -5.20, mat.glassClear, false);
  addSplitBox(1.20, 1.23, Y0 + 0.03, Y0 + 2.15, -5.23, -5.19, mat.blackMetal, false);
  addRainShower(lowerGroup, upperGroup, mat, 1.85, -6.24, Y0, 0, 1);
  rectTo(lowerGroup, 1.65, 2.43, Y0, Y0 + 1.15, -4.95, -4.83, mat.bathStone);
  addToilet(lowerGroup, rbox, mat, 2.02, Y0, -4.57, 0);

  // Habitación Principal
  addSculptedBed(lowerGroup, rbox, box, mat, 0.22, Y0, -1.78, 2.04, 1.78, 'x+', true);
  addWallArtX(lowerGroup, box, mat, 0.17, Y0 + 1.42, -1.78, 0.95, 0.62);
  addDualModeWardrobe(lowerGroup, upperGroup, rbox, box, mat, 1.35, 3.65, Y0, -0.72, -0.17);
  addSculptedArmchair(lowerGroup, rbox, mat, 3.25, Y0, -1.45, -2.55);

  // Estudio
  lowerGroup.add(rbox(1.62, 0.05, 0.62, 0.015, mat.walnut, 4.92, Y0 + 0.74, -0.49));
  rectTo(lowerGroup, 4.15, 4.21, Y0, Y0 + 0.72, -0.76, -0.22, mat.blackMetal);
  rectTo(lowerGroup, 5.63, 5.69, Y0, Y0 + 0.72, -0.76, -0.22, mat.blackMetal);
  lowerGroup.add(rbox(0.42, 0.02, 0.26, 0.008, mat.blackMetal, 4.92, Y0 + 0.775, -0.46));
  addWarmLamp(lowerGroup, mat, 4.32, Y0 + 0.76, -0.42, 0.26);
  addSculptedChair(lowerGroup, rbox, box, mat, 4.92, Y0, -1.08, 0);
  addBookcase(lowerGroup, box, mat, 3.93, 4.26, Y0, -2.06, -1.04);
  addBotanicalCluster(lowerGroup, mat, 5.66, Y0, -1.88, 0.56, 12);

  // Habitación 2
  addSculptedBed(lowerGroup, rbox, box, mat, 6.68, Y0, -6.18, 1.88, 1.50, 'z+', true);
  addDualModeWardrobe(lowerGroup, upperGroup, rbox, box, mat, 8.22, 8.78, Y0, -6.18, -4.52);

  // Recibidor (despejado al llegar de la escalera)

  // Habitación 3
  addDualModeWardrobe(lowerGroup, upperGroup, rbox, box, mat, 6.07, 6.64, Y0, -2.28, -0.22);
  addSculptedBed(lowerGroup, rbox, box, mat, 6.66, Y0, -0.90, 1.90, 1.30, 'x+', false);
  lowerGroup.add(rbox(1.04, 0.05, 0.54, 0.015, mat.oakWood, 9.42, Y0 + 0.74, -0.45));
  addSculptedChair(lowerGroup, rbox, box, mat, 9.42, Y0, -0.98, 0);

  // Cocina Abierta + Isla
  rectTo(lowerGroup, 10.12, 13.60, Y0, Y0 + 0.88, -0.78, -0.17, mat.creamCabinet);
  rectTo(lowerGroup, 10.12, 13.62, Y0 + 0.88, Y0 + 0.92, -0.80, -0.17, mat.quartzCream);
  rectTo(lowerGroup, 10.12, 10.74, Y0, Y0 + 0.88, -2.28, -0.78, mat.creamCabinet);
  rectTo(lowerGroup, 10.12, 10.76, Y0 + 0.88, Y0 + 0.92, -2.30, -0.78, mat.quartzCream);
  addSplitBox(10.12, 10.76, Y0, Y0 + 2.38, -2.30, -1.62, mat.creamCabinet, false);
  rectTo(lowerGroup, 10.74, 10.775, Y0 + 0.68, Y0 + 1.46, -2.22, -1.70, mat.darkStone);
  rectTo(lowerGroup, 11.55, 12.28, Y0 + 0.92, Y0 + 0.935, -0.68, -0.26, mat.darkStone);
  rectTo(lowerGroup, 12.62, 13.25, Y0 + 0.90, Y0 + 0.928, -0.65, -0.28, mat.chromeSteel);
  rectTo(lowerGroup, 12.92, 12.96, Y0 + 0.92, Y0 + 1.18, -0.26, -0.22, mat.blackMetal);

  rectTo(lowerGroup, 11.35, 13.35, Y0, Y0 + 0.88, -2.38, -1.60, mat.walnut);
  rectTo(lowerGroup, 11.32, 13.38, Y0 + 0.88, Y0 + 0.93, -2.48, -1.58, mat.quartzCream);
  rectTo(lowerGroup, 11.32, 11.38, Y0, Y0 + 0.92, -2.48, -1.58, mat.quartzCream);
  rectTo(lowerGroup, 13.32, 13.38, Y0, Y0 + 0.92, -2.48, -1.58, mat.quartzCream);
  lowerGroup.add(rbox(0.38, 0.025, 0.26, 0.01, mat.oakWood, 11.85, Y0 + 0.94, -1.98));
  const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.08, 24), mat.walnut);
  fruitBowl.position.set(12.65, Y0 + 0.97, -2.02);
  lowerGroup.add(fruitBowl);
  for (const bx of [11.70, 12.35, 13.00]) {
    addSculptedBarstool(lowerGroup, rbox, box, mat, bx, Y0, -2.74);
  }

  // Lavado + Baño 2
  rectTo(lowerGroup, 13.72, 15.15, Y0 + 0.89, Y0 + 0.94, -6.22, -5.50, mat.walnut);
  lowerGroup.add(rbox(0.64, 0.86, 0.64, 0.03, mat.ceramicWhite, 14.76, Y0 + 0.44, -5.85));
  const drumRing = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 24), mat.blackMetal);
  drumRing.rotation.x = Math.PI * 0.5;
  drumRing.position.set(14.76, Y0 + 0.46, -5.52);
  lowerGroup.add(drumRing);
  rectTo(lowerGroup, 13.72, 14.40, Y0, Y0 + 0.89, -6.22, -5.52, mat.flutedWalnut);

  // Baño 2 — Ergonomic layout: 10cm front wall, 85x75cm corner shower, 76cm WC strip (38cm to each side), 45cm deep vanity facing barn door
  // 1. Compact corner shower (X=13.71..14.56, Z=-5.01..-4.26) with L-shaped glass screen
  rectTo(lowerGroup, 13.71, 14.56, Y0, Y0 + 0.03, -5.01, -4.26, scaledMat(mat.bathStone, 0.85, 0.75, 1.0));
  rectTo(lowerGroup, 13.79, 14.47, Y0 + 0.028, Y0 + 0.034, -4.93, -4.85, mat.chromeSteel, false, false);
  addSplitBox(14.54, 14.56, Y0 + 0.03, Y0 + 2.15, -5.01, -4.26, mat.glassClear, false);
  addSplitBox(13.71, 14.56, Y0 + 0.03, Y0 + 2.15, -4.28, -4.26, mat.glassClear, false);
  addSplitBox(14.53, 14.57, Y0 + 0.03, Y0 + 2.15, -4.29, -4.25, mat.blackMetal, false);
  addRainShowerX(lowerGroup, upperGroup, mat, 13.71, -4.635, Y0, 1);

  // 2. WC on left wall near entry (X=13.97, Z=-3.88, tank against X=13.71, facing +X -> 38cm clear to wall & glass!)
  addToilet(lowerGroup, rbox, mat, 13.97, Y0, -3.88, Math.PI * 0.5);

  // 3. Floating 45cm-deep walnut vanity + vessel sink + brass faucet + backlit mirror on back wall (facing the barn door!)
  rectTo(lowerGroup, 14.74, 15.66, Y0 + 0.38, Y0 + 0.84, -5.00, -4.57, mat.walnut);
  rectTo(lowerGroup, 14.72, 15.68, Y0 + 0.84, Y0 + 0.88, -5.01, -4.55, mat.quartzCream);
  addVesselSinkAndFaucet(lowerGroup, mat, 15.20, Y0 + 0.88, -4.77, 0.16, 0.10, 'z+');
  rectTo(lowerGroup, 14.84, 15.56, Y0 + 1.08, Y0 + 1.84, -5.005, -4.99, mat.warmGlow, false, false);
  rectTo(lowerGroup, 14.87, 15.53, Y0 + 1.11, Y0 + 1.81, -4.99, -4.975, mat.mirror);

  // Comedor
  lowerGroup.add(rbox(1.04, 0.055, 1.86, 0.02, mat.oakWood, 14.70, Y0 + 0.74, -1.75));
  for (const lx of [14.30, 15.10]) {
    for (const lz of [-2.52, -0.98]) {
      lowerGroup.add(box(0.06, 0.72, 0.06, mat.walnut, lx, Y0 + 0.36, lz));
    }
  }
  for (const cz of [-2.35, -1.75, -1.15]) {
    addSculptedChair(lowerGroup, rbox, box, mat, 13.94, Y0, cz, Math.PI * 0.5);
    addSculptedChair(lowerGroup, rbox, box, mat, 15.46, Y0, cz, -Math.PI * 0.5);
  }
  addWarmLamp(lowerGroup, mat, 14.70, Y0 + 0.77, -1.50, 0.22);
  addBotanicalCluster(lowerGroup, mat, 14.70, Y0 + 0.77, -1.98, 0.28, 7);

  // Sala Principal (TV console shifted slightly right for comfortable 45 cm entry clearance to Lavado)
  addFlutedSlatsX(16.18, 16.72, -6.22);
  addFlutedSlatsX(18.18, 18.75, -6.22);
  lowerGroup.add(rbox(2.48, 0.28, 0.40, 0.02, mat.walnut, 17.45, Y0 + 0.42, -6.03));
  lowerGroup.add(rbox(1.42, 0.84, 0.04, 0.01, mat.tvScreen, 17.45, Y0 + 1.38, -6.20));
  rectTo(lowerGroup, 16.00, 18.50, Y0, Y0 + 0.014, -4.72, -0.90, mat.linenTaupe, false, true);
  rectTo(lowerGroup, 16.05, 18.45, Y0 + 0.004, Y0 + 0.022, -4.67, -0.95, scaledMat(mat.rugJute, 2.4, 3.7, 1.0), false, true);
  addSculptedSectionalSofa(lowerGroup, rbox, mat, 16.12, Y0 + 0.02, -1.75);

  const cTable = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.055, 32), mat.quartzCream);
  cTable.position.set(17.55, Y0 + 0.37, -3.22);
  cTable.castShadow = true;
  lowerGroup.add(cTable);
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.34, 24), mat.quartzCream);
  cBase.position.set(17.55, Y0 + 0.17, -3.22);
  lowerGroup.add(cBase);
  lowerGroup.add(rbox(0.26, 0.04, 0.19, 0.008, mat.walnut, 17.42, Y0 + 0.42, -3.28));
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 16), mat.ceramicWhite);
  vase.position.set(17.68, Y0 + 0.49, -3.14);
  lowerGroup.add(vase);
  addBotanicalCluster(lowerGroup, mat, 18.45, Y0, -5.75, 0.85, 16);

  // Terraza Frontal (Pergola sits at Y0 + 2.52m so walking under it at eye-height 1.62m feels natural!)
  const pergY = Y0 + 2.48;
  const pergGroup = new THREE.Group(); // stays visible in both modes!
  rectTo(pergGroup, 18.85, 20.88, pergY, pergY + 0.11, -6.26, -6.16, mat.oakWood);
  rectTo(pergGroup, 18.85, 20.88, pergY, pergY + 0.11, -0.25, -0.15, mat.oakWood);
  rectTo(pergGroup, 20.80, 20.90, pergY, pergY + 0.11, -6.26, -0.15, mat.oakWood);
  rectTo(pergGroup, 19.82, 19.90, pergY + 0.06, pergY + 0.13, -6.26, -0.15, mat.oakWood);
  for (let px = 18.96; px <= 20.76; px += 0.145) {
    rectTo(pergGroup, px, px + 0.055, pergY + 0.01, pergY + 0.09, -6.18, -0.22, mat.oakWood);
  }
  root.add(pergGroup);

  // Parrillera / BBQ + Warm Wall Sconces
  rectTo(lowerGroup, 19.00, 21.20, 3.10, 3.96, -6.25, -5.58, mat.concrete);
  for (let x = 19.10; x <= 21.10; x += 0.065) {
    rectTo(lowerGroup, x, x + 0.036, 3.12, 3.93, -5.59, -5.55, mat.walnut);
  }
  rectTo(lowerGroup, 18.98, 21.22, 3.96, 4.02, -6.26, -5.54, mat.quartzCream);
  lowerGroup.add(rbox(0.86, 0.36, 0.52, 0.05, mat.chromeSteel, 20.10, 4.20, -5.90));
  rectTo(lowerGroup, 19.70, 20.50, 4.02, 4.12, -5.66, -5.61, mat.blackMetal);
  // Warm terrace wall sconces + planter LED strip
  for (const sx of [19.25, 20.95]) {
    rectTo(lowerGroup, sx - 0.04, sx + 0.04, 4.65, 4.88, -6.25, -6.18, mat.brassMetal);
    rectTo(lowerGroup, sx - 0.03, sx + 0.03, 4.62, 4.91, -6.23, -6.19, mat.warmGlow, false, false);
  }
  rectTo(lowerGroup, 18.95, 22.36, 3.10, 3.68, -0.78, -0.16, mat.concrete);
  rectTo(lowerGroup, 18.98, 22.32, 3.11, 3.15, -0.80, -0.77, mat.warmGlow, false, false);
  rectTo(lowerGroup, 19.03, 22.28, 3.64, 3.69, -0.70, -0.22, mat.soil);
  for (let px = 19.25; px <= 22.10; px += 0.45) {
    addBotanicalCluster(lowerGroup, mat, px, 3.69, -0.46, 0.88, 16);
  }
  rectTo(lowerGroup, 20.92, 21.32, 3.10, 3.65, -5.45, -3.60, mat.concrete);
  for (let pz = -5.20; pz <= -3.85; pz += 0.45) {
    addBotanicalCluster(lowerGroup, mat, 21.12, 3.65, pz, 0.78, 14);
  }

  addSculptedLoungeChair(lowerGroup, rbox, box, mat, 20.88, 3.10, -2.55, -0.55);
  addSculptedLoungeChair(lowerGroup, rbox, box, mat, 21.75, 3.10, -1.65, -2.20);
  const outT = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.05, 24), mat.oakWood);
  outT.position.set(21.08, 3.48, -1.72);
  outT.castShadow = true;
  lowerGroup.add(outT);
  const outB = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.36, 18), mat.oakWood);
  outB.position.set(21.08, 3.28, -1.72);
  lowerGroup.add(outB);

  // =========================================================
  // 6. INTERIOR DYNAMIC POINT LIGHTS (5 optimized zone lights for fast 60 FPS on integrated & mobile GPUs!)
  // =========================================================
  const lampSpecs = [
    [2.10, 5.55, -2.85, 1.5],   // Zona Fondo: Master Suite + Baño Principal + Tragaluz
    [6.95, 5.55, -2.85, 1.4],   // Zona Central: Estudio + Habitación 2 + Habitación 3
    [11.85, 5.40, -2.10, 1.6],  // Cocina Abierta + Recibidor Escalera
    [11.85, 2.65, -4.55, 1.4],  // Planta Baja: Recibidor al pie de la escalera
    [16.60, 5.50, -3.05, 1.9],  // Comedor + Sala Principal + Baño 2
    [20.60, 4.85, -3.10, 1.5],  // Terraza Frontal + Parrillera
  ];
  const interiorLights = lampSpecs.map(([x, y, z, weight]) => {
    const light = new THREE.PointLight(0xffcf96, weight, 13.5, 1.45);
    light.position.set(x, y, z);
    light.userData.baseWeight = weight;
    root.add(light);
    return light;
  });

  function setDollhouseMode(isDollhouse) {
    upperGroup.visible = !isDollhouse;
    cutCapsGroup.visible = isDollhouse;
    pergGroup.position.y = isDollhouse ? -0.54 : 0;
  }

  // Start in walkable First-Person mode (full ceilings & walls ON)
  setDollhouseMode(false);

  return {
    root,
    interiorLights,
    setDollhouseMode,
    emissiveMat: mat.warmGlow,
  };
}

// =========================================================
// FURNITURE & ARCHITECTURAL SUB-ASSEMBLIES
// =========================================================
function boxMesh(w, h, d, material, x, y, z, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

function addDualModeWardrobe(lowerGroup, upperGroup, rbox, box, mat, x0, x1, y, z0, z1) {
  const wh = 1.88;
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  const t = 0.035;

  lowerGroup.add(box(w, wh, t, mat.oakWood, cx, y + wh * 0.5, z0 + t * 0.5));
  lowerGroup.add(box(w, wh, t, mat.oakWood, cx, y + wh * 0.5, z1 - t * 0.5));
  lowerGroup.add(box(t, wh, d, mat.oakWood, x0 + t * 0.5, y + wh * 0.5, cz));
  lowerGroup.add(box(t, wh, d, mat.oakWood, x1 - t * 0.5, y + wh * 0.5, cz));

  // Upper cabinet soffit up to ceiling (shown in FPS mode, hidden in Dollhouse mode so clothes show!)
  upperGroup.add(box(w, 2.75 - wh, d, mat.creamCabinet, cx, y + wh + (2.75 - wh) * 0.5, cz));

  const garmentMats = [mat.linenCream, mat.clothOat, mat.linenTaupe, mat.clothCharcoal, mat.linenBeige, mat.linenSage];
  if (w >= d) {
    const shelfW = Math.min(0.48, w * 0.28);
    lowerGroup.add(box(shelfW, 1.48, d - t * 2, mat.oakWood, x0 + t + shelfW * 0.5, y + 0.74, cz));
    lowerGroup.add(rbox(shelfW * 0.75, 0.12, d * 0.65, 0.03, mat.linenCream, x0 + t + shelfW * 0.5, y + 1.54, cz));
    const hangStart = x0 + t + shelfW + 0.06;
    const hangEnd = x1 - t - 0.06;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, hangEnd - hangStart + 0.08, 12), mat.chromeSteel);
    rod.rotation.z = Math.PI * 0.5;
    rod.position.set((hangStart + hangEnd) * 0.5, y + 1.62, cz);
    lowerGroup.add(rod);
    let idx = 0;
    for (let gx = hangStart + 0.04; gx <= hangEnd - 0.04; gx += 0.08) {
      lowerGroup.add(rbox(0.056, 0.85, d * 0.74, 0.022, garmentMats[idx % garmentMats.length], gx, y + 1.18, cz));
      idx++;
    }
  } else {
    const shelfD = Math.min(0.48, d * 0.28);
    lowerGroup.add(box(w - t * 2, 1.48, shelfD, mat.oakWood, cx, y + 0.74, z0 + t + shelfD * 0.5));
    lowerGroup.add(rbox(w * 0.65, 0.12, shelfD * 0.75, 0.03, mat.linenCream, cx, y + 1.54, z0 + t + shelfD * 0.5));
    const hangStart = z0 + t + shelfD + 0.06;
    const hangEnd = z1 - t - 0.06;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, hangEnd - hangStart + 0.08, 12), mat.chromeSteel);
    rod.rotation.x = Math.PI * 0.5;
    rod.position.set(cx, y + 1.62, (hangStart + hangEnd) * 0.5);
    lowerGroup.add(rod);
    let idx = 0;
    for (let gz = hangStart + 0.04; gz <= hangEnd - 0.04; gz += 0.08) {
      lowerGroup.add(rbox(w * 0.74, 0.85, 0.056, 0.022, garmentMats[idx % garmentMats.length], cx, y + 1.18, gz));
      idx++;
    }
  }
}

function addBookcase(group, box, mat, x0, x1, y, z0, z1) {
  const w = x1 - x0;
  const d = z1 - z0;
  const cx = (x0 + x1) * 0.5;
  const cz = (z0 + z1) * 0.5;
  group.add(box(0.03, 1.78, d, mat.walnut, x0 + 0.015, y + 0.89, cz));
  for (const sy of [0.04, 0.52, 1.00, 1.46, 1.76]) {
    group.add(box(w, 0.03, d, mat.walnut, cx, y + sy, cz));
  }
  const bookCols = [mat.linenCream, mat.linenTaupe, mat.clothCharcoal, mat.linenSage];
  let b = 0;
  for (const sy of [0.54, 1.02, 1.48]) {
    for (let bz = z0 + 0.12; bz <= z1 - 0.18; bz += 0.065) {
      if ((b % 5) !== 3) {
        group.add(box(0.20, 0.22 + (b % 3) * 0.03, 0.042, bookCols[b % bookCols.length], cx, y + sy + 0.12, bz));
      }
      b++;
    }
  }
}

function addSculptedBed(group, rbox, box, mat, hx, y, hz, len, width, dir = 'x+', bothNightstands = true) {
  const g = new THREE.Group();
  g.position.set(hx, y, hz);
  if (dir === 'z+') g.rotation.y = -Math.PI * 0.5;
  if (dir === 'x-') g.rotation.y = Math.PI;

  const rugW = bothNightstands ? width + 0.76 : width + 0.14;
  const rugL = bothNightstands ? len + 0.45 : len + 0.16;
  g.add(box(rugL, 0.016, rugW, scaledMat(mat.rugJute, rugL, rugW, 0.9), rugL * 0.5 + 0.05, 0.008, 0, false, true));

  g.add(box(0.04, 1.10, width + 0.16, mat.walnut, 0.02, 0.55, 0));
  g.add(rbox(0.11, 1.04, width + 0.10, 0.04, mat.linenTaupe, 0.08, 0.52, 0));
  g.add(rbox(len, 0.24, width + 0.06, 0.04, mat.linenTaupe, len * 0.5 + 0.10, 0.13, 0));
  g.add(rbox(len - 0.05, 0.22, width - 0.02, 0.06, mat.linenCream, len * 0.5 + 0.10, 0.34, 0));
  g.add(rbox(len * 0.64, 0.23, width + 0.06, 0.08, mat.linenBeige, len * 0.67, 0.37, 0));
  g.add(rbox(0.22, 0.10, width + 0.05, 0.05, mat.linenCream, len * 0.37, 0.46, 0));
  g.add(rbox(len * 0.30, 0.245, width + 0.09, 0.06, mat.linenTaupe, len * 0.84, 0.375, 0));

  for (const sign of [-1, 1]) {
    const pz = sign * width * 0.24;
    const p1 = rbox(0.32, 0.15, width * 0.41, 0.06, mat.linenCream, 0.29, 0.50, pz);
    p1.rotation.z = -0.18;
    g.add(p1);
    const p2 = rbox(0.24, 0.13, width * 0.31, 0.05, mat.linenBeige, 0.48, 0.48, pz);
    p2.rotation.z = -0.12;
    g.add(p2);
  }

  const sides = bothNightstands ? [-(width * 0.5 + 0.28), width * 0.5 + 0.28] : [-(width * 0.5 + 0.28)];
  for (const pz of sides) {
    g.add(rbox(0.42, 0.38, 0.42, 0.02, mat.walnut, 0.25, 0.20, pz));
    addWarmLamp(g, mat, 0.25, 0.39, pz, 0.26);
  }
  group.add(g);
}

function addSculptedSectionalSofa(group, rbox, mat, x0, y, zCenter) {
  for (let i = 0; i < 3; i++) {
    group.add(rbox(0.72, 0.28, 0.92, 0.07, mat.linenCream, x0 + 0.38 + i * 0.72, y + 0.22, zCenter + 0.46));
  }
  group.add(rbox(0.88, 0.28, 1.52, 0.07, mat.linenCream, x0 + 0.45, y + 0.22, zCenter - 0.74));
  group.add(rbox(2.22, 0.46, 0.22, 0.07, mat.linenBeige, x0 + 1.11, y + 0.46, zCenter + 0.84));
  group.add(rbox(0.22, 0.46, 2.38, 0.07, mat.linenBeige, x0 + 0.10, y + 0.46, zCenter - 0.24));
  group.add(rbox(0.20, 0.38, 0.92, 0.06, mat.linenBeige, x0 + 2.18, y + 0.40, zCenter + 0.46));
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
    group.add(pil);
  }
}

function addSculptedChair(group, rbox, box, mat, x, y, z, rotY = 0) {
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
  group.add(g);
}

function addSculptedBarstool(group, rbox, box, mat, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(rbox(0.38, 0.07, 0.36, 0.03, mat.linenTaupe, 0, 0.66, 0));
  g.add(rbox(0.38, 0.18, 0.06, 0.025, mat.walnut, 0, 0.78, -0.15));
  for (const lx of [-0.15, 0.15]) {
    for (const lz of [-0.14, 0.14]) {
      g.add(box(0.03, 0.65, 0.03, mat.oakWood, lx, 0.325, lz));
    }
  }
  group.add(g);
}

function addSculptedArmchair(group, rbox, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  g.add(rbox(0.70, 0.26, 0.68, 0.06, mat.linenCream, 0, 0.24, 0));
  g.add(rbox(0.70, 0.42, 0.16, 0.06, mat.linenBeige, 0, 0.50, -0.26));
  g.add(rbox(0.13, 0.34, 0.68, 0.05, mat.linenBeige, -0.29, 0.41, 0));
  g.add(rbox(0.13, 0.34, 0.68, 0.05, mat.linenBeige, 0.29, 0.41, 0));
  group.add(g);
}

function addSculptedLoungeChair(group, rbox, box, mat, x, y, z, rotY = 0) {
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
  group.add(g);
}

function addWarmLamp(parent, mat, x, y, z, h = 0.26) {
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 16), mat.brassMetal);
  base.position.set(x, y + 0.04, z);
  parent.add(base);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, h * 0.52, 20), mat.warmGlow);
  shade.position.set(x, y + h * 0.52, z);
  parent.add(shade);
}

function addWallArtX(group, box, mat, x, y, z, w, h) {
  group.add(box(0.03, h + 0.06, w + 0.06, mat.oakWood, x, y, z));
  group.add(box(0.036, h, w, mat.artCanvas, x + 0.005, y, z));
}

function addGlassRailingX(group, mat, x0, x1, y0, zCenter) {
  group.add(boxMesh(x1 - x0, 0.038, 0.038, mat.blackMetal, (x0 + x1) * 0.5, y0 + 1.02, zCenter));
  group.add(boxMesh(x1 - x0, 0.045, 0.038, mat.blackMetal, (x0 + x1) * 0.5, y0 + 0.022, zCenter));
  group.add(boxMesh(x1 - x0, 0.96, 0.015, mat.glassClear, (x0 + x1) * 0.5, y0 + 0.52, zCenter, false));
  const posts = Math.max(2, Math.round((x1 - x0) / 1.15) + 1);
  for (let i = 0; i < posts; i++) {
    const px = x0 + (i / (posts - 1)) * (x1 - x0);
    group.add(boxMesh(0.032, 1.03, 0.032, mat.blackMetal, px, y0 + 0.515, zCenter));
  }
}

function addGlassRailingZ(group, mat, z0, z1, y0, xCenter) {
  group.add(boxMesh(0.038, 0.038, z1 - z0, mat.blackMetal, xCenter, y0 + 1.02, (z0 + z1) * 0.5));
  group.add(boxMesh(0.038, 0.045, z1 - z0, mat.blackMetal, xCenter, y0 + 0.022, (z0 + z1) * 0.5));
  group.add(boxMesh(0.015, 0.96, z1 - z0, mat.glassClear, xCenter, y0 + 0.52, (z0 + z1) * 0.5, false));
  const posts = Math.max(2, Math.round((z1 - z0) / 1.15) + 1);
  for (let i = 0; i < posts; i++) {
    const pz = z0 + (i / (posts - 1)) * (z1 - z0);
    group.add(boxMesh(0.032, 1.03, 0.032, mat.blackMetal, xCenter, y0 + 0.515, pz));
  }
}

function addSlopedStairRailingX(group, mat, xTop, yTop, xBot, yBot, zCenter) {
  const dx = xBot - xTop;
  const dy = yBot - yTop;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  const railH = 1.02;

  // Structural sloped steel stringer hugging the stair treads
  const stringer = new THREE.Mesh(new THREE.BoxGeometry(len + 0.08, 0.22, 0.042), mat.blackMetal);
  stringer.position.set((xTop + xBot) * 0.5, (yTop + yBot) * 0.5 - 0.12, zCenter);
  stringer.rotation.z = angle;
  stringer.castShadow = true;
  stringer.receiveShadow = true;
  group.add(stringer);

  // Sloped top handrail & bottom shoe channel connecting seamlessly to upper floor corner (xTop, yTop+1.02, zCenter)
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.038, 0.038), mat.blackMetal);
  topRail.position.set((xTop + xBot) * 0.5, (yTop + yBot) * 0.5 + railH, zCenter);
  topRail.rotation.z = angle;
  topRail.castShadow = true;
  group.add(topRail);

  const botRail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.040, 0.036), mat.blackMetal);
  botRail.position.set((xTop + xBot) * 0.5, (yTop + yBot) * 0.5 + 0.02, zCenter);
  botRail.rotation.z = angle;
  group.add(botRail);

  // Sloped tempered glass panel (extruded parallelogram)
  const glassShape = new THREE.Shape();
  glassShape.moveTo(xTop, yTop + 0.03);
  glassShape.lineTo(xBot, yBot + 0.03);
  glassShape.lineTo(xBot, yBot + railH - 0.01);
  glassShape.lineTo(xTop, yTop + railH - 0.01);
  glassShape.closePath();
  const glassGeo = new THREE.ExtrudeGeometry(glassShape, { depth: 0.014, bevelEnabled: false });
  glassGeo.translate(0, 0, zCenter - 0.007);
  const glassMesh = new THREE.Mesh(glassGeo, mat.glassClear);
  group.add(glassMesh);

  // Vertical balusters/posts seated on the stairs
  const posts = 4;
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const px = xTop + dx * t;
    const py = yTop + dy * t;
    group.add(boxMesh(0.032, railH + 0.04, 0.032, mat.blackMetal, px, py + railH * 0.5, zCenter));
  }
}

function addIronSlatRailingZ(group, mat, z0, z1, y0, xCenter) {
  const geos = [];
  const addG = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    geos.push(g);
  };
  addG(0.04, 0.04, z1 - z0, xCenter, y0 + 1.05, (z0 + z1) * 0.5);
  addG(0.04, 0.04, z1 - z0, xCenter, y0 + 0.06, (z0 + z1) * 0.5);
  for (let pz = z0; pz <= z1; pz += 0.12) {
    addG(0.02, 1.04, 0.02, xCenter, y0 + 0.53, pz);
  }
  const merged = new THREE.Mesh(mergeGeometries(geos), mat.blackMetal);
  merged.castShadow = false;
  merged.receiveShadow = true;
  group.add(merged);
}

function addIronSlatRailingX(group, mat, x0, x1, y0, zCenter) {
  const geos = [];
  const addG = (w, h, d, x, y, z) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    geos.push(g);
  };
  addG(x1 - x0, 0.04, 0.04, (x0 + x1) * 0.5, y0 + 1.05, zCenter);
  addG(x1 - x0, 0.04, 0.04, (x0 + x1) * 0.5, y0 + 0.06, zCenter);
  for (let px = x0; px <= x1; px += 0.12) {
    addG(0.02, 1.04, 0.02, px, y0 + 0.53, zCenter);
  }
  const merged = new THREE.Mesh(mergeGeometries(geos), mat.blackMetal);
  merged.castShadow = false;
  merged.receiveShadow = true;
  group.add(merged);
}

function addGlazedPartitionX(lowerGroup, upperGroup, mat, x0, x1, y0, zCenter) {
  // Lower 1.92m glazed wall + upper transom header to 2.90m
  lowerGroup.add(boxMesh(x1 - x0, 0.045, 0.045, mat.blackMetal, (x0 + x1) * 0.5, y0 + 1.92, zCenter));
  lowerGroup.add(boxMesh(x1 - x0, 0.035, 0.045, mat.blackMetal, (x0 + x1) * 0.5, y0 + 0.018, zCenter));
  lowerGroup.add(boxMesh(1.10, 1.92, 0.015, mat.glassClear, x0 + 0.55, y0 + 0.96, zCenter, false));
  for (const px of [x0 + 0.02, x0 + 0.56, x0 + 1.10, x1 - 0.02]) {
    lowerGroup.add(boxMesh(0.035, 1.92, 0.045, mat.blackMetal, px, y0 + 0.96, zCenter));
  }
  upperGroup.add(boxMesh(x1 - x0, 0.96, 0.10, mat.wallPlaster, (x0 + x1) * 0.5, y0 + 1.92 + 0.48, zCenter));
}

function addSlidingTerraceWallZ(lowerGroup, upperGroup, mat, z0, z1, y0, xCenter) {
  const hLow = 1.94;
  const hUp = 0.56; // Total 2.50m glass doors + 0.40m header up to 2.90m
  const panelLen = 1.66;
  lowerGroup.add(boxMesh(0.08, 0.03, z1 - z0, mat.blackMetal, xCenter, y0 + 0.015, (z0 + z1) * 0.5));
  lowerGroup.add(boxMesh(0.02, hLow, panelLen, mat.glassClear, xCenter, y0 + hLow * 0.5, z0 + panelLen * 0.5, false));
  lowerGroup.add(boxMesh(0.02, hLow, panelLen, mat.glassClear, xCenter, y0 + hLow * 0.5, z1 - panelLen * 0.5, false));

  upperGroup.add(boxMesh(0.08, 0.06, z1 - z0, mat.blackMetal, xCenter, y0 + hLow + hUp, (z0 + z1) * 0.5));
  upperGroup.add(boxMesh(0.02, hUp, panelLen, mat.glassClear, xCenter, y0 + hLow + hUp * 0.5, z0 + panelLen * 0.5, false));
  upperGroup.add(boxMesh(0.02, hUp, panelLen, mat.glassClear, xCenter, y0 + hLow + hUp * 0.5, z1 - panelLen * 0.5, false));
  upperGroup.add(boxMesh(0.15, 0.40, z1 - z0, mat.wallPlaster, xCenter, y0 + 2.70, (z0 + z1) * 0.5));

  for (const pz of [z0 + 0.03, z0 + panelLen * 0.5, z0 + panelLen, z1 - panelLen, z1 - panelLen * 0.5, z1 - 0.03]) {
    lowerGroup.add(boxMesh(0.055, hLow, 0.045, mat.blackMetal, xCenter, y0 + hLow * 0.5, pz));
    upperGroup.add(boxMesh(0.055, hUp, 0.045, mat.blackMetal, xCenter, y0 + hLow + hUp * 0.5, pz));
  }
}

let _toiletBowlGeo = null;
function getToiletBowlGeo() {
  if (_toiletBowlGeo) return _toiletBowlGeo;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.13, 0.0),
    new THREE.Vector2(0.14, 0.14),
    new THREE.Vector2(0.18, 0.34),
    new THREE.Vector2(0.185, 0.39),
    new THREE.Vector2(0.155, 0.39),
    new THREE.Vector2(0.135, 0.24),
    new THREE.Vector2(0.06, 0.16),
    new THREE.Vector2(0.0, 0.15),
  ];
  _toiletBowlGeo = new THREE.LatheGeometry(pts, 24);
  return _toiletBowlGeo;
}

function addToilet(group, rbox, mat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  // Sculpted one-piece ceramic skirt/base connecting bowl cleanly to wall
  g.add(rbox(0.28, 0.38, 0.34, 0.05, mat.ceramicWhite, 0, 0.19, -0.09, true, true));

  // Oval sculpted ceramic bowl with hollow interior
  const bowl = new THREE.Mesh(getToiletBowlGeo(), mat.ceramicWhite);
  bowl.scale.set(0.95, 1.0, 1.18);
  bowl.position.set(0, 0.0, 0.08);
  bowl.castShadow = true;
  bowl.receiveShadow = true;
  g.add(bowl);

  // Soft-close seat ring + closed rounded lid + chrome hinges
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 8, 18), mat.ceramicWhite);
  seat.rotation.x = Math.PI * 0.5;
  seat.scale.set(0.95, 1.16, 1.0);
  seat.position.set(0, 0.395, 0.08);
  g.add(seat);

  const lid = rbox(0.32, 0.024, 0.39, 0.012, mat.ceramicWhite, 0, 0.415, 0.07, false, true);
  g.add(lid);
  g.add(boxMesh(0.03, 0.018, 0.03, mat.chromeSteel, -0.08, 0.41, -0.10, false));
  g.add(boxMesh(0.03, 0.018, 0.03, mat.chromeSteel, 0.08, 0.41, -0.10, false));

  // Rounded porcelain tank + dual-flush chrome/brass push button on top
  g.add(rbox(0.36, 0.38, 0.16, 0.035, mat.ceramicWhite, 0, 0.57, -0.19, false, true));
  g.add(rbox(0.375, 0.028, 0.175, 0.012, mat.ceramicWhite, 0, 0.765, -0.19, false, true));
  const flushBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 12), mat.chromeSteel);
  flushBtn.position.set(0, 0.782, -0.19);
  g.add(flushBtn);

  group.add(g);
}

function addVesselSinkAndFaucet(group, mat, x, y, z, radius = 0.18, height = 0.11, dir = 'x+') {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (dir === 'x-') g.rotation.y = Math.PI;
  else if (dir === 'z+') g.rotation.y = -Math.PI * 0.5;
  else if (dir === 'z-') g.rotation.y = Math.PI * 0.5;

  // Hollow sculpted ceramic vessel basin (Lathe profile)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.72, 0.0),
    new THREE.Vector2(radius * 0.94, height * 0.45),
    new THREE.Vector2(radius, height),
    new THREE.Vector2(radius - 0.018, height),
    new THREE.Vector2(radius * 0.82, height * 0.42),
    new THREE.Vector2(radius * 0.60, 0.02),
    new THREE.Vector2(0.0, 0.018),
  ];
  const basinGeo = new THREE.LatheGeometry(pts, 24);
  const basin = new THREE.Mesh(basinGeo, mat.ceramicWhite);
  basin.castShadow = true;
  basin.receiveShadow = true;
  g.add(basin);

  // Brass pop-up drain cap in center of bowl
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.006, 16), mat.brassMetal);
  drain.position.set(0, 0.021, 0);
  g.add(drain);

  // High-arc gooseneck monoblock faucet in brushed brass behind the basin
  const fx = -radius - 0.055;
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.018, 16), mat.brassMetal);
  fBase.position.set(fx, 0.009, 0);
  g.add(fBase);
  const fStem = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.19, 14), mat.brassMetal);
  fStem.position.set(fx, 0.105, 0);
  g.add(fStem);
  const spoutArch = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.010, 10, 18, Math.PI), mat.brassMetal);
  spoutArch.position.set(fx + 0.055, 0.20, 0);
  g.add(spoutArch);
  const aerator = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.011, 0.025, 12), mat.brassMetal);
  aerator.position.set(fx + 0.11, 0.188, 0);
  g.add(aerator);
  // Side mixer lever
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.065, 10), mat.brassMetal);
  lever.rotation.x = Math.PI * 0.5;
  lever.position.set(fx, 0.055, 0.032);
  g.add(lever);

  group.add(g);
}

function addRainShower(lowerGroup, upperGroup, mat, x, wallZ, y0, dirX = 0, dirZ = 1) {
  // Wall thermostatic mixer plate + lever + handshower rail in lowerGroup
  const plate = boxMesh(0.14, 0.20, 0.016, mat.brassMetal, x, y0 + 1.12, wallZ + dirZ * 0.012, false);
  lowerGroup.add(plate);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 16), mat.brassMetal);
  dial.rotation.x = Math.PI * 0.5;
  dial.position.set(x, y0 + 1.15, wallZ + dirZ * 0.028);
  lowerGroup.add(dial);
  const mixLever = boxMesh(0.016, 0.06, 0.022, mat.brassMetal, x, y0 + 1.06, wallZ + dirZ * 0.032, false);
  lowerGroup.add(mixLever);

  // Overhead wall-mounted shower arm + rain shower head in upperGroup (no floating disc!)
  const armLen = 0.34;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, armLen, 12), mat.brassMetal);
  arm.rotation.x = Math.PI * 0.5;
  arm.position.set(x, y0 + 2.16, wallZ + dirZ * (armLen * 0.5));
  upperGroup.add(arm);
  const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 16), mat.brassMetal);
  escutcheon.rotation.x = Math.PI * 0.5;
  escutcheon.position.set(x, y0 + 2.16, wallZ + dirZ * 0.01);
  upperGroup.add(escutcheon);
  const dropPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 12), mat.brassMetal);
  dropPipe.position.set(x, y0 + 2.12, wallZ + dirZ * armLen);
  upperGroup.add(dropPipe);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.018, 24), mat.brassMetal);
  head.position.set(x, y0 + 2.08, wallZ + dirZ * armLen);
  upperGroup.add(head);
}

function addRainShowerX(lowerGroup, upperGroup, mat, wallX, z, y0, dirX = 1) {
  lowerGroup.add(boxMesh(0.016, 0.20, 0.14, mat.brassMetal, wallX + dirX * 0.012, y0 + 1.12, z, false));
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.032, 16), mat.brassMetal);
  dial.rotation.z = Math.PI * 0.5;
  dial.position.set(wallX + dirX * 0.028, y0 + 1.15, z);
  lowerGroup.add(dial);
  lowerGroup.add(boxMesh(0.022, 0.06, 0.016, mat.brassMetal, wallX + dirX * 0.032, y0 + 1.06, z, false));

  const armLen = 0.34;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, armLen, 12), mat.brassMetal);
  arm.rotation.z = Math.PI * 0.5;
  arm.position.set(wallX + dirX * (armLen * 0.5), y0 + 2.16, z);
  upperGroup.add(arm);
  const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 16), mat.brassMetal);
  escutcheon.rotation.z = Math.PI * 0.5;
  escutcheon.position.set(wallX + dirX * 0.01, y0 + 2.16, z);
  upperGroup.add(escutcheon);
  const dropPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 12), mat.brassMetal);
  dropPipe.position.set(wallX + dirX * armLen, y0 + 2.12, z);
  upperGroup.add(dropPipe);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.018, 24), mat.brassMetal);
  head.position.set(wallX + dirX * armLen, y0 + 2.08, z);
  upperGroup.add(head);
}

// =========================================================
// ARCHITECTURAL SLIDING BARN DOORS (PUERTAS CORREDIZAS TIPO GRANERO)
// =========================================================
function buildBarnTrackAndRollersX(targetGroup, box, mat, zDoor, railY, trackX0, trackX1, doorX0, doorX1, outSign) {
  const trackLen = trackX1 - trackX0;
  const trackCX = (trackX0 + trackX1) * 0.5;
  const zRail = zDoor + outSign * 0.028;
  // Flat matte-black steel track bar
  targetGroup.add(box(trackLen, 0.046, 0.010, mat.blackMetal, trackCX, railY, zRail));
  // End stops
  targetGroup.add(box(0.018, 0.064, 0.026, mat.blackMetal, trackX0 + 0.015, railY, zRail));
  targetGroup.add(box(0.018, 0.064, 0.026, mat.blackMetal, trackX1 - 0.015, railY, zRail));
  // Wall standoffs / spacers
  const nSpacers = 5;
  for (let i = 0; i < nSpacers; i++) {
    const sx = trackX0 + 0.06 + (i / (nSpacers - 1)) * (trackLen - 0.12);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.042, 12), mat.blackMetal);
    sp.rotation.x = Math.PI * 0.5;
    sp.position.set(sx, railY, zDoor - outSign * 0.005);
    targetGroup.add(sp);
  }
  // Two vertical J-strap roller hangers + track wheels
  for (const hx of [doorX0 + 0.11, doorX1 - 0.11]) {
    targetGroup.add(box(0.038, 0.25, 0.008, mat.blackMetal, hx, railY - 0.08, zDoor + outSign * 0.027));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 20), mat.blackMetal);
    wheel.rotation.x = Math.PI * 0.5;
    wheel.position.set(hx, railY + 0.032, zRail);
    targetGroup.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 12), mat.brassMetal);
    hub.rotation.x = Math.PI * 0.5;
    hub.position.set(hx, railY + 0.032, zRail);
    targetGroup.add(hub);
  }
}

function addSlidingBarnDoorX(lowerGroup, upperGroup, cutCapsGroup, box, mat, zDoor, y0, trackX0, trackX1, doorX0, doorX1, handleSide = 1) {
  const dw = doorX1 - doorX0;
  const cx = (doorX0 + doorX1) * 0.5;
  const hCutDoor = 1.88; // cleanly below 1.95m cutaway plane
  const hFullDoor = 2.20;
  const st = 0.085;

  // Lower door leaf (visible in both First-Person & Maqueta 3D)
  lowerGroup.add(box(dw - 0.02, hCutDoor - 0.04, 0.030, mat.oakWood, cx, y0 + 0.02 + (hCutDoor - 0.04) * 0.5, zDoor));
  // Left & right walnut stiles + bottom/mid rails
  lowerGroup.add(box(st, hCutDoor - 0.02, 0.044, mat.walnut, doorX0 + st * 0.5, y0 + 0.02 + (hCutDoor - 0.02) * 0.5, zDoor));
  lowerGroup.add(box(st, hCutDoor - 0.02, 0.044, mat.walnut, doorX1 - st * 0.5, y0 + 0.02 + (hCutDoor - 0.02) * 0.5, zDoor));
  lowerGroup.add(box(dw, 0.09, 0.044, mat.walnut, cx, y0 + 0.065, zDoor));
  lowerGroup.add(box(dw, 0.08, 0.044, mat.walnut, cx, y0 + 1.02, zDoor));
  // Vertical plank shadow grooves + classic diagonal barn brace
  for (let gx = doorX0 + st + 0.11; gx <= doorX1 - st - 0.05; gx += 0.12) {
    lowerGroup.add(box(0.005, hCutDoor - 0.06, 0.033, mat.darkStone, gx, y0 + hCutDoor * 0.5, zDoor));
  }
  const braceLow = box(0.065, 0.96, 0.040, mat.walnut, cx, y0 + 0.54, zDoor);
  braceLow.rotation.z = 0.58 * handleSide;
  lowerGroup.add(braceLow);
  const braceMid = box(0.065, 0.84, 0.040, mat.walnut, cx, y0 + 1.44, zDoor);
  braceMid.rotation.z = -0.62 * handleSide;
  lowerGroup.add(braceMid);

  // Matte-black vertical pull handle on leading edge + floor guide
  const handleX = handleSide > 0 ? doorX1 - 0.045 : doorX0 + 0.045;
  lowerGroup.add(box(0.016, 0.32, 0.016, mat.blackMetal, handleX, y0 + 1.05, zDoor + 0.036));
  lowerGroup.add(box(0.016, 0.016, 0.030, mat.blackMetal, handleX, y0 + 1.19, zDoor + 0.022));
  lowerGroup.add(box(0.016, 0.016, 0.030, mat.blackMetal, handleX, y0 + 0.91, zDoor + 0.022));
  lowerGroup.add(box(0.04, 0.03, 0.06, mat.blackMetal, doorX1 - 0.04, y0 + 0.015, zDoor));

  // Cutaway top rail + exposed black barn track at Y0+1.90m (shown ONLY in Maqueta 3D cutaway!)
  cutCapsGroup.add(box(dw, 0.07, 0.045, mat.walnut, cx, y0 + hCutDoor - 0.015, zDoor));
  buildBarnTrackAndRollersX(cutCapsGroup, box, mat, zDoor, y0 + 1.92, trackX0, trackX1, doorX0, doorX1, 1);

  // Full-height upper door extension + overhead black barn track at Y0+2.24m (shown in First-Person!)
  const remH = hFullDoor - hCutDoor;
  upperGroup.add(box(dw - 0.02, remH, 0.030, mat.oakWood, cx, y0 + hCutDoor + remH * 0.5, zDoor));
  upperGroup.add(box(st, remH, 0.044, mat.walnut, doorX0 + st * 0.5, y0 + hCutDoor + remH * 0.5, zDoor));
  upperGroup.add(box(st, remH, 0.044, mat.walnut, doorX1 - st * 0.5, y0 + hCutDoor + remH * 0.5, zDoor));
  upperGroup.add(box(dw, 0.085, 0.044, mat.walnut, cx, y0 + hFullDoor - 0.042, zDoor));
  buildBarnTrackAndRollersX(upperGroup, box, mat, zDoor, y0 + 2.25, trackX0, trackX1, doorX0, doorX1, 1);
}

function buildBarnTrackAndRollersZ(targetGroup, box, mat, xDoor, railY, trackZ0, trackZ1, doorZ0, doorZ1, outSign) {
  const trackLen = trackZ1 - trackZ0;
  const trackCZ = (trackZ0 + trackZ1) * 0.5;
  const xRail = xDoor + outSign * 0.028;
  targetGroup.add(box(0.010, 0.046, trackLen, mat.blackMetal, xRail, railY, trackCZ));
  targetGroup.add(box(0.026, 0.064, 0.018, mat.blackMetal, xRail, railY, trackZ0 + 0.015));
  targetGroup.add(box(0.026, 0.064, 0.018, mat.blackMetal, xRail, railY, trackZ1 - 0.015));
  const nSpacers = 5;
  for (let i = 0; i < nSpacers; i++) {
    const sz = trackZ0 + 0.06 + (i / (nSpacers - 1)) * (trackLen - 0.12);
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.042, 12), mat.blackMetal);
    sp.rotation.z = Math.PI * 0.5;
    sp.position.set(xDoor - outSign * 0.005, railY, sz);
    targetGroup.add(sp);
  }
  for (const hz of [doorZ0 + 0.11, doorZ1 - 0.11]) {
    targetGroup.add(box(0.008, 0.25, 0.038, mat.blackMetal, xDoor + outSign * 0.027, railY - 0.08, hz));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.016, 20), mat.blackMetal);
    wheel.rotation.z = Math.PI * 0.5;
    wheel.position.set(xRail, railY + 0.032, hz);
    targetGroup.add(wheel);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.022, 12), mat.brassMetal);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(xRail, railY + 0.032, hz);
    targetGroup.add(hub);
  }
}

function addSlidingBarnDoorZ(lowerGroup, upperGroup, cutCapsGroup, box, mat, xDoor, y0, trackZ0, trackZ1, doorZ0, doorZ1, handleSide = -1) {
  const dw = doorZ1 - doorZ0;
  const cz = (doorZ0 + doorZ1) * 0.5;
  const hCutDoor = 1.88;
  const hFullDoor = 2.20;
  const st = 0.085;

  lowerGroup.add(box(0.030, hCutDoor - 0.04, dw - 0.02, mat.oakWood, xDoor, y0 + 0.02 + (hCutDoor - 0.04) * 0.5, cz));
  lowerGroup.add(box(0.044, hCutDoor - 0.02, st, mat.walnut, xDoor, y0 + 0.02 + (hCutDoor - 0.02) * 0.5, doorZ0 + st * 0.5));
  lowerGroup.add(box(0.044, hCutDoor - 0.02, st, mat.walnut, xDoor, y0 + 0.02 + (hCutDoor - 0.02) * 0.5, doorZ1 - st * 0.5));
  lowerGroup.add(box(0.044, 0.09, dw, mat.walnut, xDoor, y0 + 0.065, cz));
  lowerGroup.add(box(0.044, 0.08, dw, mat.walnut, xDoor, y0 + 1.02, cz));
  for (let gz = doorZ0 + st + 0.11; gz <= doorZ1 - st - 0.05; gz += 0.12) {
    lowerGroup.add(box(0.033, hCutDoor - 0.06, 0.005, mat.darkStone, xDoor, y0 + hCutDoor * 0.5, gz));
  }
  const braceLow = box(0.040, 0.96, 0.065, mat.walnut, xDoor, y0 + 0.54, cz);
  braceLow.rotation.x = 0.58 * handleSide;
  lowerGroup.add(braceLow);
  const braceMid = box(0.040, 0.84, 0.065, mat.walnut, xDoor, y0 + 1.44, cz);
  braceMid.rotation.x = -0.62 * handleSide;
  lowerGroup.add(braceMid);

  const handleZ = handleSide > 0 ? doorZ1 - 0.045 : doorZ0 + 0.045;
  lowerGroup.add(box(0.016, 0.32, 0.016, mat.blackMetal, xDoor + 0.036, y0 + 1.05, handleZ));
  lowerGroup.add(box(0.030, 0.016, 0.016, mat.blackMetal, xDoor + 0.022, y0 + 1.19, handleZ));
  lowerGroup.add(box(0.030, 0.016, 0.016, mat.blackMetal, xDoor + 0.022, y0 + 0.91, handleZ));
  lowerGroup.add(box(0.06, 0.03, 0.04, mat.blackMetal, xDoor, y0 + 0.015, doorZ0 + 0.04));

  cutCapsGroup.add(box(0.045, 0.07, dw, mat.walnut, xDoor, y0 + hCutDoor - 0.015, cz));
  buildBarnTrackAndRollersZ(cutCapsGroup, box, mat, xDoor, y0 + 1.92, trackZ0, trackZ1, doorZ0, doorZ1, 1);

  const remH = hFullDoor - hCutDoor;
  upperGroup.add(box(0.030, remH, dw - 0.02, mat.oakWood, xDoor, y0 + hCutDoor + remH * 0.5, cz));
  upperGroup.add(box(0.044, remH, st, mat.walnut, xDoor, y0 + hCutDoor + remH * 0.5, doorZ0 + st * 0.5));
  upperGroup.add(box(0.044, remH, st, mat.walnut, xDoor, y0 + hCutDoor + remH * 0.5, doorZ1 - st * 0.5));
  upperGroup.add(box(0.044, 0.085, dw, mat.walnut, xDoor, y0 + hFullDoor - 0.042, cz));
  buildBarnTrackAndRollersZ(upperGroup, box, mat, xDoor, y0 + 2.25, trackZ0, trackZ1, doorZ0, doorZ1, 1);
}

let _leafGeo = null;
function getLeafGeometry() {
  if (_leafGeo) return _leafGeo;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.16, 0.12, 0.20, 0.38, 0.0, 0.58);
  shape.bezierCurveTo(-0.20, 0.38, -0.16, 0.12, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 8);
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

function addBotanicalCluster(group, mat, x, y, z, scale = 1.0, count = 12) {
  const leafGeo = getLeafGeometry();
  const dummy = new THREE.Object3D();
  const buckets = [[], [], []];
  const mats = [mat.foliage, mat.foliageLight, mat.foliageDeep];
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.31;
    const ring = (i % 3) / 3;
    const s = scale * (0.75 + (i % 4) * 0.16);
    dummy.position.set(x + Math.cos(ang) * 0.06 * scale, y + (0.08 + ring * 0.18) * scale, z + Math.sin(ang) * 0.06 * scale);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(0.38 + ring * 0.55, ang, 0);
    dummy.scale.set(s, s * 1.15, s);
    dummy.updateMatrix();
    const g = leafGeo.clone();
    g.applyMatrix4(dummy.matrix);
    buckets[i % 3].push(g);
  }
  buckets.forEach((geos, idx) => {
    if (!geos.length) return;
    const mesh = new THREE.Mesh(mergeGeometries(geos), mats[idx]);
    mesh.castShadow = false;
    group.add(mesh);
  });
}

function addCascadingVines(group, mat, x, y, z, scale = 1.0, zDir = 1) {
  const leafGeo = getLeafGeometry();
  const dummy = new THREE.Object3D();
  const geos = [];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + (i % 3) * 0.2;
    const s = scale * (0.52 + (i % 3) * 0.14);
    dummy.position.set(x + Math.cos(ang) * 0.05 * scale, y + 0.04 * scale, z + Math.sin(ang) * 0.04 * scale);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(0.45 + (i % 3) * 0.25, ang, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    const g = leafGeo.clone();
    g.applyMatrix4(dummy.matrix);
    geos.push(g);
  }
  for (let k = 0; k < 4; k++) {
    const s = scale * (0.52 - k * 0.05);
    dummy.position.set(x + ((k % 3) - 1) * 0.06 * scale, y - 0.06 * scale - k * 0.11 * scale, z + zDir * 0.04 * scale);
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(1.48, (zDir > 0 ? 0 : Math.PI) + ((k % 3) - 1) * 0.35, 0);
    dummy.scale.set(s, s * 1.15, s);
    dummy.updateMatrix();
    const g = leafGeo.clone();
    g.applyMatrix4(dummy.matrix);
    geos.push(g);
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos), mat.foliageDeep);
  mesh.castShadow = false;
  group.add(mesh);
}
