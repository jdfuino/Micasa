import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTex(canvas, rx = 1, ry = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function scaledMat(baseMat, widthMeters, depthMeters, tileMeters = 1.2) {
  const m = baseMat.clone();
  const rx = Math.max(0.25, widthMeters / tileMeters);
  const ry = Math.max(0.25, depthMeters / tileMeters);
  if (baseMat.map) {
    m.map = baseMat.map.clone();
    m.map.needsUpdate = true;
    m.map.repeat.set(rx, ry);
  }
  if (baseMat.bumpMap) {
    m.bumpMap = baseMat.bumpMap.clone();
    m.bumpMap.needsUpdate = true;
    m.bumpMap.repeat.set(rx, ry);
  }
  if (baseMat.roughnessMap) {
    m.roughnessMap = baseMat.roughnessMap.clone();
    m.roughnessMap.needsUpdate = true;
    m.roughnessMap.repeat.set(rx, ry);
  }
  return m;
}

// Soft studio floor drop-shadow texture placed beneath the architectural maquette plinth
export function createDropShadowTexture() {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);
  // Multi-pass soft rounded rectangle shadow
  for (let i = 22; i >= 1; i--) {
    const padX = 8 + i * 1.9;
    const padY = 8 + i * 3.2;
    ctx.fillStyle = 'rgba(48, 38, 28, 0.022)';
    ctx.beginPath();
    ctx.roundRect(padX, padY, 512 - padX * 2, 256 - padY * 2, 26);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterials(photoImgs = {}) {
  const rand = mulberry32(2026);
  const imgWalnut = photoImgs.walnut || (typeof document !== 'undefined' ? document.getElementById('tex-walnut') : null);
  const imgMadera = photoImgs.madera || (typeof document !== 'undefined' ? document.getElementById('tex-madera') : null);
  const imgStone = photoImgs.stone || (typeof document !== 'undefined' ? document.getElementById('tex-stone') : null);
  const imgGranite = photoImgs.granite || (typeof document !== 'undefined' ? document.getElementById('tex-granite') : null);

  // =========================================================
  // 1. TRUE 45° DIAGONAL HERRINGBONE OAK PARQUET (Photographic Wood Composite)
  // =========================================================
  const hbSize = 1024;
  const hbC = makeCanvas(hbSize, hbSize);
  const hbB = makeCanvas(hbSize, hbSize);
  const hctx = hbC.getContext('2d');
  const hbctx = hbB.getContext('2d');

  hctx.fillStyle = '#a87d51';
  hctx.fillRect(0, 0, hbSize, hbSize);
  hbctx.fillStyle = '#b0b0b0';
  hbctx.fillRect(0, 0, hbSize, hbSize);

  // Rotate canvas 45 deg and tile interlocking L-herringbone planks using real wood photo!
  hctx.save();
  hbctx.save();
  hctx.translate(hbSize / 2, hbSize / 2);
  hctx.rotate(Math.PI / 4);
  hbctx.translate(hbSize / 2, hbSize / 2);
  hbctx.rotate(Math.PI / 4);

  const unit = 44; // plank width px
  const ratio = 4; // plank length = 4 * unit = 176px
  const L = unit * ratio;

  function drawRealWoodPlank(x, y, w, h, verticalGrain, dirBias) {
    hctx.save();
    hctx.beginPath();
    hctx.rect(x, y, w, h);
    hctx.clip();

    // Draw photographic wood swatch if available
    const src = (verticalGrain ? imgWalnut : imgMadera) || imgWalnut || imgMadera;
    if (src && src.complete && src.naturalWidth > 0) {
      const sx = Math.floor(rand() * Math.max(1, src.naturalWidth - 180));
      const sy = Math.floor(rand() * Math.max(1, src.naturalHeight - 180));
      if (verticalGrain) {
        hctx.drawImage(src, sx, sy, 160, 260, x - 4, y - 4, w + 8, h + 8);
      } else {
        hctx.drawImage(src, sx, sy, 260, 160, x - 4, y - 4, w + 8, h + 8);
      }
    } else {
      hctx.fillStyle = '#b5895a';
      hctx.fillRect(x, y, w, h);
    }

    // Warm golden honey-oak color grading + natural directional sheen difference between A/B chevrons!
    // In real herringbone floors, planks angled one way catch sunlight slightly brighter than perpendicular planks!
    const toneShift = (rand() - 0.5) * 20 + dirBias;
    if (toneShift >= 0) {
      hctx.fillStyle = `rgba(232, 188, 134, ${0.26 + Math.min(0.22, toneShift * 0.008)})`;
    } else {
      hctx.fillStyle = `rgba(116, 72, 34, ${0.18 + Math.min(0.22, -toneShift * 0.008)})`;
    }
    hctx.fillRect(x, y, w, h);

    hctx.restore();

    // Crisp dark micro-bevel border
    hctx.strokeStyle = 'rgba(62, 38, 18, 0.68)';
    hctx.lineWidth = 2.0;
    hctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Bump map plank height & bevel groove
    const bVal = Math.max(120, Math.min(235, Math.round(182 + toneShift * 1.1)));
    hbctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    hbctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    hbctx.strokeStyle = '#282828';
    hbctx.lineWidth = 2.5;
    hbctx.strokeRect(x, y, w, h);
  }

  // Standard herringbone stepped grid in rotated coordinates
  const span = 22;
  for (let i = -span; i <= span; i++) {
    for (let j = -span; j <= span; j++) {
      // Horizontal plank of step (i,j)
      const hx = (i + j) * unit;
      const hy = (j - i) * unit;
      if ((i + j) % 2 === 0) {
        // Horizontal plank (width = L, height = unit) - only place on matching lattice points
      }
      // Proper non-overlapping herringbone tiling on integer grid:
      // Each herringbone step k has:
      //   H-plank at (k*unit, k*unit) + m * (L, -L)? Let's use exact herringbone formula!
    }
  }
  // Clean exact mathematical non-overlapping herringbone lattice:
  // Period along X+Y is 2*L; each diagonal staircase step s has:
  //   H-plank: [s*unit, s*unit + L] x [s*unit, (s+1)*unit]
  //   V-plank: [(s-1)*unit, s*unit] x [s*unit + unit, s*unit + unit + L]
  // Shifted by m * (L, -L) to tile the entire 2D plane without a single overlap or gap!
  hctx.fillStyle = '#9c7044';
  hctx.fillRect(-hbSize, -hbSize, hbSize * 2, hbSize * 2);
  for (let m = -8; m <= 8; m++) {
    const offX = m * L;
    const offY = -m * L;
    for (let s = -28; s <= 28; s++) {
      const hx = offX + s * unit;
      const hy = offY + s * unit;
      if (hx > -hbSize && hx < hbSize && hy > -hbSize && hy < hbSize) {
        drawRealWoodPlank(hx, hy, L, unit, false, +14);
      }
      const vx = offX + (s - 1) * unit;
      const vy = offY + (s + 1) * unit;
      if (vx > -hbSize && vx < hbSize && vy > -hbSize && vy < hbSize) {
        drawRealWoodPlank(vx, vy, unit, L, true, -12);
      }
    }
  }
  hctx.restore();
  hbctx.restore();

  const oakMap = makeTex(hbC, 1, 1, true);
  const oakBump = makeTex(hbB, 1, 1, false);

  // =========================================================
  // 2. PHOTOGRAPHIC WARM VEINED TRAVERTINE MARBLE (1024x1024)
  // =========================================================
  const travC = makeCanvas(1024, 1024);
  const travB = makeCanvas(1024, 1024);
  const tctx = travC.getContext('2d');
  const tbctx = travB.getContext('2d');

  tctx.fillStyle = '#dfd2be';
  tctx.fillRect(0, 0, 1024, 1024);
  tbctx.fillStyle = '#c8c8c8';
  tbctx.fillRect(0, 0, 1024, 1024);

  // 2x2 large-format travertine slabs (each 512x512) composited from real stone.jpg!
  for (let tx = 0; tx < 2; tx++) {
    for (let ty = 0; ty < 2; ty++) {
      const x0 = tx * 512;
      const y0 = ty * 512;
      if (imgStone && imgStone.complete && imgStone.naturalWidth > 0) {
        tctx.save();
        tctx.globalAlpha = 0.85;
        tctx.drawImage(imgStone, (tx * 120) % 200, (ty * 140) % 200, 300, 300, x0, y0, 512, 512);
        tctx.restore();
      }
      // Warm travertine honey-sand glaze per slab
      const warmDelta = Math.floor((rand() - 0.5) * 16);
      tctx.fillStyle = `rgba(${216 + warmDelta}, ${197 + warmDelta}, ${170 + warmDelta}, 0.52)`;
      tctx.fillRect(x0, y0, 512, 512);
    }
  }
  // Natural sedimentary linear travertine veins
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const len = 35 + rand() * 160;
    const th = 1 + rand() * 3.5;
    const darkVein = rand() > 0.42;
    tctx.fillStyle = darkVein ? 'rgba(168, 146, 118, 0.22)' : 'rgba(248, 242, 232, 0.24)';
    tctx.fillRect(x, y, len, th);
    tbctx.fillStyle = darkVein ? 'rgba(120,120,120,0.22)' : 'rgba(215,215,215,0.18)';
    tbctx.fillRect(x, y, len, th);
  }
  // Crisp realistic grout lines
  tctx.strokeStyle = 'rgba(138, 122, 102, 0.62)';
  tctx.lineWidth = 3;
  tbctx.strokeStyle = '#424242';
  tbctx.lineWidth = 4;
  for (const g of [0, 512, 1024]) {
    tctx.beginPath(); tctx.moveTo(g, 0); tctx.lineTo(g, 1024); tctx.stroke();
    tctx.beginPath(); tctx.moveTo(0, g); tctx.lineTo(1024, g); tctx.stroke();
    tbctx.beginPath(); tbctx.moveTo(g, 0); tbctx.lineTo(g, 1024); tbctx.stroke();
    tbctx.beginPath(); tbctx.moveTo(0, g); tbctx.lineTo(1024, g); tbctx.stroke();
  }
  const travMap = makeTex(travC, 1, 1, true);
  const travBump = makeTex(travB, 1, 1, false);

  // =========================================================
  // 3. PHOTOGRAPHIC WALNUT & WARM OAK WOOD (From madera.jpg & walnut.jpg)
  // =========================================================
  const walC = makeCanvas(512, 512);
  const wctx = walC.getContext('2d');
  if (imgMadera && imgMadera.complete && imgMadera.naturalWidth > 0) {
    wctx.drawImage(imgMadera, 0, 0, 512, 512);
    wctx.fillStyle = 'rgba(85, 50, 26, 0.24)';
    wctx.fillRect(0, 0, 512, 512);
  } else {
    wctx.fillStyle = '#6b452b';
    wctx.fillRect(0, 0, 512, 512);
  }
  const walnutMap = makeTex(walC, 1, 1, true);

  const oakFurnC = makeCanvas(512, 512);
  const ofctx = oakFurnC.getContext('2d');
  if (imgWalnut && imgWalnut.complete && imgWalnut.naturalWidth > 0) {
    ofctx.drawImage(imgWalnut, 0, 0, 512, 512);
    ofctx.fillStyle = 'rgba(225, 182, 128, 0.38)';
    ofctx.fillRect(0, 0, 512, 512);
  } else {
    ofctx.fillStyle = '#c29868';
    ofctx.fillRect(0, 0, 512, 512);
  }
  const oakFurnMap = makeTex(oakFurnC, 1, 1, true);

  // =========================================================
  // 4. FLUTED WALNUT SLATS (Photographic wood + deep shadow grooves)
  // =========================================================
  const flutC = makeCanvas(512, 512);
  const flutB = makeCanvas(512, 512);
  const fctx = flutC.getContext('2d');
  const fbctx = flutB.getContext('2d');
  if (imgMadera && imgMadera.complete && imgMadera.naturalWidth > 0) {
    fctx.save();
    fctx.translate(256, 256);
    fctx.rotate(Math.PI * 0.5);
    fctx.drawImage(imgMadera, -256, -256, 512, 512);
    fctx.restore();
  } else {
    fctx.fillStyle = '#6e452b';
    fctx.fillRect(0, 0, 512, 512);
  }
  for (let x = 0; x < 512; x += 24) {
    fctx.fillStyle = 'rgba(20, 11, 6, 0.88)';
    fctx.fillRect(x, 0, 7, 512);
    fctx.fillStyle = 'rgba(215, 160, 108, 0.18)';
    fctx.fillRect(x + 9, 0, 6, 512);

    fbctx.fillStyle = '#101010';
    fbctx.fillRect(x, 0, 7, 512);
    fbctx.fillStyle = '#eeeeee';
    fbctx.fillRect(x + 7, 0, 17, 512);
  }
  const flutedMap = makeTex(flutC, 1.8, 1, true);
  const flutedBump = makeTex(flutB, 1.8, 1, false);

  // =========================================================
  // 5. PHOTOGRAPHIC TERRACOTTA SANDSTONE TILES (Terrace)
  // =========================================================
  const terC = makeCanvas(1024, 1024);
  const terB = makeCanvas(1024, 1024);
  const tc = terC.getContext('2d');
  const tbc = terB.getContext('2d');
  tc.fillStyle = '#ce9674';
  tc.fillRect(0, 0, 1024, 1024);
  tbc.fillStyle = '#c4c4c4';
  tbc.fillRect(0, 0, 1024, 1024);

  for (let tx = 0; tx < 4; tx++) {
    for (let ty = 0; ty < 4; ty++) {
      const x0 = tx * 256;
      const y0 = ty * 256;
      if (imgStone && imgStone.complete && imgStone.naturalWidth > 0) {
        tc.save();
        tc.globalAlpha = 0.55;
        tc.drawImage(imgStone, (tx * 95) % 220, (ty * 110) % 220, 260, 260, x0, y0, 256, 256);
        tc.restore();
      }
      const shift = Math.floor((rand() - 0.5) * 24);
      tc.fillStyle = `rgba(${206 + shift}, ${146 + Math.floor(shift * 0.8)}, ${112 + Math.floor(shift * 0.6)}, 0.66)`;
      tc.fillRect(x0, y0, 256, 256);
    }
  }
  tc.strokeStyle = 'rgba(104, 70, 50, 0.68)';
  tc.lineWidth = 5;
  tbc.strokeStyle = '#303030';
  tbc.lineWidth = 6;
  for (let g = 0; g <= 1024; g += 256) {
    tc.beginPath(); tc.moveTo(g, 0); tc.lineTo(g, 1024); tc.stroke();
    tc.beginPath(); tc.moveTo(0, g); tc.lineTo(1024, g); tc.stroke();
    tbc.beginPath(); tbc.moveTo(g, 0); tbc.lineTo(g, 1024); tbc.stroke();
    tbc.beginPath(); tbc.moveTo(0, g); tbc.lineTo(1024, g); tbc.stroke();
  }
  const terraMap = makeTex(terC, 1, 1, true);
  const terraBump = makeTex(terB, 1, 1, false);

  // =========================================================
  // 6. WARM PLASTER, WOVEN JUTE RUG & WRINKLED LINEN CLOTH BUMP
  // =========================================================
  const plasC = makeCanvas(512, 512);
  const plasB = makeCanvas(512, 512);
  const pctx = plasC.getContext('2d');
  const pbctx = plasB.getContext('2d');
  pctx.fillStyle = '#efe9df';
  pctx.fillRect(0, 0, 512, 512);
  pbctx.fillStyle = '#bcbcbc';
  pbctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const v = 228 + Math.floor(rand() * 20);
    pctx.fillStyle = `rgba(${v}, ${v - 6}, ${v - 14}, 0.24)`;
    pctx.beginPath(); pctx.arc(rand() * 512, rand() * 512, 6 + rand() * 24, 0, Math.PI * 2); pctx.fill();
    const bv = 160 + Math.floor(rand() * 70);
    pbctx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    pbctx.beginPath(); pbctx.arc(rand() * 512, rand() * 512, 5 + rand() * 16, 0, Math.PI * 2); pbctx.fill();
  }
  const plasterMap = makeTex(plasC, 2.5, 1.5, true);
  const plasterBump = makeTex(plasB, 2.5, 1.5, false);

  // Rich chunky woven sisal/jute rug
  const rugC = makeCanvas(512, 512);
  const rugB = makeCanvas(512, 512);
  const rctx = rugC.getContext('2d');
  const rbctx = rugB.getContext('2d');
  rctx.fillStyle = '#baa383';
  rctx.fillRect(0, 0, 512, 512);
  rbctx.fillStyle = '#808080';
  rbctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 8) {
    for (let x = 0; x < 512; x += 12) {
      const shift = ((x / 12 + y / 8) % 2 === 0 ? 18 : -16) + Math.floor((rand() - 0.5) * 10);
      rctx.fillStyle = `rgb(${186 + shift}, ${163 + shift}, ${131 + shift})`;
      rctx.fillRect(x + 1, y + 1, 10, 6);
      rbctx.fillStyle = shift > 0 ? '#e6e6e6' : '#404040';
      rbctx.fillRect(x + 1, y + 1, 10, 6);
    }
  }
  const rugMap = makeTex(rugC, 3.5, 3.5, true);
  const rugBump = makeTex(rugB, 3.5, 3.5, false);

  // Soft fabric wrinkle bump map for duvets, pillows & cushions
  const fabB = makeCanvas(512, 512);
  const fb = fabB.getContext('2d');
  fb.fillStyle = '#9e9e9e';
  fb.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const rx = 25 + rand() * 90;
    const ry = 5 + rand() * 14;
    const grd = fb.createRadialGradient(x, y, 1, x, y, rx);
    const hi = rand() > 0.5;
    grd.addColorStop(0, hi ? 'rgba(245,245,245,0.28)' : 'rgba(55,55,55,0.28)');
    grd.addColorStop(1, 'rgba(158,158,158,0)');
    fb.save();
    fb.translate(x, y);
    fb.rotate((rand() - 0.5) * 1.4);
    fb.scale(1, ry / rx);
    fb.fillStyle = grd;
    fb.beginPath(); fb.arc(0, 0, rx, 0, Math.PI * 2); fb.fill();
    fb.restore();
  }
  const clothBump = makeTex(fabB, 1.5, 1.5, false);

  // Dark granite photo texture for countertops / BBQ
  let darkGraniteMap = null;
  if (imgGranite && imgGranite.complete && imgGranite.naturalWidth > 0) {
    const gc = makeCanvas(256, 256);
    gc.getContext('2d').drawImage(imgGranite, 0, 0, 256, 256);
    darkGraniteMap = makeTex(gc, 2, 2, true);
  }

  return {
    wallPlaster: new THREE.MeshStandardMaterial({
      map: plasterMap,
      bumpMap: plasterBump,
      bumpScale: 0.010,
      roughness: 0.86,
      metalness: 0.02,
    }),
    wallCutTop: new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.65, metalness: 0.01 }),
    outerPlinth: new THREE.MeshStandardMaterial({ color: 0xefeae1, roughness: 0.88, metalness: 0.01 }),
    floorTravertine: new THREE.MeshStandardMaterial({
      map: travMap,
      bumpMap: travBump,
      bumpScale: 0.009,
      roughness: 0.36,
      metalness: 0.05,
    }),
    floorOak: new THREE.MeshStandardMaterial({
      map: oakMap,
      bumpMap: oakBump,
      bumpScale: 0.016,
      roughness: 0.38,
      metalness: 0.05,
    }),
    floorTerracotta: new THREE.MeshStandardMaterial({
      map: terraMap,
      bumpMap: terraBump,
      bumpScale: 0.016,
      roughness: 0.65,
      metalness: 0.03,
    }),
    floorLowerLevel: new THREE.MeshStandardMaterial({ color: 0xc8bfb2, roughness: 0.82 }),
    bathStone: new THREE.MeshStandardMaterial({
      map: travMap,
      bumpMap: travBump,
      bumpScale: 0.008,
      roughness: 0.30,
      metalness: 0.06,
    }),
    walnut: new THREE.MeshStandardMaterial({
      map: walnutMap,
      bumpMap: plasterBump,
      bumpScale: 0.006,
      roughness: 0.38,
      metalness: 0.06,
    }),
    flutedWalnut: new THREE.MeshStandardMaterial({
      map: flutedMap,
      bumpMap: flutedBump,
      bumpScale: 0.035,
      roughness: 0.42,
      metalness: 0.05,
    }),
    oakWood: new THREE.MeshStandardMaterial({
      map: oakFurnMap,
      bumpMap: plasterBump,
      bumpScale: 0.006,
      roughness: 0.42,
      metalness: 0.04,
    }),
    creamCabinet: new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.46, metalness: 0.03 }),
    quartzCream: new THREE.MeshStandardMaterial({
      map: travMap,
      color: 0xfaf6ef,
      roughness: 0.18,
      metalness: 0.08,
    }),
    darkStone: new THREE.MeshStandardMaterial({
      map: darkGraniteMap,
      color: 0x2c2b29,
      roughness: 0.34,
      metalness: 0.14,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xb5aea3,
      bumpMap: plasterBump,
      bumpScale: 0.018,
      roughness: 0.82,
      metalness: 0.03,
    }),
    blackMetal: new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.30, metalness: 0.82 }),
    chromeSteel: new THREE.MeshStandardMaterial({ color: 0xdce0e4, roughness: 0.16, metalness: 0.94 }),
    brassMetal: new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 0.24, metalness: 0.86 }),
    glassClear: new THREE.MeshPhysicalMaterial({
      color: 0xdaf0fa,
      transparent: true,
      opacity: 0.30,
      roughness: 0.05,
      metalness: 0.10,
      reflectivity: 0.9,
      side: THREE.DoubleSide,
    }),
    mirror: new THREE.MeshStandardMaterial({ color: 0xe6eff5, roughness: 0.04, metalness: 0.96 }),
    linenBeige: new THREE.MeshStandardMaterial({
      color: 0xcbb99f,
      bumpMap: clothBump,
      bumpScale: 0.022,
      roughness: 0.90,
    }),
    linenCream: new THREE.MeshStandardMaterial({
      color: 0xf3ede2,
      bumpMap: clothBump,
      bumpScale: 0.020,
      roughness: 0.88,
    }),
    linenTaupe: new THREE.MeshStandardMaterial({
      color: 0x9e8c76,
      bumpMap: clothBump,
      bumpScale: 0.020,
      roughness: 0.90,
    }),
    linenSage: new THREE.MeshStandardMaterial({
      color: 0x7b8d72,
      bumpMap: clothBump,
      bumpScale: 0.022,
      roughness: 0.88,
    }),
    clothCharcoal: new THREE.MeshStandardMaterial({ color: 0x454340, roughness: 0.88 }),
    clothOat: new THREE.MeshStandardMaterial({ color: 0xd9cebe, roughness: 0.88 }),
    rugJute: new THREE.MeshStandardMaterial({
      map: rugMap,
      bumpMap: rugBump,
      bumpScale: 0.024,
      roughness: 0.96,
    }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x3b6430, roughness: 0.58, side: THREE.DoubleSide }),
    foliageLight: new THREE.MeshStandardMaterial({ color: 0x5c8945, roughness: 0.55, side: THREE.DoubleSide }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x26471f, roughness: 0.62, side: THREE.DoubleSide }),
    soil: new THREE.MeshStandardMaterial({ color: 0x3a2a1f, roughness: 0.96 }),
    warmGlow: new THREE.MeshStandardMaterial({
      color: 0xfff3dc,
      emissive: 0xffc875,
      emissiveIntensity: 1.6,
      roughness: 0.3,
    }),
    ceramicWhite: new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.14, metalness: 0.06 }),
    tvScreen: new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.10, metalness: 0.55 }),
    artCanvas: new THREE.MeshStandardMaterial({ color: 0xe3d7c3, roughness: 0.82 }),
  };
}
