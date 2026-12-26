import * as THREE from 'three';
import { createMaterials, scaledMat } from '../textures.js';

export function loadPhotoImages() {
  const urls = {
    walnut: './assets/walnut.jpg',
    madera: './assets/madera.jpg',
    stone: './assets/stone.jpg',
    granite: './assets/granite.jpg',
  };
  const entries = Object.entries(urls);
  return Promise.all(
    entries.map(
      ([key, url]) =>
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve([key, img]);
          img.onerror = () => resolve([key, null]);
          img.src = url;
        })
    )
  ).then((pairs) => Object.fromEntries(pairs));
}

export function createMaterialsController(photoImgs) {
  const base = createMaterials(photoImgs);

  // Additional pre-built finish textures for live switching
  const carraraMat = base.floorTravertine.clone();
  carraraMat.color = new THREE.Color(0xffffff);
  carraraMat.roughness = 0.24;

  const concreteFloorMat = base.floorTravertine.clone();
  concreteFloorMat.color = new THREE.Color(0xb8b5ae);
  concreteFloorMat.roughness = 0.62;

  const darkWalnutParquetMat = base.floorOak.clone();
  darkWalnutParquetMat.color = new THREE.Color(0x9a7558);
  darkWalnutParquetMat.roughness = 0.36;

  // Track cloned floor materials along with their world repeat (rx, ry) so texture swaps preserve exact tiling!
  const socialFloors = [];  // { mat, w, d }
  const bedroomFloors = []; // { mat, w, d }

  function registerSocialFloor(w, d) {
    const m = scaledMat(base.floorTravertine, w, d, 1.35);
    socialFloors.push({ mat: m, w, d });
    return m;
  }

  function registerBedroomFloor(w, d) {
    const m = scaledMat(base.floorOak, w, d, 1.55);
    bedroomFloors.push({ mat: m, w, d });
    return m;
  }

  function applySourceToRegistered(list, sourceMat, tileMeters) {
    for (const item of list) {
      const rx = Math.max(0.25, item.w / tileMeters);
      const ry = Math.max(0.25, item.d / tileMeters);
      item.mat.color.copy(sourceMat.color);
      item.mat.roughness = sourceMat.roughness;
      item.mat.metalness = sourceMat.metalness;
      if (sourceMat.map) {
        const clonedMap = sourceMat.map.clone();
        clonedMap.repeat.set(rx, ry);
        clonedMap.needsUpdate = true;
        item.mat.map = clonedMap;
      }
      if (sourceMat.bumpMap) {
        const clonedBump = sourceMat.bumpMap.clone();
        clonedBump.repeat.set(rx, ry);
        clonedBump.needsUpdate = true;
        item.mat.bumpMap = clonedBump;
        item.mat.bumpScale = sourceMat.bumpScale;
      }
      item.mat.needsUpdate = true;
    }
  }

  function setSocialFloor(preset) {
    if (preset === 'travertino') {
      applySourceToRegistered(socialFloors, base.floorTravertine, 1.35);
    } else if (preset === 'carrara') {
      applySourceToRegistered(socialFloors, carraraMat, 1.35);
    } else if (preset === 'concreto') {
      applySourceToRegistered(socialFloors, concreteFloorMat, 1.35);
    } else if (preset === 'roble') {
      applySourceToRegistered(socialFloors, base.floorOak, 1.55);
    }
  }

  function setBedroomFloor(preset) {
    if (preset === 'espiga_roble') {
      applySourceToRegistered(bedroomFloors, base.floorOak, 1.55);
    } else if (preset === 'nogal_oscuro') {
      applySourceToRegistered(bedroomFloors, darkWalnutParquetMat, 1.55);
    } else if (preset === 'travertino') {
      applySourceToRegistered(bedroomFloors, base.floorTravertine, 1.35);
    }
  }

  function setWallPaint(preset) {
    const colors = {
      blanco_calido: 0xf4efe6,
      greige_arena: 0xe0d4c3,
      verde_salvia: 0xd3dcd0,
      blanco_puro: 0xffffff,
    };
    base.wallPlaster.color.setHex(colors[preset] ?? 0xf4efe6);
    base.wallPlaster.needsUpdate = true;
  }

  function setKitchenStyle(preset) {
    if (preset === 'nogal_crema') {
      base.creamCabinet.color.setHex(0xe6ddd0);
      base.quartzCream.color.setHex(0xfaf6ef);
      base.walnut.color.setHex(0xffffff);
    } else if (preset === 'roble_carrara') {
      base.creamCabinet.color.setHex(0xf5f2ec);
      base.quartzCream.color.setHex(0xffffff);
      base.walnut.color.setHex(0xe8c9a0);
    } else if (preset === 'grafito_nogal') {
      base.creamCabinet.color.setHex(0x3a3b3e);
      base.quartzCream.color.setHex(0xd8d3ca);
      base.walnut.color.setHex(0xd9b38c);
    }
    base.creamCabinet.needsUpdate = true;
    base.quartzCream.needsUpdate = true;
    base.walnut.needsUpdate = true;
  }

  return {
    mat: base,
    registerSocialFloor,
    registerBedroomFloor,
    setSocialFloor,
    setBedroomFloor,
    setWallPaint,
    setKitchenStyle,
  };
}
