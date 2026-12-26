import * as THREE from 'three';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

export function loadBeforeModel() {
  return new Promise((resolve, reject) => {
    const mtlLoader = new MTLLoader();
    mtlLoader.setPath('./before/');
    mtlLoader.load(
      'antes.mtl',
      (materials) => {
        materials.preload();
        const objLoader = new OBJLoader();
        objLoader.setMaterials(materials);
        objLoader.setPath('./before/');
        objLoader.load(
          'antes.obj',
          (obj) => {
            obj.name = 'CasaAbuelaAntesSketchUp';
            obj.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
                const convert = (m) => {
                  if (!m) return new THREE.MeshStandardMaterial({ color: 0xdedbd4, roughness: 0.8 });
                  const isGlass = /glass/i.test(m.name || '');
                  if (m.map) {
                    m.map.colorSpace = THREE.SRGBColorSpace;
                    m.map.anisotropy = 4;
                  }
                  return new THREE.MeshStandardMaterial({
                    name: m.name,
                    color: m.map ? new THREE.Color(0xffffff) : (m.color ? m.color.clone() : new THREE.Color(0xffffff)),
                    map: m.map || null,
                    roughness: isGlass ? 0.12 : 0.80,
                    metalness: isGlass ? 0.10 : 0.04,
                    transparent: isGlass,
                    opacity: isGlass ? 0.35 : 1.0,
                    // SketchUp OBJ was exported with "Exportar caras con dos lados", so FrontSide prevents BackColor z-fighting!
                    side: isGlass ? THREE.DoubleSide : THREE.FrontSide,
                  });
                };
                if (Array.isArray(child.material)) {
                  child.material = child.material.map(convert);
                } else {
                  child.material = convert(child.material);
                }
              }
            });
            resolve(obj);
          },
          undefined,
          reject
        );
      },
      undefined,
      reject
    );
  });
}
